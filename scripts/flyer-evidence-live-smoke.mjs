import {readFile} from 'node:fs/promises';
import {readFlyerEvidence,safe} from '../src/vercel/nvidia.mjs';
import {verifySmallText} from '../src/vercel/small-text-verification.mjs';
import {compareReferenceRender} from '../src/vercel/reference-render-compare.mjs';

const trigger=process.env.DESIGNIR_EVIDENCE_LIVE==='1'||
 process.env.VERCEL_GIT_COMMIT_REF==='feat/live-editing-completion'||
 (process.env.VERCEL_ENV==='production'&&/complete live editing/i.test(process.env.VERCEL_GIT_COMMIT_MESSAGE??''));
const log=event=>console.log('5DESIGN_EVIDENCE_SMOKE '+JSON.stringify(event));
const image=async name=>'data:image/jpeg;base64,'+await readFile(new URL('../test/fixtures/'+name+'.jpg',import.meta.url),'base64');

if(trigger){
 if(!(process.env.CLE_NVIDIA||process.env.NVIDIA_API_KEY))log({status:'skipped',reason:'provider-not-configured'});
 else{
  try{
   const [color,contrast,sheet]=await Promise.all([image('evidence-text-color'),image('evidence-text-contrast'),image('evidence-pair')]);
   const ocr=await verifySmallText([color,contrast],readFlyerEvidence);
   const matched=['TEST TYPO 5DESIGN','CODE 0284'].filter(line=>ocr.agreed.includes(line)).length;
   log({kind:'ocr',status:matched===2?'pass':ocr.status,matched,uncertain:ocr.uncertainCount});
   const compare=await compareReferenceRender({original:color,render:contrast,brief:'L’original affiche un rectangle orange, le rendu ne l’affiche plus. Comparer les deux flyers.',sourceSize:{width:600,height:720},renderSize:{width:600,height:900}},
    (system,instruction)=>readFlyerEvidence(system,instruction+'\nPlanche unique : original à gauche, rendu à droite.',[sheet]));
   const detectsAbsence=compare.findings.some(x=>x.kind==='absent'&&/rectangle|orange|carré/i.test(x.detail));
   log({kind:'compare',status:detectsAbsence&&!compare.measurements.sameRatio?'pass':compare.status,findings:compare.findings.length,detectsAbsence,sameRatio:compare.measurements.sameRatio});
  }catch(error){log({status:'fail',code:safe(error)});}
 }
}
