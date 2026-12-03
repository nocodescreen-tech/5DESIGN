import worker from '../src/vercel/handler.mjs';
export default { async fetch(request) {
 const url=new URL(request.url);
 const rewritten=url.searchParams.get('__studio_path');
 if(rewritten!==null){url.pathname='/'+rewritten.replace(/^\/+/, '');url.search='';request=new Request(url,request);}
 return worker.fetch(request,{STUDIO_PASSWORD:process.env.STUDIO_PASSWORD,SUPABASE_SECRET_KEY:process.env.SUPABASE_SECRET_KEY});
}};
