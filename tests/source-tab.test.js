import test from 'node:test';import assert from 'node:assert/strict';
import {isConversation,selectSourceTab,resolveSourceTab} from '../src/capture/source-tab.js';
const claude={id:1,windowId:1,url:'https://claude.ai/chat/one',lastAccessed:10,status:'complete'};
const gpt={id:2,windowId:1,url:'https://chatgpt.com/g/project/c/two',lastAccessed:20,status:'complete'};
test('prioriza conversa do clique e depois a aba de conversa acessada mais recentemente',()=>{
 assert.equal(selectSourceTab(claude,[claude,gpt]),claude);
 assert.equal(selectSourceTab({url:'https://example.org'},[claude,gpt]),gpt);
 assert.equal(selectSourceTab({url:'https://chatgpt.com/'},[claude]),claude);
 assert.equal(selectSourceTab({},[{url:'https://claude.ai/new'}]),null);
 for(const url of ['https://chatgpt.com/','https://claude.ai/new','https://chatgpt.com.evil/c/one','https://example.org/c/one'])assert.equal(isConversation(url),false);
});
test('conversas do Gemini são reconhecidas, inclusive em outra conta e em Gems',()=>{
 for(const url of ['https://gemini.google.com/app/5ec93419db3b8af5','https://gemini.google.com/u/1/app/5ec93419db3b8af5','https://gemini.google.com/gem/abc123/5ec93419db3b8af5'])assert.equal(isConversation(url),true,url);
 for(const url of ['https://gemini.google.com/app','https://gemini.google.com/u/1/app','https://gemini.google.com/gem/abc123','https://gemini.google.com/search','https://gemini.google.com.evil/app/one'])assert.equal(isConversation(url),false,url);
 const gemini={id:4,windowId:1,url:'https://gemini.google.com/app/5ec93419db3b8af5',lastAccessed:30};
 assert.equal(selectSourceTab({url:'https://example.org'},[claude,gpt,gemini]),gemini);
});
test('ativa a conversa escolhida antes da captura',async()=>{
 const calls=[];let query;const api={tabs:{query:async value=>{query=value;return [claude,gpt];},update:async(id)=>calls.push(['tab',id]),get:async()=>gpt},windows:{update:async id=>calls.push(['window',id])}};
 assert.equal(await resolveSourceTab(api,{id:3,url:'https://example.org'}),gpt);assert.deepEqual(calls,[['window',1],['tab',2]]);assert.ok(query.url.includes('https://gemini.google.com/*'));
});
