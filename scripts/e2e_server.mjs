import http from 'node:http';
import catalog from '../public/catalog.json' with { type: 'json' };
import worker from '../src/vercel/handler.mjs';
import { LAB_SECTIONS } from '../src/vercel/nvidia.mjs';

// In-memory store simulating Supabase REST & NVIDIA API for local E2E browser testing
const docs = new Map();
const user = { id: '11111111-1111-4111-8111-111111111111', email: 'e2e@5design.test' };

let sourceScanCount=0, detailPass=0;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  if (url.includes('/auth/v1/user')) {
    return new Response(JSON.stringify(user), { status: 200 });
  }
  if (url.includes('/rest/v1/design_catalog')) {
    return new Response(JSON.stringify([{ body: catalog }]), { status: 200 });
  }
  if (url.includes('/rest/v1/v10_entities') || url.includes('/rest/v1/design_user_documents')) {
    const method = init.method || 'GET';
    const u = new URL(url);
    const domain = u.searchParams.get('domain')?.replace('eq.', '') || u.searchParams.get('namespace')?.replace('eq.', '') || 'default';
    if (method === 'POST') {
      const payload = JSON.parse(init.body);
      const docDomain = payload.domain || payload.namespace || domain;
      const key = `${docDomain}:${payload.id}`;
      docs.set(key, payload.body);
      return new Response('[]', { status: 200 });
    }
    if (method === 'DELETE') {
      const id = u.searchParams.get('id')?.replace('eq.', '');
      docs.delete(`${domain}:${id}`);
      return new Response('[]', { status: 200 });
    }
    const items = [];
    for (const [k, v] of docs.entries()) {
      if (k.startsWith(domain + ':')) items.push({ body: v });
    }
    return new Response(JSON.stringify(items), { status: 200 });
  }
  if (url.includes('/rest/v1/rpc/consume_ai_rate_limit')) {
    return new Response('true', { status: 200 });
  }
  if (url.includes('/rest/v1/v10_rate_limits')) {
    return new Response(JSON.stringify([]), { status: 200 });
  }
  if (url.includes('integrate.api.nvidia.com')) {
    const body = JSON.parse(init.body || '{}');
    const isLab = JSON.stringify(body).includes('forensique');
    const isAutofill = JSON.stringify(body).includes('extraction de brief');
    if(body.messages[0]?.content.startsWith('Vérification des petits textes imprimés')){
      const lines=['14 FÉVRIER','Tél. 00 123 '+(++detailPass%2?'47':'48')];
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({lines,uncertainCount:0})}}]}));
    }
    if(body.messages[0]?.content.startsWith('Contrôle de fidélité visuelle')){
      const userText=body.messages[1]?.content[0]?.text??'';
      const correctSheet=/ORIGINAL à GAUCHE et le RENDU à DROITE/.test(userText)&&body.messages[1].content.filter(x=>x.type==='image_url').length===1;
      const findings=correctSheet?[{kind:'absent',detail:'Le minibus de l’original manque dans le rendu.'}]:[];
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({status:'complete',findings})}}]}));
    }
    if (body.messages[0]?.content.includes('Analyse de reconstruction, à partir de CETTE image')){
      const exq=++sourceScanCount===2;
      const scene=exq?'Route et minibus, coureur au centre.':'Personne derrière un panneau avec une manette.';
      const blocks=exq?[
        {id:'van',kind:'object',label:'Minibus à droite',box:{x:.54,y:0,width:.46,height:.90},order:25,text:''},
        {id:'logo',kind:'logo',label:'Logo rouge',box:{x:.04,y:.03,width:.23,height:.07},order:30,text:'EXQ'}
      ]:[{id:'controller',kind:'object',label:'Manette de jeu',box:{x:.4,y:.57,width:.2,height:.2},order:58,text:''}];
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({scene,blocks,relations:[],unknowns:[]})}}]}));
    }
    if (isLab) {
      const sections = Object.fromEntries(LAB_SECTIONS.map((s) => [s, `Analyse E2E pour ${s} — observation vérifiée.`]));
      const structure={version:1,elements:[
        {id:'label',role:'headline',box:{x:.06,y:.06,width:.86,height:.20},order:30,confidence:'high'},
        {id:'hero',role:'subject',box:{x:.22,y:.24,width:.56,height:.55},order:60,confidence:'high'}
      ],occlusions:[
        {front:'hero',back:'label',kind:'hair-edge',box:{x:.3,y:.242,width:.3,height:.015},confidence:'high'}
      ]};
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({...sections,structure}) } }] }), { status: 200 });
    }
    if (JSON.stringify(body).includes('rendu réel')) {
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({findings:[{area:'typography',severity:'warning',detail:'Teste le contraste de l’affiche.',suggestion:'Contraster le texte.'}]})}}]}));
    }
    if (isAutofill) {
      return new Response(JSON.stringify({
        choices: [{
          message: {
            content: JSON.stringify({
              projectName: 'Concert E2E Autofill',
              command: 'concertflyer',
              kind: 'event',
              mode: 'custom',
              emotion: 'energie',
              format: '4:5',
              scene: 'Scène concert avec contre-jour dramatique',
              fields: { 'Événement / produit': 'Night of Praise', 'Lieu': 'Palais du Peuple' },
            }),
          },
        }],
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Réponse E2E Creative Copilot.' } }] }), { status: 200 });
  }
  return new Response('[]', { status: 200 });
};

process.env.CLE_NVIDIA = 'e2e-dummy-key';

const server = http.createServer(async (req, res) => {
  const origin = `http://127.0.0.1:${server.address().port}`;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  }
  if (headers.get('origin')) headers.set('origin', origin);
  if (!headers.get('cookie')?.includes('__Host-5d_access=')) {
    headers.set('cookie', '__Host-5d_access=e2e-test-token');
  }
  const request = new Request(origin + req.url, {
    method: req.method,
    headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
  });
  const response = await worker.fetch(request, {});
  res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
  const buf = Buffer.from(await response.arrayBuffer());
  res.end(buf);
});

server.listen(0, '127.0.0.1', () => {
  console.log(`E2E_URL=http://127.0.0.1:${server.address().port}`);
});
