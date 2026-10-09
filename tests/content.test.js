import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {convertInput} from '../src/content/convert.js';
import {sanitizeContent} from '../src/content/sanitize.js';
const window=new JSDOM('').window;
test('converte Markdown com tabela e lista aninhada',()=>{
 const r=convertInput({text:'# Título\n\n- Um\n  - Dois\n\n| A | B |\n|---|---|\n| 1 | 2 |',format:'markdown'},window);
 assert.match(r.html,/<h1>Título/);assert.equal(new JSDOM(r.html).window.document.querySelectorAll('table').length,1);assert.equal((r.html.match(/<ul>/g)||[]).length,2);
});
test('HTML preserva semântica removendo recursos ativos e cores',()=>{
 const r=sanitizeContent('<h2>Título</h2><p style="color:white;background:url(https://bad.test)"><strong>Texto</strong><script>alert(1)</script><img src="https://bad.test" alt="Figura"><iframe src="https://bad.test"></iframe><a href="jav&#97;script:alert(1)" onclick="alert(1)">Link</a></p><svg onload="alert(1)"></svg>',window);
 assert.match(r.html,/<strong>Texto/);assert.doesNotMatch(r.html,/script|onclick|iframe|<img|<svg|style=|bad.test/i);assert.ok(r.warnings.length);assert.match(r.html,/Figura/);
});
test('texto simples nunca vira HTML ativo',()=>{assert.match(convertInput({text:'<script>x</script>',format:'text'},window).html,/&lt;script&gt;/);});
test('auto prefere HTML e preserva links permitidos',()=>{
 const r=convertInput({html:'<p><em>HTML</em> <a href="https://example.org/">Fonte</a></p>',text:'Texto',format:'auto'},window);assert.match(r.html,/<em>HTML/);assert.match(r.html,/https:\/\/example.org/);
});

