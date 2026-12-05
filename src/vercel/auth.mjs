import { createHash, randomBytes } from 'node:crypto';
import { extractClientInfo, checkIpRateLimit, checkLoginBruteForce, recordLoginFailure, clearLoginFailures, logSecurityEvent } from '../security/audit.mjs';
export const DB_ORIGIN='https://ksumlksawyenzmnydxbs.supabase.co';
export const PUBLIC_KEY="sb_publishable__WY11_x6KwhzGhqm3rZhZQ_qTmyVc8o";
const SITE='https://5design.vercel.app';
const names={access:'__Host-5d_access',refresh:'__Host-5d_refresh',flow:'__Host-5d_flow',verifier:'__Host-5d_verifier'};
const cookie=(name,value,age)=>name+'='+encodeURIComponent(value)+'; Path=/; Max-Age='+age+'; HttpOnly; Secure; SameSite=Lax';
export function cookies(req){const result={};for(const pair of (req.headers.get('cookie')||'').split(';')){const i=pair.indexOf('=');if(i>0){try{result[pair.slice(0,i).trim()]=decodeURIComponent(pair.slice(i+1))}catch{}}}return result}
export const token=req=>cookies(req)[names.access]||'';
export const hasSession=req=>Boolean(token(req)||cookies(req)[names.refresh]);
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Strict-Transport-Security':'max-age=63072000; includeSubDomains; preload','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()','X-Permitted-Cross-Domain-Policies':'none','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin'};
function response(data,status=200,values=[]){const h=new Headers(headers);for(const v of values)h.append('Set-Cookie',v);return new Response(JSON.stringify(data),{status,headers:h})}
function redirect(location,values=[]){const h=new Headers({...headers,Location:location});for(const v of values)h.append('Set-Cookie',v);return new Response(null,{status:303,headers:h})}
const clearFlow=()=>[cookie(names.flow,'',0),cookie(names.verifier,'',0)];
const clear=()=>[cookie(names.access,'',0),cookie(names.refresh,'',0),...clearFlow()];
function session(s){if(typeof s.access_token!=='string'||typeof s.refresh_token!=='string')throw Error('SESSION_INVALID');return [cookie(names.access,s.access_token,Math.max(1,Math.min(Number(s.expires_in)||3600,3600))),cookie(names.refresh,s.refresh_token,604800)]}
async function auth(path,method='GET',body,access){const h=new Headers({apikey:PUBLIC_KEY,Accept:'application/json'});if(access)h.set('Authorization','Bearer '+access);if(body!==undefined)h.set('Content-Type','application/json');const r=await fetch(DB_ORIGIN+'/auth/v1/'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(12000)});const data=await r.json().catch(()=>({}));return {ok:r.ok,status:r.status,data}}
function failure(r,mode){if(r.status===429)return response({error:'Trop de tentatives. Réessaie plus tard.'},429);if(mode==='login')return response({error:'Email ou mot de passe incorrect, ou compte non confirmé.'},401);return response({error:'Action impossible. Vérifie les informations ou réessaie.'},400)}
export async function currentUser(req){const t=token(req);if(!t)return null;try{const r=await auth('user','GET',undefined,t);return r.ok&&typeof r.data.id==='string'&&!r.data.is_anonymous?r.data:null}catch{return null}}
function sameOrigin(req){return req.headers.get('origin')===new URL(req.url).origin&&req.headers.get('sec-fetch-site')!=='cross-site'}
async function smallBody(req){if(!req.headers.get('content-type')?.startsWith('application/json'))throw Error('JSON_REQUIRED');const reader=req.body?.getReader();if(!reader)throw Error('BODY_REQUIRED');let n=0;const decoder=new TextDecoder();let s='';while(true){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>16384){await reader.cancel();throw Error('BODY_LIMIT')}s+=decoder.decode(value,{stream:true})}return JSON.parse(s+decoder.decode())}
function credentials(b){const email=typeof b.email==='string'?b.email.trim().toLowerCase():'';if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))throw Error('EMAIL_INVALID');return {email,password:typeof b.password==='string'?b.password:''}}
function challenge(){const verifier=randomBytes(32).toString('base64url');return {verifier,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'s256'}}
export async function authRoute(req){
 const url=new URL(req.url),action=url.pathname.split('/')[2],c=cookies(req);
 const client=extractClientInfo(req);
 try{
 if(action==='callback'&&req.method==='GET'){
  const ipLimit=checkIpRateLimit(client.ip,'auth:callback',20,60000);
  if(!ipLimit.allowed){logSecurityEvent('AUTH_RATE_LIMIT',req,{status:429,reason:'callback'});return response({error:'Trop de tentatives. Réessaie plus tard.'},429)}
  const code=url.searchParams.get('code'),verifier=c[names.verifier],flow=c[names.flow];
  if(!code||!verifier||!['signup','recover'].includes(flow)){logSecurityEvent('AUTH_CALLBACK_FAIL',req,{status:303});return redirect('/login?error=link',clearFlow());}
  const r=await auth('token?grant_type=pkce','POST',{auth_code:code,code_verifier:verifier});
  if(!r.ok){logSecurityEvent('AUTH_CALLBACK_FAIL',req,{status:303});return redirect('/login?error=link',clearFlow());}
  logSecurityEvent('AUTH_CALLBACK_OK',req,{status:303});
  return redirect(flow==='recover'?'/login?mode=reset':'/',[...session(r.data),...clearFlow()]);
 }
 if(action==='session'&&req.method==='GET'){const u=await currentUser(req);return u?response({email:u.email,id:u.id}):response({error:'Session expirée'},401)}
 if(req.method!=='POST'||!sameOrigin(req)){logSecurityEvent('AUTH_CSRF_BLOCK',req,{status:403});return response({error:'Requête interdite'},403)}
 if(action==='logout'){if(token(req))await auth('logout?scope=local','POST',undefined,token(req)).catch(()=>{});logSecurityEvent('AUTH_LOGOUT',req,{status:200});return response({ok:true},200,clear())}
 if(action==='refresh'){
  const ipLimit=checkIpRateLimit(client.ip,'auth:refresh',20,60000);
  if(!ipLimit.allowed){logSecurityEvent('AUTH_RATE_LIMIT',req,{status:429,reason:'refresh'});return response({error:'Trop de tentatives. Réessaie plus tard.'},429)}
  if(!c[names.refresh])return response({error:'Session expirée'},401,clear());const r=await auth('token?grant_type=refresh_token','POST',{refresh_token:c[names.refresh]});return r.ok?response({ok:true},200,session(r.data)):response({error:'Session expirée'},401,clear())
 }
 const b=await smallBody(req);
 if(action==='reset'){if(typeof b.password!=='string'||b.password.length<12||b.password.length>128)return response({error:'Mot de passe : 12 à 128 caractères.'},400);const u=await currentUser(req);if(!u)return response({error:'Session expirée'},401);const r=await auth('user','PUT',{password:b.password},token(req));if(r.ok)logSecurityEvent('AUTH_PASSWORD_RESET',req,{userId:u.id,status:200});return r.ok?response({ok:true}):failure(r,'reset')}
 if(!['login','signup','recover'].includes(action))return response({error:'Route inconnue'},404);
 const authLimit=checkIpRateLimit(client.ip,'auth:'+action,action==='login'?8:5,60000);
 if(!authLimit.allowed){logSecurityEvent('AUTH_RATE_LIMIT',req,{status:429,reason:action});return response({error:'Trop de tentatives depuis cette adresse IP. Réessaie dans une minute.'},429)}
 const {email,password}=credentials(b);
 if(action==='login'){
  const bf=checkLoginBruteForce(client.ip,email);
  if(bf.blocked){logSecurityEvent('AUTH_LOGIN_LOCKOUT',req,{email,status:429,reason:'brute_force_lockout'});return response({error:'Trop de tentatives échouées. Compte temporairement verrouillé (15 min).'},429)}
  if(!password||password.length>128){recordLoginFailure(client.ip,email);logSecurityEvent('AUTH_LOGIN_FAIL',req,{email,status:400,reason:'invalid_credentials'});return response({error:'Identifiants invalides'},400)}
  const r=await auth('token?grant_type=password','POST',{email,password});
  if(r.ok){clearLoginFailures(client.ip,email);logSecurityEvent('AUTH_LOGIN_SUCCESS',req,{email,userId:r.data?.user?.id,status:200});return response({ok:true},200,[...session(r.data),...clearFlow()])}
  const fail=recordLoginFailure(client.ip,email);
  logSecurityEvent(fail.locked?'AUTH_LOGIN_LOCKOUT':'AUTH_LOGIN_FAIL',req,{email,status:r.status});
  return failure(r,'login');
 }
 if(action==='signup'&&(password.length<12||password.length>128))return response({error:'Mot de passe : 12 à 128 caractères.'},400);
 const {verifier,code_challenge,code_challenge_method}=challenge();
 const body={email,code_challenge,code_challenge_method,...(action==='signup'?{password}:{})};
 const path=(action==='signup'?'signup':'recover')+'?redirect_to='+encodeURIComponent(SITE+'/auth/callback');
 const r=await auth(path,'POST',body);
 if(!r.ok){logSecurityEvent('AUTH_'+action.toUpperCase()+'_FAIL',req,{email,status:r.status});return failure(r,action)}
 logSecurityEvent('AUTH_'+action.toUpperCase()+'_OK',req,{email,status:200});
 if(action==='signup'&&r.data.access_token)return response({ok:true},200,[...session(r.data),...clearFlow()]);
 return response({ok:true,confirmation:true},200,[cookie(names.verifier,verifier,1800),cookie(names.flow,action,1800)]);
 }catch(e){return response({error:e?.message==='EMAIL_INVALID'?'Adresse email invalide.':'Service indisponible ou requête invalide.'},400)}
}
