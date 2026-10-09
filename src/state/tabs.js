export function createTabManager(api,url) {
 let queue=Promise.resolve(),createdId=null;
 return ()=>{const job=queue.then(async()=>{
  let tab;
  if(api.runtime?.getContexts){const contexts=await api.runtime.getContexts({contextTypes:['TAB'],documentUrls:[url]});const c=contexts.find(c=>c.tabId>=0);if(c){tab={id:c.tabId,windowId:c.windowId};createdId=null;}
   // Keep the just-created tab reserved until its extension context is registered.
   if(!tab&&createdId!==null){try{const candidate=await api.tabs.get(createdId);if(candidate.status==='loading'||candidate.pendingUrl===url||candidate.url===url)tab=candidate;}catch{} }
  }else{const tabs=await api.tabs.query({});tab=tabs.find(t=>t.url===url||t.pendingUrl===url);}
  if(!tab){tab=await api.tabs.create({url,active:true});createdId=tab.id;}
  else tab=await api.tabs.update(tab.id,{active:true});
  if(tab.windowId!=null)await api.windows.update(tab.windowId,{focused:true});return tab.id;
 });queue=job.catch(()=>{});return job;};
}
