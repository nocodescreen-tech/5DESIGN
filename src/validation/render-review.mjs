import { createHash } from 'node:crypto';
import { validateDataImage } from './validators.mjs';

const SOF=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);

// Parse dimensions from the JPEG frame header of the exact image sent to
// the visual evaluator. Never infer original-file resolution from the preview.
export function jpegFrameSize(raw){
 if(raw[0]!==0xff||raw[1]!==0xd8||raw.at(-2)!==0xff||raw.at(-1)!==0xd9)return null;
 let at=2, frame=null;
 while(at+3<raw.length){
  if(raw[at++]!==0xff)return null;
  while(raw[at]===0xff)at++;
  const marker=raw[at++];
  if(marker===0xd9||marker===0x00||marker===0xd8)return null;
  if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  if(at+2>raw.length)return null;
  const length=raw.readUInt16BE(at);
  if(length<2||at+length>=raw.length)return null;
  if(SOF.has(marker)){
   if(length<8||frame)return null;
   const height=raw.readUInt16BE(at+3),width=raw.readUInt16BE(at+5);
   const components=raw[at+7];
   if(!width||!height||components<1||components>4||length!==8+3*components)return null;
   frame={width,height};
  }
  if(marker===0xda)return frame;
  at+=length;
 }
 return null;
}

const hex=/^#[0-9A-F]{6}$/i;
const dimension=x=>Number.isInteger(x)&&x>0&&x<=32768;

function sourceMetadata(source,preview){
 if(source==null)return null;
 if(!source||!dimension(source.width)||!dimension(source.height)||source.width*source.height>80e6||source.width<preview.width||source.height<preview.height||typeof source.transparent!=='boolean'||!Array.isArray(source.palette)||source.palette.length>6)throw Error('INVALID_RENDER_MEASUREMENTS');
 const expectedPreviewHeight=source.height*preview.width/source.width, expectedPreviewWidth=source.width*preview.height/source.height;
 if(Math.min(Math.abs(preview.height-expectedPreviewHeight),Math.abs(preview.width-expectedPreviewWidth))>1.1)throw Error('INVALID_RENDER_MEASUREMENTS');
 const palette=source.palette.map(color=>{
  if(!color||typeof color.hex!=='string'||!hex.test(color.hex)||!Number.isFinite(color.percent)||color.percent<0||color.percent>100)throw Error('INVALID_RENDER_MEASUREMENTS');
  return {hex:color.hex.toUpperCase(),percent:color.percent};
 });
 if(palette.reduce((sum,x)=>sum+x.percent,0)>100.5||source.transparent&&palette.length)throw Error('INVALID_RENDER_MEASUREMENTS');
 return {width:source.width,height:source.height,palette,transparent:source.transparent,provenance:'client-pixel-sample'};
}
function closeAspect(a,b){
 // A one-pixel rounding tolerance on the shorter side of the observed raster.
 return Math.min(Math.abs(a.width-a.height*b.width/b.height),Math.abs(a.height-a.width*b.height/b.width))<=1;
}
const rgb=color=>[1,3,5].map(i=>Number.parseInt(color.slice(i,i+2),16));
const colorDistance=(a,b)=>Math.hypot(...rgb(a).map((value,i)=>value-rgb(b)[i]));

export function inspectRenderEvidence(image,rawSource,ir){
 const checked=validateDataImage(image);
 if(!checked.ok||checked.format!=='jpeg')throw Error('INVALID_RENDER_IMAGE');
 const raw=Buffer.from(image.slice(image.indexOf(',')+1),'base64');
 const preview=jpegFrameSize(raw);
 if(!preview||preview.width>1000||preview.height>1000)throw Error('INVALID_RENDER_IMAGE');
 const source=sourceMetadata(rawSource,preview);
 const {width,height,ratio}=ir.canvas, expected={width,height,ratio};
 const findings=[];
 if(!closeAspect(preview,expected))findings.push({area:'dimensions',severity:'error',detail:'Le ratio mesuré sur l’aperçu est incompatible avec le format '+ratio+'.',suggestion:'Exporter à nouveau au format prévu, sans étirement.',provenance:'server-image-metadata'});
 if(source&&(source.width!==width||source.height!==height))findings.push({area:'dimensions',severity:'warning',detail:'Le fichier décodé par le navigateur mesure '+source.width+' × '+source.height+' px ; la cible est '+width+' × '+height+' px.',suggestion:'Vérifier la résolution d’export ; un ratio correct ne garantit pas les dimensions exactes.',provenance:'client-pixel-sample'});
 if(source?.transparent)findings.push({area:'palette',severity:'observation',detail:'Des pixels transparents sont présents dans l’échantillon. L’aperçu visuel est aplati sur blanc.',suggestion:'Contrôler également le rendu sur le support final.',provenance:'client-pixel-sample'});
 if(source?.palette.length){
  // This is a coarse sample, not a pixel-level brand/print compliance test.
  const delta=65;
  const colors=ir.palette.map(planned=>{
   const match=source.palette.find(observed=>colorDistance(observed.hex,planned.hex)<=delta);
   return {hex:planned.hex,role:planned.role,nearSample:match?.hex??null};
  });
  const absent=colors.filter(planned=>['background','primary'].includes(planned.role)&&!planned.nearSample);
  if(absent.length)findings.push({area:'palette',severity:ir.constraints.strictPalette?'warning':'observation',detail:'Les tons '+absent.map(x=>x.hex).join(', ')+' ne sont pas proches des couleurs dominantes échantillonnées. Cela ne prouve pas leur absence.',suggestion:'Vérifier la palette sur les zones concernées et à la résolution originale.',provenance:'client-pixel-sample'});
  source.paletteComparison={method:'dominant-rgb-sample',maxRgbDistance:delta,colors};
 }
 return {target:'rendered-image',measurements:{preview:{...preview,sha256:createHash('sha256').update(raw).digest('hex'),provenance:'server-image-metadata'},source,expected},findings};
}
