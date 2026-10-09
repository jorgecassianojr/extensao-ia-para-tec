import test from 'node:test';import assert from 'node:assert/strict';
import {createRepository} from '../src/state/repository.js';
function repo(){let value;return createRepository({get:async()=>structuredClone(value),set:async x=>{value=structuredClone(x);}});}
test('nova captura substitui edições e rejeita gravação atrasada',async()=>{
 const r=repo();await r.stage({id:'a',order:1,html:'A'});await r.importCapture('a',{source:{text:'A'},resultHtml:'A'});
 const a=await r.read();await r.stage({id:'b',order:2,html:'B'});await r.importCapture('b',{source:{text:'B'},resultHtml:'B'});
 assert.equal((await r.saveDraft(a.draft.revision,{...a.draft,resultHtml:'Antiga editada'})).ok,false);assert.equal((await r.read()).draft.resultHtml,'B');
});
test('captura antiga não substitui a mais recente',async()=>{
 const r=repo();await r.stage({id:'b',order:2});assert.equal((await r.stage({id:'a',order:1})).ok,false);assert.equal((await r.read()).pending.id,'b');
});
test('sem conversa aberta limpa conteúdo e pendência, preservando preferências',async()=>{
 const r=repo();await r.preferences({theme:'dark'});await r.stage({id:'a',order:1});await r.importCapture('a',{resultHtml:'Antigo'});const previous=await r.read();await r.empty('Nenhuma conversa');const current=await r.read();
 assert.equal(current.draft.resultHtml,'');assert.equal(current.pending,null);assert.equal(current.preferences.theme,'dark');assert.equal((await r.saveDraft(previous.draft.revision,previous.draft)).ok,false);
});
test('falha de persistência não altera estado confirmado',async()=>{
 let v,fail=false;const r=createRepository({get:async()=>v,set:async x=>{if(fail)throw Error('quota');v=structuredClone(x);}});
 await r.stage({id:'a',order:1});fail=true;await assert.rejects(r.importCapture('a',{resultHtml:'Nova'}),/quota/);assert.equal((await r.read()).draft.resultHtml,'');
});
