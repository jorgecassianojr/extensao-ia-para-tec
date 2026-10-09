// Large PNG blobs and directory capabilities stay out of chrome.storage's JSON quota.
let opening;
function database(){return opening ||= new Promise((resolve,reject)=>{
 const request=indexedDB.open('ia-tec-images',1);
 request.onupgradeneeded=()=>request.result.createObjectStore('items');
 request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
});}
export async function imageData(action,key,value){
 const db=await database();return new Promise((resolve,reject)=>{
  const transaction=db.transaction('items',action==='get'?'readonly':'readwrite');
  const store=transaction.objectStore('items');const request=action==='get'?store.get(key):action==='delete'?store.delete(key):store.put(value,key);
  transaction.oncomplete=()=>resolve(request.result);transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error||Error('Armazenamento interrompido.'));
 });
}
export async function markOriginalSaved(captureId,message){
 const db=await database();return new Promise((resolve,reject)=>{
  const transaction=db.transaction('items','readwrite'),store=transaction.objectStore('items'),request=store.get('original');
  request.onsuccess=()=>{const record=request.result;if(record?.captureId===captureId)store.put({...record,status:'sent',message},'original');};
  transaction.oncomplete=resolve;transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error);
 });
}
