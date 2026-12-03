import worker from '../src/vercel/handler.mjs';
export default {async fetch(request){const url=new URL(request.url);const p=url.searchParams.get('__studio_path');if(p!==null){url.pathname='/'+p.replace(/^\/+/, '');url.searchParams.delete('__studio_path');request=new Request(url,request);}return worker.fetch(request,{});}};
