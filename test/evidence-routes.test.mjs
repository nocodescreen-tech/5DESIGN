import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('the deployed Vercel rewrite exposes visual evidence endpoints',()=>{
 const {rewrites}=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url)));
 const api=rewrites.find(x=>x.destination==='/api/studio?__studio_path=api/ai/:action');
 assert.ok(api);
 for(const action of ['source-artwork','verify-small-text','compare-flyer'])assert.match(api.source,new RegExp('(?:\\(|\\|)'+action+'(?:\\||\\))'));
});
