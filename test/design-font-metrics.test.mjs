import test from 'node:test';
import assert from 'node:assert/strict';
import {measureDesignTypography,typographyMetricIssues,wrapMeasuredLines} from '../public/modules/design-font-metrics.mjs';

const ir=(changes={}, widths={})=>({
 canvas:{width:1000,height:1000},project:{language:'fr'},
 spatialElements:[{id:'headline',width:.2,height:.08,...widths}],
 typography:[{id:'type-headline',elementId:'headline',role:'headline',text:'Bon week-end',
  fontCandidates:['Police chargée'],fontSize:50,pixelSize:50,weight:900,family:'grotesk',
  kerning:'optical',widthClass:'standard',tracking:0,leading:1,lines:1,...changes}]
});
function canvasDocument(loaded=['Police chargée']) {
 const ctx={
  font:'',fontStretch:'normal',letterSpacing:'0px',fontKerning:'auto',
  measureText(text){
   const size=Number(this.font.match(/ (\d+)px /)?.[1]??10);
   const family=this.font.match(/"([^"]+)"/)?.[1];
   const em=loaded.includes(family)?.52:this.font.endsWith('monospace')?.7:this.font.endsWith('serif')&&!this.font.endsWith('sans-serif')?.46:.6;
   const glyphs=Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)).length;
   const width=size*em*glyphs;
   return {width,actualBoundingBoxLeft:0,actualBoundingBoxRight:width,actualBoundingBoxAscent:text?size*.7:0,actualBoundingBoxDescent:text?size*.2:0};
  }
 };
 return {createElement(name){assert.equal(name,'canvas');return {getContext(mode){assert.equal(mode,'2d');return ctx;}};}};
}

test('uses a detected family in Canvas and does not mutate canonical IR',()=>{
 const input=ir({fontCandidates:['Fantôme','Police chargée'],text:'Bon\nweek-end',lines:2},{height:.12});
 const snapshot=structuredClone(input);
 const [m]=measureDesignTypography(input,{document:canvasDocument()});
 assert.equal(m.status,'measured');
 assert.equal(m.font,'Police chargée');
 assert.deepEqual(m.lines.map(line=>line.text),['Bon','week-end']);
 assert.equal(m.used.width,208);
 assert.equal(m.used.height,95);
 assert.equal(m.overflow.width,8);
 assert.equal(m.overflow.height,0);
 assert.match(typographyMetricIssues([m])[0].message,/largeur \+8 px/);
 assert.deepEqual(input,snapshot);
});

test('font detection does not trust nonexistent families and reports fallback separately',()=>{
 const [m]=measureDesignTypography(ir({fontCandidates:['Inconnue','x"; bogus()'],family:'serif'}),{document:canvasDocument()});
 assert.equal(m.status,'fallback');
 assert.equal(m.font,'serif');
 assert.equal(m.overflow.lines,1);
 assert.equal(m.overflow.height,15);
 assert.match(typographyMetricIssues([m])[0].message,/police de secours/);
});

test('accounts for tracking between graphemes without adding a trailing gap',()=>{
 const [m]=measureDesignTypography(ir({text:'i\u0301íî',tracking:.1,lines:1}),{document:canvasDocument()});
 assert.equal(m.lines.length,1);
 assert.equal(m.lines[0].width,88);
});

test('explicit paragraph breaks and nonbreaking spaces are retained without forced hyphenation',()=>{
 const l=wrapMeasuredLines('Bon\u00a0week-end vite\n\nSans hâte',11,x=>({width:x.length}));
 assert.deepEqual(l,['Bon\u00a0week-end','vite','','Sans hâte']);
});

test('the Node/offline path keeps compiler estimates and makes no measured claim',()=>{
 const [m]=measureDesignTypography(ir(),{document:null});
 assert.equal(m.status,'unavailable');
 assert.match(m.reason,/indicatifs/);
 assert.deepEqual(typographyMetricIssues([m]),[]);
});

test('a prescribed title line does not acquire an extra automatic wrap',()=>{
 const input=ir({text:'Bon week-end fidèle',lineBreaks:[4],lines:2});
 const [m]=measureDesignTypography(input,{document:canvasDocument()});
 assert.deepEqual(m.lines.map(line=>line.text),['Bon ','week-end fidèle']);
 assert.ok(m.overflow.width>0);
 assert.equal(m.overflow.lines,0);
 assert.equal(input.typography[0].text,'Bon week-end fidèle');
});
