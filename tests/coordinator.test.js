import test from 'node:test';import assert from 'node:assert/strict';
import {createTabManager} from '../src/state/tabs.js';
test('cliques simultâneos e reinício reutilizam a mesma aba',async()=>{
 const tabs=[];const api={tabs:{query:async()=>tabs,create:async o=>{await new Promise(r=>setTimeout(r,5));const t={id:7,windowId:1,...o};tabs.push(t);return t;},update:async id=>tabs.find(t=>t.id===id)},windows:{update:async()=>{}}};
 const a=createTabManager(api,'chrome-extension://abc/index.html');await Promise.all([a(),a(),a()]);assert.equal(tabs.length,1);
 await createTabManager(api,'chrome-extension://abc/index.html')();assert.equal(tabs.length,1);
});
test('encontra a própria aba sem permissão de ler URLs de outras abas',async()=>{
 let created=0;const api={runtime:{getContexts:async()=>[{tabId:5,windowId:1}]},tabs:{query:async()=>[{id:5}],create:async()=>{created++;return {id:6};},update:async id=>({id,windowId:1})},windows:{update:async()=>{}}};
 assert.equal(await createTabManager(api,'chrome-extension://abc/index.html')(),5);assert.equal(created,0);
});
