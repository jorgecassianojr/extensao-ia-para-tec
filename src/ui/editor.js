import {Jodit} from 'jodit';
import 'jodit/es2021/jodit.min.css';
import {sanitizeContent} from '../content/sanitize.js';
import {formatTables} from '../content/tables.js';
export function createEditor(element,{html,onChange}) {
 let setting=false,lastValue=html;
 const changed=()=>{const value=editor.value;if(!setting&&value!==lastValue){lastValue=value;onChange(value);}};
 const editor=Jodit.make(element,{language:'pt_br',height:'100%',minHeight:300,toolbarAdaptive:false,toolbarSticky:false,showCharsCounter:false,showWordsCounter:false,showXPathInStatusbar:false,statusbar:false,askBeforePasteHTML:false,askBeforePasteFromWord:false,defaultActionOnPaste:'insert_as_html',spellcheck:true,placeholder:'Seu texto formatado aparece aqui. Você pode editar, selecionar e copiar.',buttons:['undo','redo','|','paragraph','bold','italic','underline','strikethrough','|','ul','ol','|','link','table','hr','eraser'],disablePlugins:['image','imageProcessor','imageProperties','file','video','dragAndDrop','dragAndDropElement','poweredByJodit'],events:{change:()=>changed(),beforePaste:event=>{
  if(!event?.clipboardData)return;
  const h=event.clipboardData.getData('text/html');const t=event.clipboardData.getData('text/plain');
  const div=document.createElement('div');div.textContent=t;
  editor.s.insertHTML(sanitizeContent(h||div.innerHTML.replace(/\n/g,'<br>')).html);return false;
 }}});
 editor.editor.addEventListener('input',changed);
 editor.editor.addEventListener('paste',event=>{
  if(!event.clipboardData)return;
  event.preventDefault();event.stopImmediatePropagation();
  const html=event.clipboardData.getData('text/html'),text=event.clipboardData.getData('text/plain');
  const div=document.createElement('div');div.textContent=text;
  editor.s.insertHTML(sanitizeContent(html||div.innerHTML.replace(/\n/g,'<br>')).html);
  changed();
 },true);
 const setHtml=value=>{setting=true;editor.value=value;formatTables(editor.editor);lastValue=editor.value;editor.history.clear();setting=false;};setHtml(html);
 return {getHtml:()=>editor.value,setHtml,root:editor.editor,destroy:()=>editor.destruct()};
}
