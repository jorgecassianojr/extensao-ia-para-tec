disposition: fix

Escopo: leitura de src/, extension/, testes, spec/plano/progress, PRODUCT.md, DESIGN.md e inspeção de desktop.png, dark.png e mobile.png. Sem navegador, sem edição do produto e sem execução de detector. Direção TEC fixada pelo usuário; alternativas, seed e comp dispensados pelo briefing. Cartão QUALITY BAR e relatório de detector não foram fornecidos. Capturas existem, mostram topo e conteúdo coerentes, sem regiões vazias inválidas.

## persistence

PRODUCT.md e DESIGN.md presentes e coerentes com o fluxo Operate. Persistência funcional ainda **falha** no cenário F1 abaixo, reproduzido com o repository real e a mesma sequência assíncrona de save/load. O teste de revisão atrasada existente cobre o repositório, mas não o cliente que substitui a revisão antiga pela atual.

Limites não verificados (não são defeitos comprovados): gesto real no ícone com activeTab; DOM e geração atuais nas contas reais Claude/ChatGPT; reinício real do worker; colagem no TEC e persistência no destino; todos os popups e estados do Jodit. O teste extension.spec.js modifica uma cópia do manifest para acrescentar host_permissions e chama o handler diretamente: é integração em fixture, não prova do pacote final usando activeTab pelo gesto. docs/validation.md não existia na leitura desta revisão. Não foram lidos internamente os pacotes das dependências nem todos os arquivos gerados de dist/.

## fidelity

| Elemento | Estado | Evidência |
|---|---|---|
| Duas colunas origem/editor | match | Desktop claro e escuro mostram origem à esquerda, editor à direita, texto dominante. |
| Refluxo estreito | adaptation | mobile.png empilha as colunas, conforme DESIGN.md e spec. |
| TYPE | match | Source Sans Pro local; hierarquia legível de controles, títulos e texto, sem voz promocional. |
| MATERIAL | match | Superfícies utilitárias planas e bordas discretas; nenhuma imitação física. |
| GROUND | match | themes.css declara #fff/#333 e #242525/#d4cfc5; capturas coerentes visualmente. Não fiz amostragem numérica dos pixels. |
| Barra do editor no tema escuro | contradicted | Rótulo habilitado “linha horizontal” preto sobre superfície escura em dark.png e mobile.png; demais controles estão claros. |
| Cópia tudo/seleção | match visual / falha de estado F3 | Ações disponíveis e hierarquia clara; seleção obsoleta pode permanecer ativa. |
| Substituição por nova captura | contradicted funcional | Corrida F1 pode restaurar conteúdo da captura anterior. |

## ceiling

Composição adequada à direção fixada: sem hero, cartões decorativos ou ornamento arbitrário. O acabamento é limitado pelo controle textual escuro ilegível. Não há motivo de produto para acrescentar movimento ou elementos estéticos. Qualidade dos popups, foco e estados que não aparecem nas capturas permanece não verificada.

## material_fixes

1. **F1 — P1, perda de captura por gravação antiga aceita.** `src/ui/app.js:16` (com `:21-23` e `:45`). `snapshot` é congelado ao editar, mas `expectedRevision` só é lido quando a operação da fila executa. Reprodução: rascunho A; enfileirar load da captura B e atrasar IMPORT_CAPTURE; editar A enquanto load aguarda; liberar importação; o save de A executa depois de applyDraft(B), usa revisão de B e é aceito. Harness em memória usando repository real imprimiu `stale accepted: true stored: OLD EDIT captureId: old`. Correção: vincular saves à geração/captureId do snapshot, descartar operações de geração anterior antes de enviar, e rejeitar no servidor troca de captureId via SAVE_DRAFT. Manter avanço de revisão das edições consecutivas na mesma geração. Testar fila real da UI com importação retardada e recarregamento para conferir estado persistido.
2. **F2 — P2, texto oculto da resposta reaparece na saída.** `src/capture/shared.js:12-14`. visible() só filtra raízes dos blocos; collect remove hidden/aria-hidden, mas não descendentes ocultos via CSS. Reprodução executada: bloco Claude contendo `<p>Visivel</p><span style="display:none">OCULTO</span>`; extractActiveResponse + convertInput devolve `VisivelOCULTO`. Sanitização elimina style e torna esse conteúdo visível. Correção: percorrer os descendentes no DOM original e excluir os invisíveis do clone antes de sanitizar, cobrindo CSS por classe/ancestral; adicionar fixtures com painéis e trechos ocultos.
3. **F3 — P2, copiar seleção pode copiar trecho antigo quando a seleção está fora do editor.** `src/ui/app.js:34-36`. O listener só invalida savedRange quando document.activeElement pertence ao editor. Reprodução derivada do fluxo: selecionar trecho na direita, focar textarea à esquerda e selecionar outra coisa; condição válida falha, activeElement está fora e a seleção antiga permanece habilitada; botão copia o trecho anterior da direita. Correção: invalidar seleções externas, preservando o range apenas no trânsito explícito de foco para a ação de copiar (inclusive teclado). Adicionar teste de seleção direita → esquerda e direita → botão via Tab. A serialização estrutural em clipboard.js mantém wrappers nos casos unitários lidos; esse defeito é do estado da UI.
4. **F4 — P2, captura sem texto sanitizado bloqueia restauração do rascunho.** `src/ui/app.js:22`. Se a captura tiver texto bruto, mas a conversão remover todo o conteúdo (por exemplo texto dentro de SVG), load lança antes de applyDraft do rascunho anterior e mantém pending indefinidamente. Reprodução derivada do código: salvar rascunho A, stage de SVG textual, fechar/reabrir conversor; editor inicia vazio e toda carga retorna o mesmo erro apesar de A continuar no storage. Correção: rejeitar/descartar pending inválido pelo ID, restaurar rascunho confirmado e exibir erro; não deixar pending bloquear futuras inicializações. Testar também falha de conversão seguida de reabertura.
5. **F5 — P2 visual, controle habilitado sem contraste no escuro.** `src/ui/styles.css:2` e `src/ui/editor.js:7` (configuração de buttons). dark.png e mobile.png mostram “linha horizontal” em preto no fundo escuro, diferente dos ícones adjacentes. Reprodução: ativar tema Escuro, observar esse botão do Jodit. Correção: tematizar cor do rótulo textual do botão ou usar ícone SVG consistente com nome acessível; verificar contraste ≥4,5:1 para texto habilitado e recapturar desktop/mobile escuros. Não confundir esse controle com undo/redo desabilitados, cuja atenuação é esperada.

## keep

Preservar as duas colunas, os quatro valores de cor TEC, Source Sans Pro local, recursos empacotados, permissões mínimas, sanitização por allowlist, revisão serializada no worker e mensagens que descrevem a prévia como aproximada; concluir F1 antes da entrega e validar F2–F5 com regressões focadas, mantendo gates reais explicitamente pendentes.

