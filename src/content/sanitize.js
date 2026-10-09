import createDOMPurify from 'dompurify';
const tags=['p','br','div','span','h1','h2','h3','h4','h5','h6','strong','b','em','i','u','s','del','ul','ol','li','blockquote','pre','code','a','table','thead','tbody','tfoot','tr','th','td','hr','sup','sub'];
export function sanitizeContent(html,win=window) {
 const purifier=createDOMPurify(win);
 const warnings=[];
 if(/<(img|svg|math|iframe|video|audio|canvas)\b|katex|mathjax/i.test(html)) warnings.push('Imagens ou fórmulas: confira a representação textual preservada.');
 // Use DOMPurify before parsing into a live document; no remote resources survive.
 let safe=purifier.sanitize(String(html),{ALLOWED_TAGS:[...tags,'img'],ALLOWED_ATTR:['href','title','colspan','rowspan','start','alt'],ALLOW_DATA_ATTR:false});
 const template=win.document.createElement('template');template.innerHTML=safe;
 template.content.querySelectorAll('img').forEach(e=>e.replaceWith(win.document.createTextNode(e.getAttribute('alt')?`[Imagem: ${e.getAttribute('alt')}]`:'[Imagem não importada]')));
 template.content.querySelectorAll('a').forEach(e=>{
  const href=e.getAttribute('href')||'';
  if(!/^(https?:\/\/|mailto:)/i.test(href))e.removeAttribute('href');
  else {e.setAttribute('target','_blank');e.setAttribute('rel','noopener noreferrer');}
 });
 return {html:template.innerHTML,warnings};
}
