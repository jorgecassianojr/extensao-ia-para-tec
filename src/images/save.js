import {imageData} from './database.js';
import {imageFilename} from './geometry.js';
// Chrome 158 (2026-11-19): a folder handle stored before the update stopped
// answering — queryPermission/getFileHandle never settle, in the service worker
// and in the converter page; the same folder picked again answers at once.
// Without a deadline the save hung silently and kept the sequence lock.
export const FOLDER_TIMEOUT_MS=5000;
const PROVIDERS=['claude','chatgpt','gemini'];
export function folderPermission(directory,ms=FOLDER_TIMEOUT_MS){
 let timer;
 const late=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('A pasta escolhida não respondeu (o Chrome pode ter sido atualizado). Clique em “Escolher pasta” e selecione a pasta de novo.')),ms);});
 return Promise.race([directory.queryPermission({mode:'readwrite'}),late]).finally(()=>clearTimeout(timer));
}
export async function resetImageSequences(provider='all'){
 const sources=provider==='all'?PROVIDERS:[provider];
 if(sources.some(source=>!PROVIDERS.includes(source)))throw Error('Selecione a contagem do Claude, GPT ou Gemini.');
 for(const source of sources)await navigator.locks.request(`ia-tec-image-sequence-${source}`,()=>imageData('put',`image-sequence-${source}`,0));
}
// The lock is shared by the converter and service worker in this extension's
// origin. Allocate a new name for every save, including repeated downloads.
export async function saveResponseImage(blob,provider,options={}){
 const source=PROVIDERS.includes(provider)?provider:'manual';
 return navigator.locks.request(`ia-tec-image-sequence-${source}`,async()=>{
  const directory=options.directory===undefined?await imageData('get','directory'):options.directory;
  if(directory&&await folderPermission(directory,options.folderTimeoutMs)!=='granted')throw Error('Renove o acesso à pasta em “Permitir acesso” e baixe a imagem novamente.');
  const key=`image-sequence-${source}`;
  let sequence=(await imageData('get',key)||0)+1,filename;
  while(true){
   filename=imageFilename(source,sequence);
   if(!directory)break;
   try{await directory.getFileHandle(filename);sequence++;}
   catch(error){if(error.name==='NotFoundError')break;throw error;}
  }
  const result=await saveImage(blob,filename,{...options,directory});
  await imageData('put',key,sequence);
  return {...result,filename};
 });
}
export async function saveImage(blob,filename,{directory,downloads=globalThis.chrome?.downloads,folderTimeoutMs}={}){
 if(directory===undefined)directory=await imageData('get','directory');
 if(directory){
  if(await folderPermission(directory,folderTimeoutMs)!=='granted')throw Error('Renove o acesso à pasta em “Permitir acesso” e baixe a imagem novamente.');
  const file=await directory.getFileHandle(filename,{create:true});const writer=await file.createWritable();
  try{await writer.write(blob);await writer.close();}catch(error){try{await writer.abort();}catch{}throw error;}
  return {destination:directory.name,message:`Imagem salva em ${directory.name}.`};
 }
 if(downloads){
  const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  const downloadId=await downloads.download({url:`data:image/png;base64,${btoa(binary)}`,filename:`IA para TEC/${filename}`,saveAs:false,conflictAction:'uniquify'});
  return {downloadId,destination:'Downloads/IA para TEC',message:'Download iniciado em Downloads/IA para TEC. Confira a conclusão nos downloads do Chrome.'};
 }
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
 return {destination:'Downloads',message:'Download da imagem iniciado.'};
}
