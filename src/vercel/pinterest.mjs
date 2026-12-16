const limit = 20;
const host = 'https://api.pinterest.com';
const clean = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';
const isId = value => typeof value === 'string' && /^\d{1,30}$/.test(value);
const thumbnail = value => {
  try {
    const url = new URL(value);
    return url.origin === 'https://i.pinimg.com' && !url.username && !url.password &&
      /^\/[a-zA-Z0-9_./-]+\.(?:jpe?g|png|webp)$/i.test(url.pathname) ? url.origin + url.pathname : null;
  } catch { return null; }
};
export async function pinterestRead({user, url, method, site, env=process.env, fetcher=fetch, allowedRate=async()=>true}) {
  const out=(status,body)=>({status,body});
  if(!user)return out(401,{error:'Session expirée.'});
  if(!env.PINTEREST_OWNER_USER_ID || user.id!==env.PINTEREST_OWNER_USER_ID)
    return out(403,{error:'Cette intégration est réservée au propriétaire de 5Design.'});
  if(method!=='GET')return out(405,{error:'Lecture seule.'});
  if(site==='cross-site')return out(403,{error:'Origine interdite.'});
  const token=env.PINTEREST_ACCESS_TOKEN?.trim();
  if(!token)return out(503,{error:'Le compte Pinterest n’est pas encore connecté.'});
  const board=url.searchParams.get('board'), cursor=url.searchParams.get('cursor');
  if((board!==null&&!isId(board))||(cursor!==null&&(!cursor||cursor.length>2048||/[\u0000-\u001f\u007f]/.test(cursor))))return out(400,{error:'Tableau ou pagination invalide.'});
  try { if(!await allowedRate())return out(429,{error:'Trop de demandes. Réessaie dans un instant.'}); }
  catch {return out(503,{error:'Lecture Pinterest momentanément indisponible.'});}
  const upstream=new URL(board ? '/v5/boards/'+board+'/pins' : '/v5/boards',host);
  upstream.searchParams.set('page_size',String(limit));
  if(cursor)upstream.searchParams.set('bookmark',cursor);
  try {
    const res=await fetcher(upstream,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6500)});
    if(res.status===401||res.status===403)return out(502,{error:'Pinterest a refusé l’accès. Vérifie l’expiration et les permissions du jeton.'});
    if(res.status===429)return out(429,{error:'Pinterest limite temporairement les requêtes.'});
    if(res.status===404&&board)return out(404,{error:'Tableau introuvable ou non accessible.'});
    if(!res.ok)return out(502,{error:'Pinterest est temporairement indisponible.'});
    const data=await res.json();
    if(!Array.isArray(data?.items))return out(502,{error:'Réponse Pinterest invalide.'});
    const items=data.items.slice(0,limit).filter(item=>isId(item?.id)).map(item=>{
      if(!board)return {id:item.id,title:clean(item.name,140)||'Tableau Pinterest'};
      const images=item.media?.images||item.media?.cover_image||{};
      return {id:item.id,title:clean(item.title,140)||'Épingle Pinterest',href:'https://www.pinterest.com/pin/'+item.id+'/',thumbnail:thumbnail(images['236x']?.url??images['400x300']?.url??images['600x']?.url)};
    });
    return out(200,{items,cursor:typeof data.bookmark==='string'&&data.bookmark.length<=2048?data.bookmark||null:null});
  }catch{return out(502,{error:'Pinterest n’a pas répondu. Réessaie dans un instant.'});}
}
