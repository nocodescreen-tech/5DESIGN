import {measureImagePixels} from './visual-intelligence.mjs';

export const RENDER_PREVIEW_LIMIT=95000;
export async function prepareRenderReview(file){
 if(!file||file.size<1||file.size>25*1024*1024)throw Error('Choisis une image de 25 Mo maximum.');
 if(file.type&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Formats pris en charge : JPEG, PNG et WebP.');
 let bitmap;
 try {bitmap=await createImageBitmap(file);}catch {throw Error('Cette image ne peut pas être décodée.');}
 try{
  const {width,height}=bitmap;
  if(width<1||height<1||width>32768||height>32768||width*height>80e6)throw Error('Dimensions de l’image non prises en charge.');
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('Impossible de mesurer les pixels.');
  const draw=(longEdge,background)=>{
   const scale=Math.min(1,longEdge/Math.max(width,height));
   canvas.width=Math.max(1,Math.round(width*scale));
   canvas.height=Math.max(1,Math.round(height*scale));
   if(background){ctx.fillStyle='#FFFFFF';ctx.fillRect(0,0,canvas.width,canvas.height);}
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  };
  draw(152,false);
  const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  // The JPEG copy preserves the appearance on white; alpha is retained as an
  // explicit measurement limitation rather than guessed from the preview.
  const transparent=rgba.some((value,index)=>index%4===3&&value<250);
  const palette=transparent?[]:measureImagePixels(rgba,canvas.width,canvas.height).dominantPalette.map(({hex,frequencyPercent})=>({hex,percent:frequencyPercent}));
  for(const edge of [1000,780,585,420]){
   draw(edge,true);
   for(const quality of [.9,.76,.62,.48,.34]){
    const image=canvas.toDataURL('image/jpeg',quality);
    if(image.startsWith('data:image/jpeg;base64,')&&image.length<=RENDER_PREVIEW_LIMIT)return {image,source:{width,height,palette,transparent}};
   }
  }
  throw Error('Impossible de préparer un aperçu suffisamment léger.');
 }finally{bitmap.close();}
}
