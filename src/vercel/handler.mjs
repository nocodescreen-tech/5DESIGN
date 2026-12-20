import {pinterestRead} from './pinterest.mjs';
import {verifySmallText} from './small-text-verification.mjs';
import {compareReferenceRender} from './reference-render-compare.mjs';
import {inspectRenderEvidence} from '../validation/render-review.mjs';
import { compileDesignIR } from '../../public/modules/design-ir-compiler.mjs';
import { createHash } from 'node:crypto';
import {models,discover,generateAI,safe,analyzeImage,concepts,compareImages,reviewBrief,reviewDesignIR,reviewRenderedImage,creativeChat,creativeStream,validateChat,validateImage,readFlyerEvidence,inspectSourceArtwork,inspectRegion,compressContext,extractBriefFromMessage} from './nvidia.mjs';
import {searchReferences} from './research.mjs';
import { assets } from './assets.mjs';
import { authRoute,currentUser,token,hasSession } from './auth.mjs';
import { createDbClient, safeDbFailure, listDomainEntities, upsertDomainEntity, deleteDomainEntity, uploadTemplateBinary, downloadTemplateBinary, deleteTemplateBinary, checkDistributedRateLimit } from '../repositories/supabase.mjs';
import { isValidId, validateReferencePayload, validateDataImage, validateBinaryImage, containsBase64Image } from '../validation/validators.mjs';
import { retrieveRelevantKnowledge } from '../../public/modules/knowledge-base.mjs';
import { executeOrchestration } from '../services/orchestrator.mjs';
import { extractClientInfo, checkIpRateLimit, hasSuspiciousPath, logSecurityEvent } from '../security/audit.mjs';

const dbClient = createDbClient;
const V10_DOMAINS = new Set(['collections', 'visual_reports', 'visual_dna', 'knowledge', 'conversations', 'context_summaries', 'brands', 'campaigns', 'quality_reviews', 'research_sessions', 'creative_preferences']);
const aiLimits=new Map();
function allowAI(id,path,cap){
 const now=Date.now();
 for(const [k,v] of aiLimits)if(v.until<=now)aiLimits.delete(k);
 const k=id+':'+path,v=aiLimits.get(k)||{n:0,until:now+60000};
 if(v.n>=cap||aiLimits.size>5000)return {allowed:false,seconds:Math.max(1,Math.ceil((v.until-now)/1000))};
 v.n++;aiLimits.set(k,v);return {allowed:true};
}
const aiLimited=(error,seconds)=>json({error,code:'APP_AI_RATE_LIMIT',retryAfterSeconds:seconds},429,{'Retry-After':String(seconds)});
const ns=new Set(['projects','references','favorites']);
const headers={'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Strict-Transport-Security':'max-age=63072000; includeSubDomains; preload','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()','X-Permitted-Cross-Domain-Policies':'none','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin'};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8',...extra}});
async function boundedBody(req,max=128*1024){const reader=req.body?.getReader();if(!reader)throw Error('JSON requis');let length=0;const decoder=new TextDecoder();let text='';while(true){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();throw Error('Requête trop grande');}text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
export default { async fetch(req,env){
 const u=new URL(req.url),p=u.pathname;
 const client=extractClientInfo(req);
 if(hasSuspiciousPath(p)||hasSuspiciousPath(req.url)){logSecurityEvent('PATH_TRAVERSAL_BLOCK',req,{status:400});return json({error:'Chemin invalide'},400);}
 if(p.startsWith('/auth/'))return authRoute(req);
 const publicStaticRoutes=new Set(['/style.css','/app.mjs','/engine.mjs','/login.css','/login.mjs','/login']);
 if(p==='/health'&&req.method==='GET')return json({ok:true,service:'5design',version:'10.0.0-alpha',designIR:'1.0.0',auth:'supabase',storage:'postgresql'});
 if((p==='/'||p==='/index.html')&&!hasSession(req))return new Response(null,{status:303,headers:{...headers,Location:'/login'}});
 if(publicStaticRoutes.has(p)||p==='/'||p==='/index.html'||p.startsWith('/modules/')||p.startsWith('/styles/')){
  if(!['GET','HEAD'].includes(req.method))return json({error:'Méthode non autorisée'},405);
  const a=assets[p==='/login'?'/login.html':p==='/'?'/index.html':p];return a?new Response(req.method==='HEAD'?null:a[1],{headers:{...headers,'Content-Type':a[0]}}):json({error:'Fichier absent'},404);
 }
 if(p.startsWith('/api/')){
  const ipLimit=checkIpRateLimit(client.ip,'api',120,60000);
  if(!ipLimit.allowed){logSecurityEvent('RATE_LIMIT_IP',req,{status:429});return json({error:'Trop de requêtes depuis cette adresse IP.'},429);}
 }
 const user=await currentUser(req);
 if(!user){logSecurityEvent('UNAUTHORIZED_ACCESS',req,{status:401});return json({error:'Session expirée'},401);}
 if(p==='/pinterest'||p==='/api/pinterest/references'){
  if(p==='/pinterest'){
   if(process.env.PINTEREST_OWNER_USER_ID!==user.id)return json({error:'Cette intégration est réservée au propriétaire de 5Design.'},403);
   if(!['GET','HEAD'].includes(req.method))return json({error:'Méthode non autorisée'},405);
   const page=assets['/pinterest.html'];
   const csp=headers['Content-Security-Policy'].replace("img-src 'self' data: blob:", "img-src 'self' https://i.pinimg.com");
   return page?new Response(req.method==='HEAD'?null:page[1],{headers:{...headers,'Content-Security-Policy':csp,'Content-Type':page[0]}}):json({error:'Fichier absent'},404);
  }
  const result=await pinterestRead({user,url:u,method:req.method,site:req.headers.get('sec-fetch-site'),allowedRate:async()=>{
   if(!checkIpRateLimit(client.ip,'pinterest',20,60000).allowed)return false;
   const lim=await checkDistributedRateLimit(dbClient(token(req)),user.id,p,15);
   return lim.allowed;
  }});
  return json(result.body,result.status);
 }
 if(p.startsWith('/api/ai/')){
  if(req.method!=='POST')return json({error:'Méthode non autorisée'},405);
  if(req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==u.origin){logSecurityEvent('CSRF_BLOCK',req,{userId:user.id,status:403});return json({error:'Origine interdite'},403);}
  if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON requis'},415);
  let body;try{body=await boundedBody(req,p==='/api/ai/review-render'?384*1024:p==='/api/ai/compare-flyer'?360*1024:p==='/api/ai/verify-small-text'?200*1024:p==='/api/ai/compare'?300*1024:128*1024)}catch{return json({error:'JSON invalide'},400)}
  const allowed=String(process.env.NVIDIA_ALLOWED_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(allowed.length&&!allowed.includes(String(user.email||'').toLowerCase()))return json({error:'Accès IA non autorisé'},403);
  const perMin=p.endsWith('/lab')?6:p.endsWith('/compress')?3:p.endsWith('/chat')?8:p.endsWith('/generate')?3:2;
  const memoryCap=['/lab','/compress','/chat','/generate','/source-artwork','/verify-small-text','/compare-flyer'].some(s=>p.endsWith(s))?perMin:1;
  const memoryLimit=allowAI(user.id,p,memoryCap);
  if(!memoryLimit.allowed){logSecurityEvent('RATE_LIMIT_AI',req,{userId:user.id,status:429,reason:'memory'});return aiLimited('Limite temporaire de requêtes IA',memoryLimit.seconds);}
  try{
   const distLimit=await checkDistributedRateLimit(dbClient(token(req)),user.id,p,perMin).catch(()=>({allowed:true}));
   if(!distLimit.allowed)return aiLimited('Limite distribuée de requêtes IA atteinte',60);
   if(p==='/api/ai/models')return json({models:await models()});
   if(p==='/api/ai/benchmark')return json(await discover());
   if(p==='/api/ai/generate'){if(typeof body?.brief!=='string'||body.brief.trim().length<10||body.brief.length>10000)return json({error:'Brief invalide (10 à 10000 caractères)'},400);return json(await generateAI(body.brief,undefined,body.mode))}
   if(p==='/api/ai/vision')return json(await analyzeImage(body?.image));
   if(p==='/api/ai/concepts'){if(typeof body?.brief!=='string'||body.brief.length<10||body.brief.length>10000)return json({error:'Brief invalide'},400);return json(await concepts(body.brief,undefined,body.mode))}
   if(p==='/api/ai/compare')return json(await compareImages(body?.images));
   if(p==='/api/ai/review-design'){const result=compileDesignIR(body?.ir);if(!result.valid)return json({error:'DesignIR invalide',issues:result.issues},422);const ir=body.ir;return json(await reviewDesignIR({intent:ir.intent,content:ir.content,notes:ir.artDirection.notes,canvas:ir.canvas,command:result.outputs.command}));}
   if(p==='/api/ai/review-render'){
    const ir=body?.ir,compiled=compileDesignIR(ir);
    if(!compiled.valid)return json({error:'DesignIR invalide',issues:compiled.issues},422);
    let evidence;
    try{evidence=inspectRenderEvidence(body.image,body.source,ir);}
    catch(e){if(['INVALID_RENDER_IMAGE','INVALID_RENDER_MEASUREMENTS'].includes(e.message))return json({error:e.message},400);throw e;}
    try{
     const {findings,...visual}=await reviewRenderedImage(body.image,ir);
     return json({...evidence,findings:[...evidence.findings,...findings],visual});
    }catch(e){return json({...evidence,visual:{status:'unavailable',error:safe(e)}});}
   }
   if(p==='/api/ai/review'){if(typeof body?.original!=='string'||typeof body?.command!=='string'||body.original.length>12000||body.command.length>24000)return json({error:'Brief invalide'},400);return json(await reviewBrief(body.original,body.command))}
   if(p==='/api/ai/research')return json(await searchReferences(body?.query));
   if(p==='/api/ai/verify-small-text'){
    try{return json(await verifySmallText(body?.images,readFlyerEvidence));}
    catch(e){if(e.message==='NVIDIA_INVALID_IMAGE')return json({error:'Les deux recadrages doivent être des images valides.'},400);throw e;}
   }
   if(p==='/api/ai/compare-flyer'){
    try{
     const sheet=body?.pairedPreview;
     if(sheet!==undefined&&!validateImage(sheet))return json({error:'Aperçu comparatif non valide.'},400);
     const review=(system,instruction,images)=>readFlyerEvidence(system,sheet?instruction+'\nVue fournie : une planche comparative unique, l’ORIGINAL à GAUCHE et le RENDU à DROITE. La bordure claire et les légendes de la planche ne font pas partie des flyers.':instruction,sheet?[sheet]:images);
     return json(await compareReferenceRender(body,review));
    }catch(e){if(/^INVALID_COMPARISON_/.test(e.message))return json({error:'Images, dimensions ou brief non valides pour la comparaison.'},400);throw e;}
   }
   if(p==='/api/ai/source-artwork'){
    try{return json(await inspectSourceArtwork(body?.image));}
    catch(e){if(e.message==='NVIDIA_INVALID_IMAGE')return json({error:e.message},400);throw e;}
   }
   if(p==='/api/ai/lab'){
    try{return json(await inspectRegion(body?.image,body?.zone,undefined,{sections:body?.sections}));}
    catch(e){if(['NVIDIA_INVALID_IMAGE','NVIDIA_INVALID_SECTIONS'].includes(e.message))return json({error:e.message},400);throw e;}
   }
   if(p==='/api/ai/compress')return json(await compressContext(body?.messages,body?.previous));
   if(p==='/api/ai/autofill')return json(await extractBriefFromMessage(body?.message,{commands:body?.commands,emotions:body?.emotions}));
   if(p==='/api/ai/orchestrate'){
    const intent=typeof body?.intent==='string'?body.intent:'command_pro';
    const mode=['fast','balanced','expert'].includes(body?.mode)?body.mode:'balanced';
    const result=await executeOrchestration(intent,body?.context||{},mode,async({agent,prompt})=>{
     const r=await creativeChat({context:JSON.stringify(body?.context||{}).slice(0,8000),messages:[{role:'user',content:prompt}],mode:agent.modelTier==='expert'?'expert':agent.modelTier==='fast'?'fast':'balanced'},[]);
     return r.answer;
    });
    return json(result);
   }
   if(p==='/api/ai/chat'){
    validateChat(body);
    let refs=[],researchStatus='not_requested';
    if(body.research===true){try{const q=String(body.query||body.messages.at(-1).content).slice(0,240);const result=await searchReferences(q);refs=result.results;researchStatus=result.status}catch{researchStatus='failed'}}
    const kbCards=retrieveRelevantKnowledge(String(body.messages.at(-1).content)+' '+String(body.query||''),'all',[],3);
    const enrichedBody={...body,context:JSON.stringify({raw:body.context,knowledge:kbCards.map(k=>({title:k.title,domain:k.domain,definition:k.definition,parameters:k.parameters}))}).slice(0,12000)};
    if(body.stream===true){const stream=await creativeStream(enrichedBody,refs,undefined,req.signal);return new Response(stream,{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8','X-Research-Status':researchStatus,'X-Accel-Buffering':'no'}})}
    return json({...await creativeChat(enrichedBody,refs),researchStatus,knowledgeUsed:kbCards.map(k=>k.id)});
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
 if(p==='/api/v10/templates/import'){
  if(req.method!=='POST')return json({error:'Méthode non autorisée'},405);
  if(req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==u.origin){logSecurityEvent('CSRF_BLOCK',req,{userId:user.id,status:403});return json({error:'Origine interdite'},403);}
  if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON requis'},415);
  let body;try{body=await boundedBody(req,2*1024*1024)}catch{return json({error:'JSON invalide ou trop volumineux'},400)}
  if(!body||!isValidId(body.id)||!body.name||!body.cmd||!body.style||!Array.isArray(body.palette))return json({error:'Référence invalide'},400);
  const check=validateDataImage(body.image,1500000);
  if(!check.ok)return json({error:'Image invalide : '+check.reason},400);
  const base64=body.image.split(',')[1];
  const rawBytes=Buffer.from(base64,'base64');
  const sha256=createHash('sha256').update(rawBytes).digest('hex');
  const contentType='image/'+check.format;
  let storageMeta=null;
  try{storageMeta=await uploadTemplateBinary(token(req),user.id,body.id,rawBytes,contentType)}catch(e){if(!/SUPABASE_STORAGE_HTTP_404/.test(String(e.message)))throw e}
  const {image:_omit,...metaOnly}=body;
  const row={...metaOnly,id:body.id,sha256,storagePath:storageMeta?.path||null,imageUrl:storageMeta?'/api/v10/storage/templates/'+encodeURIComponent(body.id):null,updatedAt:new Date().toISOString()};
  if(!storageMeta&&body.image.length<=80000)row.image=body.image;
  await db('design_user_documents',{on_conflict:'user_id,namespace,id'},'POST',{user_id:user.id,namespace:'references',id:body.id,body:row,updated_at:row.updatedAt});
  return json({ok:true,reference:row,storage:storageMeta?'supabase_storage':'db_fallback'});
 }
 if(p.startsWith('/api/v10/storage/templates/')){
  const tplId=p.split('/')[5];
  if(!isValidId(tplId))return json({error:'Identifiant invalide'},400);
  if(req.method==='GET'){
   const file=await downloadTemplateBinary(token(req),user.id,tplId);
   const safeType=['image/webp','image/png','image/jpeg'].includes(String(file.contentType||'').split(';')[0].trim().toLowerCase())?String(file.contentType).split(';')[0].trim().toLowerCase():'image/webp';
   return new Response(file.body,{headers:{...headers,'Content-Type':safeType,'Cache-Control':'private, max-age=3600'}});
  }
  if(req.method==='PUT'){
   if(req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==u.origin){logSecurityEvent('CSRF_BLOCK',req,{userId:user.id,status:403});return json({error:'Origine interdite'},403);}
   const bytes=await req.arrayBuffer();
   const check=validateBinaryImage(bytes,req.headers.get('content-type')||'image/webp',2*1024*1024);
   if(!check.ok)return json({error:'Image binaire invalide : '+check.reason},400);
   const stored=await uploadTemplateBinary(token(req),user.id,tplId,bytes,check.contentType);
   return json({ok:true,...stored,url:'/api/v10/storage/templates/'+encodeURIComponent(tplId)});
  }
  if(req.method==='DELETE'){
   if(req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==u.origin){logSecurityEvent('CSRF_BLOCK',req,{userId:user.id,status:403});return json({error:'Origine interdite'},403);}
   return json(await deleteTemplateBinary(token(req),user.id,tplId));
  }
  return json({error:'Méthode non autorisée'},405);
 }
 if(p.startsWith('/api/v10/')){
  const parts=p.split('/'),domain=parts[3],id=parts[4];
  if(!V10_DOMAINS.has(domain)||parts.length>5)return json({error:'Domaine inconnu'},404);
  if(req.method==='GET'&&!id)return json(await listDomainEntities(db,user.id,domain));
  if(!isValidId(id))return json({error:'Identifiant invalide'},400);
  if(!['PUT','DELETE'].includes(req.method))return json({error:'Méthode non autorisée'},405);
  if(req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==u.origin){logSecurityEvent('CSRF_BLOCK',req,{userId:user.id,status:403});return json({error:'Origine interdite'},403);}
  if(req.method==='DELETE'){await deleteDomainEntity(db,user.id,domain,id);return json({ok:true})}
  if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON requis'},415);
  let body;try{body=await boundedBody(req,512*1024)}catch{return json({error:'JSON invalide ou trop volumineux'},400)}
  if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Objet requis'},400);
  if(domain==='visual_reports'&&containsBase64Image(body))return json({error:'Les images temporaires ne peuvent pas être enregistrées dans les rapports'},400);
  return json(await upsertDomainEntity(db,user.id,domain,id,body));
 }
 if(p.startsWith('/api/')){
 const parts=p.split('/'),n=parts[2],id=parts[3];if(!ns.has(n)||parts.length>4)return json({error:'Route inconnue'},404);
 if(req.method==='GET'&&!id){const rows=[];for(let offset=0;;offset+=500){const r=await db('design_user_documents',{select:'body',user_id:'eq.'+user.id,namespace:'eq.'+n,order:'updated_at.desc,id.asc',limit:'500',offset:String(offset)});rows.push(...r);if(r.length<500)break;}return json(rows.map(x=>x.body).filter(x=>x.id!=='__creative_preferences'))}
 if(!isValidId(id))return json({error:'Identifiant invalide'},400);
 if(!['PUT','DELETE'].includes(req.method))return json({error:'Méthode non autorisée'},405);
 if(req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==u.origin)return json({error:'Origine interdite'},403);
 if(req.method==='DELETE'){await db('design_user_documents',{user_id:'eq.'+user.id,namespace:'eq.'+n,id:'eq.'+id},'DELETE');return json({ok:true})}
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON requis'},415);
 let body;try{body=await boundedBody(req)}catch{return json({error:'JSON invalide ou trop volumineux'},400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Objet requis'},400);
 if(n==='references'&&!validateReferencePayload(body))return json({error:'Fiche invalide'},400);
 if(n==='projects'&&body.state?.designIR!=null){const result=compileDesignIR(body.state.designIR);if(!result.valid)return json({error:'DesignIR invalide',issues:result.issues},422);body.command=result.outputs.command;}
 const row={...body,id,updatedAt:new Date().toISOString()};await db('design_user_documents',{on_conflict:'user_id,namespace,id'},'POST',{user_id:user.id,namespace:n,id,body:row,updated_at:row.updatedAt});return json(row);
 }
 if(!['GET','HEAD'].includes(req.method))return json({error:'Méthode non autorisée'},405);
 const a=assets[p==='/'?'/index.html':p];return a?new Response(req.method==='HEAD'?null:a[1],{headers:{...headers,'Content-Type':a[0]}}):json({error:'Fichier absent'},404);
 }catch(e){console.warn(safeDbFailure(e));return json({error:'Erreur serveur ou base de données'},503)}
 }};
