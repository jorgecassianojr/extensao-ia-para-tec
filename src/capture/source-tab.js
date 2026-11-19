export function isConversation(url){
 try{const u=new URL(url);return u.protocol==='https:'&&((u.hostname==='claude.ai'&&/^\/chat\/[^/]+/.test(u.pathname))||(u.hostname==='chatgpt.com'&&/\/c\/[^/]+/.test(u.pathname))||(u.hostname==='gemini.google.com'&&/^(\/u\/\d+)?\/(app|gem\/[^/]+)\/[^/]+/.test(u.pathname)));}catch{return false;}
}
export function selectSourceTab(clicked,tabs){
 if(isConversation(clicked?.url))return clicked;
 return tabs.filter(tab=>isConversation(tab.url)).sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0)||b.id-a.id)[0]||null;
}
export async function resolveSourceTab(api,clicked){
 const tabs=await api.tabs.query({url:['https://claude.ai/*','https://chatgpt.com/*','https://gemini.google.com/*']});
 const chosen=selectSourceTab(clicked,tabs);if(!chosen)return null;
 if(chosen.id!==clicked?.id){await api.windows.update(chosen.windowId,{focused:true});await api.tabs.update(chosen.id,{active:true});}
 // A discarded tab reloads when activated. Wait for that navigation before reading.
 const deadline=Date.now()+15000;
 while(Date.now()<deadline){const current=await api.tabs.get(chosen.id);if(current.status!=='loading')return isConversation(current.url)?current:null;await new Promise(resolve=>setTimeout(resolve,100));}
 throw Error('A conversa ainda está carregando. Aguarde e tente novamente.');
}
