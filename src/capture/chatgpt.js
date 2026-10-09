import {visible,collect,stopping} from './shared.js';
export function locateChatGPT(document) {
 if(stopping(document)) return {ok:false,reason:'streaming'};
 let messages=Array.from(document.querySelectorAll('[data-local-conversation-final-assistant="true"]')).filter(visible);
 let blockSelector='[data-markdown-text-style="assistant-message"]';
 if(!messages.length) {messages=Array.from(document.querySelectorAll('[data-message-author-role="assistant"]')).filter(visible);blockSelector='.markdown';}
 const latest=messages.at(-1);
 if(!latest) return {ok:false,reason:'unknown-layout'};
 if(latest.matches('[data-is-streaming="true"]')||latest.querySelector('[data-is-streaming="true"],.result-streaming')) return {ok:false,reason:'streaming'};
 const blocks=Array.from(latest.querySelectorAll(blockSelector)).filter(visible);
 if(!blocks.length) return {ok:false,reason:'unknown-layout'};
 return {ok:true,blocks,root:latest,provider:'chatgpt'};
}
export function extractChatGPT(document) {const r=locateChatGPT(document);return r.ok?collect(r.blocks,r.provider,document):r;}
