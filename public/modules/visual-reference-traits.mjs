const enumWeight=[100,200,300,400,500,600,700,800,900,1000];
const WIDTH=['standard','extended','ultra-wide','condensed','ultra-condensed'];
const LIGHT=['soft-directional-studio','daylight','hard-directional','low-key'];
const FRAME=['full','medium','close','object'];
const FX=['film-grain','prism','contact-shadow','foreground-optical-blur','diagonal-light','soft-light','rim-light','spotlight','matte-finish','halftone','bokeh','depth-of-field'];
const MOOD=['joie','liberté','détente','énergie','sérénité','prestige','mystère','tendresse','fierté','élégance','confiance'];
export const TRAITS_PROMPT='Dans structure, ajoute facultativement traits : {typography:{widthClass,weight},lighting:{type},photography:{framing},effects:[{type,intensity}],depth:{foregroundBlur},mood:[string]}. Utilise seulement les indices visibles. widthClass : '+WIDTH.join(', ')+' ; weight 100 à 1000 par 100, estimé et non identifié. lighting.type : '+LIGHT.join(', ')+' ; framing : '+FRAME.join(', ')+' ; effects.type : '+FX.join(', ')+' ; intensity et foregroundBlur entre 0 et 1 ; mood : '+MOOD.join(', ')+'. Omettre ce qui est indéterminable.';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
export function cleanReferenceTraits(raw){
 const t={};
 if(!obj(raw))return t;
 if(WIDTH.includes(raw.typography?.widthClass))t.typography={widthClass:raw.typography.widthClass,...(enumWeight.includes(raw.typography.weight)?{weight:raw.typography.weight}:{})};
 if(LIGHT.includes(raw.lighting?.type))t.lighting={type:raw.lighting.type};
 if(FRAME.includes(raw.photography?.framing))t.photography={framing:raw.photography.framing};
 if(Array.isArray(raw.effects))t.effects=raw.effects.slice(0,12).filter(x=>FX.includes(x?.type)&&typeof x?.intensity==='number'&&Number.isFinite(x.intensity)&&x.intensity>=0&&x.intensity<=1).map(x=>({type:x.type,intensity:x.intensity}));
 if(Number.isFinite(raw.depth?.foregroundBlur)&&raw.depth.foregroundBlur>=0&&raw.depth.foregroundBlur<=1)t.depth={foregroundBlur:raw.depth.foregroundBlur};
 if(Array.isArray(raw.mood))t.mood=[...new Set(raw.mood.slice(0,8).filter(x=>MOOD.includes(x)))];
 return t;
}
