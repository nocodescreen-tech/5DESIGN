import {textLayout} from './design-text-layout.mjs';
/** Browser-only typography measurements. Never asserts platform fonts match a reference image. */
const GENERIC = {serif:'serif',script:'cursive',geometric:'sans-serif',grotesk:'sans-serif',humanist:'sans-serif',display:'sans-serif',variable:'sans-serif'};
const STRETCH = {'ultra-wide':'extra-expanded',extended:'expanded',standard:'normal',condensed:'condensed','ultra-condensed':'ultra-condensed'};
const PROBE = 'WmwiilQ1@éçÉà•HAMBURGEFONTS';
const BREAKABLE = /[\u0009\u0020\u1680\u2000-\u2006\u2008-\u200A\u205F\u3000]/u;
const TOKEN = /[\u0009\u0020\u1680\u2000-\u2006\u2008-\u200A\u205F\u3000]+|[^\u0009\u0020\u1680\u2000-\u2006\u2008-\u200A\u205F\u3000]+/gu;
const finite = (value, fallback=0) => Number.isFinite(value) ? value : fallback;
const px = value => Math.round(value * 100) / 100;
const segmenter = typeof Intl.Segmenter==='function' ? new Intl.Segmenter(undefined,{granularity:'grapheme'}) : null;
function glyphCount(value) {
  if (!segmenter) return [...value].length;
  let count=0;
  for (const unused of segmenter.segment(value)) count++;
  return count;
}
const cssName = value => typeof value==='string' && /^[\p{L}\p{M}\p{N} ._()&+\-]{1,100}$/u.test(value.trim()) ? value.trim() : '';
const cssQuoted = family => `"${family}"`;

function assignFont(ctx,{size,weight,kerning,stretch,families}) {
  ctx.font=`${weight} ${size}px ${families}`;
  if ('fontKerning' in ctx) ctx.fontKerning=kerning;
  if ('fontStretch' in ctx) ctx.fontStretch=stretch;
  if ('letterSpacing' in ctx) ctx.letterSpacing='0px';
}

/**
 * A positive FontFaceSet.check() alone is not proof that a family exists:
 * unknown family names pass by falling through. Compare candidate+fallback
 * pairs to independently measured generic baselines; don't certify a family
 * if its presence cannot be distinguished with the probe. Font access is
 * local; this function never fetches a web font or asks for local-font access.
 */
function chooseFont(ctx,spec,candidates) {
  candidates=candidates.map(cssName).filter(Boolean);
  if(!candidates.length) return '';
  const generics=['sans-serif','serif','monospace'];
  const probe={...spec,size:48,stretch:'normal',kerning:'normal'};
  const sizeOf=families=>{
    assignFont(ctx,{...probe,families});
    return ctx.measureText(PROBE).width;
  };
  const baselines=generics.map(sizeOf);
  for (const family of candidates) {
    const measured=generics.map(generic=>sizeOf(`${cssQuoted(family)}, ${generic}`));
    const anyDiff=measured.some((w,i)=>Number.isFinite(w)&&Math.abs(w-baselines[i])>.05);
    const stable=measured.every(w=>Number.isFinite(w)&&Math.abs(w-measured[0])<.05);
    if (anyDiff && stable) return family;
  }
  return '';
}

function transformText(text,transformation,language) {
  const method=transformation==='uppercase'?'toLocaleUpperCase':transformation==='lowercase'?'toLocaleLowerCase':null;
  if (!method) return text;
  try { return text[method](language); } catch { return text[method](); }
}

/** Preserve explicit newlines and nonbreaking whitespace; wrap ordinary spaces. */
export function wrapMeasuredLines(text,availableWidth,measure) {
  const result=[];
  for (const paragraph of text.split('\n')) {
    const parts=paragraph.match(TOKEN)??[];
    let line='', pending='';
    for (const part of parts) {
      if (BREAKABLE.test(part[0])) { if(line) pending+=part; continue; }
      const candidate=line+pending+part;
      if (line && measure(candidate).width > availableWidth + .005) {
        result.push(line);
        line=part;
      } else line=candidate;
      pending='';
    }
    result.push(line);
  }
  return result;
}

function measureBox(ctx,textNode,spatial,canvas,language,resolveFont) {
  const id=textNode.id;
  const size=finite(textNode.pixelSize),width=spatial.width*canvas.width,height=spatial.height*canvas.height;
  if (!(size>0 && width>0 && height>0)) return {id,status:'unavailable',reason:'Dimensions typographiques non valides.'};
  const candidates=(Array.isArray(textNode.fontCandidates)?textNode.fontCandidates:[]).slice(0,6);
  const fallback=GENERIC[textNode.family]??'sans-serif';
  const fontSpec={size,weight:Math.round(Math.min(1000,Math.max(100,finite(textNode.weight,400)))),
    kerning:textNode.kerning==='optical'?'normal':'auto',stretch:STRETCH[textNode.widthClass]??'normal'};
  const selected=resolveFont(fontSpec,candidates);
  assignFont(ctx,{...fontSpec,families:selected?`${cssQuoted(selected)}, ${fallback}`:fallback});
  if (![12,24].every(n=>Number.isFinite(ctx.measureText('M'.repeat(n)).width))) {
    return {id,status:'unavailable',reason:'Métriques Canvas indisponibles.'};
  }
  const source=String(textNode.text??'');
  const fixedLayout=textNode.lineBreaks?.length?textLayout(source,textNode.lineBreaks):null;
  if(fixedLayout?.error)return {id,status:'unavailable',reason:fixedLayout.error};
  const tracking=size*finite(textNode.tracking);
  const cache=new Map();
  const measure=value=>{
    if (cache.has(value)) return cache.get(value);
    const m=ctx.measureText(value);
    const advance=finite(m.width);
    const leftOverhang=Math.max(0,finite(m.actualBoundingBoxLeft));
    const right=finite(m.actualBoundingBoxRight);
    const spread=tracking*Math.max(0,glyphCount(value)-1);
    const r={
      width:Math.max(0,advance+spread,right+spread)+leftOverhang,
      ascent:Math.max(0,finite(m.actualBoundingBoxAscent,finite(m.fontBoundingBoxAscent,size*.8))),
      descent:Math.max(0,finite(m.actualBoundingBoxDescent,finite(m.fontBoundingBoxDescent,size*.2)))
    };
    cache.set(value,r);
    return r;
  };
  const lines=fixedLayout ? fixedLayout.lines.map(line=>transformText(line,textNode.transformation,language)) : wrapMeasuredLines(transformText(textLayout(source).lines.join('\n'),textNode.transformation,language),width,measure);
  const leading=Math.max(0,finite(textNode.leading,1))*size;
  let maxWidth=0,minTop=Infinity,maxBottom=-Infinity;
  const lineMetrics=lines.map((line,index)=>{
    const {width,ascent,descent}=measure(line);
    const baseline=leading*index;
    maxWidth=Math.max(maxWidth,width);
    minTop=Math.min(minTop,baseline-ascent);
    maxBottom=Math.max(maxBottom,baseline+descent);
    return {text:line,width:px(width)};
  });
  // Also respect the baseline spacing for empty lines and trailing hard breaks.
  const usedHeight=Math.max(0,maxBottom-minTop,leading*(lines.length-1));
  const lineBudget=finite(textNode.lines,1);
  const overflow={
    width:px(Math.max(0,maxWidth-width)),
    height:px(Math.max(0,usedHeight-height)),
    lines:Math.max(0,lines.length-lineBudget)
  };
  const status=selected?'measured':'fallback';
  return {id,elementId:textNode.elementId,role:textNode.role,status,font:selected||fallback,requestedFonts:candidates,
    widthClassRequested:textNode.widthClass,nativeStretch:'fontStretch' in ctx,
    fontSize:size,lineBudget,lines:lineMetrics,box:{width:px(width),height:px(height)},
    used:{width:px(maxWidth),height:px(usedHeight)},overflow};
}

/** Reports browser metrics separately; does not change canonical DesignIR, schema or Node estimates. */
export function measureDesignTypography(ir,{document:doc=globalThis.document}={}) {
  const types=Array.isArray(ir?.typography)?ir.typography:[];
  if (!types.length) return [];
  let ctx;
  try { ctx=doc?.createElement('canvas')?.getContext('2d'); } catch {}
  if (!ctx) return types.map(({id})=>({id,status:'unavailable',reason:'Canvas non disponible. Les chiffres du compilateur restent indicatifs.'}));
  const elements=new Map((ir.spatialElements??[]).map(e=>[e.id,e]));
  const fontCache=new Map();
  const resolveFont=(spec,candidates)=>{
    const key=JSON.stringify([spec.weight,candidates]);
    if (!fontCache.has(key)) fontCache.set(key,chooseFont(ctx,spec,candidates));
    return fontCache.get(key);
  };
  return types.map(textNode=>{
    try {
      const spatial=elements.get(textNode.elementId);
      if (spatial&&ir.canvas) return measureBox(ctx,textNode,spatial,ir.canvas,ir.project?.language,resolveFont);
    } catch {}
    return {id:textNode.id,status:'unavailable',reason:'Mesure impossible. Les chiffres du compilateur restent indicatifs.'};
  });
}

export function typographyMetricIssues(results=[]) {
  return results.flatMap(metric=>{
    if (metric.status==='unavailable') return [];
    const detail=[];
    if (metric.overflow.width>0) detail.push(`largeur +${metric.overflow.width} px`);
    if (metric.overflow.height>0) detail.push(`hauteur +${metric.overflow.height} px`);
    if (metric.overflow.lines>0) detail.push(`${metric.overflow.lines} ligne(s) en trop`);
    if (!detail.length) return [];
    return [{code:'browser-type-overflow',severity:'warning',path:`/typography/${metric.id}`,
      message:`${metric.role??metric.id} : ${detail.join(', ')} avec ${metric.font}${metric.status==='fallback'?' (police de secours)':''}. Agrandir la zone, revoir l’approche ou choisir une police disponible sans réécrire le texte exact.`}];
  });
}
