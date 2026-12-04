export async function searchReferences(query,env=process.env){
 if(typeof query!=='string'||query.trim().length<3||query.length>240)throw Error('SEARCH_INVALID_QUERY');
 if(!env.EXA_API_KEY) return {status:'not_configured',results:[],query};
 const r=await fetch('https://api.exa.ai/search',{method:'POST',headers:{'x-api-key':env.EXA_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({query:query+' professional graphic design flyer',type:'auto',numResults:8,includeDomains:['pinterest.com','behance.net'],contents:{text:{maxCharacters:500}}}),signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!r.ok)throw Error('SEARCH_HTTP_'+r.status);
 const j=await r.json();return {status:'ok',query,results:(j.results||[]).slice(0,8).flatMap(x=>{try{const u=new URL(x.url);if(u.protocol!=='https:'||!['pinterest.com','www.pinterest.com','behance.net','www.behance.net'].includes(u.hostname))return [];return [{url:u.href,title:String(x.title||u.hostname).slice(0,180),excerpt:String(x.text||'').slice(0,500)}]}catch{return []}})};
}
