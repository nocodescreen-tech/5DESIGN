const status=document.querySelector('#pstatus'), list=document.querySelector('#plist'), back=document.querySelector('#pback'), more=document.querySelector('#pmore'), start=document.querySelector('#pstart'), filter=document.querySelector('#pfilter');
let board=null,cursor=null,items=[],busy=false;
function paint(){
  const query=filter.value.trim().toLocaleLowerCase('fr');
  const matches=items.filter(item=>item.title.toLocaleLowerCase('fr').includes(query));
  list.replaceChildren(...matches.map(item=>{
    const li=document.createElement('li');
    const control=document.createElement(board?'a':'button');
    if(board){
      if(item.thumbnail){
        const img=new Image();img.src=item.thumbnail;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
        control.append(img);
      }
      control.href=item.href;control.target='_blank';control.rel='noopener noreferrer';
    }else{control.type='button';control.addEventListener('click',()=>load({id:item.id,title:item.title}));}
    const label=document.createElement('span');label.textContent=item.title;control.append(label);li.append(control);return li;
  }));
  return matches.length;
}
async function load(nextBoard,append=false){
  if(busy)return;busy=true;
  start.disabled=back.disabled=more.disabled=true;
  if(!append){board=nextBoard;cursor=null;items=[];filter.value='';paint();}
  status.textContent='Chargement…';list.setAttribute('aria-busy','true');
  const url=new URL('/api/pinterest/references',location.origin);
  if(board)url.searchParams.set('board',board.id);
  if(append&&cursor)url.searchParams.set('cursor',cursor);
  try{
    const response=await fetch(url,{cache:'no-store'});
    const data=await response.json();
    if(!response.ok)throw Error(data?.error||'Impossible de lire Pinterest.');
    const seen=new Set(items.map(item=>item.id));
    for(const item of data.items){if(!seen.has(item.id)&&items.length<200){items.push(item);seen.add(item.id);}}
    cursor=data.cursor;const count=paint();
    status.textContent=(board?board.title+' · ':'')+(count?count+' élément(s) affiché(s).':'Aucun élément sur cette page.');
    if(items.length>=200)status.textContent+=' Limite d’affichage atteinte.';
  }catch(error){status.textContent=error instanceof SyntaxError?'Réponse indisponible.':error.message;}
  finally{busy=false;list.removeAttribute('aria-busy');start.disabled=back.disabled=false;back.hidden=!board;more.hidden=!cursor||items.length>=200;more.disabled=false;}
}
start.onclick=()=>load(null);
back.onclick=()=>load(null);
more.onclick=()=>load(board,true);
filter.oninput=()=>{if(!busy&&items.length)status.textContent=paint()+' élément(s) affiché(s) sur '+items.length+' chargé(s).';};
