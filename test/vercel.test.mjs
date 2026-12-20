import test from 'node:test';import assert from 'node:assert/strict';import worker from '../src/vercel/handler.mjs';import {assets} from '../src/vercel/assets.mjs';
const root='https://5design.vercel.app';const user={id:'11111111-1111-4111-8111-111111111111',email:'test@example.com'};const cookie='__Host-5d_access=test-access';
test('login page public, anonymous studio redirected, anonymous data forbidden',async()=>{const r=await worker.fetch(new Request(root));assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/login');const l=await worker.fetch(new Request(root+'/login'));assert.equal(l.status,200);assert.match(await l.text(),/type="email"/);assert.equal((await worker.fetch(new Request(root+'/api/projects'))).status,401);assert.match(assets['/app.mjs'][1],/auth\/refresh/);});
test('authentication rejects cross-origin and sets HttpOnly cookies on login',async()=>{const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify({access_token:'test-access',refresh_token:'test-refresh',expires_in:3600}),{status:200});try{const body=JSON.stringify({email:'test@example.com',password:'test-password-123'});const bad=await worker.fetch(new Request(root+'/auth/login',{method:'POST',headers:{Origin:'https://evil.example','Content-Type':'application/json'},body}));assert.equal(bad.status,403);const r=await worker.fetch(new Request(root+'/auth/login',{method:'POST',headers:{Origin:root,'Content-Type':'application/json'},body}));assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/);assert.doesNotMatch(await r.text(),/test-access/);}finally{globalThis.fetch=old}});
test('verified session scopes documents by user and forwards user token',async()=>{const old=globalThis.fetch;const calls=[];globalThis.fetch=async(input,init)=>{calls.push([String(input),init]);return new Response(JSON.stringify(String(input).includes('/auth/v1/user')?user:[]),{status:200});};try{const r=await worker.fetch(new Request(root+'/api/projects/test-1',{method:'PUT',headers:{Cookie:cookie,Origin:root,'Content-Type':'application/json'},body:JSON.stringify({name:'test'})}));assert.equal(r.status,200);assert.match(calls[1][0],/design_user_documents/);assert.equal(JSON.parse(calls[1][1].body).user_id,user.id);assert.equal(calls[1][1].headers.get('Authorization'),'Bearer test-access');}finally{globalThis.fetch=old}});
test('Lab application limits keep the six-request cap and advertise a bounded Retry-After',async()=>{
 const old=globalThis.fetch;
 let allowDistributed=true,distributedCalls=0;
 globalThis.fetch=async input=>{
  if(String(input).includes('/auth/v1/user'))return Response.json(user);
  if(String(input).includes('consume_ai_rate_limit')){distributedCalls++;return Response.json(allowDistributed);}
  throw Error('Unexpected provider call');
 };
 try{
  const send=()=>worker.fetch(new Request(root+'/api/ai/lab',{method:'POST',headers:{Cookie:cookie,Origin:root,'Content-Type':'application/json'},body:'{}'}));
  allowDistributed=false;
  const distributed=await send();
  assert.equal(distributed.status,429);assert.equal(distributed.headers.get('Retry-After'),'60');
  assert.equal((await distributed.json()).code,'APP_AI_RATE_LIMIT');
  allowDistributed=true;
  for(let n=1;n<6;n++)assert.equal((await send()).status,400);
  const memory=await send();
  assert.equal(memory.status,429);
  const seconds=Number(memory.headers.get('Retry-After'));
  assert(seconds>=1&&seconds<=60);
  assert.deepEqual(await memory.json(),{error:'Limite temporaire de requêtes IA',code:'APP_AI_RATE_LIMIT',retryAfterSeconds:seconds});
  assert.equal(distributedCalls,6,'The rejected seventh request must not consume the distributed quota');
 }finally{globalThis.fetch=old;}
});
