import {extractClaude} from './claude.js';
import {extractChatGPT} from './chatgpt.js';
export function extractActiveResponse(document,url) {
 let host;try{host=new URL(url).hostname;}catch{return {ok:false,reason:'unsupported'};}
 const result=host==='claude.ai'?extractClaude(document):host==='chatgpt.com'?extractChatGPT(document):{ok:false,reason:'unsupported'};
 if(result.ok) Object.assign(result.capture,{sourceUrl:url,capturedAt:Date.now()});
 return result;
}
