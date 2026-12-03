import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {generate,optionsFor,validate} from '../public/engine.mjs';
const c=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url),'utf8'));const s={command:'sermonflyer',mode:'custom',reference:'CHURCH-002',format:'9:16',language:'fr',quality:'premium',paletteMode:'reference',photo:'auto',support:'main-flyer',research:true,fields:{Événement:'Test'}};
test('Catalog integrity',()=>{assert.equal(c.references.length,41);assert.equal(c.categories.length,20);assert.equal(Object.keys(c.aliases).length,12);assert.equal(new Set(c.references.map(r=>r.id)).size,41)});
test('Reference matching',()=>assert.equal(optionsFor(c,'sermonflyer').refs.length,2));
test('Professional prompt',()=>{const p=generate(c,s);assert.match(p,/CHURCH-002/);assert.match(p,/#092701/);assert.match(p,/Test/);assert.match(p,/no-ai-vibe/)});
test('Palette validation',()=>assert.ok(validate({...s,paletteMode:'custom',palette:'bad'}).length));
