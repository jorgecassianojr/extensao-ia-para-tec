import {visible,collect,stopping} from './shared.js';
export function locateGemini(document) {
 const latest=Array.from(document.querySelectorAll('model-response')).filter(visible).at(-1);
 const busy=latest?.querySelector('.markdown[aria-busy="true"],.model-response-label-announcer[aria-busy="true"]');
 if(stopping(document)||busy||Array.from(document.querySelectorAll('button.send-button.stop')).some(visible)) return {ok:false,reason:'streaming'};
 if(!latest) return {ok:false,reason:'unknown-layout'};
 const blocks=Array.from(latest.querySelectorAll('message-content .markdown')).filter(visible);
 if(!blocks.length) return {ok:false,reason:'unknown-layout'};
 const parts=blocks.flatMap(columnParts);
 return {ok:true,blocks,root:latest,provider:'gemini',parts:parts.length?parts:blocks,unclip:true};
}
export function extractGemini(document) {const r=locateGemini(document);return r.ok?collect(r.blocks,r.provider,document):r;}
// Gemini stretches .markdown and its table wrappers to the whole chat width and
// centers a narrower text column with margins/padding. The PNG frame is the
// content inside those full-width wrappers, not the wrappers themselves.
function columnParts(block) {
 const width=block.getBoundingClientRect().width,parts=[],style=node=>node.ownerDocument.defaultView.getComputedStyle(node);
 const wrapper=node=>(node.tagName==='DIV'||node.tagName.includes('-'))&&node.children.length&&!Array.from(node.childNodes).some(n=>n.nodeType===3&&n.textContent.trim());
 const painted=style=>style.backgroundColor!=='rgba(0, 0, 0, 0)'||parseFloat(style.borderTopWidth)||parseFloat(style.borderLeftWidth);
 (function walk(node){
  for(const child of node.children){
   if(style(child).display==='contents'){walk(child);continue;}
   const box=child.getBoundingClientRect();if(!box.width||!box.height)continue;
   if(box.width>=width-1&&wrapper(child)&&!painted(style(child)))walk(child);else parts.push(child);
  }
 })(block);
 return parts;
}
