export function visible(element) {
 for (let node=element; node?.nodeType===1; node=node.parentElement) {
  if(node.hidden || node.getAttribute('aria-hidden')==='true') return false;
  const style=node.ownerDocument.defaultView.getComputedStyle(node);
  if(style.display==='none'||style.visibility==='hidden') return false;
 }
 return true;
}
export function collect(blocks, provider, document) {
 const host=document.createElement('div');
 for(const block of blocks) {
  const clone=block.cloneNode(true);
  const originals=Array.from(block.querySelectorAll('*')),copies=Array.from(clone.querySelectorAll('*'));
  originals.forEach((node,index)=>{if(!visible(node))copies[index].remove();});
  clone.querySelectorAll('button,[role="button"],script,style,nav,[aria-hidden="true"],[hidden]').forEach(e=>e.remove());
  host.append(clone);
 }
 const text=host.textContent.trim();
 if(!text) return {ok:false,reason:'empty'};
 return {ok:true,capture:{provider,html:host.innerHTML,text,warnings:[]}};
}
export function stopping(document) {
 return Array.from(document.querySelectorAll('button')).some(e=>visible(e)&&(/stop-button|stop-response/.test(e.getAttribute('data-testid')||'')||/^(stop generating|stop response|parar de gerar|interromper resposta|parar resposta)$/i.test(e.getAttribute('aria-label')||e.textContent.trim())));
}
