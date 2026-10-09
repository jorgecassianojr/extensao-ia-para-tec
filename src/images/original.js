import {imageSize} from './geometry.js';
// Chrome's quota is per extension, including the boundary between two answers.
let lastCaptureAt=0;
export function dataUrlBlob(url){const bytes=Uint8Array.from(atob(url.split(',')[1]),char=>char.charCodeAt(0));return new Blob([bytes],{type:'image/png'});}
export async function captureOriginal(api,tab,onProgress=()=>{}){
 // Chrome does not reliably return errors thrown by an injected async function.
 // Send a serializable result for both successful and failed page operations.
 const unwrap=result=>{if(result[0]?.error)throw Error(result[0].error.message);const reply=result[0]?.result;if(reply?.ok===false)throw Error(reply.error);return reply?.value;};
 const command=async(method,arg)=>unwrap(await api.scripting.executeScript({target:{tabId:tab.id},func:async(method,arg)=>{try{const controller=globalThis.__iaTecShot;if(!controller&&method!=='cleanup')throw Error('A página foi recarregada.');return {ok:true,value:await controller?.[method](arg)};}catch(error){return {ok:false,error:error.message};}},args:[method,arg??null]}));
 let canvas,context,aborted=false;
 const switched=info=>{if(info.windowId===tab.windowId&&info.tabId!==tab.id)aborted=true;};
 api.tabs.onActivated.addListener(switched);
 async function active(){const current=(await api.tabs.query({active:true,windowId:tab.windowId}))[0];if(aborted||current?.id!==tab.id||current.url!==tab.url)throw Error('A aba ativa mudou. A conversão foi preservada; volte à IA para capturar a imagem.');}
 try{
  await active();const setup=await api.scripting.executeScript({target:{tabId:tab.id},files:['screenshot-page.js']});
  const info=unwrap(setup);if(!info?.height)throw Error('Não foi possível preparar a imagem original.');
  const renderScale=info.renderScale||1;
  const size=imageSize(info.width/renderScale,info.height/renderScale,info.ratio*renderScale),screenScale=size.scale/renderScale;
  canvas=new OffscreenCanvas(size.width,size.height);context=canvas.getContext('2d');
  if(!context)throw Error('Não foi possível reservar memória para a imagem.');
  context.imageSmoothingQuality='high';
  let offset=0;const started=Date.now();
  while(offset<info.height-1e-6){
   if(Date.now()-started>90000)throw Error('A resposta demorou demais para capturar. Aumente a janela do Chrome e tente novamente.');
   let offsetX=0,rowHeight=Infinity;
   while(offsetX<info.width-1e-6){
   await active();const tile=await command('step',{y:offset,x:offsetX});
   if(!tile?.height)throw Error('Não foi possível capturar um trecho da resposta.');
   await new Promise(resolve=>setTimeout(resolve,Math.max(80,650-(Date.now()-lastCaptureAt))));
   await active();await command('check',tile);lastCaptureAt=Date.now();const url=await api.tabs.captureVisibleTab(tab.windowId,{format:'png'});await active();await command('check',tile);
   const bitmap=await createImageBitmap(dataUrlBlob(url));
   try {const ratioX=bitmap.width/tile.viewport.width,ratioY=bitmap.height/tile.viewport.height;
    const start=Math.round(offset*screenScale),end=offset+tile.height>=info.height-1e-6?size.height:Math.min(size.height,Math.round((offset+tile.height)*screenScale));
    const left=Math.round(offsetX*screenScale),right=offsetX+tile.width>=info.width-1e-6?size.width:Math.min(size.width,Math.round((offsetX+tile.width)*screenScale));
    context.drawImage(bitmap,tile.x*ratioX,tile.y*ratioY,tile.width*ratioX,tile.height*ratioY,left,start,right-left,end-start);
   }finally{bitmap.close();}
   offsetX+=tile.width;rowHeight=Math.min(rowHeight,tile.height);
   }
   offset+=rowHeight;await onProgress(Math.min(99,Math.round(offset/info.height*100)));
  }
  const blob=await canvas.convertToBlob({type:'image/png'});return {blob,...size};
 }finally{api.tabs.onActivated.removeListener(switched);try{await command('cleanup');}catch{}if(canvas){canvas.width=1;canvas.height=1;}}
}
