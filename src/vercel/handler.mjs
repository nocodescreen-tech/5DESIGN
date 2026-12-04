import {models,discover,generateAI,safe,analyzeImage,concepts,compareImages,reviewBrief,creativeChat,creativeStream,validateChat,inspectRegion,compressContext} from './nvidia.mjs';
import {searchReferences} from './research.mjs';
import { assets } from './assets.mjs';
import { DB_ORIGIN,PUBLIC_KEY,authRoute,currentUser,token,hasSession } from './auth.mjs';
function dbClient(access){
 return async (table,params,method='GET',body)=>{
  const url=new URL('/rest/v1/'+table,DB_ORIGIN);
  for(const [name,value] of Object.entries(params))url.searchParams.set(name,value);
  const h=new Headers({apikey:PUBLIC_KEY,Accept:'application/json',Authorization:'Bearer '+access});
  if(body!==undefined)h.set('Content-Type','application/json');
  if(method==='POST')h.set('Prefer','resolution=merge-duplicates,return=minimal');
  if(method==='DELETE')h.set('Prefer','return=minimal');
  let response;
  try{response=await fetch(url,{method,headers:h,redirect:'manual',body:body===undefined?undefined:JSON.stringify(body)});}catch{throw Error('SUPABASE_FETCH_FAILED')}
  if(!response.ok)throw Error('SUPABASE_HTTP_'+response.status);
  return method==='GET'?await response.json():[];
 };
}
function safeDbFailure(error){
 const m=String(error?.message||'').match(/SUPABASE_HTTP_[1-5][0-9]{2}|SUPABASE_FETCH_FAILED|SUPABASE_CATALOG_MISSING/);
 return m?m[0]:'SUPABASE_QUERY_FAILED';
}
const aiLimits=new Map();
function allowAI(id,path){const now=Date.now();for(const [k,v] of aiLimits)if(v.until<=now)aiLimits.delete(k);const k=id+':'+path,v=aiLimits.get(k)||{n:0,until:now+60000};if(v.n>=(path.endsWith('/lab')?6:path.endsWith('/compress')?3:path.endsWith('/chat')?8:path.endsWith('/generate')?3:1)||aiLimits.size>5000)return false;v.n++;aiLimits.set(k,v);return true}
const ns=new Set(['projects','references','favorites']);
const headers={'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8',...extra}});
async function boundedBody(req,max=128*1024){const reader=req.body?.getReader();if(!reader)throw Error('JSON requis');let length=0;const decoder=new TextDecoder();let text='';while(true){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();throw Error('Requête trop grande');}text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
export default { async fetch(req,env){
 const u=new URL(req.url),p=u.pathname;
 if(p.startsWith('/auth/'))return authRoute(req);
 const staticRoutes=['/style.css','/app.mjs','/engine.mjs','/login.css','/login.mjs','/login'];
 if(p==='/health'&&req.method==='GET')return json({ok:true,service:'5design',auth:'supabase',storage:'postgresql'});
 if((p==='/'||p==='/index.html')&&!hasSession(req))return new Response(null,{status:303,headers:{...headers,Location:'/login'}});
 if(staticRoutes.includes(p)||p==='/'||p==='/index.html'){
  if(!['GET','HEAD'].includes(req.method))return json({error:'Méthode non autorisée'},405);
  const a=assets[p==='/login'?'/login.html':p==='/'?'/index.html':p];return a?new Response(req.method==='HEAD'?null:a[1],{headers:{...headers,'Content-Type':a[0]}}):json({error:'Fichier absent'},404);
 }
 const user=await currentUser(req);
 if(!user)return json({error:'Session expirée'},401);
 if(p.startsWith('/api/ai/')){
  if(req.method!=='POST')return json({error:'Méthode non autorisée'},405);
  if(req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==u.origin)return json({error:'Origine interdite'},403);
  if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON requis'},415);
  let body;try{body=await boundedBody(req,p==='/api/ai/compare'?300*1024:128*1024)}catch{return json({error:'JSON invalide'},400)}
  const allowed=String(process.env.NVIDIA_ALLOWED_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(allowed.length&&!allowed.includes(String(user.email||'').toLowerCase()))return json({error:'Accès IA non autorisé'},403);
  // Limit calls per warm instance; the provider quota remains the global limit.
  if(!allowAI(user.id,p))return json({error:'Limite temporaire de requêtes IA'},429);
  try{
   if(p==='/api/ai/models')return json({models:await models()});
   if(p==='/api/ai/benchmark')return json(await discover());
   if(p==='/api/ai/generate'){if(typeof body?.brief!=='string'||body.brief.trim().length<10||body.brief.length>10000)return json({error:'Brief invalide (10 à 10000 caractères)'},400);return json(await generateAI(body.brief,undefined,body.mode))}
   if(p==='/api/ai/vision')return json(await analyzeImage(body?.image));
   if(p==='/api/ai/concepts'){if(typeof body?.brief!=='string'||body.brief.length<10||body.brief.length>10000)return json({error:'Brief invalide'},400);return json(await concepts(body.brief,undefined,body.mode))}
   if(p==='/api/ai/compare')return json(await compareImages(body?.images));
   if(p==='/api/ai/review'){if(typeof body?.original!=='string'||typeof body?.command!=='string'||body.original.length>12000||body.command.length>24000)return json({error:'Brief invalide'},400);return json(await reviewBrief(body.original,body.command))}
   if(p==='/api/ai/research')return json(await searchReferences(body?.query));
   if(p==='/api/ai/lab')return json(await inspectRegion(body?.image,body?.zone));
   if(p==='/api/ai/compress')return json(await compressContext(body?.messages,body?.previous));
   if(p==='/api/ai/chat'){
    validateChat(body);
    let refs=[],researchStatus='not_requested';
    if(body.research===true){try{const q=String(body.query||body.messages.at(-1).content).slice(0,240);const result=await searchReferences(q);refs=result.results;researchStatus=result.status}catch{researchStatus='failed'}}
    if(body.stream===true){const stream=await creativeStream(body,refs,undefined,req.signal);return new Response(stream,{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8','X-Research-Status':researchStatus,'X-Accel-Buffering':'no'}})}
    return json({...await creativeChat(body,refs),researchStatus});
   }
   return json({error:'Route inconnue'},404);
  }catch(e){return json({error:/^SEARCH_[A-Z0-9_]+$/.test(e.message)?e.message:safe(e)},503)}
 }
 const db=dbClient(token(req));
 try{
 if(p==='/api/preferences'){
 const filter={user_id:'eq.'+user.id,namespace:'eq.projects',id:'eq.__creative_preferences'};
 if(req.method==='GET'){const rows=await db('design_user_documents',{...filter,select:'body',limit:'1'});return json(rows[0]?.body?.preferences||{})}
 if(req.method!=='PUT')return json({error:'Méthode non autorisée'},405);
 if(req.headers.get('origin')!==u.origin||req.headers.get('sec-fetch-site')==='cross-site')return json({error:'Origine interdite'},403);
 const body=await boundedBody(req,8192);if(typeof body?.notes!=='string'||body.notes.length>2000||!['fast','balanced','expert'].includes(body.mode))return json({error:'Préférences invalides'},400);
 const preferences={notes:body.notes.trim(),mode:body.mode};await db('design_user_documents',{on_conflict:'user_id,namespace,id'},'POST',{user_id:user.id,namespace:'projects',id:'__creative_preferences',body:{id:'__creative_preferences',preferences},updated_at:new Date().toISOString()});return json(preferences);
 }
 if(p==='/catalog.json'&&req.method==='GET'){const r=await db('design_catalog',{select:'body',version:'eq.4.1',limit:'1'});return r.length?json(r[0].body):json({error:'Catalogue absent'},503)}
 if(p.startsWith('/api/')){
 const parts=p.split('/'),n=parts[2],id=parts[3];if(!ns.has(n)||parts.length>4)return json({error:'Route inconnue'},404);
 if(req.method==='GET'&&!id){const rows=[];for(let offset=0;;offset+=500){const r=await db('design_user_documents',{select:'body',user_id:'eq.'+user.id,namespace:'eq.'+n,order:'updated_at.desc,id.asc',limit:'500',offset:String(offset)});rows.push(...r);if(r.length<500)break;}return json(rows.map(x=>x.body).filter(x=>x.id!=='__creative_preferences'))}
 if(id==='__creative_preferences'||!id||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||['__proto__','constructor','prototype'].includes(id))return json({error:'Identifiant invalide'},400);
 if(!['PUT','DELETE'].includes(req.method))return json({error:'Méthode non autorisée'},405);
 if(req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==u.origin)return json({error:'Origine interdite'},403);
 if(req.method==='DELETE'){await db('design_user_documents',{user_id:'eq.'+user.id,namespace:'eq.'+n,id:'eq.'+id},'DELETE');return json({ok:true})}
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON requis'},415);
 let body;try{body=await boundedBody(req)}catch{return json({error:'JSON invalide ou trop volumineux'},400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Objet requis'},400);
 if(n==='references'&&(!body.name||!body.cmd||!body.style||!Array.isArray(body.palette)||!body.palette.every(x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x))||(body.image!=null&&(typeof body.image!=='string'||body.image.length>80000||!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(body.image)))))return json({error:'Fiche invalide'},400);
 const row={...body,id,updatedAt:new Date().toISOString()};await db('design_user_documents',{on_conflict:'user_id,namespace,id'},'POST',{user_id:user.id,namespace:n,id,body:row,updated_at:row.updatedAt});return json(row);
 }
 if(!['GET','HEAD'].includes(req.method))return json({error:'Méthode non autorisée'},405);
 const a=assets[p==='/'?'/index.html':p];return a?new Response(req.method==='HEAD'?null:a[1],{headers:{...headers,'Content-Type':a[0]}}):json({error:'Fichier absent'},404);
 }catch(e){console.warn(safeDbFailure(e));return json({error:'Erreur serveur ou base de données'},503)}
 }};
