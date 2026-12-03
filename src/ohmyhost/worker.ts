import { assets } from './assets';
type Env={SUPABASE_SECRET_KEY?:string;STUDIO_PASSWORD?:string};
const DB_ORIGIN='https://ksumlksawyenzmnydxbs.supabase.co';
type DbRow={body:Record<string,unknown>};
function dbClient(key:string){
 return async (table:'design_catalog'|'design_documents',params:Record<string,string>,method='GET',body?:unknown):Promise<DbRow[]>=>{
  const url=new URL('/rest/v1/'+table,DB_ORIGIN);
  for(const [name,value] of Object.entries(params))url.searchParams.set(name,value);
  const h=new Headers({apikey:key,Accept:'application/json'});
  if(key.startsWith('eyJ'))h.set('Authorization','Bearer '+key);
  if(body!==undefined)h.set('Content-Type','application/json');
  if(method==='POST')h.set('Prefer','resolution=merge-duplicates,return=minimal');
  if(method==='DELETE')h.set('Prefer','return=minimal');
  let response:Response;
  try{response=await fetch(url,{method,headers:h,redirect:'manual',body:body===undefined?undefined:JSON.stringify(body)});}catch{throw Error('SUPABASE_FETCH_FAILED')}
  if(!response.ok)throw Error('SUPABASE_HTTP_'+response.status);
  return method==='GET'?await response.json():[];
 };
}
function safeDbFailure(error:unknown):string{
 const m=String((error as {message?:unknown})?.message||'').match(/SUPABASE_HTTP_[1-5][0-9]{2}|SUPABASE_FETCH_FAILED|SUPABASE_CATALOG_MISSING/);
 return m?m[0]:'SUPABASE_QUERY_FAILED';
}
const ns=new Set(['projects','references','favorites']);
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(data:unknown,status=200,extra:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8',...extra}});
async function eq(a:string,b:string){const e=new TextEncoder();const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',e.encode(a)),crypto.subtle.digest('SHA-256',e.encode(b))]);let z=0;const u=new Uint8Array(x),v=new Uint8Array(y);for(let i=0;i<u.length;i++)z|=u[i]^v[i];return z===0;}
async function boundedBody(req:Request){const reader=req.body?.getReader();if(!reader)throw Error('JSON requis');let length=0;const decoder=new TextDecoder();let text='';while(true){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>128*1024){await reader.cancel();throw Error('Requête trop grande');}text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
export default { async fetch(req:Request,env:Env){
 const u=new URL(req.url),p=u.pathname;
 if(typeof env.STUDIO_PASSWORD!=='string'||!env.STUDIO_PASSWORD.trim())return json({ok:false,code:'STUDIO_PASSWORD_MISSING'},503);
 if(env.STUDIO_PASSWORD.length<12)return json({ok:false,code:'STUDIO_PASSWORD_TOO_SHORT',minimumLength:12},503);
 if(typeof env.SUPABASE_SECRET_KEY!=='string'||!env.SUPABASE_SECRET_KEY.trim())return json({ok:false,code:'SUPABASE_KEY_MISSING'},503);
 const key=env.SUPABASE_SECRET_KEY.trim();
 if(!key.startsWith('sb_secret_')&&!key.startsWith('eyJ'))return json({ok:false,code:'SUPABASE_KEY_INVALID'},503);
 const db=dbClient(key);
 if(p==='/health'&&req.method==='GET'){try{const r=await db('design_catalog',{select:'version',version:'eq.4.1',limit:'1'});if(r.length!==1)throw Error('SUPABASE_CATALOG_MISSING');return json({ok:true,storage:'postgresql',provider:'supabase'});}catch(e){const code=safeDbFailure(e);console.warn(code);return json({ok:false,code},503)}}
 const auth=req.headers.get('authorization')||'';let credentials='';try{if(auth.startsWith('Basic '))credentials=new TextDecoder().decode(Uint8Array.from(atob(auth.slice(6)),c=>c.charCodeAt(0)))}catch{}
 if(!await eq(credentials,'studio:'+env.STUDIO_PASSWORD))return json({error:'Authentification requise'},401,{'WWW-Authenticate':'Basic realm="5DESIGN"'});
 try{
 if(p==='/catalog.json'&&req.method==='GET'){const r=await db('design_catalog',{select:'body',version:'eq.4.1',limit:'1'});return r.length?json(r[0].body):json({error:'Catalogue absent'},503)}
 if(p.startsWith('/api/')){
 const parts=p.split('/'),n=parts[2],id=parts[3];if(!ns.has(n)||parts.length>4)return json({error:'Route inconnue'},404);
 if(req.method==='GET'&&!id){const rows:DbRow[]=[];for(let offset=0;;offset+=500){const r=await db('design_documents',{select:'body',namespace:'eq.'+n,order:'updated_at.desc,id.asc',limit:'500',offset:String(offset)});rows.push(...r);if(r.length<500)break;}return json(rows.map(x=>x.body))}
 if(!id||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||['__proto__','constructor','prototype'].includes(id))return json({error:'Identifiant invalide'},400);
 if(!['PUT','DELETE'].includes(req.method))return json({error:'Méthode non autorisée'},405);
 if(req.headers.get('sec-fetch-site')==='cross-site'||(req.headers.get('origin')&&req.headers.get('origin')!==u.origin))return json({error:'Origine interdite'},403);
 if(req.method==='DELETE'){await db('design_documents',{namespace:'eq.'+n,id:'eq.'+id},'DELETE');return json({ok:true})}
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON requis'},415);
 let body;try{body=await boundedBody(req)}catch{return json({error:'JSON invalide ou trop volumineux'},400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Objet requis'},400);
 if(n==='references'&&(!body.name||!body.cmd||!body.style||!Array.isArray(body.palette)||!body.palette.every((x:unknown)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x))||(body.image!=null&&(typeof body.image!=='string'||body.image.length>80000||!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(body.image)))))return json({error:'Fiche invalide'},400);
 const row={...body,id,updatedAt:new Date().toISOString()};await db('design_documents',{on_conflict:'namespace,id'},'POST',{namespace:n,id,body:row,updated_at:row.updatedAt});return json(row);
 }
 if(!['GET','HEAD'].includes(req.method))return json({error:'Méthode non autorisée'},405);
 const a=assets[p==='/'?'/index.html':p];return a?new Response(req.method==='HEAD'?null:a[1],{headers:{...headers,'Content-Type':a[0]}}):json({error:'Fichier absent'},404);
 }catch(e){console.warn(safeDbFailure(e));return json({error:'Erreur serveur ou base de données'},503)}
 }};
