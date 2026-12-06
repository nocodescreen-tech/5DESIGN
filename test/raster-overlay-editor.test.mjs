import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRasterOverlay,paintRasterOverlays} from '../public/modules/raster-overlay-editor.mjs';

test('raster overlays stay within the page and preserve zero opacity',()=>{
 const overlay=normalizeRasterOverlay({kind:'rect',x:98,y:-3,width:70,height:120,color:'bad',opacity:0});
 assert.deepEqual(overlay,{kind:'rect',text:'',color:'#ffffff',x:30,y:0,width:70,height:100,opacity:0,size:5});
});

test('raster overlays only paint the supplied layer rectangles and texts',()=>{
 const calls=[];
 const ctx=new Proxy({},{get:(_,k)=>(...args)=>calls.push([k,...args]),set:(_,k,v)=>(calls.push([k,v]),true)});
 paintRasterOverlays(ctx,800,1000,[{kind:'rect',x:20,y:30,width:40,height:10,opacity:40},{text:'0\nExemple',x:10,y:20,width:40,size:5}]);
 assert.deepEqual(calls.filter(x=>x[0]==='fillRect'),[['fillRect',160,300,320,100]]);
 assert.deepEqual(calls.filter(x=>x[0]==='fillText').map(x=>x[1]),['0','Exemple']);
 assert(calls.some(([name,value])=>name==='globalAlpha'&&value===.4));
});
