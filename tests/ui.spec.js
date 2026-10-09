import {test,expect} from '@playwright/test';
import fs from 'node:fs/promises';
test('edição, proteção contra regeneração, tema e rascunho',async({page})=>{
 await page.goto('/');await page.getByLabel('Texto de origem').fill('# Título\n\nTexto **forte**.');
 await expect(page.locator('.jodit-wysiwyg h1')).toHaveText('Título');
 await page.locator('.jodit-wysiwyg').fill('Meu ajuste');await page.getByLabel('Texto de origem').fill('Outra origem');
 await expect(page.locator('.jodit-wysiwyg')).toHaveText('Meu ajuste');
 page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Gerar novamente'}).click();await expect(page.locator('.jodit-wysiwyg')).toHaveText('Meu ajuste');
 await page.getByLabel('Tema da extensão').selectOption('dark');await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await expect(page.locator('.jodit-wysiwyg')).toHaveText('Meu ajuste');
 await expect(page.getByTestId('save-state')).toHaveText('Salvo neste navegador');await page.reload();await expect(page.locator('.jodit-wysiwyg')).toHaveText('Meu ajuste');
});
test('prévia, cópia e capturas visuais nos dois temas',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);await page.setViewportSize({width:1440,height:1000});await page.goto('/');
 await page.getByLabel('Texto de origem').fill('# Arquitetura orientada a serviços\n\nExemplo demonstrativo para conferir a formatação.\n\n## Ideia principal\n\nO **contrato** define como os serviços se comunicam. A implementação pode mudar, mantendo a interface acordada.\n\n- Interfaces bem definidas\n- Baixo acoplamento\n- Reutilização de serviços\n\n## Comparação\n\n| Elemento | Responsabilidade |\n|---|---|\n| Contrato | Define a interface |\n| Implementação | Executa o serviço |\n\n> Selecione apenas o trecho que deseja levar para a anotação.');
 await expect(page.locator('.jodit-wysiwyg table')).toBeVisible();await page.getByRole('button',{name:'Visualizar',exact:true}).click();
 await page.getByLabel('Tema da extensão').selectOption('light');await page.evaluate(()=>document.fonts.ready);await fs.mkdir('.impeccable/review',{recursive:true});await page.screenshot({path:'.impeccable/review/desktop.png',fullPage:true});
 await page.getByRole('button',{name:'Copiar tudo formatado'}).click();await expect(page.locator('#notice')).toContainText('Texto copiado');const types=await page.evaluate(async()=> (await navigator.clipboard.read())[0].types);expect(types).toContain('text/html');expect(types).toContain('text/plain');
 await page.getByLabel('Tema da extensão').selectOption('dark');await page.screenshot({path:'.impeccable/review/dark.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'.impeccable/review/mobile.png',fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('HTML colado é sanitizado e não carrega imagem remota',async({page})=>{
 const requests=[];page.on('request',r=>{if(r.url().includes('bad.test'))requests.push(r.url());});await page.goto('/');
 await page.getByLabel('Texto de origem').evaluate(e=>{const d=new DataTransfer();d.setData('text/html','<h2>Teste</h2><img src="https://bad.test/a" onerror="alert(1)" alt="figura">');d.setData('text/plain','Teste');e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));});
 await expect(page.locator('.jodit-wysiwyg h2')).toHaveText('Teste');expect(requests).toEqual([]);await expect(page.locator('.jodit-wysiwyg img')).toHaveCount(0);
});
test('colagem no editor direito também bloqueia conteúdo ativo',async({page})=>{
 const requests=[];page.on('request',r=>{if(r.url().includes('bad.test'))requests.push(r.url());});await page.goto('/');
 await page.locator('.jodit-wysiwyg').click();
 await page.locator('.jodit-wysiwyg').evaluate(e=>{e.focus();const d=new DataTransfer();d.setData('text/html','<p>Seguro<img src="https://bad.test/a" onerror="alert(1)" alt="figura"></p>');d.setData('text/plain','Seguro');e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));});
 await expect(page.locator('.jodit-wysiwyg')).toContainText('Seguro');await expect(page.locator('.jodit-wysiwyg img')).toHaveCount(0);expect(requests).toEqual([]);
});
test('seleção fora do resultado invalida a cópia parcial anterior',async({page})=>{await page.goto('/');await page.getByLabel('Texto de origem').fill('Texto do resultado');await expect(page.locator('.jodit-wysiwyg')).toContainText('Texto do resultado');await page.locator('.jodit-wysiwyg').evaluate(e=>{const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);});await expect(page.locator('#copy-selection')).toBeEnabled();await page.getByLabel('Texto de origem').selectText();await expect(page.locator('#copy-selection')).toBeDisabled();});
test('Ctrl+C exporta destaque e separação de duas tabelas nos dois temas',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);await page.goto('/');
 await page.getByLabel('Texto de origem').fill('**Componentes do ESB**\n\n| Componente | Função |\n|---|---|\n| Adaptador | Conversão |\n\n**Anatomia do item**\n\n| Trecho | Julgamento |\n|---|---|\n| Endpoints | Errado |');
 await expect(page.locator('.jodit-wysiwyg table')).toHaveCount(2);
 for(const theme of ['light','dark']){
  await page.getByLabel('Tema da extensão').selectOption(theme);
  const header=page.locator('.jodit-wysiwyg th').first();expect(await header.evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgba(127, 127, 127, 0.16)');
  await page.locator('.jodit-wysiwyg').click();await page.keyboard.press('Control+a');await page.keyboard.press('Control+c');
  const html=await page.evaluate(async()=>{const items=await navigator.clipboard.read();return (await items[0].getType('text/html')).text();});
  expect(html).toContain('padding:10px 14px');expect(html).toContain('rgba(127, 127, 127, 0.16)');expect(html).toMatch(/<p[^>]*><br><\/p>/);expect(html).not.toContain('rgb(212, 207, 197)');
 }
 await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>getSelection().removeAllRanges());await page.getByRole('heading',{name:'IA para TEC',exact:true}).click();await page.screenshot({path:'.impeccable/review/table-spacing-dark.png',fullPage:true});
});
