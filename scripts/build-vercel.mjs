import {copyFile,mkdir,writeFile} from 'node:fs/promises';
import {syncAssets} from './sync-assets.mjs';
await syncAssets();
await mkdir('dist',{recursive:true});
await copyFile('public/privacy.html','dist/privacy.html');
await writeFile('dist/404.html','<!doctype html><html lang="fr"><meta charset="utf-8"><title>5DESIGN — Page introuvable</title><p>Page introuvable. <a href="/">Retour au studio</a></p></html>');

await import('./design-ir-live-smoke.mjs');

await import('./flyer-evidence-live-smoke.mjs');
