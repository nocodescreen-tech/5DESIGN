import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await writeFile('dist/404.html','<!doctype html><html lang="fr"><meta charset="utf-8"><title>5DESIGN — Page introuvable</title><p>Page introuvable. <a href="/">Retour au studio</a></p></html>');





if(process.env.VERCEL_ENV==='production'&&process.env.CLE_NVIDIA){try{const {creativeStream,safe}=await import('../src/vercel/nvidia.mjs');const stream=await creativeStream({context:'Affiche Bon week-end, fond clair, aucun lien',messages:[{role:'user',content:'Propose une composition originale en deux phrases.'}],mode:'fast'});const records=(await new Response(stream).text()).trim().split('\n').map(JSON.parse);console.log('5DESIGN_COPILOT_TEST '+JSON.stringify({model:records[0]?.model,chunks:records.filter(x=>x.type==='delta').length,done:records.some(x=>x.type==='done')}));}catch(e){console.log('5DESIGN_COPILOT_TEST '+(/^NVIDIA_[A-Z0-9_]+$/.test(e.message)?e.message:'NVIDIA_ERROR'));}}
