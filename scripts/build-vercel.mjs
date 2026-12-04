import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await writeFile('dist/404.html','<!doctype html><html lang="fr"><meta charset="utf-8"><title>5DESIGN — Page introuvable</title><p>Page introuvable. <a href="/">Retour au studio</a></p></html>');

// Production deployment diagnostic: only model IDs, timings and safe status codes are logged. No credentials or response content.
if(process.env.VERCEL_ENV==='production'&&process.env.CLE_NVIDIA){try{const {benchmark}=await import('../src/vercel/nvidia.mjs');const d=await benchmark();console.log('5DESIGN_NVIDIA_CATALOG '+JSON.stringify(d.models));console.log('5DESIGN_NVIDIA_BENCHMARK '+JSON.stringify({results:d.results,primary:d.primary,fallback:d.fallback}));}catch(e){console.log('5DESIGN_NVIDIA_DIAGNOSTIC '+(/^NVIDIA_[A-Z0-9_]+$/.test(e.message)?e.message:'NVIDIA_ERROR'));}}
