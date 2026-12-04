import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await writeFile('dist/404.html','<!doctype html><html lang="fr"><meta charset="utf-8"><title>5DESIGN — Page introuvable</title><p>Page introuvable. <a href="/">Retour au studio</a></p></html>');



if(process.env.VERCEL_ENV==='production'&&process.env.CLE_NVIDIA){const {compareImages,reviewBrief,safe}=await import('../src/vercel/nvidia.mjs');const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';await Promise.all([compareImages([image,image]).then(x=>console.log('5DESIGN_COMPARE_TEST '+JSON.stringify({model:x.model,ok:true}))).catch(e=>console.log('5DESIGN_COMPARE_TEST '+safe(e))),reviewBrief('Bon week-end sans lien','Bon week-end. Photo nette, fond clair, titre droit.').then(x=>console.log('5DESIGN_REVIEW_TEST '+JSON.stringify({model:x.model,score:x.score}))).catch(e=>console.log('5DESIGN_REVIEW_TEST '+safe(e)))]);}
