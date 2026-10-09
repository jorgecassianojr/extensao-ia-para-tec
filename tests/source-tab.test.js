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
test('ativa a conversa escolhida antes da captura',async()=>{
 const calls=[];const api={tabs:{query:async()=>[claude,gpt],update:async(id)=>calls.push(['tab',id]),get:async()=>gpt},windows:{update:async id=>calls.push(['window',id])}};
 assert.equal(await resolveSourceTab(api,{id:3,url:'https://example.org'}),gpt);assert.deepEqual(calls,[['window',1],['tab',2]]);
});
