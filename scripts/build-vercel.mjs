import {mkdir,writeFile} from 'node:fs/promises';
import {syncAssets} from './sync-assets.mjs';
await syncAssets();
await mkdir('dist',{recursive:true});
await writeFile('dist/404.html','<!doctype html><html lang="fr"><meta charset="utf-8"><title>5DESIGN — Page introuvable</title><p>Page introuvable. <a href="/">Retour au studio</a></p></html>');






if(process.env.VERCEL_ENV==='production'&&process.env.CLE_NVIDIA){const {inspectRegion,compressContext,safe}=await import('../src/vercel/nvidia.mjs');const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';await Promise.all([inspectRegion(image,'global').then(x=>console.log('5DESIGN_LAB_TEST '+JSON.stringify({sections:Object.keys(x.sections).length,model:x.model}))).catch(e=>console.log('5DESIGN_LAB_TEST '+safe(e))),compressContext([{role:'user',content:'Titre exact : Bon week-end. Pas de lien.'},{role:'assistant',content:'Proposition : fond clair, titre droit.'}]).then(x=>console.log('5DESIGN_COMPRESSION_TEST '+JSON.stringify({length:x.summary.length,model:x.model}))).catch(e=>console.log('5DESIGN_COMPRESSION_TEST '+safe(e)))]);}
