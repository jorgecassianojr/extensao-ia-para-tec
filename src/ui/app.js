import './styles.css';
import {createEditor} from './editor.js';
import {convertInput} from '../content/convert.js';
import {sanitizeContent} from '../content/sanitize.js';
import {serializeClipboard,copyFormatted} from '../content/clipboard.js';
import {createRepository,emptyDraft} from '../state/repository.js';
import {setupImages} from './images.js';
const $=id=>document.getElementById(id);
const extension=!!globalThis.chrome?.runtime?.id;
const local=createRepository({get:async()=>JSON.parse(localStorage.getItem('ia-tec')||'null'),set:async s=>localStorage.setItem('ia-tec',JSON.stringify(s))});
async function request(m){if(extension)return chrome.runtime.sendMessage(m);switch(m.type){case 'GET_STATE':return {ok:true,state:await local.read()};case 'SAVE_DRAFT':return local.saveDraft(m.expectedRevision,m.draft);case 'SAVE_PREFERENCES':return local.preferences(m.preferences);case 'CLEAR_DRAFT':return local.clear(m.expectedRevision);case 'IMPORT_CAPTURE':return local.importCapture(m.id,m.draft);case 'REJECT_CAPTURE':return local.rejectCapture(m.id,m.notice);}}
let draft=emptyDraft(),preferences={theme:'system',previewTheme:'follow',split:45},queue=Promise.resolve(),savedRange=null,ready=false,epoch=0;
const editor=createEditor($('editor'),{html:'',onChange:html=>{if(!ready)return;draft.resultHtml=html;draft.edited=true;updateCounts();save();}});
editor.root.setAttribute('aria-label','Resultado editável');
const images=setupImages({editor,getDraft:()=>draft,getPreferences:()=>preferences,savePreferences:changes=>{Object.assign(preferences,changes);savePreferences();}});
editor.root.addEventListener('copy',event=>{
 const selection=getSelection();if(!selection.rangeCount||selection.isCollapsed)return;
 const range=selection.getRangeAt(0);if(!editor.root.contains(range.startContainer)||!editor.root.contains(range.endContainer))return;
 const payload=serializeClipboard(editor.root,range);
 if(event.clipboardData){event.preventDefault();event.stopImmediatePropagation();event.clipboardData.setData('text/html',payload.html);event.clipboardData.setData('text/plain',payload.text);}
},true);
function notice(text,error=false){$('notice').textContent=text;$('notice').classList.toggle('error',error);}
function enqueue(fn){queue=queue.then(fn).catch(e=>{notice(e.message||'Não foi possível salvar. Mantenha esta aba aberta e copie o texto.',true);$('save-state').textContent='Não salvo';});return queue;}
function save(){const snapshot=structuredClone(draft),saveEpoch=epoch;$('save-state').textContent='Salvando…';return enqueue(async()=>{if(saveEpoch!==epoch)return;const response=await request({type:'SAVE_DRAFT',expectedRevision:draft.revision,draft:snapshot});if(!response.ok){if(response.reason==='conflict'){applyDraft(response.state.draft);notice('Uma nova captura foi carregada.');}else throw Error(response.error||'Não foi possível salvar.');return;}draft.revision=response.state.draft.revision;$('save-state').textContent='Salvo neste navegador';});}
function updateCounts(){images.update();const text=editor.root.textContent.trim();$('word-count').textContent=`${text?text.split(/\s+/).length:0} palavras`;$('copy-all').disabled=!text;$('source-change').textContent=draft.sourceChanged?'A origem mudou. Gere novamente para substituir seus ajustes.':draft.edited?'Resultado editado por você.':'Sua resposta será convertida aqui.';}
function showOriginal(){const r=convertInput(draft.source);$('original').innerHTML=r.html;}
function applyDraft(value){epoch++;ready=false;draft=structuredClone(value);$('source').value=draft.source.text||draft.source.html||'';$('format').value=draft.source.format||'auto';editor.setHtml(draft.resultHtml);showOriginal();savedRange=null;$('copy-selection').disabled=true;ready=true;updateCounts();$('save-state').textContent='Salvo neste navegador';images.refresh().catch(e=>notice(e.message,true));}
function theme(){const dark=preferences.theme==='dark'||(preferences.theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches);const value=dark?'dark':'light';document.documentElement.dataset.theme=value;$('editor-shell').dataset.theme=preferences.previewTheme==='follow'?value:preferences.previewTheme;$('theme').value=preferences.theme;$('preview').value=preferences.previewTheme;$('workspace').style.setProperty('--split',preferences.split+'%');$('divider').setAttribute('aria-valuenow',preferences.split);}
async function load(){const r=await request({type:'GET_STATE'});if(!r.ok)throw Error(r.error);preferences={...preferences,...r.state.preferences};theme();
 if(r.state.pending){const p=r.state.pending;const source={html:p.html,text:p.text,format:'auto'};const converted=convertInput(source);if(!converted.text.trim()){const message='A captura não contém texto utilizável. O rascunho anterior foi preservado.';const rejected=await request({type:'REJECT_CAPTURE',id:p.id,notice:message});applyDraft(rejected.state?.draft||r.state.draft);notice(message,true);return;}const imported=await request({type:'IMPORT_CAPTURE',id:p.id,draft:{...emptyDraft(),source,resultHtml:converted.html,provider:p.provider,sourceUrl:p.sourceUrl}});if(!imported.ok){if(imported.state)return load();throw Error(imported.error||'Não foi possível importar.');}applyDraft(imported.state.draft);$('show-original').click();notice(converted.warnings.join(' ')||'Resposta capturada. Edite o resultado e copie para suas anotações.');}
 else {applyDraft(r.state.draft);if(r.state.notice)notice(r.state.notice,true);}
 $('provider').textContent=draft.provider==='claude'?'Claude':draft.provider==='chatgpt'?'ChatGPT':draft.provider==='gemini'?'Gemini':'Entrada manual';$('origin-label').textContent=draft.provider?`Resposta do ${$('provider').textContent} • Uma nova captura substitui este conteúdo.`:'Cole uma resposta ou capture pelo ícone da extensão.';
}
function convertSource(force=false){showOriginal();if(draft.edited&&!force){draft.sourceChanged=true;updateCounts();save();return;}const r=convertInput(draft.source);editor.setHtml(r.html);draft.resultHtml=r.html;draft.edited=false;draft.sourceChanged=false;updateCounts();save();if(r.warnings.length)notice(r.warnings.join(' '));}
$('source').addEventListener('input',()=>{draft.source={text:$('source').value,html:'',format:$('format').value};convertSource();});
$('source').addEventListener('paste',e=>{e.preventDefault();const text=e.clipboardData.getData('text/plain'),html=e.clipboardData.getData('text/html');const field=$('source');if(field.value&&!(field.selectionStart===0&&field.selectionEnd===field.value.length)){field.setRangeText(text,field.selectionStart,field.selectionEnd,'end');draft.source={text:field.value,html:'',format:$('format').value};}else{field.value=text||html;draft.source={text,html,format:$('format').value};}convertSource();});
$('format').addEventListener('change',()=>{draft.source.format=$('format').value;convertSource();});
$('regenerate').onclick=()=>{if(draft.edited&&!confirm('Substituir o resultado editado por uma nova conversão da origem?'))return;convertSource(true);};
for(const id of ['show-text','show-original'])$(id).onclick=()=>{const visual=id==='show-original';$('source').hidden=visual;$('original').hidden=!visual;$('show-text').setAttribute('aria-pressed',!visual);$('show-original').setAttribute('aria-pressed',visual);};
for(const [id,key] of [['theme','theme'],['preview','previewTheme']])$(id).onchange=()=>{preferences[key]=$(id).value;theme();enqueue(async()=>{const r=await request({type:'SAVE_PREFERENCES',preferences});if(!r.ok)throw Error(r.error);});};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme);
document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&!s.isCollapsed&&editor.root.contains(s.anchorNode)&&editor.root.contains(s.focusNode)){savedRange=s.getRangeAt(0).cloneRange();$('copy-selection').disabled=false;}else if(!['copy-selection','copy-all'].includes(document.activeElement?.id)){savedRange=null;$('copy-selection').disabled=true;}});
for(const id of ['copy-all','copy-selection'])$(id).addEventListener('mousedown',e=>e.preventDefault());
async function copy(partial){try{if(partial&&!savedRange)throw Error('Selecione um trecho no resultado.');await copyFormatted(serializeClipboard(editor.root,partial?savedRange:null));notice(partial?'Seleção copiada com formatação. Cole no editor do TEC.':'Texto copiado com formatação. Cole no editor do TEC.');}catch(e){notice(e.message?.includes('Selecione')?e.message:'Não foi possível copiar automaticamente. Selecione o texto no resultado e use Ctrl+C.',true);}}
$('copy-all').onclick=()=>copy(false);$('copy-selection').onclick=()=>copy(true);
$('clear').onclick=()=>{if((draft.source.text||draft.resultHtml)&&!confirm('Limpar a origem e o resultado deste rascunho?'))return;enqueue(async()=>{const r=await request({type:'CLEAR_DRAFT',expectedRevision:draft.revision});if(!r.ok)throw Error(r.error||'O rascunho mudou. Tente novamente.');applyDraft(r.state.draft);$('provider').textContent='Entrada manual';$('origin-label').textContent='Cole uma resposta ou capture pelo ícone da extensão.';notice('Rascunho limpo.');});};
function setSplit(value){preferences.split=Math.max(25,Math.min(70,Math.round(value)));theme();}
$('divider').addEventListener('pointerdown',e=>{e.preventDefault();$('divider').setPointerCapture(e.pointerId);});
$('divider').addEventListener('pointermove',e=>{if(!$('divider').hasPointerCapture(e.pointerId))return;const box=$('workspace').getBoundingClientRect();setSplit((e.clientX-box.left)/box.width*100);});
function savePreferences(){enqueue(()=>request({type:'SAVE_PREFERENCES',preferences}));}
$('divider').addEventListener('pointerup',e=>{$('divider').releasePointerCapture(e.pointerId);savePreferences();});
$('divider').addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();setSplit(preferences.split+(e.key==='ArrowLeft'?-2:2));savePreferences();}});
if(extension)chrome.runtime.onMessage.addListener(m=>{if(m.type==='STATE_CHANGED')enqueue(load);});
enqueue(load);


