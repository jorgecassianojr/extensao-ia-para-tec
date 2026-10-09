export const emptyDraft=()=>({revision:0,captureId:null,source:{html:'',text:'',format:'auto'},resultHtml:'',edited:false,sourceChanged:false});
export function createRepository(storage) {
 let queue=Promise.resolve();
 const read=async()=>({...{draft:emptyDraft(),preferences:{theme:'system',previewTheme:'follow',split:45},pending:null,lastOrder:0,notice:''},...await storage.get()});
 function change(fn){const job=queue.then(async()=>{const state=await read();const result=fn(state);if(result?.ok===false)return {...result,state};await storage.set(state);return {ok:true,state};});queue=job.catch(()=>{});return job;}
 return {
  read:()=>queue.then(read),
  stage:capture=>change(s=>{if(capture.order<=Math.max(s.lastOrder,s.pending?.order||0))return {ok:false};s.pending=capture;s.notice='';}),
  importCapture:(id,draft)=>change(s=>{if(s.pending?.id!==id)return {ok:false};s.lastOrder=s.pending.order;s.draft={...emptyDraft(),...draft,revision:s.draft.revision+1,captureId:id};s.pending=null;s.notice='';}),
  rejectCapture:(id,notice)=>change(s=>{if(s.pending?.id!==id)return {ok:false};s.pending=null;s.notice=notice;}),
  saveDraft:(revision,draft)=>change(s=>{if(s.draft.revision!==revision)return {ok:false,reason:'conflict'};s.draft={...draft,revision:revision+1};}),
  preferences:p=>change(s=>{s.preferences={...s.preferences,...p};}),
  notice:text=>change(s=>{s.notice=text;}),
  empty:notice=>change(s=>{s.draft={...emptyDraft(),revision:s.draft.revision+1};s.pending=null;s.notice=notice;}),
  clear:revision=>change(s=>{if(s.draft.revision!==revision)return {ok:false,reason:'conflict'};s.draft={...emptyDraft(),revision:revision+1};s.pending=null;s.notice='';})
 };
}
