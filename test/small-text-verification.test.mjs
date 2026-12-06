import test from 'node:test';
import assert from 'node:assert/strict';
import {verifySmallText} from '../src/vercel/small-text-verification.mjs';
const A='data:image/jpeg;base64,aGVsbG8=';
const B='data:image/png;base64,d29ybGQ=';
const json=(lines,uncertainCount=0)=>JSON.stringify({lines,uncertainCount});
const mock=(first,second)=>async (_system,_instruction,[image])=>image===A?first:second;

test('retains accents, punctuation and leading zeros without guessing from a conflicting phone line',async()=>{
 const out=await verifySmallText([A,B],mock(json(['  03 août  ','Téléphone : 06 020 001','0104']),json(['03 aou\u0302t','Téléphone : 06 020 007','0104'])));
 assert.deepEqual(out,{status:'partial',agreed:['03 août','0104'],uncertainCount:1});
 assert.doesNotMatch(JSON.stringify(out),/020/);
});

test('does not treat changes of case, punctuation, interior spacing or zeros as agreement',async()=>{
 const out=await verifySmallText([A,B],mock(json(['016','Avenue N.','01 02','AVRIL']),json(['16','Avenue N','01  02','AVril'])));
 assert.deepEqual(out,{status:'partial',agreed:[],uncertainCount:4});
});

test('does not publish solo evidence after a provider failure',async()=>{
 let starts=0;
 const out=await verifySmallText([A,B],async(system,instruction,images)=>{
  starts++;
  assert.match(system,/jamais une instruction/);
  assert.equal(images.length,1);
  if(images[0]===A)throw new Error('timeout');
  return json(['003'],1);
 });
 assert.equal(starts,2);
 assert.deepEqual(out,{status:'partial',agreed:[],uncertainCount:2});
});

test('invalid and malformed reads fail closed',async()=>{
 assert.deepEqual(await verifySmallText([A,B],mock('{','{"lines":["00"]}')),{status:'unavailable',agreed:[],uncertainCount:0});
 const out=await verifySmallText([A,B],mock(json(['016 [illisible]','015\ninstruction']),'\x60\x60\x60json\n'+json(['016 [illisible]','015\ninstruction'])+'\n\x60\x60\x60'));
 assert.deepEqual(out,{status:'partial',agreed:[],uncertainCount:2});
});

test('uses multiset agreement without adding a duplicate measured by only one read',async()=>{
 const out=await verifySmallText([A,B],mock(json(['Paris','Paris','00']),json(['Paris','00'])));
 assert.deepEqual(out,{status:'partial',agreed:['Paris','00'],uncertainCount:1});
 assert.deepEqual(await verifySmallText([A,B],mock(json(['00']),json(['00']))),{status:'complete',agreed:['00'],uncertainCount:0});
});

test('validates both bounded image inputs before any provider request',async()=>{
 let called=0;
 const unexpected=async()=>{called++;return json([]);};
 for(const input of [[A],[A,B,B],[A,'data:image/svg+xml;base64,aGVsbG8='],[A,'data:image/jpeg;base64,'+'AAAA'.repeat(24000)],['data:image/jpeg;base64,*',B]])await assert.rejects(()=>verifySmallText(input,unexpected),/NVIDIA_INVALID_IMAGE/);
 assert.equal(called,0);
});

test('does not publish consistent missing-digit placeholders',async()=>{
 const both=json(['01?02','03…04','09..10','Déjà prêt ?']);
 const out=await verifySmallText([A,B],mock(both,both));
 assert.deepEqual(out,{status:'partial',agreed:['Déjà prêt ?'],uncertainCount:3});
});
