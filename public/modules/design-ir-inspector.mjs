import {designDragTarget,moveDesignElement} from './design-live-geometry.mjs';
import {textLayout} from './design-text-layout.mjs';
/**
 * V11 DesignIR inspector. All edits apply to a detached snapshot. A host
 * validates and recompiles it; set() presents the authoritative document.
 */
import {measureDesignTypography,typographyMetricIssues} from './design-font-metrics.mjs';

const NS = 'http://www.w3.org/2000/svg';
const safeHex = value => /^#[0-9a-f]{6}$/i.test(value ?? '');
const n = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const xyz = ['x', 'y', 'width', 'height'];
const CAPACITY = 25;
const array = value => Array.isArray(value) ? value : [];
const clone = value => structuredClone(value);
const fmt = value => String(Number(n(value).toFixed(3)));

const html = (name, text, className) => {
  const node = document.createElement(name);
  if (text != null) node.textContent = String(text);
  if (className) node.className = className;
  return node;
};
const svg = (name, attrs) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
};
const button = (label, action) => {
  const node = html('button', label, 'secondary');
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
};
const field = (label, input) => {
  const node = html('label', label + ' ');
  input.setAttribute('aria-label',label);
  node.append(input);
  return node;
};
const formatPresets = ['9:16', '9:10', '4:5', '1:1', '3:4', '2:3', '16:9', '3:1', 'A4', 'A3'];
const paper = {A4:[2480,3508], A3:[3508,4961]};
const blendModes = ['normal','multiply','screen','overlay','soft-light'];
const widthStyles = ['extended', 'ultra-wide', 'standard', 'condensed', 'ultra-condensed'];

function delta(previous, current) {
  if (!previous || !current) return [];
  return Object.keys(current).filter(key => JSON.stringify(previous[key]) !== JSON.stringify(current[key]));
}

// Textareas normalize carriage returns. Keep a map back to untouched source offsets.
export function displayLineBreakOffsets(source,edited){
  let normalized='';
  const offsets=[];
  const hard=/[\r\n\u2028\u2029]/u;
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    offsets.push(i);
    normalized+=hard.test(ch)?'\n':ch;
    if(ch==='\r'&&source[i+1]==='\n') i++;
  }
  offsets.push(source.length);
  let cursor=0;
  const breaks=[];
  for(const ch of edited.replace(/\r\n?|\u2028|\u2029/g,'\n').split('')){
    if(ch===normalized[cursor]) cursor++;
    else if(ch==='\n') breaks.push(offsets[cursor]);
    else return {error:'Seuls les retours de ligne peuvent changer : conserver chaque caractère et chaque espace.'};
  }
  if(cursor!==normalized.length)return {error:'Seuls les retours de ligne peuvent changer : conserver chaque caractère et chaque espace.'};
  if(breaks.length>23)return {error:'Le titre ne peut pas dépasser 24 lignes.'};
  const layout=textLayout(source,breaks);
  if(layout.error)return {error:layout.error};
  if(layout.lines.length>24)return {error:'Le texte ne peut pas dépasser 24 lignes.'};
  return {lineBreaks:breaks,lines:layout.lines.length};
}

export function mountDesignIRInspector(host, {onChange = () => {},validateMove = () => ''} = {}) {
  let ir = null, issues = [], selected = '', expert = false, compare = false;
  let undoStack = [], redoStack = [];
  let localError = '',liveControl=null,lastControl=null;
  let metricInputs = '', metrics = [];
  const ownerDocument=host.ownerDocument??globalThis.document;
  const invalidateFontMetrics=()=>{metricInputs='';if(ir&&root.isConnected)render();};
  ownerDocument?.fonts?.addEventListener?.('loadingdone',invalidateFontMetrics);

  const root = html('section', null, 'v10-card');
  root.setAttribute('aria-label', 'Inspecteur de composition DesignIR');
  root.classList.add('design-live-inspector');
  const heading = html('h3', 'Inspecteur de composition · V11');
  const toolbar = html('div', null, 'actions');
  const expertButton = button('Mode expert', () => { expert = !expert; render(); });
  const undoButton = button('Annuler', () => move(undoStack, redoStack));
  const redoButton = button('Rétablir', () => move(redoStack, undoStack));
  const compareButton = button('Comparer à la version précédente', () => { compare = !compare; render(); });
  toolbar.append(expertButton, undoButton, redoButton, compareButton);
  const summary = html('p');
  const canvasHelp=html('small','Déplace un calque directement sur le canevas ou avec les flèches. Les modifications restent dans le brouillon.','muted');
  const preview = html('div', null, 'v10-svg-preview');
  const details = html('div', null, 'v10-layer-list');
  const report = html('div');
  report.setAttribute('aria-live', 'polite');
  const history = html('p');
  history.setAttribute('aria-live', 'polite');
  root.append(heading,toolbar,summary,canvasHelp,preview,details,report,history);
  host.append(root);

  function emit(previous) {
    localError = '';
    try {
      onChange(clone(ir));
    } catch (error) {
      ir = previous;
      localError = error?.message || 'Modification non appliquée.';
      return false;
    } finally { render(); }
    return true;
  }

  function apply(mutator) {
    const previous = clone(ir);
    const next = clone(ir);
    mutator(next);
    if (!delta(previous, next).length) return;
    const previousRedo = redoStack;
    const coalesced=liveControl&&liveControl===lastControl;
    if(!coalesced){if (undoStack.length === CAPACITY) undoStack.shift();undoStack.push(previous);}
    lastControl=liveControl;
    redoStack = [];
    ir = next;
    if (!emit(previous)) {
      if(!coalesced)undoStack.pop();
      redoStack = previousRedo;
      render();
    }
  }

  function move(from, to) {
    if (!from.length) return;
    lastControl=null;
    const previous = clone(ir);
    const candidate = from.pop();
    to.push(previous);
    ir = candidate;
    if (!emit(previous)) { from.push(candidate); to.pop(); render(); }
  }

  function live(input,receive){
    input.addEventListener('input',()=>{
      liveControl=input;
      try{receive();}finally{liveControl=null;}
    });
    input.addEventListener('blur',()=>{if(input===lastControl){lastControl=null;queueMicrotask(()=>{if(input.isConnected)renderDetails();});}});
  }
  function numbers(label, value, min, max, step, change) {
    const input = html('input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = fmt(value);
    live(input,()=>{if(input.value!==''&&input.checkValidity()&&Number.isFinite(input.valueAsNumber))change(input.valueAsNumber);});
    input.addEventListener('change', () => {
      if (input.value === '' || !input.checkValidity() || !Number.isFinite(input.valueAsNumber)) {
        input.reportValidity();
        input.value = fmt(value);
        return;
      }
      change(input.valueAsNumber);
    });
    return field(label, input);
  }

  function choice(label, value, choices, change) {
    const input = html('select');
    for (const key of new Set([value, ...choices].filter(Boolean))) {
      const opt = html('option', key);
      opt.value = key;
      input.append(opt);
    }
    input.value = value;
    input.addEventListener('change', () => change(input.value));
    return field(label, input);
  }

  function color(label, value, change) {
    const input = html('input');
    input.type = 'color';
    input.value = safeHex(value) ? value : '#000000';
    live(input,()=>change(input.value.toUpperCase()));
    input.addEventListener('change', () => change(input.value.toUpperCase()));
    return field(label, input);
  }

  function renderPreview() {
    const {width, height} = ir.canvas ?? {};
    const aspect = (n(width, 9) || 9) / (n(height, 16) || 16);
    const w = Math.min(320, 480*aspect), h = w / aspect;
    const page = svg('svg', {viewBox: `0 0 ${w} ${h}`, width:w, height:h, role:'group',
      'aria-label':'Maquette schématique des zones, non photographique'});
    const bg = ir.palette?.find(item => item.role === 'background')?.hex;
    page.append(svg('rect', {x:0, y:0, width:w, height:h, fill:safeHex(bg)?bg:'#F5EFE4'}));
    const grid = ir.composition?.grid ?? {};
    const guide = {stroke:'#737A85','stroke-dasharray':'3 5', opacity:.45, 'pointer-events':'none'};
    for (let column=1; column<Math.min(24,n(grid.columns,3)); column++) {
      page.append(svg('path', {d:`M ${w*column/grid.columns} 0 V ${h}`, ...guide}));
    }
    for (let row=1; row<Math.min(24,n(grid.rows,3)); row++) {
      page.append(svg('path', {d:`M 0 ${h*row/grid.rows} H ${w}`, ...guide}));
    }
    const safe = ir.canvas?.safeArea;
    if (safe) page.append(svg('rect', {x:safe.x*w,y:safe.y*h,width:safe.width*w,height:safe.height*h,fill:'none',...guide}));
    for (const node of [...array(ir.spatialElements)].sort((a,b) => n(a.zIndex)-n(b.zIndex))) {
      if (node.role === 'background') continue;
      const x = n(node.x)*w, y = n(node.y)*h, ew = n(node.width)*w, eh = n(node.height)*h;
      const textNode = array(ir.typography).find(item => item.elementId === node.id);
      const ink = safeHex(textNode?.color) ? textNode.color : '#132E40';
      const active = node.id === selected;
      const g = svg('g', {role:'button', tabindex:0, 'aria-pressed':active,
        'aria-label':`Sélectionner ${node.role ?? node.id}`,'pointer-events':node.role==='effect'&&!active?'none':'auto', transform:`rotate(${n(node.rotation)} ${x+ew/2} ${y+eh/2})`});
      const choose = () => { selected = node.id; render(); details.querySelector('[data-active-layer]')?.focus(); };
      function place(target){
        if(!target)return;
        const test=clone(ir);moveDesignElement(test,node.id,target);
        const blocked=validateMove(test);
        if(blocked){localError=blocked;render();return;}
        selected=node.id;
        apply(next=>moveDesignElement(next,node.id,target));
      }
      const movable=designDragTarget(ir,node.id,0,0)!==null;
      if(movable){
        g.classList.add('design-live-movable');
        let drag=null,stopped=false;
        const original=g.getAttribute('transform');
        g.addEventListener('pointerdown',e=>{
          if(e.button!==0)return;
          const r=page.getBoundingClientRect();if(r.width<=0||r.height<=0)return;
          drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:r.width,h:r.height,active:false,target:null};stopped=false;
          g.setPointerCapture(e.pointerId);
        });
        g.addEventListener('pointermove',e=>{
          if(!drag||drag.id!==e.pointerId)return;
          const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
          if(!drag.active&&Math.hypot(dx,dy)<3)return;
          drag.active=true;
          drag.target=designDragTarget(ir,node.id,dx/drag.w,dy/drag.h);
          if(drag.target)g.setAttribute('transform',`translate(${(drag.target.x-node.x)*w} ${(drag.target.y-node.y)*h}) ${original}`);
        });
        g.addEventListener('pointerup',e=>{
          if(!drag||drag.id!==e.pointerId)return;
          const target=drag.target;
          stopped=drag.active;drag=null;
          if(stopped){g.setAttribute('transform',original);place(target);}
        });
        g.addEventListener('pointercancel',()=>{drag=null;stopped=false;g.setAttribute('transform',original);});
        g.addEventListener('click',()=>{if(!stopped)choose();stopped=false;});
      }else g.addEventListener('click',choose);
      g.addEventListener('keydown', event => {
        const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
        if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); choose(); }
        else if(movable&&dirs[event.key]){event.preventDefault();const amount=event.shiftKey?.01:.002;place(designDragTarget(ir,node.id,dirs[event.key][0]*amount,dirs[event.key][1]*amount));preview.querySelector('[aria-pressed="true"]')?.focus();}
      });
      g.append(svg('rect', {x, y, width:Math.max(0,ew), height:Math.max(0,eh), fill:ink,
        'fill-opacity':active ? .22 : .09, stroke:active?'#E65B20':ink,'stroke-width':active?2:1}));
      if(textNode&&ew>6&&eh>6){
        const metric=metrics.find(m=>m.id===textNode.id);
        const lines=metric?.lines?.map(l=>l.text)??textLayout(textNode.text,textNode.lineBreaks).lines;
        const size=Math.max(4,(metric?.fontSize??textNode.pixelSize)*h/Math.max(1,height));
        const align=textNode.alignment,tx=align==='left'?x+1:align==='right'?x+ew-1:x+ew/2;
        const clipId='design-live-clip-'+node.id;
        const clip=svg('clipPath',{id:clipId});clip.append(svg('rect',{x,y,width:ew,height:eh}));g.append(clip);
        const text=svg('text',{fill:ink,'font-size':size,'font-weight':textNode.weight,'font-family':metric?.font??'sans-serif','text-anchor':align==='left'?'start':align==='right'?'end':'middle','letter-spacing':textNode.tracking*size,'clip-path':'url(#'+clipId+')','pointer-events':'none','xml:space':'preserve'});
        lines.slice(0,24).forEach((line,i)=>{const span=svg('tspan',{x:tx,y:y+size*(.86+i*textNode.leading)});span.textContent=line;text.append(span);});
        g.append(text);
      }else if (ew > 36 && eh > 17) {
        const label = svg('text', {x:x+5,y:y+13, fill:ink, 'font-size':10,'font-weight':active?700:500,'pointer-events':'none'});
        label.textContent = [...String(node.role ?? node.id)].slice(0, Math.min(35,Math.floor(ew/6))).join('');
        g.append(label);
      }
      page.append(g);
    }
    preview.replaceChildren(page);
  }

  function renderDetails() {
    details.replaceChildren();
    if (!expert) return;
    const dimensions = html('div', null, 'v10-layer-item');
    dimensions.append(html('strong', 'Support et grille'));
    if (ir.canvas?.ratio) dimensions.append(choice('Format', ir.canvas.ratio, formatPresets, value => apply(next => {
      const [width, height] = paper[value] ?? value.split(':').map(Number).map(num=>num*120);
      if (!Number.isFinite(width) || !Number.isFinite(height)) return;
      Object.assign(next.canvas,{ratio:value,width,height});
    })));
    const grid = ir.composition?.grid;
    if (grid) {
      const gridOptions = html('div',null,'actions');
      for (const [label,key,min,max,step] of [['Colonnes','columns',1,24,1],['Rangées','rows',1,24,1],['Gouttière','gutter',0,1,'any']]) {
        gridOptions.append(numbers(label,grid[key],min,max,step,value=>apply(next=>{next.composition.grid[key]=value;})));
      }
      dimensions.append(gridOptions);
    }
    details.append(dimensions);
    const list = html('div', null, 'v10-layer-item');
    list.append(html('strong','Calques (du fond au premier plan)'));
    const controls = html('div',null,'actions');
    const all = [...array(ir.layerGraph)].sort((a,b)=>n(a.zIndex)-n(b.zIndex));
    for (const layer of all) {
      const key = layer.elementId || layer.id;
      const active = key === selected;
      const b = button(`${layer.zIndex} · ${layer.type}`, () => {
        selected = key; render(); details.querySelector('[data-active-layer]')?.focus();
      });
      b.setAttribute('aria-pressed',String(active));
      if (active && !controls.querySelector('[data-active-layer]')) b.dataset.activeLayer = '';
      controls.append(b);
    }
    list.append(controls);
    const current = array(ir.spatialElements).find(item=>item.id===selected);
    const layer = all.find(item=>(item.elementId || item.id)===selected);
    if (current) {
      const coords = html('div',null,'actions');
      const get = next => next.spatialElements.find(item=>item.id===current.id);
      for (const key of xyz) {
        const bound = ({x:1-current.width,y:1-current.height,width:1-current.x,height:1-current.y})[key];
        const min = ['width','height'].includes(key) ? .001 : 0;
        const max = Math.max(min, n(bound,1));
        coords.append(numbers({width:'Largeur',height:'Hauteur',x:'X',y:'Y'}[key],current[key],min,max,'any',
          value => apply(next => { const node=get(next); node[key]=value; if(node.boundingBox) node.boundingBox[key]=value; })));
      }
      coords.append(numbers('Rotation (°)',current.rotation,-180,180,'any',
        value=>apply(next=>{ get(next).rotation=value; })));
      list.append(html('p','Zone normalisée (0 à 1)'),coords);
    }
    if (layer) {
      const get = next => next.layerGraph.find(item=>item.id===layer.id);
      const controls = html('div',null,'actions');
      controls.append(numbers('Ordre',layer.zIndex,0,4096,1,value => apply(next=>{
        get(next).zIndex=value;
        const item = next.spatialElements.find(item=>item.id===layer.elementId);
        if (item) item.zIndex=value;
      })));
      controls.append(numbers('Opacité',layer.opacity ?? 1,0,1,'any',value=>apply(next=>{get(next).opacity=value;})));
      if (layer.blend) controls.append(choice('Fusion',layer.blend,blendModes,value=>apply(next=>{get(next).blend=value;})));
      list.append(controls);
      if (array(layer.dependsOn).length) list.append(html('small','Dépend de : '+layer.dependsOn.join(', ')));
    }
    details.append(list);

    const textNode = array(ir.typography).find(item=>item.elementId===selected);
    if (textNode) {
      const t = html('div',null,'v10-layer-item');
      t.append(html('strong','Typographie'), html('p',textNode.text));
      const controls = html('div',null,'actions');
      const edit = (key,value) => apply(next => { next.typography.find(item=>item.id===textNode.id)[key]=value; });
      if (textNode.widthClass) controls.append(choice('Largeur',textNode.widthClass,widthStyles,value=>edit('widthClass',value)));
      if (typeof textNode.relativeSize==='number') controls.append(numbers('Taille relative',textNode.relativeSize,.001,1,'any',value=>edit('relativeSize',value)));
      if (typeof textNode.weight==='number') controls.append(numbers('Graisse',textNode.weight,100,1000,1,value=>edit('weight',value)));
      if (typeof textNode.tracking==='number') controls.append(numbers('Approche',textNode.tracking,-.15,.5,'any',value=>edit('tracking',value)));
      if (typeof textNode.leading==='number') controls.append(numbers('Interligne',textNode.leading,.65,3,'any',value=>edit('leading',value)));
      if (safeHex(textNode.color)) controls.append(color('Couleur',textNode.color,value=>edit('color',value)));
      if (Array.isArray(textNode.fontCandidates)) {
        const fonts=html('input');
        fonts.type='text';
        fonts.maxLength=615;
        fonts.value=textNode.fontCandidates.join(', ');
        fonts.placeholder='Ex. Inter, Arial';
        fonts.addEventListener('change',()=>{
          const candidates=fonts.value.split(',').map(value=>value.trim()).filter(Boolean);
          if(candidates.length>6||candidates.some(value=>value.length>100)){
            fonts.setCustomValidity('Saisir au maximum 6 familles de 100 caractères.');
            fonts.reportValidity();
            fonts.value=textNode.fontCandidates.join(', ');
            fonts.setCustomValidity('');
            return;
          }
          edit('fontCandidates',[...new Set(candidates)]);
        });
        controls.append(field('Polices candidates',fonts));
      }
      t.append(controls);
      const textLayoutEditor=html('div',null,'v10-layer-item');
      const lineEditor=html('textarea');
      const displayed=textLayout(textNode.text,textNode.lineBreaks);
      lineEditor.value=displayed.lines.join('\n');
      lineEditor.rows=Math.max(2,Math.min(6,displayed.lines.length+1));
      lineEditor.maxLength=textNode.text.length+23;
      lineEditor.addEventListener('input',()=>lineEditor.setCustomValidity(''));
      textLayoutEditor.append(field('Disposition des lignes',lineEditor));
      textLayoutEditor.append(html('small',' Ajouter des retours sans supprimer de caractères, même le blanc qui séparait les mots. Le texte source ne change pas.'));
      textLayoutEditor.append(button('Appliquer les retours',()=>{
        const changed=displayLineBreakOffsets(textNode.text,lineEditor.value);
        if(changed.error){
          lineEditor.setCustomValidity(changed.error);
          lineEditor.reportValidity();
          return;
        }
        apply(next=>{
          const item=next.typography.find(item=>item.id===textNode.id);
          if(changed.lineBreaks.length){
            item.lineBreaks=changed.lineBreaks;
            item.lines=changed.lines;
          }else{
            delete item.lineBreaks;
            item.lines=Math.max(changed.lines,item.lines);
          }
        });
      }));
      t.append(textLayoutEditor);
      const metric=metrics.find(item=>item.id===textNode.id);
      if(metric){
        const note=html('div',null,'v10-layer-item');
        note.append(html('strong','Métriques du navigateur'));
        if(metric.status==='unavailable') note.append(html('p',metric.reason));
        else{
          const candidates=metric.requestedFonts;
          const fallback=candidates.length?`Polices candidates non détectées (${candidates.join(', ')}). Secours mesuré : ${metric.font}.`:`Aucune police candidate. Secours mesuré : ${metric.font}.`;
          const label=metric.status==='measured'?`Famille détectée dans ce navigateur : ${metric.font}.`:fallback;
          note.append(html('p',`${label} ${metric.fontSize} px · largeur ${metric.used.width} / ${metric.box.width} px · hauteur ${metric.used.height} / ${metric.box.height} px · ${metric.lines.length} / ${metric.lineBudget} ligne(s).`));
          if(metric.widthClassRequested && metric.widthClassRequested!=='standard') note.append(html('small','La chasse étroite ou large est une demande : son rendu dépend des variantes de la famille installée.'));
          note.append(html('small',' Ce contrôle dépend du navigateur et ne garantit pas le rendu dans Photoshop ou ailleurs.'));
        }
        t.append(note);
      }
      details.append(t);
    }
    const p = html('div',null,'v10-layer-item');
    p.append(html('strong','Palette'));
    const colors = html('div',null,'actions');
    ir.palette?.forEach(({hex,role}, index) => colors.append(color(role || `Couleur ${index+1}`,hex,
      value=>apply(next=>{const prior=next.palette[index].hex; next.palette[index].hex=value; if(role==='text') for(const item of next.typography) if(item.color.toLowerCase()===prior.toLowerCase()) item.color=value;}))));
    p.append(colors);
    details.append(p);

    if (ir.referencePolicy?.id && ir.referencePolicy?.dimensions) {
      const ref = html('div',null,'v10-layer-item');
      ref.append(html('strong','Fidélité à la référence'));
      const refFields = html('div',null,'actions');
      const fidelityLabels={composition:'Composition',typography:'Typographie',palette:'Palette',effects:'Effets',depth:'Profondeur',photography:'Photo',lighting:'Lumière',mood:'Ambiance',layers:'Calques'};
      for (const [key,value] of Object.entries(ir.referencePolicy.dimensions)) {
        refFields.append(numbers(fidelityLabels[key] ?? key,value,0,1,'any',
          amount=>apply(next=>{next.referencePolicy.dimensions[key]=amount;})));
      }
      ref.append(refFields);
      details.append(ref);
    }
    if (array(ir.opticalEffects).length) {
      const effects = html('div',null,'v10-layer-item');
      effects.append(html('strong','Effets optiques'));
      ir.opticalEffects.forEach((effect,index) => {
        const row = html('div', null, 'actions');
        row.append(html('span',effect.type));
        const edit=(key,value)=>apply(next=>{next.opticalEffects[index][key]=value;});
        for (const [label,key,min,max] of [['Intensité','intensity',0,1],['Opacité','opacity',0,1],['Étendue','extent',.001,1],['Direction (°)','direction',-180,180]]) {
          if (typeof effect[key]!=='number') continue;
          row.append(numbers(label,effect[key],min,max,'any',value=>edit(key,value)));
        }
        if (effect.blend) row.append(choice('Fusion',effect.blend,blendModes,value=>edit('blend',value)));
        effects.append(row);
      });
      details.append(effects);
    }
    if (ir.qualityRules) {
      const rules=html('div',null,'v10-layer-item');
      rules.append(html('strong','Seuils de contrôle'));
      const controls=html('div',null,'actions');
      for(const [label,key,min,max] of [['Contraste minimal','minTextContrast',1,21],['Occultation maximale du titre','maxHeadlineOcclusion',0,1]]) {
        if(typeof ir.qualityRules[key]==='number') controls.append(numbers(label,ir.qualityRules[key],min,max,'any',
          value=>apply(next=>{next.qualityRules[key]=value;})));
      }
      rules.append(controls);
      rules.append(html('small','Le texte exact et les données d’origine restent inchangés.'));
      details.append(rules);
    }
  }

  function render() {
    root.hidden = !ir;
    if (!ir) return;
    expertButton.textContent = expert ? 'Mode automatique' : 'Mode expert';
    expertButton.setAttribute('aria-pressed', String(expert));
    undoButton.hidden = redoButton.hidden = false;compareButton.hidden=!expert;
    undoButton.disabled = !undoStack.length;
    redoButton.disabled = !redoStack.length;
    compareButton.disabled = !undoStack.length;
    compareButton.setAttribute('aria-pressed', String(compare));
    const canvas = ir.canvas ?? {};
    summary.textContent = `${canvas.ratio ?? ''} · ${canvas.width ?? '?'} × ${canvas.height ?? '?'} px · Maquette structurelle, non photographique.`;
    const nextMetricInputs=JSON.stringify([canvas,ir.project?.language,ir.typography,array(ir.spatialElements).map(({id,width,height})=>[id,width,height])]);
    if(nextMetricInputs!==metricInputs){
      metricInputs=nextMetricInputs;
      metrics=measureDesignTypography(ir,{document:ownerDocument});
    }
    renderPreview();
    if(!liveControl?.isConnected)renderDetails();
    report.replaceChildren(html('strong','Rapport de validation'));
    const entries = [
      ...(localError ? [{severity:'error',message:localError}] : []),
      ...array(issues),
      ...typographyMetricIssues(metrics),
      ...array(ir.constraints?.conflicts).filter(entry=>!array(issues).some(item=>item.code===entry.code))
        .map(entry=>({...entry,message:entry.resolution}))
    ];
    if (!entries.length) report.append(html('p','Aucun écart signalé pour cette maquette.'));
    else {
      const list = html('ul');
      for (const entry of entries) list.append(html('li', `${entry.severity ?? 'info'}${entry.code ? ' · '+entry.code : ''} : ${entry.message ?? ''}`));
      report.append(list);
    }
    const prev = undoStack.at(-1);
    const changes = delta(prev,ir);
    history.textContent = expert && compare && prev ? `Version précédente → actuelle. Rubriques modifiées : ${changes.join(', ') || 'aucune'}.` : '';
  }
  render();
  return {
    destroy() { ownerDocument?.fonts?.removeEventListener?.('loadingdone',invalidateFontMetrics); root.remove(); },
    set(next, nextIssues = [], {resetHistory=false} = {}) {
      if (resetHistory) { lastControl=null;undoStack = []; redoStack = []; selected = ''; compare = false; localError = ''; }
      ir = next ? clone(next) : null;
      issues = clone(nextIssues);
      if (ir && !array(ir.layerGraph).some(item=>(item.elementId||item.id)===selected)) {
        selected = array(ir.spatialElements).find(item=>item.role!=='background')?.id || '';
      }
      render();
    }
  };
}
