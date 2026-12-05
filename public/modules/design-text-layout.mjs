/** Insert display-only line breaks without rewriting or normalizing source copy. */
const separator=/[\r\n\u2028\u2029]/u;
const hardBreak=/\r\n?|\n|\u2028|\u2029/u;
const graphemes=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;

export function textLayout(text,offsets=[]) {
 if(!Array.isArray(offsets))return {error:'Les sauts doivent former une liste.',lines:text.split(hardBreak)};
 const lines=text.split(hardBreak);
 if(!offsets.length)return {lines};
 const boundaries=new Set(graphemes ? Array.from(graphemes.segment(text),item=>item.index) : Array.from(text).reduce((out,cp)=>{out.push(out.at(-1)+cp.length);return out},[0]));
 let last=0;
 const chunks=[];
 for(const offset of offsets){
  if(!Number.isInteger(offset)||offset<=last||offset>=text.length||!boundaries.has(offset)||separator.test(text[offset-1])||separator.test(text[offset]))
   return {error:'Offsets UTF-16 croissants, internes et placés entre deux graphèmes, sans saut de ligne adjacent.',lines};
  chunks.push(text.slice(last,offset));
  last=offset;
 }
 chunks.push(text.slice(last));
 const display=chunks.join('\n').split(hardBreak);
 if(display.some(line=>!line.trim()))return {error:'Un saut de composition ne doit pas introduire de ligne vide.',lines};
 return {lines:display};
}
