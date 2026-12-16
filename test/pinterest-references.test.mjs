import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pinterestRead} from '../src/vercel/pinterest.mjs';
const url=new URL('https://example.test/api/pinterest/references');
const defaults={user:{id:'owner'},url,method:'GET',env:{PINTEREST_OWNER_USER_ID:'owner',PINTEREST_ACCESS_TOKEN:'fake-fixture-token'}};
const run=overrides=>pinterestRead({...defaults,...overrides});
test('fails closed before outbound requests',async()=>{
  const fail=()=>{throw Error('should not call Pinterest')};
  assert.equal((await run({user:null,fetcher:fail})).status,401);
  assert.equal((await run({user:{id:'someone'},fetcher:fail})).status,403);
  assert.equal((await run({env:{},fetcher:fail})).status,403);
  assert.equal((await run({env:{PINTEREST_OWNER_USER_ID:'owner'},fetcher:fail})).status,503);
  assert.equal((await run({method:'POST',fetcher:fail})).status,405);
  assert.equal((await run({site:'cross-site',fetcher:fail})).status,403);
  assert.equal((await run({url:new URL('?board=../../../elsewhere',url),fetcher:fail})).status,400);
  assert.equal((await run({allowedRate:async()=>false,fetcher:fail})).status,429);
});
test('lists only validated Pinterest pins and strips tracking data',async()=>{
  let called;
  const result=await run({url:new URL('?board=123&cursor=pageA',url),fetcher:async(target,opt)=>{
    called={target,opt};return Response.json({items:[{id:'234',title:'Référence',link:'https://unrelated.invalid/',media:{images:{'236x':{url:'https://i.pinimg.com/ab/cd.jpeg?secret=private'}}}},{id:3}],bookmark:'pageB'});
  }});
  assert.equal(called.target.href,'https://api.pinterest.com/v5/boards/123/pins?page_size=20&bookmark=pageA');
  assert.equal(called.opt.headers.Authorization,'Bearer fake-fixture-token');
  assert.equal(called.opt.redirect,'error');
  assert.deepEqual(result,{status:200,body:{items:[{id:'234',title:'Référence',href:'https://www.pinterest.com/pin/234/',thumbnail:'https://i.pinimg.com/ab/cd.jpeg'}],cursor:'pageB'}});
});
test('sanitizes upstream errors and limits; does not leak response bodies',async()=>{
  for(const [up,want] of [[401,502],[403,502],[429,429],[500,502]]){
    const result=await run({fetcher:async()=>new Response('fixture-secret',{status:up})});
    assert.equal(result.status,want);assert.doesNotMatch(JSON.stringify(result),/fixture-secret/);
  }
});
