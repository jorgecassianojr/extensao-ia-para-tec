import {createRepository} from '../src/state/repository.js';
import {createTabManager} from '../src/state/tabs.js';
import {captureOriginal} from '../src/images/original.js';
import {imageData} from '../src/images/database.js';
import {saveResponseImage} from '../src/images/save.js';
import {resolveSourceTab} from '../src/capture/source-tab.js';
import {createUsageWatcher} from '../src/alerts/claude-usage.js';
import {createBannerManager} from '../src/alerts/claude-banner.js';
const repo=createRepository({get:async()=>(await chrome.storage.local.get('workspace')).workspace,set:async workspace=>chrome.storage.local.set({workspace})});
const ensureTab=createTabManager(chrome,chrome.runtime.getURL('index.html'));
let sequence=Date.now()*1000,capturing=false;
const reasons={unsupported:'Abra uma conversa no Claude, ChatGPT ou Gemini e clique no ícone para capturar.',streaming:'A resposta ainda está sendo gerada. Aguarde terminar e clique novamente.',empty:'Não foi encontrada uma resposta com texto. Você pode colar manualmente.', 'unknown-layout':'Não reconheci a resposta nesta página. Você pode copiar e colar manualmente.',failed:'Não foi possível capturar. Recarregue a conversa e tente novamente.'};
async function notify(){try{await chrome.runtime.sendMessage({type:'STATE_CHANGED'});}catch{}}
export async function handleAction(tab){
 if(capturing)return;
 capturing=true;
 const order=++sequence;
 try {
  tab=await resolveSourceTab(chrome,tab);
  if(!tab){await repo.empty('Nenhuma conversa do Claude, ChatGPT ou Gemini está aberta. Abra uma conversa ou cole uma resposta.');await imageData('delete','original');await ensureTab();await notify();return;}
  const sourceId=tab.id,sourceUrl=tab.url;
  const results=await chrome.scripting.executeScript({target:{tabId:sourceId},files:['capture.js']});
  const result=results[0]?.result;
  if(result?.ok) {
   const capture={...result.capture,id:crypto.randomUUID(),order,sourceUrl};
   await repo.stage(capture);
   const state=await repo.read();
   if(state.preferences.autoImage!==false){
    await chrome.action.setBadgeBackgroundColor({color:'#256b87'});await chrome.action.setBadgeText({text:'PNG'});
    try{
     const image=await captureOriginal(chrome,tab,percent=>chrome.action.setBadgeText({text:`${percent}%`}));
     const record={...image,captureId:capture.id,provider:capture.provider,status:'ready',message:'Imagem original pronta para baixar.'};
     await imageData('put','original',record);
     try{const saved=await saveResponseImage(record.blob,capture.provider);record.status='sent';record.filename=saved.filename;record.message=saved.message+(record.reduced?' A resolução foi ajustada para manter toda a resposta em um único PNG.':'');}
     catch(error){record.message=`A imagem foi capturada, mas não foi salva na pasta. ${error.message}`;}
     await imageData('put','original',record);
    }catch(error){await imageData('put','original',{captureId:capture.id,status:'failed',message:`O texto foi convertido, mas o PNG original não foi gerado. ${error.message||'Tente novamente na aba da IA.'}`});}
   }else await imageData('put','original',{captureId:capture.id,status:'off',message:'Captura automática de imagem desativada.'});
  }
  else await repo.notice(reasons[result?.reason]||reasons.failed);
  await ensureTab();await notify();
 }catch {await chrome.action.setBadgeText({text:'!'});await chrome.action.setBadgeBackgroundColor({color:'#ad3b2f'});try{await repo.notice(reasons.failed);await ensureTab();await notify();}catch{}}
 finally{capturing=false;await chrome.action.setBadgeText({text:''});}
}
chrome.action.onClicked.addListener(handleAction);
const claudeBanners=createBannerManager(chrome);claudeBanners.start();
createUsageWatcher(chrome,fetch,Date.now,claudeBanners.add).start();
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(sender.url!==chrome.runtime.getURL('index.html'))return;
 const run=async()=>{
  switch(message.type){
   case 'GET_STATE':return {ok:true,state:await repo.read()};
   case 'IMPORT_CAPTURE':await chrome.action.setBadgeText({text:''});return repo.importCapture(message.id,message.draft);
   case 'REJECT_CAPTURE':return repo.rejectCapture(message.id,message.notice);
   case 'SAVE_DRAFT':return repo.saveDraft(message.expectedRevision,message.draft);
   case 'SAVE_PREFERENCES':return repo.preferences(message.preferences);
   case 'CLEAR_DRAFT':return repo.clear(message.expectedRevision);
   default:return {ok:false,reason:'unknown-message'};
  }
 };run().then(respond).catch(()=>respond({ok:false,reason:'storage',error:'Não foi possível salvar localmente. Mantenha esta aba aberta e copie seu texto.'}));return true;
});
