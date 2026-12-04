import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await writeFile('dist/404.html','<!doctype html><html lang="fr"><meta charset="utf-8"><title>5DESIGN — Page introuvable</title><p>Page introuvable. <a href="/">Retour au studio</a></p></html>');


if(process.env.VERCEL_ENV==='production'&&process.env.CLE_NVIDIA){const {analyzeImage,concepts,safe}=await import('../src/vercel/nvidia.mjs');const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';await Promise.all([analyzeImage(image).then(x=>console.log('5DESIGN_VISION_TEST '+JSON.stringify({model:x.model,ok:true}))).catch(e=>console.log('5DESIGN_VISION_TEST '+safe(e))),concepts('Affiche de bon week-end, fond clair, sans lieu ni lien, en français.').then(x=>console.log('5DESIGN_CONCEPT_TEST '+JSON.stringify({model:x.model,count:x.variants.length}))).catch(e=>console.log('5DESIGN_CONCEPT_TEST '+safe(e)))]);}
