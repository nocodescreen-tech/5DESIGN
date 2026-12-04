import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await writeFile('dist/404.html','<!doctype html><html lang="fr"><meta charset="utf-8"><title>5DESIGN — Page introuvable</title><p>Page introuvable. <a href="/">Retour au studio</a></p></html>');




if(process.env.VERCEL_ENV==='production'&&process.env.EXA_API_KEY){try{const {searchReferences}=await import('../src/vercel/research.mjs');const d=await searchReferences('happy weekend flyer Photoshop typography creative poster');console.log('5DESIGN_EXA_TEST '+JSON.stringify({status:d.status,count:d.results.length,results:d.results.map(({title,url})=>({title,url}))}));}catch(e){console.log('5DESIGN_EXA_TEST '+(/^SEARCH_[A-Z0-9_]+$/.test(e.message)?e.message:'SEARCH_REQUEST_FAILED'));}}
