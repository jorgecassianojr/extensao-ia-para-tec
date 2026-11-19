import {test,expect} from '@playwright/test';
import fs from 'node:fs';
const script=()=>fs.readFileSync('extensao-chrome/screenshot-page.js','utf8');

for(const reverse of [false,true])for(const position of ['início','meio','fim'])test(`captura nativa desde ${position} em contêiner ${reverse?'invertido do ChatGPT':'normal do Claude'}`,async({page})=>{
 await page.setViewportSize({width:1080,height:900});
 await page.route('https://chatgpt.com/c/layout',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>
 *{box-sizing:border-box}body{margin:0;background:#242525;color:white}#scroll{position:absolute;left:341px;top:52px;right:0;bottom:0;overflow-x:hidden;overflow-y:auto;scrollbar-gutter:stable both-edges;${reverse?'display:flex;flex-direction:column-reverse;':''}}
 #thread{container-type:inline-size;display:flex;flex-direction:column;flex-shrink:0;overflow-x:clip;min-height:100%;padding:32px 20px}
 #answer{width:600px;max-width:100%;margin:auto;display:flex;flex-direction:column}#actions{position:relative;height:48px;background:red;flex-shrink:0}
 </style><div id="scroll"><div id="thread"><div style="height:200px;flex-shrink:0">Pergunta</div><div id="answer" data-local-conversation-final-assistant="true"><div data-markdown-text-style="assistant-message"><div style="height:2400px;background:#567">Resposta longa</div></div></div><div id="actions">Ações</div></div></div>`}));
 await page.goto('https://chatgpt.com/c/layout');
 await page.locator('#answer [data-markdown-text-style] > div').evaluate(n=>n.style.height='1232.5px');
 await page.locator('#scroll').evaluate((node,{reverse,position})=>{const range=node.scrollHeight-node.clientHeight;const fraction=position==='início'?0:position==='meio'?.5:1;node.scrollTop=reverse?-range*(1-fraction):range*fraction;},{reverse,position});
 // Panels outside the transcript can intercept hit tests even while transparent.
 // Descendants may explicitly restore visibility inherited from a hidden parent.
 await page.evaluate(()=>{const panel=document.createElement('aside');panel.id='external-panel';panel.style.cssText='position:absolute;left:500px;top:150px;width:300px;height:100px;opacity:0;pointer-events:none;z-index:30';panel.innerHTML='<button style="visibility:visible;pointer-events:auto;width:100%;height:100%">Controle</button>';document.body.append(panel);});
 const before=await page.locator('#scroll').evaluate(n=>({top:n.scrollTop,left:n.scrollLeft}));
 // Reproduce a site's scroll-position restoration after the first moves.
 // A single assignment is not a reliable guarantee that the requested tile landed.
 // Driven by frames: page scroll events are muted during the capture.
 if(position!=='início')await page.locator('#scroll').evaluate(node=>{const start=node.scrollTop;let last=start,restores=2;const watch=()=>{if(node.scrollTop!==last&&restores-->0)requestAnimationFrame(()=>{node.scrollTo({top:start,behavior:'instant'});last=start;});else last=node.scrollTop;if(restores>0)requestAnimationFrame(watch);};requestAnimationFrame(watch);});
 // Claude.ai, with the reader at the end, pins the transcript to the bottom on every scroll event.
 if(position==='fim'&&!reverse)await page.locator('#scroll').evaluate(node=>node.addEventListener('scroll',()=>{node.scrollTop=node.scrollHeight;}));
 const result=await page.evaluate(script());expect(result.ok,result.error).toBe(true);
 expect(result.value.renderScale).toBe(1);expect(result.value.width).toBe(600);
 expect(await page.locator('#answer').evaluate(n=>getComputedStyle(n).transform)).toBe('none');
 try{
  let y=0,tiles=0;while(y<result.value.height-.1){let x=0,row=Infinity;while(x<result.value.width-.1){
   const tile=await page.evaluate(async({x,y})=>globalThis.__iaTecShot.step({x,y}),{x,y});
   expect(tile.width).toBeGreaterThan(0);expect(tile.height).toBeGreaterThan(0);
   x+=tile.width;row=Math.min(row,tile.height);expect(++tiles).toBeLessThan(100);
  }y+=row;}
 }finally{await page.evaluate(()=>globalThis.__iaTecShot?.cleanup());}
 expect(await page.locator('#scroll').evaluate(n=>({top:n.scrollTop,left:n.scrollLeft}))).toEqual(before);
 expect(await page.locator('#answer').getAttribute('style')).toBeNull();
 expect(await page.locator('#external-panel button').evaluate(n=>n.style.visibility)).toBe('visible');
});

test('tabela mais larga que a coluna do Claude é capturada inteira, sem reflow do texto',async({page})=>{
 await page.setViewportSize({width:1080,height:900});
 // Claude.ai wraps tables in a horizontal scroller with paint containment.
 await page.route('https://claude.ai/chat/wide',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>
 *{box-sizing:border-box}body{margin:0;background:#242525;color:white}#scroll{position:absolute;left:300px;top:52px;right:0;bottom:0;overflow-x:hidden;overflow-y:auto}
 #answer{width:600px;margin:40px auto}.md-table-scroll{overflow-x:auto;contain:layout paint}table{border-collapse:collapse}td{width:300px;min-width:300px;height:40px;background:rgb(255,211,0)}
 </style><div id="scroll"><div style="height:200px">Pergunta</div><div data-testid="assistant-message" id="answer"><div data-perf-reply-text><p style="height:300px;margin:0">Texto</p><div class="md-table-scroll"><table><tr><td>a</td><td>b</td><td id="last">c</td></tr></table></div><p style="height:300px;margin:0">Fim</p></div></div></div>`}));
 await page.goto('https://claude.ai/chat/wide');
 const wrapper=page.locator('.md-table-scroll');
 expect(await wrapper.evaluate(n=>n.scrollWidth>n.clientWidth)).toBe(true);
 const result=await page.evaluate(script());expect(result.ok,result.error).toBe(true);
 try{
  expect(result.value.width).toBeGreaterThanOrEqual(900);
  expect(await page.locator('[data-perf-reply-text]').evaluate(n=>n.getBoundingClientRect().width)).toBe(600);
  let y=0,tiles=0;while(y<result.value.height-.1){let x=0,row=Infinity;while(x<result.value.width-.1){
   const tile=await page.evaluate(async({x,y})=>globalThis.__iaTecShot.step({x,y}),{x,y});
   expect(tile.width).toBeGreaterThan(0);expect(tile.height).toBeGreaterThan(0);
   x+=tile.width;row=Math.min(row,tile.height);expect(++tiles).toBeLessThan(100);
  }y+=row;}
 }finally{await page.evaluate(()=>globalThis.__iaTecShot?.cleanup());}
 expect(await wrapper.evaluate(n=>[getComputedStyle(n).overflowX,getComputedStyle(n).contain])).toEqual(['auto','layout paint']);
});

test('etiqueta de citação truncada com reticências no Claude não impede a captura',async({page})=>{
 await page.setViewportSize({width:1080,height:900});
 // Claude.ai's web-search source chips clip their title by design (max 180px, ellipsis).
 await page.route('https://claude.ai/chat/chip',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>
 *{box-sizing:border-box}body{margin:0;background:#242525;color:white}#scroll{position:absolute;left:300px;top:52px;right:0;bottom:0;overflow-x:hidden;overflow-y:auto}
 #answer{width:600px;margin:40px auto}.chip{display:inline-flex;max-width:180px;overflow:hidden}.chip span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 </style><div id="scroll"><div style="height:200px">Pergunta</div><div data-testid="assistant-message" id="answer"><div data-perf-reply-text><p style="height:300px;margin:0">Texto <a class="chip" href="#"><span>Título VI - Da Tributação e do Orçamento +2</span></a></p></div></div></div>`}));
 await page.goto('https://claude.ai/chat/chip');
 expect(await page.locator('.chip span').evaluate(n=>n.scrollWidth>n.clientWidth+3)).toBe(true);
 const result=await page.evaluate(script());
 try{expect(result.ok,result.error).toBe(true);expect(result.value.width).toBe(600);}
 finally{await page.evaluate(()=>globalThis.__iaTecShot?.cleanup());}
});

// Gemini stretches the answer (.markdown) and its table wrappers to the whole chat
// width and centers a narrower text column with margins/padding (observed on
// gemini.google.com, 19/11/2026: markdown 1608 px, text column 708 px).
const gemini=tableWidth=>`<!doctype html><style>
 *{box-sizing:border-box}body{margin:0;background:#1b1c1d;color:white}#scroll{position:absolute;left:300px;top:52px;right:0;bottom:0;overflow-y:scroll;display:flex;flex-direction:column}
 .markdown>p{max-width:500px;margin:0 auto;height:300px}.table-block{overflow-x:hidden}.table-content,.table-footer{padding:0 calc((100% - 500px)/2)}.table-content{overflow-x:auto}
 table{border-collapse:collapse;width:${tableWidth}px}td{height:40px;background:rgb(255,211,0)}#composer{position:fixed;left:300px;right:0;bottom:0;height:120px;background:#333}
 </style><div id="scroll"><user-query style="display:block;height:200px;flex-shrink:0">Pergunta</user-query><model-response style="display:block"><message-content style="display:block"><div class="markdown" aria-busy="false">
 <p>Texto</p><div class="horizontal-scroll-wrapper"><table-block style="display:block"><div class="table-block"><div class="table-content"><table><tr><td>a</td><td>b</td><td id="last">c</td></tr></table></div><div class="table-footer"><button aria-label="Mais opções">⋮</button></div></div></table-block></div><p>Fim</p>
 </div></message-content><sources-list style="display:block;height:80px">Fontes</sources-list></model-response></div><div id="composer">Pergunte ao Gemini</div>`;
async function tiles(page,result){
 let y=0,count=0;while(y<result.value.height-.1){let x=0,row=Infinity;while(x<result.value.width-.1){
  const tile=await page.evaluate(async({x,y})=>globalThis.__iaTecShot.step({x,y}),{x,y});
  expect(tile.width).toBeGreaterThan(0);expect(tile.height).toBeGreaterThan(0);
  x+=tile.width;row=Math.min(row,tile.height);expect(++count).toBeLessThan(100);
 }y+=row;}
}

test('Gemini: o PNG recorta a coluna do texto, sem as margens da largura total',async({page})=>{
 await page.setViewportSize({width:1080,height:900});
 await page.route('https://gemini.google.com/app/coluna',r=>r.fulfill({contentType:'text/html',body:gemini(500)}));
 await page.goto('https://gemini.google.com/app/coluna');
 expect(await page.locator('.markdown').evaluate(n=>n.getBoundingClientRect().width)).toBeGreaterThan(700);
 const result=await page.evaluate(script());expect(result.ok,result.error).toBe(true);
 try{expect(result.value.width).toBe(500);await tiles(page,result);}
 finally{await page.evaluate(()=>globalThis.__iaTecShot?.cleanup());}
});

test('Gemini: tabela mais larga que a coluna sai inteira, sem o recorte do bloco da tabela',async({page})=>{
 await page.setViewportSize({width:1080,height:900});
 await page.route('https://gemini.google.com/app/larga',r=>r.fulfill({contentType:'text/html',body:gemini(900)}));
 await page.goto('https://gemini.google.com/app/larga');
 expect(await page.locator('.table-content').evaluate(n=>n.scrollWidth>n.clientWidth)).toBe(true);
 const result=await page.evaluate(script());expect(result.ok,result.error).toBe(true);
 try{
  expect(result.value.width).toBe(900);
  // Bring the last column into view and hit-test it: a clipping ancestor would hide it.
  const offset=await page.evaluate(()=>{const first=document.querySelector('.markdown>p').getBoundingClientRect(),last=document.querySelector('#last').getBoundingClientRect();return {x:last.left-first.left,y:last.top-first.top};});
  await page.evaluate(async offset=>globalThis.__iaTecShot.step(offset),offset);
  expect(await page.evaluate(()=>{const r=document.querySelector('#last').getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.id;})).toBe('last');
  await tiles(page,result);
 }finally{await page.evaluate(()=>globalThis.__iaTecShot?.cleanup());}
 expect(await page.locator('.table-block').evaluate(n=>getComputedStyle(n).overflowX)).toBe('hidden');
});

test('Gemini: invólucro display:contents entra no recorte e bloco vazio não volta à largura total',async({page})=>{
 await page.setViewportSize({width:1080,height:900});
 const body=gemini(500).replace('<p>Fim</p>','<response-element style="display:contents"><p id="inside" style="max-width:500px;margin:0 auto">Dentro</p></response-element>').replace('</message-content>','</message-content><message-content style="display:block"><div class="markdown" aria-busy="false"></div></message-content>');
 await page.route('https://gemini.google.com/app/invólucro',r=>r.fulfill({contentType:'text/html',body}));
 await page.goto('https://gemini.google.com/app/invólucro');
 const expected=await page.evaluate(()=>{const first=document.querySelector('.markdown>p').getBoundingClientRect(),inside=document.querySelector('#inside').getBoundingClientRect();return inside.bottom-first.top;});
 const result=await page.evaluate(script());expect(result.ok,result.error).toBe(true);
 try{expect(result.value.width).toBe(500);expect(Math.abs(result.value.height-expected)).toBeLessThan(1);}
 finally{await page.evaluate(()=>globalThis.__iaTecShot?.cleanup());}
});
