# Extensão IA → Tec Concursos

Extensão local do Chrome para capturar a última resposta do Claude, ChatGPT ou Gemini, editar em duas colunas e copiar com formatação para suas anotações.

## Instalar no Chrome

1. Abra `chrome://extensions` na barra de endereços.
2. Ative **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione **C:\Claude-Code\extensao-ia-para-tec\extensao-chrome** (a pasta extensao-chrome, não a raiz do projeto).
5. No menu de extensões do Chrome, fixe **Extensão IA → Tec Concursos** na barra.

Esta é uma instalação local, sem publicação na Chrome Web Store. Chrome 120 ou posterior. Não é necessário executar npm ou manter um servidor aberto para usar a extensão.

## Usar

Abra a conversa desejada no Claude, ChatGPT ou Gemini, espere a resposta terminar e clique no ícone. A extensão captura a última resposta da aba ativa e abre o conversor. Se ele já estiver aberto, reutiliza a mesma aba e substitui origem e resultado, inclusive edições anteriores, **sem confirmação**.

Se o clique acontecer fora de uma conversa, a extensão usa a conversa acessada mais recentemente entre as abas já abertas de Claude, ChatGPT e Gemini. Páginas iniciais e abas de nova conversa não são tratadas como respostas. Sem nenhuma conversa aberta, o conversor fica vazio, substituindo o rascunho anterior; não busca o histórico da conta.

À esquerda, visualize o texto recebido ou use Texto de entrada para colar/editar Markdown, HTML ou texto. À direita, edite visualmente com a barra de ferramentas. Clique em **Copiar tudo formatado** ou selecione um trecho na direita e use **Copiar seleção**. Cole com Ctrl+V no editor de anotações do TEC; o comando de colar sem formatação remove os estilos.

Ctrl+C dentro do resultado também usa a exportação formatada. Tabelas recebem cabeçalho com destaque neutro translúcido, células com espaço interno e separação antes do título da próxima tabela. O destaque se adapta ao fundo claro/escuro; não reproduz cores arbitrárias da página de origem. Um parágrafo vazio preserva a separação mesmo quando o destino remove margens CSS.

Tema controla a interface. Prévia controla o fundo do editor direito de forma independente. O texto copiado evita fundo e cores fixas para acompanhar o destino. Use o divisor entre colunas para ajustar sua largura, inclusive com as setas do teclado.

Alterações manuais na origem após edição à direita exigem Gerar novamente e confirmação. Uma nova captura pelo ícone sempre substitui o rascunho. Uma captura que falha mantém o conteúdo anterior. Limpar pede confirmação.

## Imagens e pasta de destino

O grupo **Configurações** fica sempre aberto. Reúne os botões de download, pasta, permissão de acesso, largura do PNG editado e numeração. A largura escolhida é salva. **Zerar contagem** permite reiniciar Claude, GPT, Gemini ou todos, preservando os arquivos: números já existentes na pasta escolhida são pulados. O botão Permitir acesso fica desabilitado enquanto não houver pasta personalizada.

As imagens usam numeração independente por IA: `resposta claude 01.png`, `resposta claude 02.png` e `resposta gpt 01.png`, `resposta gpt 02.png` e `resposta gemini 01.png`. Cada salvamento original ou editado avança a sequência da fonte, inclusive ao baixar novamente a mesma imagem. Os contadores ficam salvos localmente e continuam após reiniciar o Chrome; imagens antigas não são renomeadas. Conteúdo colado manualmente sem uma IA identificada usa `resposta 01.png` em uma sequência separada.

Ao clicar no ícone com uma conversa ativa, a extensão extrai o texto e, por padrão, captura a aparência original da última resposta em um PNG corrido na resolução nativa do navegador, sem ampliar a resposta. A captura mantém as quebras de linha e percorre as duas direções quando necessário. A página rola durante alguns segundos; mantenha a aba ativa, sem rolar ou redimensionar. Ao terminar, ela volta à posição anterior e o conversor abre ou é reutilizado. Cliques repetidos durante a mesma captura são ignorados.

- **Baixar PNG original** salva novamente a imagem da última captura, com o tema, a largura e os pixels da página da IA. Só fica disponível para uma captura bem-sucedida associada ao rascunho atual.
- **Baixar PNG editado** gera uma imagem do resultado da coluna direita, incluindo suas alterações, com o tema da prévia. A largura pode ser 700, 900 ou 1200 px; a resolução padrão é 3×.
- **Configurações → Escolher pasta** abre o seletor do Chrome. Essa pasta será usada nas próximas imagens, originais e editadas. Sem uma pasta escolhida, o destino é **Downloads/IA para TEC**, sujeito às configurações de downloads do Chrome.
- O Chrome pode pedir acesso novamente em outra sessão. Use **Permitir acesso** ou clique para baixar novamente. Se o acesso estiver indisponível, a extensão mantém o último PNG capturado localmente e avisa, sem escolher outra pasta silenciosamente. Uma nova captura substitui esse PNG pendente.
- **A pasta parou de responder** (aconteceu depois de atualizar o Chrome para a versão 158): a extensão desiste em até 5 s e avisa “A pasta escolhida não respondeu…”. Clique em **Escolher pasta** e selecione a mesma pasta de novo; se o Chrome oferecer, marque “Permitir em todas as visitas”. Causa, correção e diagnóstico estão em [docs/image-export.md](docs/image-export.md#correção-pasta-que-parou-de-responder-depois-de-atualizar-o-chrome--19112026).
- Desmarque **Baixar PNG original ao capturar a resposta** se quiser apenas converter texto. Essa preferência é salva.

A captura original costura screenshots da área da resposta, sem recriar o conteúdo em HTML. Elementos fixos de interface externos à resposta são ocultados temporariamente para não cobrir o texto. Tabelas mais largas que a coluna são capturadas inteiras, estendendo a imagem à direita. No Gemini, a área da resposta ocupa a largura toda da página; o PNG recorta só a coluna do texto, e tabelas que o Gemini alarga além da coluna entram inteiras. Layout modificado durante a captura ou sobreposição impedem o PNG e geram aviso; a conversão de texto continua. Os detalhes técnicos e as limitações verificadas estão em [docs/image-export.md](docs/image-export.md).

Para receber esta atualização, recarregue a extensão em chrome://extensions e atualize a aba do conversor com F5. A nova permissão **downloads** permite salvar os PNGs.

## Alertas do limite de 5 horas do Claude

A extensão avisa com uma notificação do Windows/Chrome:

- quando o uso do limite de 5 horas do Claude chega a **90%**;
- quando falta **1 hora** para esse limite resetar.

Além da notificação, que some sozinha depois de alguns segundos, o aviso aparece fixo no canto superior direito de todas as abas do claude.ai abertas. Ele continua lá ao recarregar a página ou abrir outra aba do Claude e só some quando você clica no ×, que o fecha em todas as abas.

Cada aviso aparece uma vez por janela de 5 horas. A cada 3 minutos a extensão consulta o mesmo dado de uso mostrado em claude.ai (Configurações → Uso), da organização em que você está logado; não precisa haver aba do Claude aberta, só o Chrome aberto com login no claude.ai. O aviso de 1 hora é agendado para o horário exato. Planos sem limite de 5 horas (só limites semanais) não geram avisos. Se as notificações não aparecerem, verifique se o Windows permite notificações do Chrome. Os valores (90% e 1 hora) ficam em `src/alerts/claude-usage.js`.

## Dados e permissões

Rascunho e preferências são guardados no armazenamento local do perfil do Chrome. O último PNG original e a autorização da pasta escolhida ficam em IndexedDB no mesmo perfil; não há histórico de imagens dentro da extensão. Não há servidor, telemetria, conta ou sincronização. A extensão não salva anotações no TEC. Remover a extensão pode apagar seu rascunho; ele não é um backup.

Permissões: activeTab (acesso temporário à aba do clique), scripting (extração do conteúdo renderizado), storage (rascunho) clipboardWrite (cópia formatada), downloads (salvar PNGs), alarms (verificação periódica do uso do Claude), notifications (alertas do limite) e cookies (ler qual organização do claude.ai está ativa). A permissão de acesso a todos os sites é usada pela API de screenshot do Chrome para capturar uma aba de IA encontrada a partir de outra aba. Foi autorizada pelo usuário; a seleção e a extração de conteúdo continuam restritas a Claude, ChatGPT e Gemini. Os arquivos de bibliotecas e fontes são locais; avisos de licença acompanham a distribuição.

## Limites conhecidos

- A captura depende do HTML das páginas, que os provedores podem mudar. Se o layout não for reconhecido, use a colagem manual.
- Na conversão de texto, fórmulas, imagens e artefatos não são renderizados como no chat; a ferramenta avisa e preserva texto alternativo disponível. Citações agrupadas só preservam links expostos no conteúdo capturado.
- A prévia do TEC é aproximada. O site de destino decide quais estilos aceita. Valores de fundo/texto foram medidos no TEC; não há garantia universal de aparência idêntica.
- O pacote passou por testes locais e integração em Chromium isolado com páginas sintéticas. O clique real no seu perfil Chrome, as conversas reais e a colagem no TEC ainda precisam da conferência após instalação. Veja docs/validation.md.

## Desenvolvimento

`npm ci` instala as versões fixadas. `npm test` executa testes unitários; `npm run build` gera `extensao-chrome/`; `npm run test:ui` executa Playwright usando Chrome instalado para UI. A integração de extensão usa Chromium em perfil temporário; defina TEST_CHROMIUM com o caminho do executável, se diferente do Chromium instalado pelo Playwright. Sem ele, esse cenário é explicitamente ignorado.

Após alterar o código: compile novamente e clique em Recarregar na extensão em chrome://extensions. Reabra a aba do conversor para usar os arquivos atualizados. A versão inicial é 0.1.0; não houve publicação.

## Organização do projeto

- `extensao-chrome/`: único pacote pronto para carregar no Chrome, com manifesto, scripts, estilos, ícones, fontes e licenças locais. Pode ser usado sem as demais pastas e sem Node.js.
- `extension/` e `src/`: fontes necessárias para manutenção e recompilação; `extension/` isoladamente não é uma extensão instalável completa.
- `scripts/`, `tests/`, `package.json`, `package-lock.json` e `playwright.config.js`: compilação e validação reproduzíveis. `node_modules/` contém as dependências locais de desenvolvimento e pode ser recriado com `npm ci`.
- `docs/`, `PRODUCT.md`, `DESIGN.md` e `.impeccable/`: documentação, decisões e evidências para continuidade. Referências a `dist/` nos relatórios antigos descrevem a organização da época; o caminho atual é `extensao-chrome/`.
- `ícone extensão.png`: arte original dos ícones. `.git/` preserva o histórico local.

A reorganização de 22/10/2026 manteve a versão técnica `0.1.0`; o Chrome pode exibi-la separadamente do nome. Se a instalação anterior aponta para `dist/`, use **Carregar sem compactação** e selecione `extensao-chrome/`. Recarregar a entrada antiga não muda seu caminho. A mudança de pasta pode gerar outro ID de extensão; os rascunhos e preferências da instalação anterior não são migrados automaticamente. Preserve o conteúdo necessário antes de remover a entrada antiga.
