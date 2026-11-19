import {imageData,markOriginalSaved} from '../images/database.js';
import {saveResponseImage,resetImageSequences,folderPermission} from '../images/save.js';
import {renderEditorImage} from '../images/editor-image.js';
export function setupImages({editor,getDraft,getPreferences,savePreferences}){
 const $=id=>document.getElementById(id);let original=null,directory=null,busy=false,refreshId=0;
 const say=(text,error=false)=>{$('image-status').textContent=text;$('image-status').classList.toggle('error',error);};
 const describeFolder=()=>{$('image-folder').textContent=directory?`Pasta: ${directory.name}`:'Pasta: Downloads / IA para TEC';$('folder-access').disabled=!directory;$('folder-default').disabled=!directory;};
 async function refreshSequences(){const names={claude:'Claude',chatgpt:'GPT',gemini:'Gemini'},values=await Promise.all(Object.keys(names).map(p=>imageData('get',`image-sequence-${p}`)));$('image-sequences').textContent='Próximas: '+Object.values(names).map((name,i)=>`${name} ${String((values[i]||0)+1).padStart(2,'0')}`).join(' · ');}
 async function refresh(){
  const version=++refreshId;const [folder,record]=await Promise.all([imageData('get','directory'),imageData('get','original')]);if(version!==refreshId)return;
  directory=folder;describeFolder();$('auto-image').checked=getPreferences().autoImage!==false;$('image-width').value=String(getPreferences().imageWidth||900);original=record?.captureId===getDraft().captureId?record:null;
  $('download-original').disabled=!original?.blob||busy;$('download-edited').disabled=!editor.root.textContent.trim()||busy;
  if(original)say(original.message,original.status==='failed'||original.status==='ready');
  else say('O PNG original é capturado na aba da IA. O PNG editado usa o tema da prévia.');
  await refreshSequences();
 }
 $('image-width').onchange=()=>savePreferences({imageWidth:Number($('image-width').value)});
 $('sequence-reset').onclick=async()=>{const button=$('sequence-reset');button.disabled=true;try{await resetImageSequences($('sequence-provider').value);await refreshSequences();say('Contagem zerada. Arquivos existentes serão preservados; números ocupados na pasta serão pulados.');}catch(error){say(error.message,true);}finally{button.disabled=false;}};
 $('auto-image').onchange=()=>savePreferences({autoImage:$('auto-image').checked});
 $('folder-choose').onclick=async()=>{try{
  if(!window.showDirectoryPicker)throw Error('A escolha de pasta exige o Chrome atualizado. Use a pasta Downloads.');
  const chosen=await window.showDirectoryPicker({id:'ia-tec-images',mode:'readwrite'});
  await imageData('put','directory',chosen);directory=chosen;describeFolder();say(`As próximas imagens serão salvas em ${chosen.name}.`);
 }catch(error){if(error.name!=='AbortError')say(error.message,true);}};
 $('folder-access').onclick=async()=>{try{if(directory&&(await folderPermission(directory)==='granted'||await directory.requestPermission({mode:'readwrite'})==='granted'))say('Acesso à pasta autorizado. Você já pode baixar a imagem.');else say('Acesso não autorizado. Escolha outra pasta ou use Downloads.',true);}catch(error){say(error.message,true);}};
 $('folder-default').onclick=async()=>{try{await imageData('delete','directory');directory=null;describeFolder();say('As próximas imagens usarão Downloads / IA para TEC.');}catch(error){say(error.message,true);}};
 async function download(kind){if(busy)return;busy=true;$('download-edited').disabled=true;$('download-original').disabled=true;const provider=getDraft().provider,operationCaptureId=getDraft().captureId,operationOriginal=original;
  const report=(text,error=false)=>{if(getDraft().captureId===operationCaptureId)say(text,error);};
  try{
   if(directory&&await folderPermission(directory)!=='granted'&&await directory.requestPermission({mode:'readwrite'})!=='granted')throw Error('Acesso à pasta não autorizado. Escolha outra pasta ou use Downloads.');
   report(kind==='original'?'Salvando a imagem original…':'Gerando a imagem do resultado editado…');
   const record=kind==='original'?operationOriginal:await renderEditorImage(editor.root,$('editor-shell').dataset.theme,Number($('image-width').value));
   if(!record?.blob)throw Error('Capture uma resposta pelo ícone da extensão para obter sua imagem original.');
   const result=await saveResponseImage(record.blob,kind==='original'?record.provider:provider,{directory});
   const message=result.message+(record.reduced?' A resolução foi ajustada para manter toda a resposta em um único PNG.':'');
   if(kind==='original'){await markOriginalSaved(record.captureId,message);if(original?.captureId===record.captureId)original={...record,status:'sent',message};}
   report(message);await refreshSequences();
  }catch(error){report(error.message||'Não foi possível salvar a imagem. Tente novamente.',true);}
  finally{busy=false;$('download-edited').disabled=!editor.root.textContent.trim();$('download-original').disabled=!original?.blob;}
 }
 $('download-original').onclick=()=>download('original');$('download-edited').onclick=()=>download('edited');
 return {refresh,update:()=>{$('download-edited').disabled=!editor.root.textContent.trim()||busy;}};
}
