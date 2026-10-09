import {visible,collect,stopping} from './shared.js';
export function locateClaude(document) {
 const messages=Array.from(document.querySelectorAll('[data-testid="assistant-message"]')).filter(visible);
 const latest=messages.at(-1);
 if(stopping(document)||latest?.getAttribute('data-is-streaming')==='true') return {ok:false,reason:'streaming'};
 if(!latest) return {ok:false,reason:'unknown-layout'};
 const blocks=Array.from(latest.querySelectorAll('[data-perf-reply-text]')).filter(visible);
 if(!blocks.length) return {ok:false,reason:'unknown-layout'};
 return {ok:true,blocks,root:latest,provider:'claude'};
}
export function extractClaude(document) {const r=locateClaude(document);return r.ok?collect(r.blocks,r.provider,document):r;}
