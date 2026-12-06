import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDesignIR} from '../public/modules/design-ir.mjs';
import {compileDesignIR} from '../public/modules/design-ir-compiler.mjs';
import {makeOriginalDesignIR,assertOriginalMatch,originalFingerprint} from '../public/modules/original-artwork.mjs';
const catalog=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
const base=buildDesignIR(catalog,{format:'9:16',command:'weekendflyer',fields:{'Occasion / titre':'Bon week-end'}});
const source={fileName:'446551(1).jpg',mimeType:'image/jpeg',byteLength:93166,width:736,height:914,sha256:'85ff89f2a3dee800666b2cbeaa0d5108157cd3e0b56dff5d246cc5ff6f14fd5e'};
const report={id:'rep_mxb3xgbf',measured:{width:736,height:914,sourceSha256:source.sha256,paletteSample:[{hex:'#0EBBEA',sampleShare:15.5},{hex:'#FCFDFD',sampleShare:4.5}]}};
test('exact artwork uses native canvas, unmodified asset and no retyped content',()=>{
 const ir=makeOriginalDesignIR(base,report,source);
 const r=compileDesignIR(ir);
 assert.ok(r.valid,JSON.stringify(r.issues));
 assert.deepEqual([ir.canvas.width,ir.canvas.height,ir.canvas.ratio],[736,914,'368:457']);
 assert.deepEqual(ir.spatialElements[0].boundingBox,{x:0,y:0,width:1,height:1});
 assert.equal(ir.sourceArtwork.match,'sha256');
 assert.equal(ir.content.length,0);
 assert.equal(base.content[0].text,'Bon week-end');
 assert.match(r.outputs.brief,/Garder tous les pixels, textes, logos/);
 assert.doesNotMatch(r.outputs.brief,/Bon week-end|9:16/);
 ir.spatialElements[0].rotation=1;
 assert.ok(compileDesignIR(ir).issues.some(x=>x.code==='original-layer'));
});
test('legacy reports require matching dimensions; fingerprint rejects same-size substitutions',()=>{
 assert.throws(()=>makeOriginalDesignIR(base,report,{...source,sha256:'0'.repeat(64)}),/ne correspond pas/);
 assert.throws(()=>assertOriginalMatch(report,{...source,width:700}),/dimensions du rapport/);
 assert.equal(makeOriginalDesignIR(base,{...report,measured:{width:736,height:914}},source).sourceArtwork.match,'dimensions-only');
});
test('fingerprinting reads the original bytes, not a re-encoded data URL',async()=>{
 assert.equal(await originalFingerprint(new Blob(['abc'])),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
