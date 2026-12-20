import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestLabWithCooldown} from '../public/modules/lab-cooldown.mjs';
const limit={status:429,code:'APP_AI_RATE_LIMIT',retryAfterSeconds:6};
test('retries the same zone once after the server cooldown',async()=>{
 const budget={remaining:2}, events=[];let calls=0;
 const result=await requestLabWithCooldown(async()=>{if(!calls++)throw limit;return {zone:'global'}},
  {budget,onWait:n=>events.push(n),sleep:async ms=>events.push(ms)});
 assert.deepEqual(result,{zone:'global'});assert.equal(calls,2);assert.equal(budget.remaining,1);assert.deepEqual(events,[6,6250]);
});
test('does not retry provider, IP or invalid cooldowns',async()=>{
 for(const err of [{status:503,code:'NVIDIA_HTTP_429'},{status:429},{...limit,retryAfterSeconds:120}]){
  let calls=0;const budget={remaining:2};
  await assert.rejects(requestLabWithCooldown(async()=>{calls++;throw err},{budget}),e=>e===err);
  assert.equal(calls,1);assert.equal(budget.remaining,2);
 }
});
test('stops if the image changed, the shared budget is spent, or the second attempt fails',async()=>{
 let calls=0,active=true;const request=async()=>{calls++;throw limit};
 await assert.rejects(requestLabWithCooldown(request,{budget:{remaining:2},active:()=>active,sleep:async()=>{active=false}}),e=>e===limit);
 assert.equal(calls,1);
 const budget={remaining:1};await assert.rejects(requestLabWithCooldown(request,{budget,sleep:async()=>{}}),e=>e===limit);
 assert.equal(calls,3);assert.equal(budget.remaining,0);
 await assert.rejects(requestLabWithCooldown(request,{budget}),e=>e===limit);assert.equal(calls,4);
});
