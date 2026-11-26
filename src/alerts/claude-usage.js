// Alertas do limite de 5 horas do Claude: ao chegar em 90% de uso e 30 minutos antes do reset.
// O uso vem de claude.ai/api/organizations/{org}/usage, o mesmo endpoint da página de uso do Claude;
// a organização é a do cookie lastActiveOrg. Funciona sem aba do Claude aberta, com login no Chrome.
export const USAGE_THRESHOLD=90;
export const BEFORE_RESET_MS=30*60*1000;
const SAME_WINDOW_MS=10*60*1000; // o horário de reset pode variar alguns segundos entre leituras
const POLL_ALARM='claude-uso-5h',WAKE_ALARM='claude-reset-30min',POLL_MINUTES=3,STORE='claudeUsageAlerts';

// Limite de sessão (5 h) da resposta de /usage, ou null quando o plano não tem esse limite ou a janela
// ainda não começou. Formato novo: limits[{kind,percent,resets_at}]; antigo: five_hour{utilization,resets_at}.
export function sessionLimit(usage){
 const hasList=Array.isArray(usage?.limits)&&usage.limits.length>0;
 const entry=hasList?usage.limits.find(limit=>limit.kind==='session'):null;
 const raw=hasList?(entry&&{percent:entry.percent,resetsAt:entry.resets_at}):(usage?.five_hour&&{percent:usage.five_hour.utilization,resetsAt:usage.five_hour.resets_at});
 const resetsAt=raw?.resetsAt?Date.parse(raw.resetsAt):NaN;
 if(!Number.isFinite(resetsAt)||typeof raw.percent!=='number')return null;
 return {percent:raw.percent,resetsAt};
}

// Quais avisos mostrar agora. `sent` registra o que já foi avisado na janela: {resetsAt,usage,reset}.
// wakeAt é quando verificar de novo para o aviso de 30 min (null se já avisado).
export function checkSession(limit,sent,now){
 if(!limit||limit.resetsAt<=now)return {alerts:[],sent,wakeAt:null};
 const sameWindow=Boolean(sent)&&Math.abs(sent.resetsAt-limit.resetsAt)<SAME_WINDOW_MS;
 const warnAt=limit.resetsAt-BEFORE_RESET_MS;
 const usage=limit.percent>=USAGE_THRESHOLD&&!(sameWindow&&sent.usage);
 const reset=now>=warnAt&&!(sameWindow&&sent.reset);
 const alerts=[...(usage?['usage']:[]),...(reset?['reset']:[])];
 const next={resetsAt:limit.resetsAt,usage:usage||(sameWindow&&sent.usage===true),reset:reset||(sameWindow&&sent.reset===true)};
 return {alerts,sent:next,wakeAt:next.reset?null:warnAt};
}

export function alertText(kind,limit,now){
 const at=new Date(limit.resetsAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
 if(kind==='usage')return {title:`Claude: ${USAGE_THRESHOLD}% do limite de 5 horas`,message:`Você já usou ${limit.percent}% do limite de 5 horas. Ele reseta às ${at}.`};
 const minutes=Math.max(1,Math.round((limit.resetsAt-now)/60000));
 return {title:'Claude: limite de 5 horas reseta em 30 min',message:`Faltam ${minutes} min para o reset (às ${at}). Uso atual: ${limit.percent}%.`};
}

export function createUsageWatcher(api,fetchImpl=fetch,now=Date.now){
 async function check(){
  try{
   const org=(await api.cookies.get({url:'https://claude.ai',name:'lastActiveOrg'}))?.value;
   if(!org)return; // sem login no Claude
   const response=await fetchImpl(`https://claude.ai/api/organizations/${encodeURIComponent(org)}/usage`,{credentials:'include'});
   if(!response.ok){console.warn('Alertas do Claude: /usage respondeu',response.status);return;}
   const limit=sessionLimit(await response.json());
   const {[STORE]:previous}=await api.storage.local.get(STORE);
   const time=now(),result=checkSession(limit,previous,time);
   // Salvo antes de notificar: se a notificação falhar, o aviso não se repete a cada 3 minutos.
   if(result.sent!==previous)await api.storage.local.set({[STORE]:result.sent});
   for(const kind of result.alerts){
    const {title,message}=alertText(kind,limit,time);
    await api.notifications.create(`${STORE}-${kind}-${limit.resetsAt}`,{type:'basic',iconUrl:'icons/128.png',title,message,priority:2});
   }
   if(result.wakeAt)await api.alarms.create(WAKE_ALARM,{when:result.wakeAt});
  }catch(error){console.warn('Alertas do Claude: verificação falhou',error);}
 }
 async function start(){
  api.alarms.onAlarm.addListener(alarm=>alarm.name===POLL_ALARM||alarm.name===WAKE_ALARM?check():undefined);
  if(!(await api.alarms.get(POLL_ALARM))){await api.alarms.create(POLL_ALARM,{periodInMinutes:POLL_MINUTES});await check();}
 }
 return {check,start};
}
