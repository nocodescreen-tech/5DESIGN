import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDesignIR} from '../public/modules/design-ir.mjs';
import {inspectRenderEvidence,jpegFrameSize} from '../src/validation/render-review.mjs';
import {parseRenderedReview,reviewRenderedImage,VERIFIED_PRIMARY} from '../src/vercel/nvidia.mjs';
import worker from '../src/vercel/handler.mjs';

const catalog=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
// A real 45 × 80 JPEG test raster, generated from a uniform #EBC009 patch.
const bytes=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCABQAC0DASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAYH/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AuAGTqAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//2Q==','base64');
const image='data:image/jpeg;base64,'+bytes.toString('base64');
const createIR=(format='9:16')=>buildDesignIR(catalog,{command:'weekendflyer',kind:'greeting',format,language:'fr',mode:'custom',paletteMode:'custom',palette:'#EBC009, #132E40, #F5EFE4',fields:{'Occasion / titre':'Bon week-end'}});
const source={width:1080,height:1920,palette:[{hex:'#EBC009',percent:92}],transparent:false};

test('preview dimensions are read from the submitted JPEG raster metadata',()=>{
 assert.deepEqual(jpegFrameSize(bytes),{width:45,height:80});
 assert.equal(jpegFrameSize(bytes.subarray(0,-2)),null);
 const checked=inspectRenderEvidence(image,source,createIR());
 assert.equal(checked.target,'rendered-image');
 assert.equal(checked.measurements.preview.provenance,'server-image-metadata');
 assert.match(checked.measurements.preview.sha256,/^[a-f0-9]{64}$/);
 assert.equal(checked.measurements.source.provenance,'client-pixel-sample');
 assert.equal(checked.measurements.source.paletteComparison.method,'dominant-rgb-sample');
 assert.equal(checked.findings.some(f=>f.area==='dimensions'),false);
});

test('wrong ratio and wrong resolution remain distinct and avoid speculating about absent colors',()=>{
 const checked=inspectRenderEvidence(image,source,createIR('1:1'));
 assert.ok(checked.findings.some(f=>f.provenance==='server-image-metadata'&&f.severity==='error'));
 assert.ok(checked.findings.some(f=>f.provenance==='client-pixel-sample'&&f.area==='dimensions'));
 assert.ok(checked.findings.filter(f=>f.area==='palette').every(f=>f.detail.includes('ne prouve pas')));
});

test('cannot substitute misleading or malformed preview evidence',()=>{
 assert.throws(()=>inspectRenderEvidence('data:image/jpeg;base64,AAAA',source,createIR()),/INVALID_RENDER_IMAGE/);
 assert.throws(()=>inspectRenderEvidence(image,{...source,width:100,height:100},createIR()),/INVALID_RENDER_MEASUREMENTS/);
 assert.throws(()=>inspectRenderEvidence(image,{...source,transparent:true},createIR()),/INVALID_RENDER_MEASUREMENTS/);
 assert.equal(inspectRenderEvidence(image,null,createIR()).measurements.source,null);
});

test('render review parser returns bounded localized observations, never a score',()=>{
 const finding={area:'content',severity:'warning',detail:'Texte du bas illisible.',suggestion:'Augmenter le corps.',region:{x:0,y:0.7,width:0.6,height:0.2}};
 assert.deepEqual(parseRenderedReview(JSON.stringify({score:100,findings:[finding]})),[{...finding,provenance:'visual-ai-estimate'}]);
 assert.throws(()=>parseRenderedReview(JSON.stringify({findings:[{...finding,region:{...finding.region,height:0.6}}]})),/NVIDIA_INVALID_RENDER_REVIEW/);
 assert.throws(()=>parseRenderedReview(JSON.stringify({findings:[{...finding,area:'unsupported'}]})),/NVIDIA_INVALID_RENDER_REVIEW/);
});

test('render review submits resized image and the exact expected title to the vision model',async t=>{
 const mocked=t.mock.method(globalThis,'fetch',async (url,init)=>{
  assert.match(url,/integrate\.api\.nvidia\.com/);
  const payload=JSON.parse(init.body);
  assert.equal(payload.model,VERIFIED_PRIMARY);
  const input=payload.messages[1].content;
  assert.equal(input[1].image_url.url,image);
  assert.ok(JSON.parse(input[0].text).exactText.some(c=>c.text==='Bon week-end'));
  return Response.json({choices:[{message:{content:'{"findings":[]}'}}]});
 });
 assert.equal((await reviewRenderedImage(image,createIR(),{CLE_NVIDIA:'fixture'})).status,'complete');
 assert.equal(mocked.mock.callCount(),1);
});

const root='https://5design.vercel.app';
const make=(id,body,origin=root)=>new Request(root+'/api/ai/review-render',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(id?{Cookie:'__Host-5d_access='+id}:{})},body:JSON.stringify(body)});
test('HTTP route rejects anonymous and cross-origin, keeps measurable evidence if NVIDIA fails',async t=>{
 const before=process.env.CLE_NVIDIA;
 process.env.CLE_NVIDIA='test-only-key';
 t.after(()=>{if(before===undefined)delete process.env.CLE_NVIDIA;else process.env.CLE_NVIDIA=before;});
 let calls=0;
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  const u=String(url);
  if(u.includes('/auth/v1/user')){
   const n=init.headers.get('Authorization').slice(-1);
   return Response.json({id:'11111111-1111-4111-8111-11111111111'+n,email:'test@example.test'});
  }
  if(u.endsWith('/rpc/consume_ai_rate_limit'))return Response.json(true);
  if(u.includes('integrate.api.nvidia.com')){calls++;return new Response('',{status:429});}
  return Response.json([]);
 });
 const body={ir:createIR(),image,source};
 assert.equal((await worker.fetch(make(null,body))).status,401);
 assert.equal((await worker.fetch(make('fixture1',body,'https://example.com'))).status,403);
 assert.equal((await worker.fetch(make('fixture2',{...body,ir:{}}))).status,422);
 assert.equal((await worker.fetch(make('fixture3',{...body,image:'not an image'}))).status,400);
 const accepted=await worker.fetch(make('fixture4',body));
 assert.equal(accepted.status,200);
 const result=await accepted.json();
 assert.equal(result.measurements.preview.height,80);
 assert.deepEqual(result.visual,{status:'unavailable',error:'NVIDIA_HTTP_429'});
 assert.equal(calls,1);
 assert.doesNotMatch(JSON.stringify(result),/data:image|test-only-key/);
});

test('vision JSON parser accepts fenced structured evidence and optional suggestions',()=>{
 const text='Analyse du visuel :\n```json\n{"findings":[{"area":"typography","severity":"warning","detail":"Titre partiellement masqué."}]}\n```';
 const [r]=parseRenderedReview(text);
 assert.equal(r.area,'typography');
 assert.equal(r.suggestion,'');
});
