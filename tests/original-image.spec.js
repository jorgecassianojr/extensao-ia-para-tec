import {test,expect,chromium} from '@playwright/test';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
const executablePath=process.env.TEST_CHROMIUM||chromium.executablePath();
function fixture(provider,count=24){const bands=Array.from({length:count},(_,i)=>`<div style="position:relative;height:100px;background:rgb(${20+i*7},${50+i*3},${90+i*4})">Faixa ${i+1}<span style="position:absolute;right:0;top:0;width:40px;height:100px;background:rgb(255,211,0)"></span></div>`).join('');
 return `<!doctype html><style>*{box-sizing:border-box}body{margin:0;background:#242525;color:white;font:18px Arial}#scroll{position:absolute;top:50px;bottom:0;left:180px;right:0;overflow:auto;scrollbar-gutter:stable both-edges;scroll-behavior:smooth;${provider==='chatgpt'?'display:flex;flex-direction:column-reverse;':''}}#thread{container-type:inline-size;overflow-x:clip;display:flex;flex-direction:column;flex-shrink:0;min-height:100%}#answer{width:600px;margin:0 auto}.header{position:fixed;top:0;height:60px;width:100%;background:red;z-index:3}.composer{position:fixed;bottom:0;height:140px;left:180px;right:0;background:blue;z-index:3}</style><div class="header">Não deve aparecer</div><div id="scroll"><div id="thread"><div style="height:200px;flex-shrink:0">Pergunta do usuário</div><div id="answer" ${provider==='claude'?'data-testid="assistant-message"':'data-local-conversation-final-assistant="true"'}><div ${provider==='claude'?'data-perf-reply-text':'data-markdown-text-style="assistant-message"'}>${bands}</div></div><div id="actions" style="position:relative;height:50px;flex-shrink:0;background:red">Ações</div></div></div><div class="composer">Não deve aparecer</div>`;
}
test('PNG original das duas IAs costura pixels de toda a resposta e restaura a página',async()=>{
 test.setTimeout(90000);test.skip(!fs.existsSync(executablePath));
 const extensionPath=fs.mkdtempSync(path.join(os.tmpdir(),'ia-tec-image-test-'));fs.cpSync(path.resolve('extensao-chrome'),extensionPath,{recursive:true});
 const manifest=JSON.parse(fs.readFileSync(path.join(extensionPath,'manifest.json'),'utf8'));
 // Use production permissions; expose only the action handler in the test copy.
 expect(manifest.host_permissions).toEqual(['<all_urls>']);fs.appendFileSync(path.join(extensionPath,'background.js'),'\nglobalThis.__testAction=handleAction;');
 const context=await chromium.launchPersistentContext('',{executablePath,headless:true,viewport:{width:1100,height:800},deviceScaleFactor:1.25,args:[`--disable-extensions-except=${extensionPath}`,`--load-extension=${extensionPath}`]});
 try{
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker'),id=new URL(worker.url()).host;
  const converter=await context.newPage();await converter.goto(`chrome-extension://${id}/index.html`);
  // Real serializable directory handle, in browser-managed test storage; no native picker.
  await converter.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Imagens-teste',{create:true});const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('ia-tec-images',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});await new Promise((resolve,reject)=>{const t=db.transaction('items','readwrite');t.objectStore('items').put(dir,'directory');t.oncomplete=resolve;t.onerror=()=>reject(t.error);});});
  const source=await context.newPage();
  for(const provider of ['claude','chatgpt'])for(const fraction of [0,.5,1]){
   const url=provider==='claude'?'https://claude.ai/chat/test-image':'https://chatgpt.com/c/test-image';await context.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fixture(provider)}));
   await source.goto(url);await source.evaluate(({provider,fraction})=>{const node=document.querySelector('#scroll'),range=node.scrollHeight-node.clientHeight;node.scrollTo({top:provider==='chatgpt'?-range*(1-fraction):range*fraction,behavior:'instant'});},{provider,fraction});await source.bringToFront();
   await source.evaluate(()=>{const panel=document.createElement('aside');panel.id='outside-panel';panel.style.cssText='position:absolute;left:400px;top:180px;width:400px;height:100px;z-index:30;pointer-events:none';panel.innerHTML='<button style="visibility:visible;pointer-events:auto;width:100%;height:100%;background:red">Controle externo</button>';document.body.append(panel);});
   const originalTop=await source.locator('#scroll').evaluate(n=>n.scrollTop);
   await worker.evaluate(async url=>{const tab=(await chrome.tabs.query({})).find(t=>t.url===url);await globalThis.__testAction(tab);},url);
   await expect(converter.locator('#download-original')).toBeEnabled();await expect(converter.locator('#image-status')).toContainText('Imagem salva em Imagens-teste');
   const data=await converter.evaluate(async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('ia-tec-images',1);r.onsuccess=()=>resolve(r.result);});const record=await new Promise(resolve=>{const r=db.transaction('items').objectStore('items').get('original');r.onsuccess=()=>resolve(r.result);});if(!record.blob)throw Error(record.message);const image=await createImageBitmap(record.blob);const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const colors=[],edges=[];for(let i=0;i<24;i++){colors.push([...ctx.getImageData(300,Math.round((i*100+50)*record.scale),1,1).data]);edges.push([...ctx.getImageData(image.width-20,Math.round((i*100+50)*record.scale),1,1).data]);}return {width:image.width,height:image.height,colors,edges,base64:await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(record.blob);})};});
   expect(data.width).toBe(750);expect(data.height).toBe(3000);for(let i=0;i<24;i++){expect(data.colors[i]).toEqual([20+i*7,50+i*3,90+i*4,255]);expect(data.edges[i]).toEqual([255,211,0,255]);}
   expect(await source.locator('#scroll').evaluate(n=>n.scrollTop)).toBe(originalTop);expect(await source.locator('.header').evaluate(n=>n.style.visibility)).toBe('');expect(await source.locator('#answer').evaluate(n=>n.style.transform)).toBe('');expect(await source.locator('#scroll').evaluate(n=>n.scrollLeft)).toBe(0);
   expect(await source.locator('#actions').evaluate(n=>n.style.visibility)).toBe('');
   expect(await source.locator('#outside-panel').evaluate(n=>n.style.visibility)).toBe('');expect(await source.locator('#outside-panel button').evaluate(n=>n.style.visibility)).toBe('visible');
   expect(context.pages().filter(p=>p.url().startsWith(`chrome-extension://${id}`))).toHaveLength(1);
   fs.mkdirSync('.impeccable/review',{recursive:true});fs.writeFileSync(`.impeccable/review/original-${provider}-test.png`,Buffer.from(data.base64,'base64'));
  }
  const files=await converter.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Imagens-teste');return Array.fromAsync(dir.keys());});expect(files).toHaveLength(6);
  expect(files.sort()).toEqual(['resposta claude 01.png','resposta claude 02.png','resposta claude 03.png','resposta gpt 01.png','resposta gpt 02.png','resposta gpt 03.png']);
  // Redownloading the original gets a new number, including after reloading.
  await converter.reload();await expect(converter.locator('#download-original')).toBeEnabled();
  await converter.locator('#download-original').click();await expect(converter.locator('#download-original')).toBeEnabled();
  expect(await converter.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Imagens-teste');return Array.fromAsync(dir.keys());})).toContain('resposta gpt 04.png');
  // Export the edited answer in the actual extension CSP as well as the localhost UI.
  await converter.locator('#download-edited').click();await expect(converter.locator('#image-status')).toContainText('Imagem salva em Imagens-teste');
  await expect(converter.locator('#download-edited')).toBeEnabled();
  expect(await converter.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Imagens-teste');return Array.fromAsync(dir.keys());})).toContain('resposta gpt 05.png');
  // Clicking from the converter must activate the existing AI tab and save PNG.
  await converter.bringToFront();await worker.evaluate(async()=>{const tab=(await chrome.tabs.query({active:true})).find(t=>t.url?.endsWith('/index.html'));await globalThis.__testAction(tab);});
  await expect(converter.locator('#download-original')).toBeEnabled();await expect(converter.locator('#image-status')).toContainText('Imagem salva em Imagens-teste');
  expect(await converter.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Imagens-teste');return Array.fromAsync(dir.keys());})).toContain('resposta gpt 06.png');
  // Abort if the user changes tabs: never capture pixels from the wrong page.
  await source.bringToFront();const interrupted=worker.evaluate(async()=>{const tab=(await chrome.tabs.query({active:true})).find(t=>t.url?.includes('chatgpt.com'));await globalThis.__testAction(tab);});
  await expect(source.getByText('Capturando a resposta… mantenha esta aba ativa.')).toBeVisible();await converter.bringToFront();await interrupted;
  await expect(converter.locator('#image-status')).toContainText('não foi gerado');await expect(converter.locator('#download-original')).toBeDisabled();expect(await source.locator('#answer').evaluate(n=>n.style.transform)).toBe('');expect(await source.locator('#scroll').evaluate(n=>n.scrollLeft)).toBe(0);
  // A short reply still needs the internal scroll container, even before it overflows.
  await context.route('https://claude.ai/chat/short',r=>r.fulfill({contentType:'text/html',body:fixture('claude',2)}));
  await source.goto('https://claude.ai/chat/short');await source.bringToFront();
  await worker.evaluate(async()=>{const tab=(await chrome.tabs.query({active:true})).find(t=>t.url?.includes('claude.ai'));await globalThis.__testAction(tab);});
  await expect(converter.locator('#download-original')).toBeEnabled();await expect(converter.locator('#image-status')).toContainText('Imagem salva');
  const shortSize=await converter.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Imagens-teste');let newest;for await(const [name,handle] of dir.entries()){if(name.includes('claude')){const file=await handle.getFile();if(!newest||file.lastModified>newest.lastModified)newest=file;}}const bitmap=await createImageBitmap(newest);return [bitmap.width,bitmap.height];});expect(shortSize).toEqual([750,250]);
  // Fractional last rows/columns must be saved too, including below 0.1 CSS px.
  for(const bandHeight of [259.25,259.015625]){
   const url=`https://claude.ai/chat/fraction-${bandHeight}`;
   await context.route(url,r=>r.fulfill({contentType:'text/html',body:fixture('claude',2).replaceAll('height:100px',`height:${bandHeight}px`).replace('width:600px','width:600.25px')}));
   await source.goto(url);await source.locator('#scroll').evaluate(n=>n.scrollTo({top:n.scrollHeight,behavior:'instant'}));await source.bringToFront();
   await worker.evaluate(async url=>{const tab=(await chrome.tabs.query({})).find(t=>t.url===url);await globalThis.__testAction(tab);},url);
   await expect(converter.locator('#image-status')).toContainText('Imagem salva');
   const raster=await converter.evaluate(async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('ia-tec-images',1);r.onsuccess=()=>resolve(r.result);});const record=await new Promise(resolve=>{const r=db.transaction('items').objectStore('items').get('original');r.onsuccess=()=>resolve(r.result);});if(!record.blob)throw Error(record.message);const bitmap=await createImageBitmap(record.blob),canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);return {width:bitmap.width,height:bitmap.height,lastPixel:[...ctx.getImageData(bitmap.width-1,bitmap.height-1,1,1).data]};});
   expect(raster.width).toBe(751);expect(raster.height).toBe(Math.ceil(bandHeight*2*1.25));expect(raster.lastPixel[3]).toBe(255);
  }
 }finally{await context.close();fs.rmSync(extensionPath,{recursive:true,force:true});}
});
// Gemini: .markdown spans the whole chat width; the answer is a centered column.
function geminiFixture(count=24){const bands=Array.from({length:count},(_,i)=>`<div style="position:relative;height:100px;background:rgb(${20+i*7},${50+i*3},${90+i*4})">Faixa ${i+1}<span style="position:absolute;right:0;top:0;width:40px;height:100px;background:rgb(255,211,0)"></span></div>`).join('');
 return `<!doctype html><style>*{box-sizing:border-box}body{margin:0;background:#242525;color:white;font:18px Arial}#scroll{position:absolute;top:50px;bottom:0;left:180px;right:0;overflow-y:scroll;display:flex;flex-direction:column}.markdown>div{max-width:600px;margin:0 auto}.header{position:fixed;top:0;height:60px;width:100%;background:red;z-index:3}.composer{position:fixed;bottom:0;height:140px;left:180px;right:0;background:blue;z-index:3}</style><div class="header">Não deve aparecer</div><div id="scroll"><user-query style="display:block;height:200px;flex-shrink:0">Pergunta do usuário</user-query><model-response style="display:block;flex-shrink:0"><message-content style="display:block"><div class="markdown" aria-busy="false">${bands}</div></message-content><div style="height:50px;background:red">Ações</div></model-response></div><div class="composer">Não deve aparecer</div>`;
}
test('PNG original do Gemini recorta a coluna da resposta e usa a numeração própria',async()=>{
 test.setTimeout(90000);test.skip(!fs.existsSync(executablePath));
 const extensionPath=fs.mkdtempSync(path.join(os.tmpdir(),'ia-tec-gemini-test-'));fs.cpSync(path.resolve('extensao-chrome'),extensionPath,{recursive:true});
 fs.appendFileSync(path.join(extensionPath,'background.js'),'\nglobalThis.__testAction=handleAction;');
 const context=await chromium.launchPersistentContext('',{executablePath,headless:true,viewport:{width:1100,height:800},deviceScaleFactor:1.25,args:[`--disable-extensions-except=${extensionPath}`,`--load-extension=${extensionPath}`]});
 try{
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker'),id=new URL(worker.url()).host;
  const converter=await context.newPage();await converter.goto(`chrome-extension://${id}/index.html`);
  await converter.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Imagens-gemini',{create:true});const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('ia-tec-images',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});await new Promise((resolve,reject)=>{const t=db.transaction('items','readwrite');t.objectStore('items').put(dir,'directory');t.oncomplete=resolve;t.onerror=()=>reject(t.error);});});
  const url='https://gemini.google.com/app/5ec93419db3b8af5',source=await context.newPage();
  await context.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:geminiFixture()}));
  await source.goto(url);await source.bringToFront();
  await worker.evaluate(async url=>{const tab=(await chrome.tabs.query({})).find(t=>t.url===url);await globalThis.__testAction(tab);},url);
  await expect(converter.locator('#image-status')).toContainText('Imagem salva em Imagens-gemini');
  await expect(converter.locator('#provider')).toHaveText('Gemini');await expect(converter.locator('.jodit-wysiwyg')).toContainText('Faixa 24');
  const data=await converter.evaluate(async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('ia-tec-images',1);r.onsuccess=()=>resolve(r.result);});const record=await new Promise(resolve=>{const r=db.transaction('items').objectStore('items').get('original');r.onsuccess=()=>resolve(r.result);});if(!record.blob)throw Error(record.message);const image=await createImageBitmap(record.blob);const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const colors=[],edges=[];for(let i=0;i<24;i++){colors.push([...ctx.getImageData(300,Math.round((i*100+50)*record.scale),1,1).data]);edges.push([...ctx.getImageData(image.width-20,Math.round((i*100+50)*record.scale),1,1).data]);}return {width:image.width,height:image.height,colors,edges};});
  // Full-width margins would make the image wider and put the page background at the right edge.
  expect(data.width).toBe(750);expect(data.height).toBe(3000);for(let i=0;i<24;i++){expect(data.colors[i]).toEqual([20+i*7,50+i*3,90+i*4,255]);expect(data.edges[i]).toEqual([255,211,0,255]);}
  expect(await converter.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Imagens-gemini');return Array.fromAsync(dir.keys());})).toEqual(['resposta gemini 01.png']);
  expect(await source.locator('.header').evaluate(n=>n.style.visibility)).toBe('');expect(await source.locator('#scroll').evaluate(n=>n.scrollLeft)).toBe(0);
 }finally{await context.close();fs.rmSync(extensionPath,{recursive:true,force:true});}
});
