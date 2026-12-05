import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {textLayout} from '../public/modules/design-text-layout.mjs';
import {buildDesignIR,deriveDesignIR} from '../public/modules/design-ir.mjs';
import {compileDesignIR,inspectDesignIR} from '../public/modules/design-ir-compiler.mjs';

const catalog=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
const sample=text=>buildDesignIR(catalog,{command:'weekendflyer',kind:'greeting',format:'9:16',language:'fr',fields:{'Occasion / titre':text}});
test('explicit hiatus inserts display breaks, preserving both sides and hard breaks',()=>{
 const source='Bon week-end\r\nÀ bientôt';
 const layout=textLayout(source,[4]);
 assert.equal(layout.error,undefined);
 assert.deepEqual(layout.lines,['Bon ','week-end','À bientôt']);
 assert.deepEqual(textLayout('Bon\nweek-end').lines,['Bon','week-end']);
});
test('disallows ambiguous offsets and cuts into Unicode graphemes',()=>{
 const text='A👨‍👩‍👦é\u0301 Z';
 for(const offsets of [[0],[text.length],[3],[2],[text.indexOf('é')+1],[1,1],[text.indexOf('Z'),1]]) assert.ok(textLayout(text,offsets).error);
 assert.ok(textLayout('Bon\r\nweek-end',[4]).error);
 assert.ok(textLayout('Bon   week-end',[4,5]).error);
 assert.deepEqual(textLayout(text,[1,text.indexOf('é')]).lines,['A','👨‍👩‍👦','é\u0301 Z']);
});
test('DesignIR compiles the same source copy and a separate fixed SVG/Photoshop layout',()=>{
 const ir=sample('Bon <week&end>');
 const title=ir.typography[0];
 title.lines=2; title.lineBreaks=[4];
 const result=compileDesignIR(deriveDesignIR(ir),{expectedContent:ir.content});
 assert.equal(result.valid,true,JSON.stringify(result.issues));
 const {command,photoshop,svg,json}=result.outputs;
 assert.match(command,/Retours de composition obligatoires, sans modifier le texte source/);
 assert.match(command,/ligne 1 "Bon " ; ligne 2 "<week&end>"/);
 assert.match(photoshop,/ligne 1 "Bon " ; ligne 2 "<week&end>"/);
 assert.equal((svg.match(/<tspan /g)||[]).length,2);
 assert.match(svg,/&lt;week&amp;end&gt;/);
 const written=JSON.parse(json);
 assert.equal(written.typography[0].text,'Bon <week&end>');
 assert.equal(written.content[0].text,'Bon <week&end>');
 assert.deepEqual(written.typography[0].lineBreaks,[4]);
});
test('the estimate uses the actual longest line, does not silently balance the fixed lines',()=>{
 const ir=sample('Bon week-end à toutes et tous');
 ir.typography[0].lines=2;
 const automatic=deriveDesignIR(ir).typography[0].pixelSize;
 ir.typography[0].lineBreaks=[4];
 const forced=deriveDesignIR(ir).typography[0].pixelSize;
 assert.ok(forced<automatic,`expected fixed long second line to fit smaller: ${forced} < ${automatic}`);
});
test('invalid display lineage or altered exact text cannot compile',()=>{
 const ir=sample('Bon week-end');
 const t=ir.typography[0];
 t.lines=3; t.lineBreaks=[4];
 assert.ok(inspectDesignIR(ir).some(issue=>issue.code==='type-line-layout'));
 t.lines=2; t.lineBreaks=[4,4];
 assert.ok(inspectDesignIR(ir).some(issue=>issue.code==='type-line-layout'));
 t.lineBreaks=[4]; t.text='Super week-end';
 assert.ok(inspectDesignIR(ir).some(issue=>issue.code==='exact-text'));
});

test('expert textarea only adds display newlines and handles CRLF and surrogate pairs',async()=>{
 const {displayLineBreakOffsets}=await import('../public/modules/design-ir-inspector.mjs');
 assert.deepEqual(displayLineBreakOffsets('Bon week-end','Bon \nweek-end'),{lineBreaks:[4],lines:2});
 assert.deepEqual(displayLineBreakOffsets('Bon week-end','Bon week-end'),{lineBreaks:[],lines:1});
 assert.ok(displayLineBreakOffsets('Bon week-end','Bon\nweek-end').error);
 assert.ok(displayLineBreakOffsets('Bon week-end','Bonne \nweek-end').error);
 assert.deepEqual(displayLineBreakOffsets('Été\r\nÀ 😊 demain','Été\nÀ 😊 \ndemain'),{lineBreaks:[10],lines:3});
});
