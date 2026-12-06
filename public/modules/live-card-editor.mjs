// Shared local-edit form: immediate preview, explicit server save.
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export function mountLiveCardEditor({title='Édition en direct',fields,read,draft,onPreview,onRestore,onSave}){
 const panel=node('details',undefined,'live-card-editor');
 panel.append(node('summary',title));
 const form=node('form',undefined,'live-card-fields'),inputs={};
 for(const item of fields){
  const key=item.key;
  const control=node(item.choices?'select':item.multiline?'textarea':'input');
  if(item.choices)for(const [value,label] of Object.entries(item.choices)){const option=node('option',label);option.value=value;control.append(option);}
  else control.maxLength=item.max??240;
  if(item.required)control.required=true;
  control.setAttribute('aria-label',item.label);
  control.value=String(read(key)??'');inputs[key]=control;
  const label=node('label',item.label+' ');label.append(control);form.append(label);
 }
 const status=node('p','Brouillon local. Rien n’est enregistré tant que tu n’as pas validé.','muted');
 status.setAttribute('role','status');
 const save=node('button','Enregistrer les modifications','primary');save.type='submit';
 const cancel=node('button','Annuler les modifications','secondary');cancel.type='button';
 const actions=node('div',undefined,'actions');actions.append(save,cancel);
 form.append(status,actions);panel.append(form);
 let busy=false;
 const values=()=>Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value]));
 function preview(){const converted=draft(values());if(converted){onPreview(converted);status.textContent='Aperçu actualisé. Modifications non enregistrées.';}else status.textContent='Vérifie les champs avant d’enregistrer.';}
 form.addEventListener('input',preview);
 panel.addEventListener('toggle',()=>{if(!panel.open&&!busy)restore();});
 function restore(){for(const [key,input] of Object.entries(inputs))input.value=String(read(key)??'');status.textContent='Brouillon local. Rien n’est enregistré tant que tu n’as pas validé.';onRestore();}
 cancel.onclick=()=>{restore();panel.open=false;};
 form.onsubmit=async event=>{
  event.preventDefault();if(busy)return;
  const converted=draft(values());if(!converted){status.textContent='Vérifie les champs avant d’enregistrer.';return;}
  busy=true;save.disabled=true;cancel.disabled=true;Object.values(inputs).forEach(input=>input.disabled=true);status.textContent='Enregistrement…';
  try{await onSave(converted);status.textContent='Modifications enregistrées.';}
  catch(error){status.textContent=error.message||'Enregistrement impossible. Le brouillon est conservé.';}
  finally{busy=false;save.disabled=false;cancel.disabled=false;Object.values(inputs).forEach(input=>input.disabled=false);}
 };
 return panel;
}
