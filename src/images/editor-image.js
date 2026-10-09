import {toBlob} from 'html-to-image';
import {imageSize} from './geometry.js';
let embeddedFonts;
async function fonts(){return embeddedFonts ||= Promise.all([400,600].map(async weight=>{
 const response=await fetch(new URL(`fonts/source-sans-pro-latin-${weight}-normal.woff2`,location.href));if(!response.ok)throw Error('Não foi possível carregar a fonte da imagem. Recarregue a extensão.');
 const blob=await response.blob();const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
 return `@font-face{font-family:'Source Sans Pro';font-weight:${weight};src:url('${data}') format('woff2');}`;
})).then(css=>css.join('\n')).catch(error=>{embeddedFonts=null;throw error;});}
export async function renderEditorImage(root,theme,width=900){
 if(!root.textContent.trim())throw Error('Adicione um texto ao resultado antes de baixar a imagem.');
 const shell=document.createElement('div');shell.id='editor-shell';shell.dataset.theme=theme;
 shell.style.cssText=`position:fixed;left:-100000px;top:0;width:${width}px;height:auto;display:block;pointer-events:none;`;
 shell.setAttribute('aria-hidden','true');const clone=root.cloneNode(true);clone.removeAttribute('contenteditable');clone.removeAttribute('id');
 clone.style.setProperty('min-height','0','important');clone.style.setProperty('height','auto','important');clone.style.setProperty('overflow','visible','important');
 clone.querySelectorAll('[contenteditable]').forEach(n=>n.removeAttribute('contenteditable'));
 shell.append(clone);document.body.append(shell);
 try{
  await document.fonts.ready;const actualWidth=Math.max(width,clone.scrollWidth);shell.style.width=`${actualWidth}px`;
  const height=Math.ceil(clone.getBoundingClientRect().height),size=imageSize(actualWidth,height,3);
  const blob=await toBlob(clone,{width:actualWidth,height,pixelRatio:size.scale,skipAutoScale:true,fontEmbedCSS:await fonts(),backgroundColor:getComputedStyle(clone).backgroundColor});
  if(!blob)throw Error('Não foi possível gerar o PNG. Reduza o conteúdo e tente novamente.');return {blob,...size};
 }finally{shell.remove();}
}
