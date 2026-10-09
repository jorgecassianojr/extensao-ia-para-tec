# Conversor IA para TEC — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. O método de execução depende da escolha do usuário; manter modelo e esforço selecionados, sem commits ou publicação.

**Goal:** Capturar a última resposta da IA na aba ativa, reutilizar uma aba de conversão com duas colunas e permitir edição e cópia formatada para o TEC.

**Architecture:** Extensão Manifest V3 com service worker para coordenar capturas e aba única. Extratores isolados por provedor leem somente o DOM; a página do conversor sanitiza, edita e copia o conteúdo, com rascunho e preferências locais.

**Tech Stack:** JavaScript ESM, Chrome MV3, Jodit Community para edição, Marked para Markdown, DOMPurify para HTML, esbuild para empacotamento local; Node test runner, jsdom para fixtures e Playwright para regressão local. Fixar versões resolvidas em package-lock.json durante instalação, conferir licenças e manter avisos em THIRD_PARTY_NOTICES.md. Usar Impeccable como fluxo principal de design na execução, preservando os temas TEC definidos.

**Spec:** ../specs/2026-10-06-extensao-conversor-design.md

## Global Constraints

- Trabalhar em C:/Claude-Code/md-para-tec, atualmente sem código e sem repositório Git. Não inicializar Git ou fazer commit, push, bump de versão ou publicação.
- Claro: fundo #FFFFFF, texto #333333. Escuro: fundo #242525, texto #D4CFC5. Fonte Source Sans Pro com fallbacks Trebuchet MS, Tahoma, sans-serif.
- Capturar a aba ativa no instante do clique. Nova captura válida substitui conteúdo e edições sem confirmação, na mesma aba do conversor.
- Falha de captura ou resposta em geração preserva o rascunho. Nada é enviado a terceiros.
- Edição visual à direita; origem à esquerda. Alteração manual da origem após edição exige confirmação para regenerar. Troca de tema não modifica conteúdo.
- Recursos locais, sem CDN em execução, sem leitura de cookies/APIs privadas ou scripts no TEC. Permissões activeTab, scripting, storage, clipboardWrite; não usar all_urls.
- Teste local não prova instalação no Chrome, captura real ou colagem no TEC. Registrar cada gate separadamente.

## Review Focus

1. Capturas com conclusão fora de ordem e service worker reiniciado não duplicam abas nem restauram resposta antiga — tarefa 3.
2. Histórico com painéis ocultos, respostas regeneradas e múltiplos blocos não mistura autoria ou perde introdução — tarefa 1.
3. HTML externo, links perigosos e imagens remotas não executam código nem geram requisições — tarefa 2.
4. Seleção parcial de lista/tabela mantém estrutura e não copia barra de ferramentas — tarefa 4.
5. Gravação atrasada do editor não sobrescreve captura nova; falha de quota não é apresentada como salvamento bem-sucedido — tarefas 3 e 4.

## Arquivos e contratos compartilhados

- package.json, package-lock.json, scripts/build.mjs: dependências, scripts e saída dist/ instalável.
- extension/manifest.json, extension/background.js: ponto de entrada e coordenador.
- src/capture/claude.js, chatgpt.js, extract.js: DOM para captura.
- src/content/convert.js, sanitize.js, clipboard.js: conversão, segurança e exportação.
- src/state/repository.js: operações versionadas de rascunho, serializadas pelo service worker.
- src/ui/index.html, app.js, editor.js, styles.css, themes.css: interface e Jodit.
- assets/fonts/, assets/icons/, THIRD_PARTY_NOTICES.md: recursos próprios/licenciados locais.
- tests/capture.test.js, content.test.js, coordinator.test.js, state.test.js, ui.spec.js, fixtures/: regressão sem dados privados.
- README.md e docs/validation.md: instalação e evidências com limites explícitos.

Tipos documentados em JSDoc:

`Capture = {id, provider, sourceUrl, html, text, capturedAt, warnings}`. URLs de origem são apenas locais; nenhuma telemetria.

`CaptureResult = {ok:true, capture:Capture} | {ok:false, reason:'unsupported'|'empty'|'streaming'|'unknown-layout'|'failed'}`.

`Draft = {revision:number, captureId:string|null, source:{html,text,format}, resultHtml:string, edited:boolean, sourceChanged:boolean}`.

`Preferences = {theme:'light'|'dark'|'system', previewTheme:'light'|'dark'|'follow', split:number}`.

## Tarefa 1 — Extração fiel de Claude e ChatGPT

**Arquivos:** package.json, tests/capture.test.js, tests/fixtures/, src/capture/*.js.

**Interfaces:** `extractClaude(document):CaptureResult`, `extractChatGPT(document):CaptureResult`, `extractActiveResponse(document,url):CaptureResult`. O empacotamento transforma o extrator em script isolado injetável; dependências não podem ficar como imports não resolvidos no content script.

- [ ] Criar fixtures sintéticas com os atributos observados na especificação e testes: Claude com introdução e corpo preserva ambos e duas tabelas; ChatGPT mantém tabela e remove botões; mensagens do usuário e ferramentas ficam fora; último turno em streaming retorna streaming e não a resposta anterior; candidatos ocultos são ignorados; layout desconhecido retorna unknown-layout.
- [ ] Rodar `node --test tests/capture.test.js` e confirmar falha por implementação ausente.
- [ ] Implementar extratores com marcadores documentados, visibilidade sem exigir presença no viewport e seleção da resposta final mais recente. Remover controles em clones. Usar status/botão de interrupção e marcadores de geração observáveis; se conclusão for ambígua, falhar conservadoramente. Não afirmar streaming real validado só com fixture.
- [ ] Rodar o mesmo teste e confirmar todos os casos aprovados.

## Tarefa 2 — Conversão e HTML seguro

**Arquivos:** src/content/convert.js, sanitize.js, tests/content.test.js, THIRD_PARTY_NOTICES.md.

**Interfaces:** `convertInput({html,text,format}):{html,text,warnings}`; `sanitizeContent(html):{html,warnings}`. Formatos auto/html/markdown/text; auto prefere HTML disponível.

- [ ] Escrever testes que preservem h1–h6, p, strong, em, s, listas aninhadas, blockquote, links http/https/mailto, pre/code e tabelas; input textual `<script>` deve permanecer texto quando modo text. Markdown deve converter tabelas e listas.
- [ ] Adicionar casos de eventos inline, SVG ativo, scripts, iframe, javascript URLs com codificação, imagens remotas e estilos com url(). Assertar ausência de nós/atributos ativos. Elementos não suportados produzem aviso e texto alternativo quando disponível.
- [ ] Rodar `node --test tests/content.test.js` e confirmar falhas iniciais.
- [ ] Implementar Marked seguido de DOMPurify com allowlist explícita; remover estilos/classes externos e cores fixas. Normalizar links e preservar texto de citações sem inventar URLs. Sanitizar antes de qualquer renderização e novamente na exportação.
- [ ] Rodar os testes; registrar versões e licenças instaladas. Referências: https://marked.js.org/ e https://github.com/cure53/DOMPurify . Marked não sanitiza sua própria saída.

## Tarefa 3 — Ícone, aba única e persistência sem perda

**Arquivos:** extension/manifest.json, extension/background.js, src/state/repository.js, scripts/build.mjs, tests/coordinator.test.js, tests/state.test.js.

**Interfaces:** `handleAction(sourceTab):Promise<void>`; `ensureConverterTab():Promise<number>`; mensagens `GET_STATE`, `IMPORT_CAPTURE`, `SAVE_DRAFT {expectedRevision,draft}`, `SAVE_PREFERENCES`, `CLEAR_DRAFT`. Respostas incluem revisão atual e erro explícito. Toda gravação de rascunho passa por um único coordenador serializado; cliente não escreve diretamente no storage.

- [ ] Escrever testes com Chrome API simulada: aba fonte é a do clique mesmo após troca de foco; duas capturas simultâneas resultam em uma aba; sucesso mais antigo não substitui sucesso mais recente; falha posterior não apaga sucesso anterior; ID de aba inválido é recuperado; reinício do coordenador encontra conversor existente; mensagem SAVE_DRAFT de revisão antiga é rejeitada.
- [ ] Rodar `node --test tests/coordinator.test.js tests/state.test.js` e confirmar falhas iniciais.
- [ ] Implementar action.onClicked sem popup, validar hostname exato claude.ai/chatgpt.com, injetar extrator via scripting. A captura bruta fica pendente até conversão/sanitização bem-sucedida na página; só então IMPORT_CAPTURE substitui o rascunho com nova revisão. A página inicializa antes de consumir mensagens, recuperando estado pendente do worker.
- [ ] Implementar exclusão mútua de criação de aba, recuperação por URL exata da página da extensão e foco da janela. Ordenar importações pelo número do clique e não pela conclusão. Persistir metadados necessários à retomada do worker; não persistir HTML bruto inseguro como resultado pronto.
- [ ] Implementar falha de storage/quota como erro visível sem destruir o último rascunho. Captura válida reinicia estado edited/sourceChanged; preferências são preservadas.
- [ ] Criar build com recursos locais e manifest válido; rodar testes e `npm run build`. Inspecionar dist/ sem scripts remotos, eval ou permissões amplas. Validar a versão inicial obrigatória do manifest sem tratar isso como autorização para futuros bumps.

## Tarefa 4 — Duas colunas, edição e cópia formatada

**Arquivos:** src/ui/*, src/content/clipboard.js, assets/, tests/ui.spec.js, testes de seleção em tests/content.test.js.

**Interfaces:** `createEditor(element,{html,onChange}):{getHtml,setHtml,destroy}`; `serializeClipboard(editorRoot,range|null):{html,text}`; `copyFormatted(payload):Promise<void>`. `setHtml` programático não marca edição manual. Salvar revisão retornada pelo coordenador após cada operação.

- [ ] Escrever casos Playwright: editar resultado e mudar origem não apaga ajustes; cancelar regeneração preserva ambos; nova captura substitui sem diálogo; tema não muda HTML; salvar/reabrir conserva rascunho; erro de storage é visível; gravação atrasada após captura é rejeitada e recarrega a revisão atual.
- [ ] Escrever testes de seleção iniciada/terminada dentro de li e td: saída mantém wrappers válidos, apenas células/itens selecionados e nenhum texto externo. Seleção fora da direita desabilita cópia parcial; falha de Clipboard API não mostra sucesso.
- [ ] Rodar `npx playwright test tests/ui.spec.js` e confirmar falhas iniciais pertinentes.
- [ ] Construir interface com Jodit local, fonte Source Sans Pro licenciada local e barra com os recursos da especificação. Origem alterna visualização sanitizada e texto de entrada; colagem manual captura HTML/texto no evento paste. Não transformar a interface em visualizador de HTML bruto obrigatório.
- [ ] Implementar divisor ajustável por mouse e teclado, colunas com scroll próprio e empilhamento em janela estreita. Medir bordas/links/tabelas no TEC e aplicar themes.css com as cores já confirmadas; preferências independentes de tema geral/prévia.
- [ ] Implementar Range salvo antes de foco no botão de copiar, serialização estrutural de seleção, HTML e plain text no ClipboardItem. Aplicar espaçamento/bordas mínimos gerados pela aplicação, sem cores fixas. Sanitizar após transformações. Colar conteúdo no editor também deve passar pela sanitização; desabilitar upload e carregamento remoto de imagens.
- [ ] Executar testes de UI/conteúdo. Verificar desfazer/refazer, teclado, tabelas largas, textos longos, offline e ausência de requisições de conteúdo externo. Registrar screenshots locais claros/escuros para comparação.

## Tarefa 5 — Verificação real e entrega

**Arquivos:** README.md, docs/validation.md; ajustes pontuais nos arquivos das tarefas anteriores quando falhas os exigirem.

**Interfaces:** consumir dist/ gerado por `npm run build` como a única pasta de instalação a validar e entregar.

- [ ] Executar `npm test`, `npm run build` e `npx playwright test`; qualquer falha deve ser resolvida antes de declarar a versão pronta.
- [ ] Instalar/carregar dist/ no Chrome quando autorizado e permitido pelas ferramentas. Se a instalação exigir ação do usuário, entregar pasta e instruções exatas e registrar o gate pendente; não confundir teste de página com teste de extensão.
- [ ] Com as conversas autorizadas abertas, testar clique na ativa Claude → conversor, depois ChatGPT → mesma aba. Conferir contagem e ordem dos títulos/tabelas, ausência de controles e preservação do conteúdo fonte. Não enviar mensagens às IAs para gerar cenários sem autorização.
- [ ] Testar fechamento/reabertura do conversor, reinício do worker, aba não suportada e falha de captura. Casos de geração/histórico longo sem sessão real disponível ficam explicitamente não verificados.
- [ ] Validar colagem no TEC sem modificar/salvar anotação existente. Usar editor vazio quando disponível; qualquer resultado salvo requer autorização específica. Conferir claro/escuro e registrar o que o editor manteve.
- [ ] Documentar instalação local, fluxo pelo ícone, substituição imediata do rascunho, permissões, limites de prévia/captura e recuperação por colagem manual. Revisar o conjunto segundo o método de execução escolhido; corrigir achados e repetir somente gates afetados.

## Revisão do plano

Cobertura conferida: captura e falhas (1/3), HTML e Markdown (2), editor e temas (4), cópia parcial (4), rascunho e conflitos (3/4), segurança/offline (2/4), Chrome e TEC reais (5). As cinco condições de Review Focus têm casos específicos nas tarefas indicadas. Não há autorização implícita para publicar, enviar mensagens ou alterar notas no TEC.

Execução recomendada: nativa nesta sessão, com revisão independente ao final no mesmo modelo/esforço configurados. As etapas compartilham contratos e estado; coordenação central reduz retrabalho. Alternativa: execução por agentes separados por tarefa, com revisões intermediárias, se o usuário preferir.
