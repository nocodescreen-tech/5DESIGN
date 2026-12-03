import { neon, neonConfig } from '@neondatabase/serverless';
import { assets } from './assets';
type Env={NEON_DATABASE_URL?:string;STUDIO_PASSWORD?:string};
// Retain Neon's documented default endpoint. Only send credentials to the selected database host.
neonConfig.fetchFunction = async (input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.protocol!=='https:'||!['ep-calm-breeze-bes69bkx-pooler.c-9.us-east-2.aws.neon.tech','api.c-9.us-east-2.aws.neon.tech'].includes(url.hostname)||url.pathname!=='/sql')throw Error('NEON_ENDPOINT_NOT_ALLOWED');
 const h=new Headers(init?.headers);
 h.set('Content-Type','application/json');
 let response:Response;
 try{response=await fetch(input,{...init,headers:h,redirect:'manual'});}catch{throw Error('NEON_FETCH_FAILED')}
 if(!response.ok&&response.status!==400)throw Error('NEON_HTTP_'+response.status);
 return response;
};
function safeDbFailure(error:unknown):string{
 const e=error as {code?:unknown;message?:unknown};
 const code=String(e?.code||'');
 if(code==='28P01'||code==='28000')return 'NEON_AUTH_FAILED';
 if(code==='3D000')return 'NEON_DATABASE_NOT_FOUND';
 if(code==='42501')return 'NEON_PERMISSION_DENIED';
 if(code==='42P01')return 'NEON_SCHEMA_MISSING';
 if(/^[0-9A-Z]{5}$/.test(code))return 'NEON_SQLSTATE_'+code;
 const message=String(e?.message||'');
 const marker=message.match(/NEON_HTTP_[1-5][0-9]{2}|NEON_ENDPOINT_NOT_ALLOWED|NEON_FETCH_FAILED/);
 return marker?marker[0]:'NEON_QUERY_FAILED';
}
const ns=new Set(['projects','references','favorites']);
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(data:unknown,status=200,extra:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8',...extra}});
async function eq(a:string,b:string){const e=new TextEncoder();const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',e.encode(a)),crypto.subtle.digest('SHA-256',e.encode(b))]);let z=0;const u=new Uint8Array(x),v=new Uint8Array(y);for(let i=0;i<u.length;i++)z|=u[i]^v[i];return z===0;}
async function boundedBody(req:Request){const reader=req.body?.getReader();if(!reader)throw Error('JSON requis');let length=0;const decoder=new TextDecoder();let text='';while(true){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>128*1024){await reader.cancel();throw Error('Requête trop grande');}text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
export default { async fetch(req:Request,env:Env){
 const u=new URL(req.url),p=u.pathname;
 if(!env.NEON_DATABASE_URL||!env.STUDIO_PASSWORD||env.STUDIO_PASSWORD.length<16)return json({error:'Configuration privée requise'},503);
 let sql:ReturnType<typeof neon>;
 try{
 const value=env.NEON_DATABASE_URL.trim();
 const url=new URL(value);
 if(!['postgresql:','postgres:'].includes(url.protocol)||url.hostname!=='ep-calm-breeze-bes69bkx-pooler.c-9.us-east-2.aws.neon.tech'||url.pathname!=='/fivedesign'||!url.username||!url.password)throw Error('invalid');
 sql=neon(value);
 }catch{return json({ok:false,code:'NEON_URL_INVALID'},503)}
 if(p==='/health'&&req.method==='GET'){try{await sql.query('SELECT 1',[]);return json({ok:true,storage:'postgresql'});}catch(e){const code=safeDbFailure(e);console.warn(code);return json({ok:false,code},503)}}
 const auth=req.headers.get('authorization')||'';let credentials='';try{if(auth.startsWith('Basic '))credentials=new TextDecoder().decode(Uint8Array.from(atob(auth.slice(6)),c=>c.charCodeAt(0)))}catch{}
 if(!await eq(credentials,'studio:'+env.STUDIO_PASSWORD))return json({error:'Authentification requise'},401,{'WWW-Authenticate':'Basic realm="5DESIGN"'});
 try{
 if(p==='/catalog.json'&&req.method==='GET'){const r=await sql.query('SELECT body FROM design_catalog WHERE version=$1',['4.1']);return r.length?json(r[0].body):json({error:'Catalogue absent'},503)}
 if(p.startsWith('/api/')){
 const parts=p.split('/'),n=parts[2],id=parts[3];if(!ns.has(n)||parts.length>4)return json({error:'Route inconnue'},404);
 if(req.method==='GET'&&!id){const r=await sql.query('SELECT body FROM design_documents WHERE namespace=$1 ORDER BY updated_at DESC',[n]);return json(r.map(x=>x.body))}
 if(!id||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||['__proto__','constructor','prototype'].includes(id))return json({error:'Identifiant invalide'},400);
 if(!['PUT','DELETE'].includes(req.method))return json({error:'Méthode non autorisée'},405);
 if(req.headers.get('sec-fetch-site')==='cross-site'||(req.headers.get('origin')&&req.headers.get('origin')!==u.origin))return json({error:'Origine interdite'},403);
 if(req.method==='DELETE'){await sql.query('DELETE FROM design_documents WHERE namespace=$1 AND id=$2',[n,id]);return json({ok:true})}
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON requis'},415);
 let body;try{body=await boundedBody(req)}catch{return json({error:'JSON invalide ou trop volumineux'},400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Objet requis'},400);
 if(n==='references'&&(!body.name||!body.cmd||!body.style||!Array.isArray(body.palette)||!body.palette.every((x:unknown)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x))||(body.image!=null&&(typeof body.image!=='string'||body.image.length>80000||!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(body.image)))))return json({error:'Fiche invalide'},400);
 const row={...body,id,updatedAt:new Date().toISOString()};await sql.query('INSERT INTO design_documents(namespace,id,body) VALUES($1,$2,$3::jsonb) ON CONFLICT(namespace,id) DO UPDATE SET body=EXCLUDED.body,updated_at=now()',[n,id,JSON.stringify(row)]);return json(row);
 }
 if(!['GET','HEAD'].includes(req.method))return json({error:'Méthode non autorisée'},405);
 const a=assets[p==='/'?'/index.html':p];return a?new Response(req.method==='HEAD'?null:a[1],{headers:{...headers,'Content-Type':a[0]}}):json({error:'Fichier absent'},404);
 }catch{return json({error:'Erreur serveur ou base de données'},503)}
 }};
