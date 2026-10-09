import {sanitizeContent} from './sanitize.js';
import {formatTables} from './tables.js';
export function serializeClipboard(root,range=null) {
 const document=root.ownerDocument,win=document.defaultView;
 const holder=document.createElement('div');
 if(range) {
  if(range.collapsed||!root.contains(range.startContainer)||!root.contains(range.endContainer))throw Error('Selecione um trecho dentro do resultado.');
  let fragment=range.cloneContents();
  let ancestor=range.commonAncestorContainer.nodeType===1?range.commonAncestorContainer:range.commonAncestorContainer.parentElement;
  // Restore semantic ancestors omitted by Range.cloneContents (li/td/p, etc.).
  while(ancestor&&ancestor!==root){const wrapper=ancestor.cloneNode(false);wrapper.removeAttribute('id');wrapper.append(fragment);fragment=wrapper;ancestor=ancestor.parentElement;}
  holder.append(fragment);
 }else holder.innerHTML=root.innerHTML;
 holder.innerHTML=sanitizeContent(holder.innerHTML,win).html;
 formatTables(holder);
 holder.querySelectorAll('pre').forEach(e=>e.setAttribute('style','white-space:pre-wrap;'));
 const plain=holder.cloneNode(true);
 plain.querySelectorAll('br').forEach(e=>e.replaceWith('\n'));
 plain.querySelectorAll('td,th').forEach(e=>e.append('\t'));
 plain.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li,tr,blockquote,pre').forEach(e=>e.append('\n'));
 return {html:holder.innerHTML,text:plain.textContent.replace(/\t\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim()};
}
export async function copyFormatted(payload){await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([payload.html],{type:'text/html'}),'text/plain':new Blob([payload.text],{type:'text/plain'})})]);}
