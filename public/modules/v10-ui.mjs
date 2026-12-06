import {mountLiveCardEditor} from './live-card-editor.mjs';
import { buildEstimatedLayerTree, generateSchematicSvg, exportReverseDesignMarkdown } from './reverse-design.mjs';
import { collectVisualObservations } from './visual-to-design-ir.mjs';
import { extractVisualDna, mixVisualDna } from './visual-dna.mjs';
import { retrieveRelevantKnowledge, KNOWLEDGE_DOMAINS } from './knowledge-base.mjs';
import { evaluateBriefLocally, PRE_EXPORT_CHECKLIST } from './quality-control.mjs';
import { FIVE_DEV_BRAND_PRESET, CAMPAIGN_DELIVERABLE_TYPES, FORMAT_SPECS, checkBrandConsistency, adaptCampaignDeliverable } from './brand-campaign.mjs';
import { measureImagePixels, planAdaptiveRegions } from './visual-intelligence.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const x = document.createElement(tag);
  if (text != null) x.textContent = text;
  if (cls) x.className = cls;
  return x;
};

let currentReverse = null;
let savedDnas = [];
let savedBrands = [FIVE_DEV_BRAND_PRESET];
let sourceReportForReverse=null, sourceReportForDna=null;
const reportGlobal=report=>report.regions?.find(x=>x.zone==='global')?.sections??{};

async function v10Api(domain, method = 'GET', id = '', body) {
  const r = await fetch('/api/v10/' + domain + (id ? '/' + encodeURIComponent(id) : ''), {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(d.error || 'Erreur API V10');
  return d;
}

// Theme management (Light / Dark)
function initTheme() {
  const saved = localStorage.getItem('5design_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  const sel = $('v10ThemeSelect');
  if (sel) {
    sel.value = saved;
    sel.onchange = () => {
      document.documentElement.setAttribute('data-theme', sel.value);
      localStorage.setItem('5design_theme', sel.value);
    };
  }
}

// Local Canvas pixel measurement when user selects a file in #labImage
function initLocalPixelLab() {
  const input = $('labImage');
  if (!input) return;
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    $('v10LabMetrics')?.replaceChildren();
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const maxDim = 512;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const lastLocalMetrics = measureImagePixels(data, bitmap.width, bitmap.height, file.size, file.type);
      const regions = planAdaptiveRegions(bitmap.width, bitmap.height, 'expert', lastLocalMetrics.edgeDensityIndex);
      bitmap.close();

      const box = $('v10LabMetrics');
      if (box && input.files?.[0]===file) {
        box.replaceChildren(
          el('strong', `Mesures locales réelles : ${lastLocalMetrics.width}×${lastLocalMetrics.height} px (${lastLocalMetrics.orientation})`),
          el('p', `Luminance : ${lastLocalMetrics.meanLuminance} | Contraste : ${lastLocalMetrics.contrastIndex} | Saturation : ${lastLocalMetrics.meanSaturation}% | Régions adaptatives (Expert) : ${regions.length}`),
          el('p', `Palette mesurée : ${lastLocalMetrics.dominantPalette.map((p) => `${p.hex} (${p.frequencyPercent}%)`).join(', ')}`),
        );
      }
    } catch {
      /* handled by main lab listener */
    }
  });
}

// Reverse Design Workspace
function initReverseDesign() {
  const genBtn = $('v10ReverseGenerate');
  const expBtn = $('v10ReverseExportMd');
  const expSvgBtn = $('v10ReverseExportSvg');
  const expJsonBtn = $('v10ReverseExportJson');
  if (!genBtn) return;

  const downloadBlob = (content, filename, mime) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hint=el('p','Les schémas sont des estimations et restent modifiables avant export.','muted');
  hint.setAttribute('role','status');genBtn.parentElement.after(hint);
  const draw=plan=>{const box=$('v10ReverseSvg');if(box)box.innerHTML=generateSchematicSvg(plan??currentReverse);};
  const render = (useReport=false) => {
    const mode=$('v10ReverseMode')?.value||'content_adaptation';
    if(useReport&&sourceReportForReverse){
      const report=sourceReportForReverse, {width,height}=report.measured;
      const observations=collectVisualObservations(report).elements;
      const layers=[...observations].sort((a,b)=>a.order-b.order).map((obs,index)=>({
        order:index+1,name:obs.label||obs.object||obs.role||'Élément '+(index+1),
        role:obs.role,position:{x:Math.round(obs.box.x*width),y:Math.round(obs.box.y*height)},
        dimensions:{w:Math.max(1,Math.round(obs.box.width*width)),h:Math.max(1,Math.round(obs.box.height*height))},
        opacity:100,blendMode:'Normal',mask:null,effects:[],adjustments:[],
        uncertainty:'Position estimée dans le rapport. Opacité et fusion non déterminées.',
      }));
      currentReverse={mode,modeLabel:'Structure observée · '+(report.title||'analyse'),document:{width,height,grid:'Coordonnées natives'},
       layers,limitationNotice:'Éléments structurés du rapport sélectionné uniquement. Ces cadres sont des estimations, pas des calques Photoshop.'};
      hint.textContent=layers.length?'Estimation issue de '+report.title+' · '+layers.length+' élément(s).':'Ce rapport n’a pas d’éléments structurés. Aucun calque générique n’a été ajouté.';
    }else{
      const text=$('output')?.textContent||'';
      currentReverse=buildEstimatedLayerTree({comp:text,effects:text},mode);
      hint.textContent='Estimation issue du brief du Studio, sans image source.';
    }
    draw();
    const list=$('v10ReverseLayers');
    if(list)list.replaceChildren(...currentReverse.layers.map((layer,index)=>{
      const item=el('div',null,'v10-layer-item reverse-live'),name=el('strong'),notes=el('span');
      const paint=(l,update=true)=>{
        name.textContent=l.name+' · '+l.blendMode+' ('+l.opacity+' %)';
        notes.textContent=l.role+' · x '+l.position.x+' / y '+l.position.y+' · '+l.dimensions.w+' × '+l.dimensions.h+' px'+(l.mask?' · Masque : '+l.mask:'');
        if(update&&currentReverse?.layers[index])draw({...currentReverse,layers:currentReverse.layers.map((value,i)=>i===index?l:value)});
      };
      let saved=layer;
      const fields=[['name','Nom du calque'],['role','Rôle'],['x','X (px)'],['y','Y (px)'],['w','Largeur (px)'],['h','Hauteur (px)'],['opacity','Opacité (%)'],['mask','Masque']].map(([key,label])=>({key,label,max:key==='mask'?300:120,required:['name','x','y','w','h','opacity'].includes(key)}));
      const edit=mountLiveCardEditor({
       title:'Éditer le calque en direct',fields,saveLabel:'Valider dans le plan',local:true,closeOnSave:true,
       read:k=>saved.position[k]??saved.dimensions[k]??saved[k],
       draft:fields=>{
        const nums=['x','y','w','h','opacity'];
        if(!fields.name.trim()||nums.some(k=>!/^\d+$/.test(fields[k].trim())))return null;
        const {x,y,w,h,opacity}=Object.fromEntries(nums.map(k=>[k,Number(fields[k])]));
        if(w<1||h<1||x+w>currentReverse.document.width||y+h>currentReverse.document.height||opacity>100)return null;
        return {...saved,name:fields.name.trim(),role:fields.role.trim(),mask:fields.mask.trim()||null,position:{x,y},dimensions:{w,h},opacity};
       },
       onPreview:paint,onRestore:()=>paint(saved),onSave:async l=>{saved=l;currentReverse.layers[index]=l;paint(saved);}
      });
      paint(layer,false);item.append(name,notes,edit);return item;
    }));
    for(const b of [expBtn,expSvgBtn,expJsonBtn])if(b)b.disabled=!currentReverse.layers.length;
  };

  genBtn.onclick=()=>render(false);
  document.addEventListener('5design:reverse-report',event=>{sourceReportForReverse=event.detail;render(true);});
  if (expBtn) expBtn.onclick = () => currentReverse && downloadBlob(exportReverseDesignMarkdown(currentReverse), '5design-reverse-design.md', 'text/markdown;charset=utf-8');
  if (expSvgBtn) expSvgBtn.onclick = () => currentReverse && downloadBlob(generateSchematicSvg(currentReverse), '5design-reverse-schematic.svg', 'image/svg+xml;charset=utf-8');
  if (expJsonBtn) expJsonBtn.onclick = () => currentReverse && downloadBlob(JSON.stringify(currentReverse, null, 2), '5design-reverse-design.json', 'application/json');
}

// Visual DNA Workspace
function initVisualDna() {
  const extractBtn = $('v10DnaExtract');
  const mixBtn = $('v10DnaMix');
  if (!extractBtn) return;

  const sourceNote=el('p','Extraction depuis le brief du Studio. Pour utiliser une analyse, choisis « Préparer l’ADN depuis ce rapport » dans le Labo.','muted');
  sourceNote.setAttribute('role','status');extractBtn.parentElement.after(sourceNote);
  document.addEventListener('5design:dna-report',event=>{
    sourceReportForDna=event.detail;
    sourceNote.textContent='Source sélectionnée : '+sourceReportForDna.title+'. Clique sur Extraire pour créer une fiche liée à ce rapport.';
  });
  const renderDnaList = () => {
    const root = $('v10DnaList');
    if (!root) return;
    if (!savedDnas.length) {
      root.replaceChildren(el('p', 'Aucun Visual DNA extrait dans cette session.', 'muted'));
      return;
    }
    root.replaceChildren(...savedDnas.map((d) => {
      const card = el('div', null, 'v10-card');
      const acts = el('div', null, 'actions');
      let saved=d;
      const title=el('h3'), summary=el('p'), palette=el('div',null,'dna-swatches'), composition=el('p',null,'muted'), details=el('p',null,'muted');
      const paint=value=>{
        title.textContent=[value.styleIdentity,value.emotion].filter(Boolean).join(' · ');
        const colors=value.colorSignature?.palette??[];
        summary.textContent='Catégorie : '+value.category+' · Palette : '+(colors.join(', ')||'non renseignée');
        palette.replaceChildren(...colors.filter(x=>/^#[a-f0-9]{6}$/i.test(x)).map(hex=>{const chip=el('span');chip.style.backgroundColor=hex;chip.title=hex;return chip;}));
        composition.textContent=value.composition;
        details.textContent=[value.typography,value.lighting,value.photography,value.materials,(value.effects??[]).join(', ')].filter(Boolean).join(' · ');
      };
      const fields=[
        ['styleIdentity','Identité visuelle',true],['category','Catégorie',true],['emotion','Émotion'],
        ['palette','Palette HEX'],['composition','Composition',false,true],['hierarchy','Hiérarchie',false,true],
        ['typography','Typographie'],['photography','Photographie'],['lighting','Lumière'],
        ['materials','Matières'],['effects','Effets (séparés par des virgules)'],['photoshopTechniques','Techniques Photoshop',false,true]
      ].map(([key,label,required,multiline])=>({key,label,required,multiline,max:multiline?2000:400}));
      const edit=mountLiveCardEditor({
        title:'Modifier l’ADN en direct',fields,
        read:key=>key==='palette'?(saved.colorSignature?.palette??[]).join(', '):key==='effects'?(saved.effects??[]).join(', '):saved[key],
        draft:values=>{
          const {palette:colors,effects,...rest}=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.trim()]));
          const entries=colors.split(/[\s,;]+/).filter(Boolean);
          if(!rest.styleIdentity||!rest.category||entries.length>12||entries.some(c=>!/^#[a-f0-9]{6}$/i.test(c)))return null;
          return {...saved,...rest,effects:effects.split(/[,;]+/).map(x=>x.trim()).filter(Boolean),
            colorSignature:{...saved.colorSignature,palette:[...new Set(entries.map(c=>c.toUpperCase()))]}};
        },
        onPreview:paint,onRestore:()=>paint(saved),
        onSave:async(updated)=>{await v10Api('visual_dna','PUT',saved.id,updated);saved=updated;savedDnas=savedDnas.map(x=>x.id===saved.id?saved:x);paint(saved);}
      });
      const delBtn = el('button', 'Supprimer', 'secondary');
      delBtn.type = 'button';
      delBtn.onclick = async () => {
        if(!confirm('Supprimer cette fiche ADN ?'))return;
        delBtn.disabled=true;
        try{await v10Api('visual_dna','DELETE',saved.id);savedDnas=savedDnas.filter(x=>x.id!==saved.id);renderDnaList();}
        catch(error){delBtn.disabled=false;const message=el('p',error.message,'warning');message.setAttribute('role','status');acts.after(message);}
      };
      acts.append(delBtn);
      paint(saved);
      card.append(el('span', saved.validationStatus, 'v10-badge'),title,summary,palette,composition,details,edit,acts);
      return card;
    }));
  };

  v10Api('visual_dna').then((rows) => {
    if (Array.isArray(rows) && rows.length) { savedDnas = rows; renderDnaList(); }
  }).catch(() => {});

  extractBtn.onclick = async () => {
    const explicit=sourceReportForDna;
    const global=explicit?reportGlobal(explicit):null;
    const sections=explicit?{composition:global.geometry,typography:global.typography,photography:global.photography,lighting:global.lighting,materials:global.materials}:null;
    const dna=explicit?extractVisualDna({
      id:explicit.id,style:explicit.title||'Analyse visuelle',cmd:'Analyse de référence',
      emotion:global.emotion||'Non déterminée',comp:global.geometry||'Non déterminée',
      globalSections:sections,effects:global.effects||'',
      localMetrics:{dominantPalette:explicit.measured?.paletteSample??[]},
      provenance:'Rapport du Labo '+explicit.id,
    },'report'):extractVisualDna({
      id:($('reference')?.value||'brief')+'_'+crypto.randomUUID().slice(0,8),
      style:$('style')?.value||'editorial',cmd:$('command')?.value||'custom',emotion:$('emotion')?.value||'auto',
      palette:($('palette')?.value||'').split(/[\s,;]+/).filter(x=>/^#[a-f0-9]{6}$/i.test(x)),
      comp:$('scenePreview')?.textContent||'Composition du Studio',
    },'brief');
    if(explicit){
      dna.id='dna_'+crypto.randomUUID();
      for(const key of ['typography','photography','lighting','materials','hierarchy'])if(!sections[key])dna[key]='Non déterminé dans le rapport';
    }
    extractBtn.disabled=true;
    try{
      await v10Api('visual_dna','PUT',dna.id,dna);
      savedDnas=[dna,...savedDnas.filter(x=>x.id!==dna.id)];renderDnaList();
      if(sourceReportForDna===explicit)sourceReportForDna=null;
      sourceNote.textContent=explicit?'ADN créé depuis '+explicit.title+'. La prochaine extraction repart du Studio.':'ADN créé depuis le brief du Studio.';
    }catch(error){sourceNote.textContent='Enregistrement impossible : '+error.message;}
    finally{extractBtn.disabled=false;}

  };

  if (mixBtn) {
    mixBtn.onclick = () => {
      const out = $('v10DnaMixResult');
      if (savedDnas.length < 2) {
        if (out) out.textContent = 'Extrais au moins 2 Visual DNA pour réaliser un mixage créatif.';
        return;
      }
      const mixed = mixVisualDna({
        compositionSource: savedDnas[0],
        paletteSource: savedDnas[1],
        typographySource: savedDnas[0],
        emotionSource: savedDnas[1],
      });
      if (out) out.textContent = mixed.synthesisBrief;
    };
  }
}

// Knowledge Base Workspace (Full CRUD)
function initKnowledgeBase() {
  const searchInput = $('v10KbSearch');
  const domainSelect = $('v10KbDomain');
  const newDomainSelect = $('v10KbNewDomain');
  const addBtn = $('v10KbAdd');
  const list = $('v10KbList');
  if (!searchInput || !domainSelect || !list) return;

  let customCards = [];
  domainSelect.replaceChildren(
    ...[
      ['all', 'Tous les domaines'],
      ...KNOWLEDGE_DOMAINS.map((d) => [d, d.replaceAll('-', ' ')]),
    ].map(([v, t]) => { const o = el('option', t); o.value = v; return o; })
  );
  if (newDomainSelect) {
    newDomainSelect.replaceChildren(
      ...KNOWLEDGE_DOMAINS.map((d) => { const o = el('option', d.replaceAll('-', ' ')); o.value = d; return o; })
    );
  }

  const render = () => {
    const cards = retrieveRelevantKnowledge(searchInput.value, domainSelect.value, customCards, 20);
    list.replaceChildren(...cards.map((c) => {
      const card = el('div', null, 'v10-card');
      const heading=el('h3',c.title),definition=el('p',c.definition),meta=el('small',null,'muted');
      function previewKnowledge(value){heading.textContent=value.title;definition.textContent=value.definition;meta.textContent='Paramètres : '+(value.parameters||'-')+' | Provenance : '+value.provenance;}
      previewKnowledge(c);
      card.append(el('span',`${c.domain} · ${c.status}`,'v10-badge'),heading,definition,meta);
      if(c.isUserCustom){
        const acts=el('div',null,'actions');
        const edit=mountLiveCardEditor({
          title:'Modifier la fiche en direct',
          fields:[{key:'title',label:'Titre de la fiche',required:true},{key:'definition',label:'Définition',required:true,multiline:true,max:2000},{key:'parameters',label:'Paramètres',multiline:true,max:1200}],
          read:key=>c[key],draft(values){if(!values.title.trim()||!values.definition.trim())return null;return {...c,title:values.title.trim(),definition:values.definition.trim(),parameters:values.parameters.trim()};},
          onPreview:previewKnowledge,onRestore:()=>previewKnowledge(c),async onSave(updated){await v10Api('knowledge','PUT',c.id,updated);customCards=customCards.map(x=>x.id===c.id?updated:x);render();}
        });
        const delBtn = el('button', 'Supprimer', 'secondary');
        delBtn.type = 'button';
        delBtn.onclick = async () => {
          customCards = customCards.filter((x) => x.id !== c.id);
          render();
          try { await v10Api('knowledge', 'DELETE', c.id); } catch { /* safe */ }
        };
        acts.append(delBtn);
        card.append(edit,acts);
      }
      return card;
    }));
  };

  v10Api('knowledge').then((rows) => {
    if (Array.isArray(rows) && rows.length) { customCards = rows; render(); }
  }).catch(() => {});

  if (addBtn) {
    addBtn.onclick = async () => {
      const title = $('v10KbTitle')?.value.trim();
      const definition = $('v10KbDef')?.value.trim();
      if (!title || !definition) return;
      const card = {
        id: 'kb_usr_' + Date.now().toString(36),
        domain: newDomainSelect?.value || 'direction-artistique',
        title,
        definition,
        parameters: $('v10KbParams')?.value.trim() || '-',
        status: $('v10KbStatus')?.value || 'User validated',
        provenance: 'Ajout utilisateur',
        isUserCustom: true,
      };
      customCards.unshift(card);
      render();
      if ($('v10KbTitle')) $('v10KbTitle').value = '';
      if ($('v10KbDef')) $('v10KbDef').value = '';
      try { await v10Api('knowledge', 'PUT', card.id, card); } catch { /* safe */ }
    };
  }

  searchInput.oninput = render;
  domainSelect.onchange = render;
  render();
}

// Quality Control Workspace
function initQualityControl() {
  const runBtn = $('v10QcRun');
  const checklistRoot = $('v10QcChecklist');
  if (checklistRoot) {
    checklistRoot.replaceChildren(...PRE_EXPORT_CHECKLIST.map((item) => {
      const lbl = el('label', null, 'check');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      lbl.append(cb, document.createTextNode(item.label + (item.required ? ' *' : '')));
      return lbl;
    }));
  }
  if (!runBtn) return;
  runBtn.onclick = () => {
    const res = evaluateBriefLocally({
      kind: $('kind')?.value || 'auto',
      commandText: $('output')?.textContent || '',
      brandProfile: savedBrands[0],
    });
    const out = $('v10QcOutput');
    if (out) {
      out.replaceChildren(
        el('strong', `Score heuristique du brief : ${res.score}/100`),
        el('p', res.disclaimer, 'muted'),
        ...res.issues.map((i) => el('div', `[${i.priority.toUpperCase()}] ${i.area} : ${i.message}`, 'warning')),
      );
    }
  };
}

// Brand & Campaign Studios (Full CRUD)
function initBrandAndCampaign() {
  const brandList = $('v10BrandList');
  const brandFormBtn = $('v10BrandAdd');
  const renderBrands = () => {
    if (!brandList) return;
    brandList.replaceChildren(...savedBrands.map((b) => {
      const card = el('div', null, 'v10-card');
      const nameHeading=el('h3',b.name),colors=el('p'),direction=el('p',b.artDirection||'','muted'),swatches=el('div',null,'live-card-palette'),type=el('small',b.typography||'');
      function updateBrandPreview(data){
        nameHeading.textContent=data.name;colors.textContent='Palette : '+(data.primaryPalette??[]).join(', ');direction.textContent=data.artDirection||'';type.textContent=data.typography||'';
        swatches.replaceChildren(...(data.primaryPalette??[]).filter(hex=>/^#[0-9a-f]{6}$/i.test(hex)).map(hex=>{const dot=el('span');dot.style.backgroundColor=hex;dot.title=hex;return dot;}));
      }
      updateBrandPreview(b);
      card.append(el('span',b.isInternal5Dev?'Système 5DEV':'Client','v10-badge'),nameHeading,colors,swatches,direction,type);
      if(!b.isInternal5Dev){
        const acts=el('div',null,'actions');
        const edit=mountLiveCardEditor({
          title:'Modifier la marque en direct',
          fields:[{key:'name',label:'Nom de la marque',required:true},{key:'palette',label:'Palette HEX',required:true},{key:'typography',label:'Typographie'},{key:'artDirection',label:'Direction artistique',multiline:true,max:1800}],
          read:key=>key==='palette'?(b.primaryPalette??[]).join(', '):b[key],
          draft(values){const primaryPalette=values.palette.split(/[\s,;]+/).filter(Boolean).map(x=>x.toUpperCase());if(!values.name.trim()||!primaryPalette.length||primaryPalette.length>12||primaryPalette.some(x=>!/^#[0-9A-F]{6}$/.test(x)))return null;return {...b,name:values.name.trim(),primaryPalette,typography:values.typography.trim(),artDirection:values.artDirection.trim()};},
          onPreview:updateBrandPreview,onRestore:()=>updateBrandPreview(b),async onSave(updated){await v10Api('brands','PUT',b.id,updated);savedBrands=savedBrands.map(x=>x.id===b.id?updated:x);renderBrands();}
        });
        const delBtn = el('button', 'Supprimer', 'secondary');
        delBtn.type = 'button';
        delBtn.onclick = async () => {
          savedBrands = savedBrands.filter((x) => x.id !== b.id);
          renderBrands();
          try { await v10Api('brands', 'DELETE', b.id); } catch { /* safe */ }
        };
        acts.append(delBtn);
        card.append(edit,acts);
      }
      return card;
    }));
  };
  renderBrands();
  v10Api('brands').then((rows) => {
    if (Array.isArray(rows) && rows.length) {
      savedBrands = [FIVE_DEV_BRAND_PRESET, ...rows.filter((r) => r.id !== 'brand_5dev')];
      renderBrands();
    }
  }).catch(() => {});

  if (brandFormBtn) {
    brandFormBtn.onclick = async () => {
      const name = $('v10BrandName')?.value.trim();
      const hexes = ($('v10BrandPalette')?.value || '').split(',').map((s) => s.trim()).filter((s) => /^#[0-9a-f]{6}$/i.test(s));
      if (!name || !hexes.length) return;
      const brand = {
        id: 'brand_' + Date.now().toString(36),
        name,
        primaryPalette: hexes,
        artDirection: $('v10BrandDirection')?.value.trim() || 'Direction artistique personnalisée',
        isInternal5Dev: false,
      };
      const check = checkBrandConsistency(brand, { palette: hexes });
      savedBrands.push(brand);
      renderBrands();
      if ($('v10BrandStatus')) $('v10BrandStatus').textContent = check.ok ? `Marque « ${name} » ajoutée.` : check.warnings.join(' ');
      try { await v10Api('brands', 'PUT', brand.id, brand); } catch { /* safe */ }
    };
  }

  let savedCampaigns = [];
  const campList = $('v10CampaignList');
  const renderCampaigns = () => {
    if (!campList) return;
    campList.replaceChildren(...savedCampaigns.map((c) => {
      const card = el('div', null, 'v10-card');
      const acts = el('div', null, 'actions');
      const badge=el('span',null,'v10-badge'),title=el('h3'),layout=el('p',null,'muted');
      function previewCampaign(data){badge.textContent=data.deliverableType+' · '+data.format;title.textContent=data.title;layout.textContent=data.dimensions.width+'×'+data.dimensions.height+' px · '+data.layoutAdaptation;}
      previewCampaign(c);
      const edit=mountLiveCardEditor({
       title:'Modifier la campagne en direct',
       fields:[{key:'title',label:'Titre de la campagne',required:true},{key:'format',label:'Format de campagne',choices:Object.fromEntries(Object.keys(FORMAT_SPECS).map(x=>[x,x]))},{key:'deliverableType',label:'Livrable de campagne',choices:Object.fromEntries(CAMPAIGN_DELIVERABLE_TYPES.map(x=>[x,x]))}],
       read:key=>c[key],
       draft(values){
        if(!values.title.trim()||!FORMAT_SPECS[values.format]||!CAMPAIGN_DELIVERABLE_TYPES.includes(values.deliverableType))return null;
        const item=adaptCampaignDeliverable({id:c.campaignId,title:values.title.trim(),brandId:c.sharedIdentity?.brandId,palette:c.sharedIdentity?.palette,typography:c.sharedIdentity?.typography,emotion:c.sharedIdentity?.emotion,description:c.socialCopy5Dev?.description,cta:c.socialCopy5Dev?.cta},values.deliverableType,values.format);
        return {...c,...item,id:c.id,title:values.title.trim()};
       },
       onPreview:previewCampaign,onRestore:()=>previewCampaign(c),async onSave(updated){await v10Api('campaigns','PUT',c.id,updated);savedCampaigns=savedCampaigns.map(x=>x.id===c.id?updated:x);renderCampaigns();}
      });
      const delBtn = el('button', 'Supprimer', 'secondary');
      delBtn.type = 'button';
      delBtn.onclick = async () => {
        savedCampaigns = savedCampaigns.filter((x) => x.id !== c.id);
        renderCampaigns();
        try { await v10Api('campaigns', 'DELETE', c.id); } catch { /* safe */ }
      };
      acts.append(delBtn);
      card.append(badge,title,layout,edit,acts);
      return card;
    }));
  };
  v10Api('campaigns').then((rows) => {
    if (Array.isArray(rows)) { savedCampaigns = rows; renderCampaigns(); }
  }).catch(() => {});

  const campBtn = $('v10CampaignGenerate');
  const campFmt = $('v10CampaignFormat');
  const campType = $('v10CampaignType');
  if (campFmt) {
    campFmt.replaceChildren(...Object.keys(FORMAT_SPECS).map((f) => { const o = el('option', f); o.value = f; return o; }));
  }
  if (campType) {
    campType.replaceChildren(...CAMPAIGN_DELIVERABLE_TYPES.map((t) => { const o = el('option', t); o.value = t; return o; }));
  }
  if (campBtn) {
    campBtn.onclick = async () => {
      const title = $('v10CampaignTitle')?.value.trim() || 'Campagne 5DESIGN';
      const format = campFmt?.value || '9:16';
      const deliverableType = campType?.value || 'main-flyer';
      const is5Dev = $('v10Campaign5Dev')?.checked;
      const item = adaptCampaignDeliverable({
        id: 'camp_' + Date.now().toString(36),
        title,
        brandId: is5Dev ? 'brand_5dev' : null,
        palette: is5Dev ? FIVE_DEV_BRAND_PRESET.primaryPalette : ['#161A21', '#FFFFFF'],
      }, deliverableType, format);
      const savedItem = { ...item, title };
      savedCampaigns.unshift(savedItem);
      renderCampaigns();

      const out = $('v10CampaignOutput');
      if (out) {
        out.replaceChildren(
          el('strong', `${item.deliverableType} — ${item.format} (${item.dimensions.width}×${item.dimensions.height} px)`),
          el('p', `Marges : ${item.marginsPercent}% | ${item.layoutAdaptation}`),
          ...(item.socialCopy5Dev ? [
            el('p', `Accroche 5DEV : ${item.socialCopy5Dev.hook}`),
            el('p', `Hashtags : ${item.socialCopy5Dev.hashtags.join(' ')}`, 'muted'),
          ] : []),
        );
      }
      try { await v10Api('campaigns', 'PUT', savedItem.id, savedItem); } catch { /* safe */ }
    };
  }
}

// Collections CRUD + Multi-image Template Import (1 or multiple images)
function initCollections() {
  const createBtn = $('v10CollectionCreate');
  const listRoot = $('v10CollectionList');
  let collections = [];
  const render = () => {
    if (!listRoot) return;
    listRoot.replaceChildren(...collections.map((c) => {
      const wrap = el('span', null, 'v10-badge');
      wrap.append(document.createTextNode(`${c.name} (${(c.items || []).length}) `));
      const del = el('button', '×', 'secondary');
      del.type = 'button';
      del.style.padding = '1px 5px';
      del.onclick = async () => {
        collections = collections.filter((x) => x.id !== c.id);
        render();
        try { await v10Api('collections', 'DELETE', c.id); } catch { /* safe */ }
      };
      wrap.append(del);
      return wrap;
    }));
  };
  if (createBtn && listRoot) {
    v10Api('collections').then((rows) => {
      if (Array.isArray(rows)) { collections = rows; render(); }
    }).catch(() => {});
    createBtn.onclick = async () => {
      const name = $('v10CollectionName')?.value.trim();
      if (!name) return;
      const col = { id: 'col_' + Date.now().toString(36), name, items: [] };
      collections.unshift(col);
      render();
      if ($('v10CollectionName')) $('v10CollectionName').value = '';
      try { await v10Api('collections', 'PUT', col.id, col); } catch { /* safe */ }
    };
  }

  const bulkInput = $('v10BulkImages');
  if (bulkInput) {
    bulkInput.onchange = async () => {
      const files = [...(bulkInput.files || [])];
      if (!files.length) return;
      const status = $('packStatus');
      let okCount = 0;
      for (const file of files) {
        if (status) status.textContent = `Import ${okCount + 1}/${files.length} : ${file.name}…`;
        try {
          const im = await createImageBitmap(file);
          const c = document.createElement('canvas');
          const scale = Math.min(1, 900 / Math.max(im.width, im.height));
          c.width = Math.max(1, Math.round(im.width * scale));
          c.height = Math.max(1, Math.round(im.height * scale));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          im.close();
          const dataUrl = c.toDataURL('image/webp', 0.8);
          const stem = file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 80) || ('CUSTOM-' + Date.now().toString(36));
          const res = await fetch('/api/v10/templates/import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: stem,
              name: file.name.replace(/\.[^.]+$/, ''),
              cmd: $('command')?.value || 'custom',
              style: 'custom-upload',
              palette: ['#161A21', '#FF7900'],
              image: dataUrl,
            }),
          });
          if (res.ok) okCount++;
        } catch { /* continue remaining files */ }
      }
      if (status) status.textContent = `${okCount}/${files.length} image(s) importée(s) dans le stockage privé. Rechargez ou cliquez Bibliothèque pour actualiser.`;
      bulkInput.value = '';
    };
  }
}

function initOverview() {
  const btn = $('v10RefreshOverview');
  const refreshOverview = () => {
    const elRefs = $('v10OvRefs');
    if (elRefs) elRefs.textContent = $('count-ref')?.textContent || '41';
    const elDna = $('v10OvDna');
    if (elDna) elDna.textContent = String(savedDnas.length);
    const elBrands = $('v10OvBrands');
    if (elBrands) elBrands.textContent = String(savedBrands.length);
  };
  if (btn) btn.onclick = refreshOverview;
  const orchBtn = $('v10OrchestrateBtn');
  const orchOut = $('v10OrchestrateOut');
  if (orchBtn && orchOut) {
    orchBtn.onclick = async () => {
      orchBtn.disabled = true;
      orchOut.hidden = false;
      orchOut.textContent = 'Exécution des agents spécialisés…';
      try {
        const r = await fetch('/api/ai/orchestrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            intent: 'command_pro',
            mode: $('aiMode')?.value || 'balanced',
            context: { query: $('command')?.value || '', brief: $('output')?.textContent?.slice(0, 2000) || '' },
          }),
        });
        const d = await r.json();
        if (!r.ok) throw Error(d.error || 'Orchestration impossible');
        orchOut.textContent = JSON.stringify({
          agentsExecuted: `${d.completedAgents}/${d.totalAgents}`,
          knowledge: d.retrievedKnowledge,
          synthesis: d.synthesis,
          qualityReport: d.qualityReport,
          contradictions: d.contradictions,
        }, null, 2);
      } catch (e) {
        orchOut.textContent = e.message;
      } finally {
        orchBtn.disabled = false;
      }
    };
  }
  refreshOverview();
}

initTheme();
initLocalPixelLab();
initReverseDesign();
initVisualDna();
initKnowledgeBase();
initQualityControl();
initBrandAndCampaign();
initCollections();
initOverview();
