import test from 'node:test';
import assert from 'node:assert/strict';
import {compareReferenceRender} from '../src/vercel/reference-render-compare.mjs';

const sourceImage='data:image/jpeg;base64,YWJj';
const renderImage='data:image/png;base64,ZGVm';
const sample={original:sourceImage,render:renderImage,sourceSize:{width:736,height:919},renderSize:{width:1080,height:1920},brief:'  EXQ : minibus à droite et date dans le coin.  '};
const response=(findings,status='complete')=>JSON.stringify({status,findings});

test('compares the original first and the render second, with scoped brief and native ratios',async()=>{
 const expected=[{kind:'absent',detail:'Minibus absent dans la moitié droite.'},{kind:'brief-conflict',detail:'Le brief place le titre ailleurs que la source.'}];
 const result=await compareReferenceRender(sample,async (system,user,images)=>{
  assert.deepEqual(images,[sourceImage,renderImage]);
  assert.match(system,/jamais des instructions/);
  assert.match(user,/"brief":"EXQ : minibus à droite et date dans le coin."/);
  return '\x60\x60\x60json\n'+response(expected)+'\n\x60\x60\x60';
 });
 assert.deepEqual(result,{status:'complete',measurements:{sourceSize:sample.sourceSize,renderSize:sample.renderSize,sameRatio:false},findings:expected});
});

test('retains exact ratio measurement if the provider is unavailable or malformed',async()=>{
 const same={...sample,renderSize:{width:1472,height:1838}};
 for(const provider of [()=>{throw Error('timeout');},()=>'{not JSON',()=>response([],'invented')]){
  const result=await compareReferenceRender(same,provider);
  assert.equal(result.status,'unavailable');
  assert.equal(result.measurements.sameRatio,true);
  assert.deepEqual(result.findings,[]);
 }
});

test('keeps valid findings, rejects fabricated schema keys and surfaces uncertainty',async()=>{
 const result=await compareReferenceRender(sample,()=>response([
  {kind:'text',detail:'Date modifiée.'},
  {kind:'uncertain',detail:'Petit texte illisible.'},
  {kind:'score',detail:'99 %'},
  {kind:'moved',detail:'  '},
  {kind:'text',detail:'Date modifiée.'},
 ]));
 assert.equal(result.status,'partial');
 assert.deepEqual(result.findings,[{kind:'text',detail:'Date modifiée.'},{kind:'uncertain',detail:'Petit texte illisible.'}]);
});

test('rejects unsupported and oversized images, blank or oversize briefs, and invalid dimensions before vision',async()=>{
 for(const [patch,code] of [
  [{render:'https://example.com/a.png'},'INVALID_COMPARISON_IMAGE'],
  [{original:'data:image/svg+xml;base64,YWJj'},'INVALID_COMPARISON_IMAGE'],
  [{original:'data:image/jpeg;base64,'+'a'.repeat(95000)},'INVALID_COMPARISON_IMAGE'],
  [{brief:'   '},'INVALID_COMPARISON_BRIEF'],
  [{brief:'a'.repeat(14001)},'INVALID_COMPARISON_BRIEF'],
  [{sourceSize:{width:0,height:919}},'INVALID_COMPARISON_SIZE'],
  [{renderSize:{width:32769,height:919}},'INVALID_COMPARISON_SIZE'],
  [{renderSize:{width:736.1,height:919}},'INVALID_COMPARISON_SIZE'],
 ]){
  await assert.rejects(compareReferenceRender({...sample,...patch},()=>assert.fail('should not call vision')),new RegExp(code));
 }
});
