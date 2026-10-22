import {test,expect,chromium} from '@playwright/test';import path from 'node:path';import fs from 'node:fs';import os from 'node:os';
test('extensão instalada em perfil isolado captura duas IAs e reutiliza a aba',async()=>{
 const executablePath=process.env.TEST_CHROMIUM||chromium.executablePath();
 test.skip(!fs.existsSync(executablePath),'Defina TEST_CHROMIUM para um Chromium compatível com extensões.');
 const extensionPath=fs.mkdtempSync(path.join(os.tmpdir(),'ia-tec-extension-test-'));fs.cpSync(path.resolve('extensao-chrome'),extensionPath,{recursive:true});const manifest=JSON.parse(fs.readFileSync(path.join(extensionPath,'manifest.json'),'utf8'));expect(manifest.name).toBe('Extensão IA → Tec Concursos');expect(manifest.version).toBe('0.1.0');expect(manifest.host_permissions).toEqual(['<all_urls>']);fs.appendFileSync(path.join(extensionPath,'background.js'),'\nglobalThis.__testAction=handleAction;');const context=await chromium.launchPersistentContext('',{executablePath,headless:true,args:[`--disable-extensions-except=${extensionPath}`,`--load-extension=${extensionPath}`]});
 try {
 const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');const id=new URL(worker.url()).host;await worker.evaluate(()=>chrome.storage.local.set({workspace:{preferences:{autoImage:false}}}));
 const source=await context.newPage();await context.route('https://claude.ai/chat/test',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<main><div data-testid="assistant-message" data-is-streaming="false"><div data-perf-reply-text><p>Introdução Claude</p></div><div data-perf-reply-text><h2>Resposta Claude</h2><table><tr><td>A</td></tr></table></div></div></main>'}));
 await source.goto('https://claude.ai/chat/test');
 // Test the production action handler; the real toolbar gesture remains a separate manual gate.
 const trigger=async url=>worker.evaluate(async url=>{const tab=(await chrome.tabs.query({})).find(t=>t.url===url);await globalThis.__testAction(tab);},url);
 await Promise.all([trigger('https://claude.ai/chat/test'),trigger('https://claude.ai/chat/test')]);
 await expect.poll(()=>context.pages().some(p=>p.url().startsWith(`chrome-extension://${id}`))).toBe(true);
 const page=context.pages().find(p=>p.url().startsWith(`chrome-extension://${id}`));
 expect(page).toBeTruthy();await expect(page.locator('.jodit-wysiwyg')).toContainText('Introdução Claude');await expect(page.locator('.jodit-wysiwyg table')).toHaveCount(1);expect(context.pages().filter(p=>p.url().startsWith(`chrome-extension://${id}`))).toHaveLength(1);
 await page.locator('.jodit-wysiwyg').fill('Ajuste antigo');
 await context.route('https://chatgpt.com/c/test',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<main><div data-local-conversation-final-assistant="true"><div data-markdown-text-style="assistant-message"><h3>Resposta GPT</h3><table><tr><td>B</td></tr></table><button>Copiar tabela</button></div></div></main>'}));
 await page.evaluate(()=>{const send=chrome.runtime.sendMessage.bind(chrome.runtime);chrome.runtime.sendMessage=async m=>{const r=await send(m);if(m.type==='GET_STATE'){globalThis.waitingLoad=true;await new Promise(resolve=>globalThis.releaseLoad=resolve);}return r;};});
 await source.goto('https://chatgpt.com/c/test');await trigger('https://chatgpt.com/c/test');await expect.poll(()=>page.evaluate(()=>globalThis.waitingLoad)).toBe(true);await page.locator('.jodit-wysiwyg').fill('Edição durante a captura');await page.evaluate(()=>globalThis.releaseLoad());
 await expect(page.locator('.jodit-wysiwyg')).toContainText('Resposta GPT');await expect(page.locator('.jodit-wysiwyg')).not.toContainText('Ajuste antigo');expect(context.pages().filter(p=>p.url().startsWith(`chrome-extension://${id}`))).toHaveLength(1);
 await page.reload();await expect(page.locator('.jodit-wysiwyg')).toContainText('Resposta GPT');
 // Clicking outside an AI uses the latest open conversation, then clears the
 // converter when only home pages remain. No browser history is queried.
 await worker.evaluate(async()=>{const t=(await chrome.tabs.query({})).find(t=>t.url?.endsWith('/index.html'));await globalThis.__testAction(t);});
 await expect(page.locator('.jodit-wysiwyg')).toContainText('Resposta GPT');
 await worker.evaluate(async()=>{const {workspace}=await chrome.storage.local.get('workspace');workspace.pending={id:'invalid',order:Date.now()*1000+1,html:'<script>removido</script>',text:'removido',provider:'claude'};await chrome.storage.local.set({workspace});});
 await page.reload();await expect(page.locator('.jodit-wysiwyg')).toContainText('Resposta GPT');await expect(page.locator('#notice')).toContainText('preservado');expect(await worker.evaluate(async()=>(await chrome.storage.local.get('workspace')).workspace.pending)).toBeNull();
 await source.close();await worker.evaluate(async()=>{const t=(await chrome.tabs.query({})).find(t=>t.url?.endsWith('/index.html'));await globalThis.__testAction(t);});
 await expect(page.locator('.jodit-wysiwyg')).toHaveText('');await expect(page.locator('#notice')).toContainText('Nenhuma conversa');await expect(page.locator('#download-original')).toBeDisabled();
 }finally{await context.close();fs.rmSync(extensionPath,{recursive:true,force:true});}
});


