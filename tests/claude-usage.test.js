import test from 'node:test';import assert from 'node:assert/strict';
import {sessionLimit,checkSession,alertText,createUsageWatcher} from '../src/alerts/claude-usage.js';
const MIN=60*1000,RESET=Date.parse('2026-11-26T18:00:00Z');
const usage=(percent,resetsAt='2026-11-26T18:00:00Z')=>({limits:[{kind:'session',percent,resets_at:resetsAt},{kind:'weekly_all',percent:10,resets_at:'2026-11-30T00:00:00Z'}]});

test('lê o limite de 5 horas no formato novo e no antigo',()=>{
 assert.deepEqual(sessionLimit(usage(42)),{percent:42,resetsAt:RESET});
 assert.deepEqual(sessionLimit({five_hour:{utilization:55,resets_at:'2026-11-26T18:00:00Z'},seven_day:null}),{percent:55,resetsAt:RESET});
});
test('sem limite de 5 horas ou sem janela ativa não há limite',()=>{
 assert.equal(sessionLimit({limits:[{kind:'weekly_all',percent:10,resets_at:'2026-11-30T00:00:00Z'}]}),null);
 assert.equal(sessionLimit({five_hour:{utilization:0,resets_at:null}}),null);
 assert.equal(sessionLimit({five_hour:null}),null);
 assert.equal(sessionLimit(null),null);
});
test('avisa 90% uma vez por janela',()=>{
 const limit={percent:91,resetsAt:RESET},now=RESET-2*60*MIN;
 const first=checkSession(limit,undefined,now);
 assert.deepEqual(first.alerts,['usage']);
 assert.deepEqual(checkSession({percent:95,resetsAt:RESET},first.sent,now+3*MIN).alerts,[]);
});
test('abaixo de 90% e longe do reset não avisa e agenda o despertar para 1 hora antes',()=>{
 const result=checkSession({percent:89,resetsAt:RESET},undefined,RESET-2*60*MIN);
 assert.deepEqual(result.alerts,[]);
 assert.equal(result.wakeAt,RESET-60*MIN);
});
test('avisa o reset a partir de 1 hora antes, uma vez por janela',()=>{
 assert.deepEqual(checkSession({percent:20,resetsAt:RESET},undefined,RESET-61*MIN).alerts,[]);
 const warned=checkSession({percent:20,resetsAt:RESET},undefined,RESET-60*MIN);
 assert.deepEqual(warned.alerts,['reset']);
 assert.equal(warned.wakeAt,null);
 assert.deepEqual(checkSession({percent:20,resetsAt:RESET},warned.sent,RESET-57*MIN).alerts,[]);
});
test('os dois avisos podem sair juntos',()=>{
 assert.deepEqual(checkSession({percent:93,resetsAt:RESET},undefined,RESET-10*MIN).alerts,['usage','reset']);
});
test('uma janela nova volta a avisar; pequena variação do horário é a mesma janela',()=>{
 const sent=checkSession({percent:95,resetsAt:RESET},undefined,RESET-10*MIN).sent;
 assert.deepEqual(checkSession({percent:95,resetsAt:RESET+1500},sent,RESET-9*MIN).alerts,[]);
 const next=RESET+5*60*MIN;
 assert.deepEqual(checkSession({percent:95,resetsAt:next},sent,next-4*60*MIN).alerts,['usage']);
});
test('não altera o estado anterior',()=>{
 const sent=Object.freeze({resetsAt:RESET,usage:false,reset:false});
 const result=checkSession({percent:95,resetsAt:RESET},sent,RESET-10*MIN);
 assert.equal(sent.usage,false);assert.equal(result.sent.usage,true);
});
test('reset já passado não avisa',()=>{
 assert.deepEqual(checkSession({percent:95,resetsAt:RESET},undefined,RESET+MIN).alerts,[]);
});
test('textos em português com porcentagem e minutos restantes',()=>{
 const usageText=alertText('usage',{percent:91,resetsAt:RESET},RESET-60*MIN);
 assert.match(usageText.title,/90%/);assert.match(usageText.message,/91%/);
 const resetText=alertText('reset',{percent:40,resetsAt:RESET},RESET-29*MIN);
 assert.match(resetText.title,/1 hora/);assert.match(resetText.message,/29 min/);assert.match(resetText.message,/40%/);
});

function fakeChrome({cookie='org-1',stored}={}){
 const calls={notifications:[],alarms:[],fetched:[]},storage={claudeUsageAlerts:stored};
 const api={
  cookies:{get:async()=>cookie?{value:cookie}:null},
  storage:{local:{get:async key=>({[key]:storage[key]}),set:async values=>Object.assign(storage,values)}},
  notifications:{create:async(id,options)=>calls.notifications.push({id,...options})},
  alarms:{create:async(name,info)=>calls.alarms.push({name,...info}),get:async()=>undefined,onAlarm:{addListener:listener=>{calls.listener=listener;}}}
 };
 return {api,calls,storage};
}
const respond=body=>async url=>({ok:true,url,json:async()=>body});

test('verificação busca o uso da organização ativa e mostra a notificação',async()=>{
 const {api,calls,storage}=fakeChrome();
 const fetchImpl=async(url,options)=>{calls.fetched.push({url,options});return respond(usage(92))(url);};
 await createUsageWatcher(api,fetchImpl,()=>RESET-2*60*MIN).check();
 assert.equal(calls.fetched[0].url,'https://claude.ai/api/organizations/org-1/usage');
 assert.equal(calls.fetched[0].options.credentials,'include');
 assert.equal(calls.notifications.length,1);assert.match(calls.notifications[0].message,/92%/);
 assert.equal(storage.claudeUsageAlerts.usage,true);
 assert.deepEqual(calls.alarms,[{name:'claude-reset-1h',when:RESET-60*MIN}]);
});
test('sem login no Claude ou com erro da API não notifica nem quebra',async()=>{
 const noLogin=fakeChrome({cookie:null});
 await createUsageWatcher(noLogin.api,respond(usage(99)),()=>RESET-60*MIN).check();
 assert.equal(noLogin.calls.notifications.length,0);
 const failing=fakeChrome();
 await createUsageWatcher(failing.api,async()=>({ok:false,status:403}),()=>RESET-60*MIN).check();
 await createUsageWatcher(failing.api,async()=>{throw new Error('offline');},()=>RESET-60*MIN).check();
 assert.equal(failing.calls.notifications.length,0);
});
test('start cria a verificação periódica e responde aos dois alarmes',async()=>{
 const {api,calls}=fakeChrome();let checks=0;
 const watcher=createUsageWatcher(api,async()=>{checks++;return {ok:true,json:async()=>({limits:[]})};},()=>RESET-60*MIN);
 await watcher.start();
 assert.deepEqual(calls.alarms[0],{name:'claude-uso-5h',periodInMinutes:3});
 const before=checks;
 await calls.listener({name:'claude-reset-1h'});await calls.listener({name:'claude-uso-5h'});await calls.listener({name:'outro'});
 assert.equal(checks-before,2);
});
test('a CSP da extensão deixa o service worker consultar claude.ai',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const path of ['extension/manifest.json','extensao-chrome/manifest.json']){
  const csp=JSON.parse(await readFile(new URL(`../${path}`,import.meta.url))).content_security_policy.extension_pages;
  const connect=csp.split(';').map(part=>part.trim()).find(part=>part.startsWith('connect-src')).split(/\s+/);
  assert.ok(connect.includes('https://claude.ai'),`${path}: connect-src não inclui https://claude.ai`);
 }
});
test('cada aviso disparado também vai para a tela do Claude',async()=>{
 const {api}=fakeChrome(),shown=[];
 await createUsageWatcher(api,respond(usage(92)),()=>RESET-30*MIN,async banner=>shown.push(banner)).check();
 assert.deepEqual(shown.map(banner=>banner.id),[`usage-${RESET}`,`reset-${RESET}`]);
 assert.match(shown[1].title,/reseta em 1 hora/);assert.match(shown[1].message,/30 min/);
});
