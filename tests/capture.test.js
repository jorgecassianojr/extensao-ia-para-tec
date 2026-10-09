import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {extractActiveResponse} from '../src/capture/extract.js';
const doc = html => new JSDOM(html).window.document;
const c = (body,stream='false') => `<div data-testid="assistant-message" data-is-streaming="${stream}">${body}</div>`;
const block = text => `<div data-perf-reply-text>${text}</div>`;
test('Claude reúne introdução e corpo sem ferramentas',()=>{
 const r=extractActiveResponse(doc(c(block('<p>Introdução</p>')+'<aside>Ferramentas</aside>'+block('<h3>Corpo</h3><table><tr><td>A</td></tr></table>'))),'https://claude.ai/chat/a');
 assert.equal(r.ok,true); assert.match(r.capture.html,/Introdução/); assert.match(r.capture.html,/<table/); assert.doesNotMatch(r.capture.html,/Ferramentas/);
});
test('última resposta em geração não retorna a anterior',()=>{
 const r=extractActiveResponse(doc(c(block('Antiga'))+c(block('Nova'),'true')),'https://claude.ai/chat/a'); assert.equal(r.reason,'streaming');
});
test('ignora resposta oculta e não copia mensagens do usuário',()=>{
 const r=extractActiveResponse(doc('<div data-testid="user-message">Pergunta</div>'+c(block('Certa'))+`<div hidden>${c(block('Oculta'))}</div>`),'https://claude.ai/chat/a'); assert.equal(r.capture.text,'Certa');
});
test('ChatGPT captura resposta final removendo ações da tabela',()=>{
 const r=extractActiveResponse(doc('<div data-local-conversation-final-assistant="true"><div data-markdown-text-style="assistant-message"><h3>Resposta</h3><table><tr><td>Valor</td></tr></table><button>Copiar tabela</button></div></div>'),'https://chatgpt.com/c/a'); assert.equal(r.ok,true); assert.match(r.capture.html,/<table/); assert.doesNotMatch(r.capture.html,/Copiar tabela/);
});
test('ChatGPT em geração é bloqueado',()=>{
 const r=extractActiveResponse(doc('<button data-testid="stop-button">Parar</button><div data-local-conversation-final-assistant="true"><div data-markdown-text-style="assistant-message">Parcial</div></div>'),'https://chatgpt.com/c/a'); assert.equal(r.reason,'streaming');
});
test('layout desconhecido e domínio falso falham explicitamente',()=>{
 assert.equal(extractActiveResponse(doc('<p>Resposta?</p>'),'https://chatgpt.com/c/a').reason,'unknown-layout');
 assert.equal(extractActiveResponse(doc(''),'https://chatgpt.com.evil.test/c/a').reason,'unsupported');
});
test('conteúdo oculto dentro da resposta não reaparece após sanitização',()=>{const r=extractActiveResponse(doc(c(block('<p>Visível</p><span style="display:none">Segredo oculto</span>'))),'https://claude.ai/chat/a');assert.doesNotMatch(r.capture.html,/Segredo/);});
