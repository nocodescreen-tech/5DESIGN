import {dimensions} from './design-ir-schema.mjs';
import {makeExactCanvas} from './design-ir.mjs';
export const originalTypes=['image/jpeg','image/png','image/webp'];
export const maxOriginalBytes=25*1024*1024;
const full={x:0,y:0,width:1,height:1};
export async function originalFingerprint(file){
 const bytes=await file.arrayBuffer();
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export function assertOriginalMatch(report,source){
 if(!originalTypes.includes(source.mimeType)||!Number.isInteger(source.byteLength)||source.byteLength<1||source.byteLength>maxOriginalBytes)throw Error('Choisis un original JPEG, PNG ou WebP de 25 Mo maximum.');
 if(!makeExactCanvas(source.width,source.height))throw Error('Dimensions de l’original non prises en charge.');
 if(source.width!==report?.measured?.width||source.height!==report?.measured?.height)throw Error('Ce fichier n’a pas les dimensions du rapport. Sélectionne l’original analysé.');
 if(report.measured.sourceSha256&&report.measured.sourceSha256!==source.sha256)throw Error('Ce fichier ne correspond pas à l’original analysé, même si ses dimensions sont identiques.');
 return Boolean(report.measured.sourceSha256);
}
export function makeOriginalDesignIR(base,report,source){
 const fingerprintVerified=assertOriginalMatch(report,source);
 const ir=structuredClone(base),canvas=makeExactCanvas(source.width,source.height);
 const raster='original-flyer';
 ir.project.name=source.fileName.slice(0,300);
 ir.canvas=canvas;
 ir.sourceArtwork={fileName:source.fileName.slice(0,240),mimeType:source.mimeType,byteLength:source.byteLength,sha256:source.sha256,elementId:raster,match:fingerprintVerified?'sha256':'dimensions-only'};
 ir.intent={kind:'editorial',emotion:[]};
 ir.artDirection={style:'original-flyer',classification:'graphic-editorial',tone:'auto',notes:'Image originale conservée en un seul calque. Aucun retrait, ajout ou ajustement des éléments imprimés.'};
 ir.referencePolicy={id:report.id,mode:'authorized-reproduction',authorizationConfirmed:true,sourceSize:{width:source.width,height:source.height},dimensions:Object.fromEntries(dimensions.map(k=>[k,1]))};
 ir.composition={strategy:'centered',grid:{columns:1,rows:1,gutter:0},focalPoint:{x:.5,y:.5},readingOrder:[]};
 ir.spatialElements=[{id:raster,type:'photo',role:'subject',...full,anchor:'top-left',rotation:0,zIndex:0,alignment:'stretch',boundingBox:full,safeArea:true,margins:0,visibleArea:1,overlapRules:[]}];
 ir.layerGraph=[{id:raster,type:'subject',elementId:raster,zIndex:0,opacity:1,blend:'normal',dependsOn:[],maskIds:[],effectIds:[],group:'subject',occludes:[]}];
 for(const key of ['content','typography','contentMapping','masks','occlusion','opticalEffects','materials'])ir[key]=[];
 ir.photography={...ir.photography,mode:'preserve',wardrobe:'',accessories:[]};
 const palette=(report.measured.paletteSample??[]).filter(x=>/^#[0-9a-f]{6}$/i.test(x?.hex)&&Number.isFinite(x.sampleShare)&&x.sampleShare>0).slice(0,10);
 if(palette.length>=2){const sum=palette.reduce((n,x)=>n+x.sampleShare,0);ir.palette=palette.map((x,i)=>({hex:x.hex,role:i?'primary':'background',weight:x.sampleShare/sum}));}
 ir.depth=ir.depth.map(x=>({...x,blur:0,shadow:0}));
 ir.graphicLanguage={shapes:[],motif:'none'};
 ir.visualStorytelling={focus:raster,mood:[],movement:'still'};
 ir.negativeSpace={reserve:0,zones:[]};
 ir.constraints={preserveExactText:true,allowInventedDetails:false,allowCommercialCTA:false,strictPalette:false,conflicts:[]};
 ir.qualityRules={...ir.qualityRules,maxRepairs:0};
 ir.provenance=[{path:'/canvas',source:'reference-measured',detail:'Dimensions de l’image décodée, sans normalisation du format.'},{path:'/sourceArtwork',source:'user',detail:'Octets d’origine conservés dans le navigateur et exportables séparément.'}];
 ir.uncertainty=fingerprintVerified?[]:[{path:'/sourceArtwork/match',level:'medium',reason:'Rapport antérieur sans empreinte. Dimensions vérifiées, identité du fichier à confirmer visuellement.'}];
 return ir;
}
