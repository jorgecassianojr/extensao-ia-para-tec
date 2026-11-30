// Aviso fixo nas abas do claude.ai: fica na tela até a pessoa clicar no ×, mesmo depois de recarregar a página
// ou abrir outra aba do Claude. Os avisos ainda não fechados ficam no storage; fechar numa aba fecha em todas.
export const BANNERS_KEY='claudeUsageBanners';
const CLAUDE_TABS='https://claude.ai/*';

// Roda dentro da página do Claude via executeScript, por isso é autocontida (constantes repetidas aqui dentro).
// Recebe a lista completa de avisos pendentes e deixa a tela igual a ela.
export function renderBanners(banners,doc=document,api=chrome){
 const KEY='claudeUsageBanners',HOST='ia-tec-claude-alerts';
 const style=`
  .stack{position:fixed;top:16px;right:16px;z-index:2147483647;display:flex;flex-direction:column;gap:10px;width:min(360px,calc(100vw - 32px));font-family:"Source Sans Pro","Trebuchet MS",Tahoma,sans-serif}
  .card{position:relative;box-sizing:border-box;padding:12px 44px 12px 14px;background:#fff;color:#333;border:1px solid #d5d5d5;border-left:5px solid #256b87;border-radius:5px;box-shadow:0 6px 24px rgba(0,0,0,.28)}
  strong{display:block;font-size:16px;font-weight:600;line-height:1.25}
  p{margin:4px 0 0;font-size:14px;line-height:1.4;color:#444}
  button{position:absolute;top:8px;right:8px;width:30px;height:30px;border:0;border-radius:5px;background:transparent;color:#333;font-size:22px;line-height:1;cursor:pointer}
  button:hover{background:#e9eff1}
  button:focus-visible{outline:2px solid #1879ab;outline-offset:1px}`;
 const sync=list=>{
  let host=doc.getElementById(HOST);
  if(!list.length){host?.remove();return;}
  if(!host){
   host=doc.createElement('div');host.id=HOST;
   const root=host.attachShadow({mode:'open'});
   const sheet=doc.createElement('style');sheet.textContent=style;
   const stack=doc.createElement('div');stack.className='stack';stack.setAttribute('role','region');stack.setAttribute('aria-label','Avisos do limite do Claude');
   root.append(sheet,stack);doc.documentElement.append(host);
  }
  const stack=host.shadowRoot.querySelector('.stack'),ids=new Set(list.map(banner=>banner.id));
  for(const card of [...stack.children])if(!ids.has(card.dataset.id))card.remove();
  const shown=new Set([...stack.children].map(card=>card.dataset.id));
  for(const banner of list.filter(item=>!shown.has(item.id))){
   const card=doc.createElement('div');card.className='card';card.dataset.id=banner.id;card.setAttribute('role','alert');
   const title=doc.createElement('strong');title.textContent=banner.title;
   const message=doc.createElement('p');message.textContent=banner.message;
   const close=doc.createElement('button');close.type='button';close.textContent='×';close.title='Fechar';close.setAttribute('aria-label','Fechar aviso');
   close.addEventListener('click',async()=>{
    card.remove();
    const {[KEY]:current=[]}=await api.storage.local.get(KEY);
    await api.storage.local.set({[KEY]:current.filter(item=>item.id!==banner.id)});
   });
   card.append(title,message,close);stack.append(card);
  }
 };
 sync(banners);
 // Um ouvinte por página: acompanha avisos novos e fechamentos feitos em outras abas.
 const view=doc.defaultView;
 if(view&&!view.__iaTecClaudeAlerts){
  view.__iaTecClaudeAlerts=true;
  api.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[KEY])sync(changes[KEY].newValue||[]);});
 }
}

export function createBannerManager(api){
 async function pending(){return (await api.storage.local.get(BANNERS_KEY))[BANNERS_KEY]||[];}
 async function show(tabs){
  const banners=await pending();
  if(!banners.length)return;
  await Promise.all(tabs.map(tab=>api.scripting.executeScript({target:{tabId:tab.id},func:renderBanners,args:[banners]})
   .catch(error=>console.warn('Alertas do Claude: não foi possível mostrar o aviso na aba',error))));
 }
 async function add(banner){
  const banners=await pending();
  if(!banners.some(item=>item.id===banner.id))await api.storage.local.set({[BANNERS_KEY]:[...banners,banner]});
  await show(await api.tabs.query({url:CLAUDE_TABS}));
 }
 function start(){
  api.tabs.onUpdated.addListener((tabId,change,tab)=>change.status==='complete'&&tab.url?.startsWith('https://claude.ai/')?show([{id:tabId}]):undefined);
 }
 return {add,start};
}
