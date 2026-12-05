import {readFile} from 'node:fs/promises';
import {inspectRegion,reviewRenderedImage,safe} from '../src/vercel/nvidia.mjs';
import {buildDesignIR} from '../public/modules/design-ir.mjs';
import {compileDesignIR} from '../public/modules/design-ir-compiler.mjs';
import {visualReportToDesignIR} from '../public/modules/visual-to-design-ir.mjs';

const run=process.env.DESIGNIR_LIVE_SMOKE==='1'||process.env.VERCEL_ENV==='production'||(process.env.VERCEL_ENV==='preview'&&['feature/visual-analysis-design-ir','fix/v11-nvidia-live-json'].includes(process.env.VERCEL_GIT_COMMIT_REF));
function log(x){console.log('5DESIGN_LIVE_SMOKE '+JSON.stringify(x))}
if(run){
 if(!(process.env.CLE_NVIDIA||process.env.NVIDIA_API_KEY))log({status:'skipped',reason:'provider-not-configured'});
 else{
  const image='data:image/jpeg;base64,'+await readFile(new URL('../test/fixtures/design-ir-live.jpg',import.meta.url),'base64');
  const catalog=JSON.parse(await readFile(new URL('../public/catalog.json',import.meta.url),'utf8'));
  const ir=buildDesignIR(catalog,{command:'weekendflyer',format:'9:16',fields:{'Occasion / titre':'Bon week-end'},paletteMode:'custom',palette:'#EBC009 #442513 #132E40 #F5EFE4'});
  await Promise.all([
   inspectRegion(image,'global',undefined,{sections:['geometry','typography','layers','uncertainty']}).then(r=>{
    const applied=visualReportToDesignIR(ir,{measured:{width:420,height:630},regions:[r]});
    log({kind:'reference',status:r.structure?.elements?.length&&applied.applied&&compileDesignIR(applied.ir).valid?'pass':'partial',sections:Object.keys(r.sections).length,observations:r.structure?.elements?.length??0,applied:applied.applied,attempts:r.attempts});
   }).catch(e=>log({kind:'reference',status:'fail',code:safe(e)})),
   reviewRenderedImage(image,ir).then(r=>log({kind:'render',status:r.status==='complete'?'pass':'partial',findings:r.findings?.length??0})).catch(e=>log({kind:'render',status:'fail',code:safe(e)}))
  ]);
 }
}
