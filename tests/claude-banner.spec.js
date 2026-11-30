import {test,expect,chromium} from '@playwright/test';import path from 'node:path';import fs from 'node:fs';import os from 'node:os';
test('aviso do limite aparece nas abas do Claude, sobrevive ao recarregar e só some no ×',async()=>{
 const executablePath=process.env.TEST_CHROMIUM||chromium.executablePath();
 test.skip(!fs.existsSync(executablePath),'Defina TEST_CHROMIUM para um Chromium compatível com extensões.');
 const extensionPath=fs.mkdtempSync(path.join(os.tmpdir(),'ia-tec-banner-test-'));fs.cpSync(path.resolve('extensao-chrome'),extensionPath,{recursive:true});
 fs.appendFileSync(path.join(extensionPath,'background.js'),'\nglobalThis.__claudeBanners=claudeBanners;');
 const context=await chromium.launchPersistentContext('',{executablePath,headless:true,args:[`--disable-extensions-except=${extensionPath}`,`--load-extension=${extensionPath}`]});
 try{
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  await context.route('https://claude.ai/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<main><h1>Conversa do Claude</h1></main>'}));
  const first=await context.newPage(),second=await context.newPage();
  await first.goto('https://claude.ai/chat/1');await second.goto('https://claude.ai/chat/2');
  await worker.evaluate(()=>globalThis.__claudeBanners.add({id:'reset-1',title:'Claude: limite de 5 horas reseta em 1 hora',message:'Faltam 60 min para o reset (às 21:00). Uso atual: 40%.'}));
  const card=page=>page.locator('#ia-tec-claude-alerts .card');
  await expect(card(first)).toContainText('reseta em 1 hora');await expect(card(second)).toHaveCount(1);
  await first.waitForTimeout(1500);await expect(card(first)).toHaveCount(1); // não some sozinho
  await first.reload();await expect(card(first)).toContainText('às 21:00');
  const fresh=await context.newPage();await fresh.goto('https://claude.ai/new');await expect(card(fresh)).toHaveCount(1);
  await first.getByRole('button',{name:'Fechar aviso'}).click();
  await expect(card(first)).toHaveCount(0);await expect(card(second)).toHaveCount(0);await expect(card(fresh)).toHaveCount(0);
  await second.reload();await second.waitForTimeout(500);await expect(card(second)).toHaveCount(0);
 }finally{await context.close();fs.rmSync(extensionPath,{recursive:true,force:true});}
});
