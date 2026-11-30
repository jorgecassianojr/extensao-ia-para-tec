import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';
import {BANNERS_KEY,renderBanners,createBannerManager} from '../src/alerts/claude-banner.js';
const reset={id:'reset-1',title:'Claude: limite de 5 horas reseta em 1 hora',message:'Faltam 60 min para o reset (às 21:00). Uso atual: 40%.'};
const usage={id:'usage-1',title:'Claude: 90% do limite de 5 horas',message:'Você já usou 91% do limite de 5 horas.'};

function fakeStorage(initial){
 const data={[BANNERS_KEY]:initial},listeners=[];
 const local={get:async key=>({[key]:data[key]}),set:async values=>{for(const [key,value] of Object.entries(values)){const oldValue=data[key];data[key]=value;listeners.forEach(listener=>listener({[key]:{oldValue,newValue:value}},'local'));}}};
 return {data,storage:{local,onChanged:{addListener:listener=>listeners.push(listener)}}};
}
const page=()=>new JSDOM('<html><body><main>Claude</main></body></html>').window.document;
const cards=doc=>[...(doc.getElementById('ia-tec-claude-alerts')?.shadowRoot.querySelectorAll('.card')||[])];

test('mostra cada aviso pendente na página com título, mensagem e botão de fechar',()=>{
 const doc=page(),{storage}=fakeStorage([reset,usage]);
 renderBanners([reset,usage],doc,{storage});
 assert.equal(cards(doc).length,2);
 assert.match(cards(doc)[0].textContent,/reseta em 1 hora/);assert.match(cards(doc)[0].textContent,/às 21:00/);
 assert.equal(cards(doc)[0].querySelector('button').getAttribute('aria-label'),'Fechar aviso');
});
test('mostrar de novo não duplica o aviso',()=>{
 const doc=page(),{storage}=fakeStorage([reset]);
 renderBanners([reset],doc,{storage});renderBanners([reset],doc,{storage});
 assert.equal(cards(doc).length,1);
});
test('o texto do aviso entra como texto, não como HTML',()=>{
 const doc=page(),evil={id:'x',title:'<img src=x onerror=alert(1)>',message:'<b>oi</b>'},{storage}=fakeStorage([evil]);
 renderBanners([evil],doc,{storage});
 assert.equal(cards(doc)[0].querySelector('img'),null);assert.match(cards(doc)[0].textContent,/<b>oi<\/b>/);
});
test('o aviso só some ao clicar no ×, e o fechamento fica salvo',async()=>{
 const doc=page(),{data,storage}=fakeStorage([reset,usage]);
 renderBanners([reset,usage],doc,{storage});
 cards(doc)[0].querySelector('button').click();
 await new Promise(resolve=>setTimeout(resolve,0));
 assert.deepEqual(cards(doc).map(card=>card.dataset.id),['usage-1']);
 assert.deepEqual(data[BANNERS_KEY],[usage]);
 cards(doc)[0].querySelector('button').click();
 await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(doc.getElementById('ia-tec-claude-alerts'),null);
});
test('fechar numa aba tira o aviso das outras abas do Claude',async()=>{
 const first=page(),second=page(),shared=fakeStorage([reset]);
 renderBanners([reset],first,{storage:shared.storage});renderBanners([reset],second,{storage:shared.storage});
 cards(first)[0].querySelector('button').click();
 await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(cards(second).length,0);
});

function fakeChrome(stored,tabs=[{id:7,url:'https://claude.ai/chat/1'}]){
 const {data,storage}=fakeStorage(stored),calls={injected:[],queries:[]};
 const api={storage,
  tabs:{query:async query=>{calls.queries.push(query);return tabs;},onUpdated:{addListener:listener=>{calls.onUpdated=listener;}}},
  scripting:{executeScript:async options=>{calls.injected.push(options);return [];}}};
 return {api,data,calls};
}

test('novo aviso fica salvo e aparece nas abas do Claude abertas',async()=>{
 const {api,data,calls}=fakeChrome(undefined,[{id:7},{id:8}]);
 await createBannerManager(api).add(reset);
 assert.deepEqual(data[BANNERS_KEY],[reset]);
 assert.deepEqual(calls.queries,[{url:'https://claude.ai/*'}]);
 assert.deepEqual(calls.injected.map(call=>call.target.tabId),[7,8]);
 assert.equal(calls.injected[0].func,renderBanners);assert.deepEqual(calls.injected[0].args,[[reset]]);
});
test('o mesmo aviso não é salvo duas vezes',async()=>{
 const {api,data}=fakeChrome([reset]);
 await createBannerManager(api).add(reset);
 assert.deepEqual(data[BANNERS_KEY],[reset]);
});
test('aba do Claude que termina de carregar recebe os avisos ainda não fechados',async()=>{
 const {api,calls}=fakeChrome([reset]);
 createBannerManager(api).start();
 await calls.onUpdated(9,{status:'loading'},{url:'https://claude.ai/new'});
 await calls.onUpdated(9,{status:'complete'},{url:'https://chatgpt.com/'});
 await calls.onUpdated(9,{status:'complete'},{url:'https://claude.ai/new'});
 assert.deepEqual(calls.injected.map(call=>call.target.tabId),[9]);
});
test('sem avisos pendentes nada é injetado',async()=>{
 const {api,calls}=fakeChrome([]);
 createBannerManager(api).start();
 await calls.onUpdated(9,{status:'complete'},{url:'https://claude.ai/new'});
 assert.equal(calls.injected.length,0);
});
test('falha ao injetar numa aba não impede as outras',async()=>{
 const {api,calls}=fakeChrome(undefined,[{id:7},{id:8}]);
 api.scripting.executeScript=async options=>{calls.injected.push(options);if(options.target.tabId===7)throw new Error('aba fechada');return [];};
 await createBannerManager(api).add(reset);
 assert.deepEqual(calls.injected.map(call=>call.target.tabId),[7,8]);
});
