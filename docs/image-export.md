# Captura original e PNG do conversor — 06/10/2026

## Escopo entregue

O ícone continua extraindo a última resposta da aba ativa do Claude/ChatGPT e reutilizando uma única aba do conversor. Por padrão, antes de ativar o conversor, captura e salva automaticamente a resposta original como PNG único. A captura pode ser desativada no grupo Configurações, sempre visível. Também há exportação manual do resultado editado, nos temas claro/escuro da prévia e larguras de 700/900/1200 px e resolução de 3×.

Arquivos: `src/images/page-capture.js` prepara/rola/restaura a página; `original.js` captura pixels via Chrome e costura; `geometry.js` define limites e nomes; `editor-image.js` renderiza o editor com html-to-image empacotado localmente; `database.js` guarda apenas o último original e o handle da pasta; `save.js` salva; `src/ui/images.js` integra controles e mensagens.

## Decisões e proteções

- A localização da resposta é compartilhada com a extração textual para manter a identidade da fonte. Usuário, raciocínio recolhido e mensagens anteriores não entram no recorte dos blocos de resposta.
- PNG original preserva as quebras de linha, o tema e a aparência da fonte, capturada na resolução nativa do navegador (sem ampliação por transform). A ampliação de 2× foi retirada a pedido do usuário para investigar a regressão. A costura cobre linhas e colunas de trechos; os estilos originais são restaurados ao terminar ou cancelar. Não usa o conversor nem html-to-image. Rolagem interna é reconhecida mesmo quando uma resposta curta ainda não ultrapassa a altura da área.
- O usuário autorizou host_permissions <all_urls> para que captureVisibleTab funcione também após selecionar uma conversa em outra aba. O seletor consulta apenas abas de Claude e ChatGPT e a extração valida esses provedores. Não há debugger.
- Antes e depois de cada screenshot, verifica aba/URL e geometria. Troca de aba, rolagem manual, janela pequena ou sobreposição produzem falha explícita, sem exportar uma imagem parcial. A extração textual permanece disponível.
- Tabelas e outros blocos com rolagem horizontal própria (`overflow-x: auto/scroll`, como o `md-table-scroll` do Claude, que também usa `contain: layout paint`) mais largos que a coluna são liberados durante a captura: o conteúdo se estende à direita, o texto mantém as quebras e o PNG fica mais largo. Estilos restaurados na limpeza. Recortes intencionais com `overflow: hidden` (etiquetas de citação com reticências, texto `sr-only`) são capturados como aparecem na tela.
- A rolagem, a seleção e os estilos temporários são restaurados em finally; há uma limpeza de emergência em 120 segundos. A captura tem limite de 90 segundos. Elementos externos à resposta e aos seus ancestrais são temporariamente ocultos, inclusive painéis fora do contêiner de rolagem e descendentes que declaram visibilidade própria.
- Capturas são espaçadas em pelo menos 650 ms, inclusive entre duas respostas, para respeitar a quota global do Chrome. Cliques simultâneos não iniciam capturas concorrentes.
- Limites locais: até 60.000 px de altura CSS e 10.000 px de largura; raster final até 30.000 px por lado e aproximadamente 48 megapixels. Acima do limite de raster, reduz a resolução de toda a imagem e avisa. Acima do limite de conteúdo, avisa sem cortar.
- Nomes sequenciais: `resposta claude 01.png` e `resposta gpt 01.png`, com contadores independentes em IndexedDB. Original, editada e redownload compartilham a sequência da respectiva IA. Web Locks serializa salvamentos da mesma fonte entre conversor e service worker. A contagem é persistida após gravar na pasta ou iniciar o download; falhas anteriores não avançam o contador. Arquivos existentes na pasta escolhida são preservados e seu número é pulado. Downloads mantém `conflictAction: uniquify`. Conteúdo manual usa sequência separada `resposta 01.png`.
- Pasta escolhida: handle serializado em IndexedDB, consulta de permissão antes de escrever e confirmação de fechamento do arquivo. Falha de permissão não redireciona silenciosamente para Downloads. O nome exibido é o nome da pasta; a API não entrega seu caminho absoluto.
- Sem pasta escolhida: API downloads com subpasta `IA para TEC`. A mensagem diz “download iniciado”, pois o Chrome pode solicitar destino ou interromper a gravação depois.
- PNG editado usa clone fora da tela, fontes locais incorporadas, sem ferramentas do editor. CSP permite apenas recursos próprios/data/blob; não libera servidores externos.

## Evidências e limites

Observado em leitura das abas reais: Claude e ChatGPT têm rolagem interna e os seletores atuais encontram os blocos das respostas. Nenhum conteúdo de conversa foi gravado como fixture.

Na investigação da falha após aumentar a resolução, foi observado `flex-direction: column-reverse` com `scrollTop` negativo no contêiner real do ChatGPT. Fixtures locais com essa estrutura e controles posicionados após a resposta reproduziram falhas de enquadramento e sobreposição. A reserva de espaço agora fica no fundo visual mesmo na rolagem invertida; controles em ramos irmãos da resposta são ocultados e restaurados sem retirar seu espaço no layout. O recorte considera também a margem interna das barras de rolagem. Retornos assíncronos dos scripts injetados usam um envelope serializável para que o conversor receba o erro específico, em vez de perder a mensagem. Naquela correção, a resolução de 2× foi mantida; posteriormente foi retirada a pedido do usuário para comparar com a captura nativa.

Testado em Chromium isolado com páginas sintéticas: handler de clique, screenshots reais da API Chrome, respostas de 2.400 px e 200 px, DPR 1,25, PNGs de 750 × 3.000 e 750 × 250 pixels na configuração nativa atual, cores amostradas nas 24 faixas e na borda direita, restauração da rolagem, Claude seguido de ChatGPT, aba única, interrupção ao trocar de aba, gravação automática usando handle real de diretório em armazenamento de teste do navegador e geração do PNG editado sob a CSP da extensão.

Testado na interface local: exportação longa com tabela no final em claro/escuro; escolha de pasta simulada com handle real, persistência após reload; layouts desktop/mobile. Testes unitários verificam limites, nomes, permissão negada sem fallback, fechamento de arquivo e opções de download.

Não verificado nesta entrega: gesto real no ícone da instalação do usuário, captura completa de suas conversas autenticadas, seletor nativo de uma pasta externa do Windows e permissão duradoura após reiniciar o Chrome. Os testes usam as mesmas permissões do manifesto distribuído, incluindo <all_urls> autorizado para capturar abas selecionadas automaticamente. Apenas a ponte que chama o handler do ícone é exclusiva da cópia temporária de teste. As screenshots de evidência em `.impeccable/review/` são exemplos sintéticos.

Referências primárias: [chrome.tabs/captureVisibleTab e quota](https://developer.chrome.com/docs/extensions/reference/api/tabs), [File System Access e handles](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access), [permissões persistentes](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api).

## Validação final do pacote

Correção de faixas fracionárias: a rejeição de trechos com altura/largura menor que 1 CSS px produzia a mesma mensagem de enquadramento mesmo com geometria estável. Uma fixture de 1232,5 px reproduziu a falha nas três posições iniciais da rolagem normal; após a correção os seis cenários normal/invertido passaram. O último resto inferior a um pixel é incluído usando parte da margem segura e não é rejeitado como falha de rolagem. A costura não ignora mais restos menores que 0,1 CSS px e preenche até as dimensões finais arredondadas para cima. Integração de PNG passou com respostas de 518,5 e 518,03125 CSS px, largura de 600,25 CSS px, captura iniciada no fim, salvamento e último pixel opaco. Isso comprova a correção local desse defeito, não a reprodução completa da falha na sessão autenticada do usuário.

Atualização de configurações e seleção de abas: grupo sempre visível com downloads, pasta, acesso, largura persistente e reset independente de Claude/GPT. Clique em conversa tem prioridade; fora dela, escolhe a conversa acessada mais recentemente entre abas abertas. Sem conversa aberta, limpa rascunho, pendência e PNG anterior. Páginas iniciais não são conversas; o histórico da conta não é consultado. Para o PNG automático de outra aba, o usuário autorizou <all_urls>, exigido pela API Chrome quando não há concessão activeTab nessa aba.

Validação desta atualização: 30 testes unitários e 17 cenários de navegador passaram. Após o ajuste final de layout, os nove testes de interface foram repetidos com sucesso; após a permissão final, os dois testes de integração passaram, incluindo captura iniciada no conversor, ativação da aba de IA e salvamento de `resposta gpt 06.png`. Revisão visual em claro/escuro e tela estreita. O detector visual operou em modo degradado (dependências de parser indisponíveis); os apontamentos novos de raio/tamanho de fonte foram alinhados aos tokens existentes. Não houve validação da instalação no perfil real do usuário.

- npm run build: concluído.
- npm test: 27/27 passaram, incluindo propagação do erro assíncrono e limpeza após falha.
- Suíte completa anterior: 12/12 passaram. Após o novo relato de sobreposição, os testes de layout foram ampliados com painel externo transparente e descendente com visibility:visible; ambos reproduziram a mensagem informada antes da nova correção. A integração de PNG também inclui painel externo visível, conferência de pixels e restauração da visibilidade.
- Validação anterior da sobreposição: 3/3 testes de navegador e 27/27 testes unitários passaram.
- Correção para captura após rolar a conversa: posiciona o primeiro bloco com scrollIntoView instantâneo antes da medição final. Cada trecho usa scrollTo instantâneo nos dois eixos e verifica estabilidade, com até quatro tentativas se a página reajustar a rolagem. Mantém cancelamento e restauração da posição original. Se a posição não estabilizar, falha sem exportar imagem parcial.
- Validação atual: seis testes de layout passaram (início/meio/fim em rolagem normal e invertida). A simulação de restauração da rolagem pelo site reproduziu a mensagem de enquadramento antes da correção; isso não comprova que o mesmo mecanismo ocorreu na sessão real. A integração também passou com seis PNGs completos salvos, cores verificadas nas 24 faixas e na borda direita e posição de leitura restaurada. A captura autenticada do usuário não foi executada nesta validação.
- Manifesto distribuído confere com a fonte, versão 0.1.0 preservada; host_permissions <all_urls> autorizado pelo usuário; sem debugger.
- Revisão visual local: PNG longo com tabela ao final em claro/escuro e configurações em desktop/mobile.

## Correção: captura iniciada no fim da resposta do Claude — 09/10/2026

Sintoma relatado: com a leitura parada no fim da última resposta do Claude, o PNG falhava com “A página não manteve a posição necessária…”; do início da resposta funcionava.

Causa observada na sessão autenticada do usuário (aba visível, conversa real, posição restaurada ao final): com o leitor no fim, o próprio handler de `scroll` do Claude.ai grava `scrollTop` = fundo cerca de 12 ms após cada rolagem programática, desfazendo os quatro reposicionamentos de cada trecho. A rolagem com roda do usuário desliga essa trava, por isso o início funcionava. Com a aba oculta o defeito não aparece, pois o Chrome não despacha eventos de rolagem.

Correção: durante a captura, um ouvinte de `scroll` em fase de captura na `window` chama `stopImmediatePropagation`, e é removido na limpeza. Verificado na página real com a trava ativa: 6 trechos cobrindo 3185 px, sem erro, rolagem restaurada. Teste de layout “fim em contêiner normal do Claude” simula a trava; falhou com a mensagem relatada antes da correção e passa depois. A simulação de restauração da rolagem pelo site passou a ser feita por quadros (antes, por evento de rolagem, agora silenciado); com o laço reduzido a uma tentativa, os quatro cenários de meio/fim falham, o que confirma que as novas tentativas continuam testadas. npm test 30/30; Playwright 15 passaram e 2 foram pulados (integrações que exigem o Chromium em TEST_CHROMIUM, ausente nesta máquina). Não verificado: clique real no ícone da extensão instalada.

## Correção: tabela mais larga que a coluna do Claude — 10/10/2026

Sintoma relatado: “Há conteúdo cortado horizontalmente na resposta” na conversa “SQL query auditorias 2025”.

Causa observada na página real: a primeira tabela (8 colunas) exige no mínimo 713 px; a coluna da resposta do Claude tem até 736 px. Com a janela um pouco menor ou painel lateral aberto, a tabela rola dentro de `div.md-table-scroll` (`overflow-x: auto`, `contain: layout paint`) e a verificação recusava a captura. Em 1920 px a falha não ocorre.

Correção: antes de medir, elementos com rolagem horizontal própria e conteúdo excedente recebem `overflow: visible` e `contain: none`; seus filhos entram no retângulo da captura, cuja costura horizontal já existia. `overflow: hidden` continua bloqueando. Teste de layout novo falhou com a mensagem relatada antes da correção e passa depois; verificado na página real com a coluna reduzida a 650 px: retângulo de 713 px, nenhum elemento sinalizado. npm test 30/30; Playwright 16 passaram e 2 pulados (TEST_CHROMIUM ausente). Não verificado: clique real no ícone da extensão instalada.

## Correção: etiquetas de citação truncadas — 16/10/2026

Sintoma relatado: a mesma mensagem de conteúdo cortado em uma resposta com pesquisa na web (exemplo compartilhado em claude.ai/share/72788c2b-…).

Causa observada na página real: as únicas ocorrências dentro do markdown da resposta eram as etiquetas de fonte das citações (`max-w-[180px]`, `overflow: hidden`, `text-overflow: ellipsis`), por exemplo “Título VI - Da Tributação e do Orçamento +2”. É um recorte de projeto, idêntico na tela; o usuário não tem como ampliá-lo. Fora do markdown havia ainda títulos `sr-only`.

Correção: removida a verificação residual de `overflow: hidden`. Após a correção de 10/10, ela só sinalizava recortes intencionais; caixas com rolagem própria continuam sendo liberadas. Teste de layout com etiqueta truncada falhou com a mensagem relatada antes e passa depois. npm test 30/30; Playwright 17 passaram e 2 pulados.

SHA-256 da entrega anterior (captura nativa com estabilização da rolagem; screenshot-page.js atualizado em 09/10/2026):

- dist/manifest.json: 4794dd692ca53f86097c205d29a3326a13125c30cebc335c904ffb5635c0df70
- dist/background.js: aca46b23543689c0b17a60b05d6ab985acb8c59fb4a3fdef9240a40a0ab7240c
- dist/screenshot-page.js: b6f8c0399fbd217888509a78cf892bac756e84079e721ee46c9c213813db0d03
- dist/app.js: 3a2d00c3852b61e141a88feed45467cafee8b34bbaf84fb51e82c31d4832858c

## Correção: pasta que parou de responder depois de atualizar o Chrome — 19/11/2026

Sintoma relatado: “não está salvando o print na pasta”, sem nenhuma mensagem. O clique no ícone convertia o texto, mas o PNG não chegava à pasta; os botões de baixar do conversor também não salvavam.

Causa: o Chrome foi atualizado para a versão 158.0.8127.37. A pasta escolhida **antes** da atualização fica guardada como `FileSystemDirectoryHandle` no IndexedDB `ia-tec-images`, store `items`, chave `directory`. Depois da atualização, qualquer chamada nesse handle (`queryPermission`, `requestPermission`, `getFileHandle`, `keys()`) fica pendente para sempre, no service worker e nas páginas da extensão. A mesma pasta escolhida de novo pelo `showDirectoryPicker` responde na hora. O diagnóstico foi feito ao vivo na extensão irmã `extensao-tec`, com o mesmo Chrome; detalhes em `C:\Claude-Code\extensao-tec\docs\CAPTURA-QUESTAO-E-DESTINO-DOWNLOADS.md`. Como a extensão esperava sem prazo:

- o salvamento automático do ícone ficava preso dentro de `navigator.locks.request`, segurando a trava da numeração (`ia-tec-image-sequence-*`);
- `capturing` não voltava a `false` no service worker, e novos cliques no ícone eram ignorados;
- no conversor, `busy` ficava `true` e os botões de baixar não respondiam; **Permitir acesso** também ficava calado.

Como resolver (aluno): recarregar a extensão em chrome://extensions, abrir o conversor, clicar em **Escolher pasta** e selecionar a pasta dos prints de novo (com “Permitir em todas as visitas”, se o Chrome oferecer). Saída imediata alternativa: **Usar Downloads**, que grava por `chrome.downloads` em Downloads/IA para TEC sem usar o handle.

Correção no código:

- `src/images/save.js`: `folderPermission(directory, ms = FOLDER_TIMEOUT_MS)` faz `Promise.race` de `queryPermission` com um prazo de 5 s. Quando estoura, lança “A pasta escolhida não respondeu (o Chrome pode ter sido atualizado). Clique em “Escolher pasta” e selecione a pasta de novo.” É usada em `saveResponseImage` e `saveImage`. O erro sai de dentro do lock, que é liberado para a próxima imagem.
- `src/ui/images.js`: `download()` e **Permitir acesso** chamam `folderPermission` antes de `requestPermission`. `requestPermission` continua sem prazo de propósito, porque espera o aluno responder ao prompt do Chrome.
- **Não remova o prazo.** Sem ele, uma pasta inválida volta a travar calada e a segurar a numeração.

Testes: em `tests/images.test.js`, a pasta travada vira erro com orientação, e a trava da numeração é liberada para a próxima imagem. Em `tests/images.spec.js`, **Permitir acesso** e **Baixar PNG editado** com a pasta travada mostram o aviso, e o botão de baixar volta a ficar disponível. Antes da correção de **Permitir acesso**, o teste do Playwright esperou 10 s sem nenhuma mensagem, como no Chrome do aluno. npm test 32/32; Playwright 20/20 (no Chrome 158 instalado, com o Chromium isolado para a integração da extensão). O build normal (`npm run build`) gera nos pacotes só esta mudança. Verificado no Chrome do aluno: depois de recarregar a extensão e reescolher a pasta, o PNG foi salvo.

Diagnóstico, se voltar a acontecer: em chrome://extensions, abra o link “service worker” da extensão (digite `allow pasting` se o Chrome pedir) e cole o comando abaixo. Ele só lê.

```js
(async () => {
  const limite = (p, nome) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("sem resposta em 5 s")), 5000))])
    .then((v) => console.log("DIAG", nome, "→", v), (e) => console.log("DIAG", nome, "✗", e.name, e.message));
  const banco = await new Promise((ok, falha) => { const r = indexedDB.open("ia-tec-images", 1); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
  const pasta = await new Promise((ok, falha) => { const r = banco.transaction("items").objectStore("items").get("directory"); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
  banco.close();
  console.log("DIAG pasta guardada:", pasta?.kind, pasta?.name);
  await limite(pasta.queryPermission({ mode: "readwrite" }), "A permissão");
  await limite(pasta.getFileHandle("diag-arquivo-que-nao-existe.txt").then(() => "existe"), "B abrir arquivo inexistente");
})();
```

Resultado saudável: A `granted` (ou `prompt`, que se resolve com **Permitir acesso**) e B `NotFoundError`. “sem resposta em 5 s” em A ou B indica o handle inválido: reescolha a pasta. Se continuar travando mesmo com uma pasta escolhida de novo, o Chrome quebrou o acesso a pastas para extensões; o caminho é gravar por `chrome.downloads`, que já existe em `saveImage` quando não há pasta escolhida.

## Gemini — 19/11/2026

Pedido: exportar do Gemini (gemini.google.com) da mesma forma que do Claude e do ChatGPT: texto para o conversor e PNG original salvo automaticamente.

Estrutura observada numa conversa real (Chrome 158, janela de 1920 px, tema escuro):

- Cada turno da IA é um `<model-response>`. O texto da resposta fica em `message-content .markdown`, com `aria-busy="true"` enquanto é gerado. A pergunta (`<user-query>`), o raciocínio, as fontes (`<sources-list>`) e os botões de ação ficam fora desse bloco.
- Rolagem: `infinite-scroller.chat-history`, `overflow-y: scroll`, flex em coluna normal (não invertida como no ChatGPT).
- **O `.markdown` ocupa a largura toda do chat (1608 px), mas o texto é uma coluna centralizada de 708 px** (parágrafos com `margin: 0 450px`). Tabelas ficam em invólucros também de largura total (`div.horizontal-scroll-wrapper` → `table-block` → `div.table-block` com `overflow-x: hidden` → `div.table-content` com `overflow-x: auto` e `padding: 0 450px`). Uma tabela larga é alargada pelo Gemini para os dois lados (ex.: 900 px a partir de L654).
- URLs de conversa: `/app/<id>`, `/u/<n>/app/<id>` (outra conta) e `/gem/<gem>/<id>`. `/app` sozinho é conversa nova e não conta.

Implementação:

- `src/capture/gemini.js`: localiza a última `<model-response>` visível; bloqueia como “em geração” quando há `aria-busy="true"` no `.markdown` ou no anunciador da resposta, botão `send-button stop` ou o botão de parar comum. Devolve também `parts`: o recorte do PNG. A partir do `.markdown`, desce pelos invólucros `div`/elementos customizados que têm a largura total, sem texto próprio e sem fundo ou borda (e atravessa elementos com `display: contents`); blocos vazios não entram. O retângulo do PNG é a união das partes encontradas (parágrafos, títulos, listas, fórmulas, a própria `table` e o botão do rodapé da tabela). Sem isso, o PNG sairia com 450 px de margem vazia de cada lado.
- `src/images/page-capture.js`: usa `found.parts` quando existe (Claude e ChatGPT continuam medindo os próprios blocos). Ao liberar uma caixa com rolagem horizontal própria, também libera os ancestrais dentro da resposta que a recortariam (`div.table-block` do Gemini com `overflow-x: hidden`). Isso vale só para o Gemini (`unclip`), para não mudar a aparência já validada de Claude e ChatGPT; tudo é restaurado na limpeza.
- Numeração própria `resposta gemini 01.png` (`image-sequence-gemini`), contagem no conversor (“Próximas: Claude · GPT · Gemini”) e opção **Só Gemini** em Zerar contagem. Nenhuma permissão nova: `<all_urls>` já cobria o screenshot.

Verificação:

- Testes novos: extração e bloqueio em geração (`capture.test.js`), URLs e consulta de abas (`source-tab.test.js`), nome do arquivo (`images.test.js`), numeração independente na interface (`images.spec.js`), recorte da coluna, tabela larga sem o recorte do `div.table-block`, invólucro `display: contents` e bloco vazio (`capture-layout.spec.js`) e fluxo completo da extensão no Chromium: clique, screenshots, costura, PNG de 750 × 3000 px (coluna de 600 px a 1,25×) com as cores das 24 faixas e da borda direita, arquivo `resposta gemini 01.png` (`original-image.spec.js`). Antes da implementação, os cinco testes unitários e os três de navegador novos falharam; depois, npm test 35/35 e Playwright 24/24. Uma revisão independente do código (sem problemas críticos ou altos) motivou os ajustes de `display: contents`, bloco vazio, escopo do `aria-busy` e `unclip` só no Gemini.
- Na conversa real do Gemini (código compilado executado na página): texto extraído com tabela e sem botões; recorte de 900 × 3899 px (a coluna mais a tabela larga), seis trechos sem erro, rolagem e estilos restaurados ao final.
- Observado: ao focar a janela, o Gemini pode rolar a conversa para o fim. Se isso ocorrer no meio da captura, a conferência após cada screenshot falha com “A página rolou durante a captura” em vez de salvar um PNG errado.
- Não verificado: o clique real no ícone da extensão instalada no Chrome do usuário.
- Limite conhecido: fórmulas do Gemini usam KaTeX como no Claude; no texto convertido seguem o mesmo aviso de fórmulas. No PNG aparecem como na tela.
