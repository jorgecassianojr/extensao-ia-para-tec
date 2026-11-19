import {test,expect} from '@playwright/test';
import fs from 'node:fs';
test('PNG editado inclui conteúdo longo, tabela e o tema escolhido',async({page})=>{
 await page.goto('/');await page.getByLabel('Texto de origem').fill('# Minha anotação\n\n'+Array.from({length:35},(_,i)=>`Parágrafo ${i+1}. Conteúdo para estudar.\n\n`).join('')+'| Tema | Valor |\n|---|---|\n| Final | 35 |');
 await expect(page.locator('#download-edited')).toBeEnabled();
 for(const theme of ['dark','light']){
  await page.getByLabel('Tema da prévia').selectOption(theme);
  const download=page.waitForEvent('download');await page.locator('#download-edited').click();
  const file=await download;const path=await file.path();const bytes=fs.readFileSync(path);
  expect(bytes.readUInt32BE(16)).toBe(2700);expect(bytes.readUInt32BE(20)).toBeGreaterThan(3000);
  const colors=await page.evaluate(async base64=>{const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);return [...ctx.getImageData(2,2,1,1).data];},bytes.toString('base64'));
  expect(colors.slice(0,3)).toEqual(theme==='dark'?[36,37,37]:[255,255,255]);
  fs.mkdirSync('.impeccable/review',{recursive:true});fs.copyFileSync(path,`.impeccable/review/edited-image-${theme}.png`);
 }
 await page.screenshot({path:'.impeccable/review/image-options-desktop.png'});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'.impeccable/review/image-options-mobile.png',fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('pasta escolhida persiste após recarregar e recebe o PNG editado',async({page})=>{
 await page.goto('/');await page.evaluate(()=>{window.showDirectoryPicker=async()=> (await navigator.storage.getDirectory()).getDirectoryHandle('Pasta-de-teste',{create:true});});
 await page.getByRole('button',{name:'Escolher pasta',exact:true}).click();await expect(page.locator('#image-folder')).toContainText('Pasta-de-teste');
 await page.reload();await expect(page.locator('#image-folder')).toContainText('Pasta-de-teste');
 await page.getByLabel('Texto de origem').fill('Salvar na pasta escolhida.');await page.locator('#download-edited').click();await expect(page.locator('#image-status')).toContainText('Imagem salva em Pasta-de-teste');
 const files=await page.evaluate(async()=>{const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Pasta-de-teste');const files=[];for await(const [name,handle] of dir.entries())files.push({name,size:(await handle.getFile()).size});return files;});
 expect(files).toHaveLength(1);expect(files[0].size).toBeGreaterThan(500);expect(files[0].name).toBe('resposta 01.png');
});
// Chrome 158: a pasta guardada antes da atualização nunca responde a nenhuma chamada.
test('Permitir acesso com pasta que não responde mostra o aviso em vez de travar',async({page})=>{
 await page.goto('/');await page.evaluate(()=>{window.showDirectoryPicker=async()=>{const handle=await (await navigator.storage.getDirectory()).getDirectoryHandle('Pasta-travada',{create:true});handle.queryPermission=handle.requestPermission=()=>new Promise(()=>{});return handle;};});
 await page.getByRole('button',{name:'Escolher pasta',exact:true}).click();await expect(page.locator('#image-folder')).toContainText('Pasta-travada');
 await page.getByRole('button',{name:'Permitir acesso',exact:true}).click();
 await expect(page.locator('#image-status')).toContainText('não respondeu',{timeout:10000});await expect(page.locator('#image-status')).toHaveClass(/error/);
 await page.locator('#image-status').evaluate(node=>{node.textContent='';});
 await page.getByLabel('Texto de origem').fill('Salvar na pasta travada.');await page.locator('#download-edited').click();
 await expect(page.locator('#image-status')).toContainText('não respondeu',{timeout:10000});await expect(page.locator('#download-edited')).toBeEnabled();
});
test('configurações ficam visíveis, largura persiste e zerar uma IA preserva a outra',async({page})=>{
 await page.goto('/');await expect(page.getByRole('heading',{name:'Configurações',exact:true})).toBeVisible();await expect(page.locator('#folder-access')).toBeVisible();await expect(page.locator('#folder-access')).toBeDisabled();
 await page.locator('#image-width').selectOption('1200');await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ia-tec')).preferences.imageWidth)).toBe(1200);
 await page.evaluate(async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('ia-tec-images',1);r.onsuccess=()=>resolve(r.result);});await new Promise(resolve=>{const t=db.transaction('items','readwrite');t.objectStore('items').put(8,'image-sequence-claude');t.objectStore('items').put(4,'image-sequence-chatgpt');t.objectStore('items').put(2,'image-sequence-gemini');t.oncomplete=resolve;});});
 await page.reload();await expect(page.locator('#image-width')).toHaveValue('1200');await expect(page.locator('#image-sequences')).toHaveText('Próximas: Claude 09 · GPT 05 · Gemini 03');
 await page.locator('#sequence-provider').selectOption('claude');await page.locator('#sequence-reset').click();await expect(page.locator('#image-sequences')).toHaveText('Próximas: Claude 01 · GPT 05 · Gemini 03');
 await page.locator('#sequence-provider').selectOption('gemini');await page.locator('#sequence-reset').click();await expect(page.locator('#image-sequences')).toHaveText('Próximas: Claude 01 · GPT 05 · Gemini 01');
 await page.reload();await expect(page.locator('#image-sequences')).toHaveText('Próximas: Claude 01 · GPT 05 · Gemini 01');await page.locator('#sequence-reset').click();await expect(page.locator('#image-sequences')).toHaveText('Próximas: Claude 01 · GPT 01 · Gemini 01');
});
