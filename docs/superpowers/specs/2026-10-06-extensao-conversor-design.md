# Extensão de edição e conversão para o TEC

Data: 06/10/2026. Estado: proposta escrita para revisão do usuário.

## Objetivo e decisões confirmadas

Criar uma extensão do Chrome para receber respostas copiadas do Claude ou GPT, editar visualmente e copiar tudo ou um trecho com formatação adequada para anotações no TEC e outros editores ricos. O usuário escolheu extensão, duas colunas, edição na direita e temas claro/escuro iguais aos do TEC.

## Interface e fluxo

O botão da extensão captura a última resposta concluída do Claude ou ChatGPT na aba ativa no instante do clique e abre uma aba completa do conversor. Se a aba do conversor já existir no mesmo perfil, reutilizá-la e focar sua janela, substituindo origem e resultado pelo novo conteúdo sem confirmação, conforme pedido explícito do usuário. Não procurar outra aba de IA quando a ativa for de outro site. À esquerda fica a resposta recebida; à direita, o resultado visual editável. As colunas têm rolagem independente e divisão ajustável. Em janela estreita, ficam empilhadas sem ocultar controles.

Capturar e validar a nova resposta antes de substituir o conteúdo anterior. Falha, ausência de resposta, resposta em geração ou página incompatível mantém o rascunho anterior e informa o motivo. Clique no conversor ou em site não suportado apenas abre/foca o conversor preservado e orienta a selecionar uma conversa. Cliques concorrentes não criam abas duplicadas; a captura válida do clique mais recente prevalece. Registrar o identificador da aba de origem no evento do clique, antes de focar o conversor.

A entrada aceita colagem de HTML formatado, Markdown ou texto simples. O modo automático prefere HTML quando disponível; o usuário pode escolher interpretar como Markdown ou texto para resolver ambiguidades. A representação original fica preservada para comparação. Não se deve afirmar que reproduz exatamente a aparência do chat, pois a área de transferência pode não conter seus estilos.

O resultado oferece parágrafos, títulos, negrito, itálico, listas numeradas e com marcadores, links, citações, tabelas e blocos de código. Uma barra de ferramentas permite ajustes básicos, desfazer/refazer e remover formatação. A seleção e edição acontecem diretamente na coluna direita.

A primeira entrada gera o resultado. Alterações manuais na origem atualizam o resultado enquanto ele não tiver edições manuais. Após uma edição na direita, alterações manuais na esquerda apenas indicam que a origem mudou. Gerar novamente exige confirmação para substituir os ajustes; cancelar mantém tudo intacto. Uma nova captura pelo ícone substitui todo o conteúdo, inclusive ajustes, sem confirmação; esta é uma ação distinta e expressamente autorizada. Trocar tema nunca regenera o conteúdo.

## Captura das IAs: evidência e contrato

Inspeção somente de leitura das duas conversas abertas no Chrome em 06/10/2026, ambas sobre ESB. Não foram enviadas mensagens nem acionados botões de copiar. Os seletores abaixo foram observados no DOM atual; não constituem API estável dos provedores.

- Claude: contêiner `[data-testid="assistant-message"]`, com `data-is-streaming="false"`. Os blocos de conteúdo ficam em `[data-perf-reply-text]`. Na resposta inspecionada há dois blocos: um parágrafo introdutório e o corpo principal, este com seis títulos e duas tabelas. Coletar todos os blocos da mesma resposta em ordem; escolher apenas o último perderia a introdução. Excluir painéis de raciocínio, uso de ferramentas, ações sugeridas e barra de ações, que ficam fora desses blocos.
- ChatGPT: nesta interface, a resposta final está em `[data-local-conversation-final-assistant="true"]`, com conteúdo em `[data-markdown-text-style="assistant-message"]`. O bloco inspecionado tem quatro títulos e uma tabela. Dentro do conteúdo existem botões Copiar tabela e Expandir tabela: removê-los do fragmento extraído mantendo a tabela. O seletor tradicional `data-message-author-role` não foi encontrado nesta aba; não depender exclusivamente dele.
- Capturar HTML renderizado e texto correspondente, sem acessar APIs privadas, cookies, estado interno de frameworks ou histórico de outras conversas. Sanitizar uma cópia; não modificar a página de origem. Converter citações visíveis com URL em links comuns, sem inventar fontes ocultas em agrupamentos. Avisar quando conteúdo não suportado não puder ser preservado.
- Escolher a última resposta final da conversa atual, independentemente da posição da rolagem, excluindo versões ocultas e prévias de navegação. Nunca escolher silenciosamente resposta antiga quando a última estiver em geração. O sinal de streaming do ChatGPT ainda precisa ser inspecionado em um caso real; não foi validado nesta leitura de uma resposta concluída.
- Adaptadores separados por provedor, com detecção explícita de layout não reconhecido e alternativa de colagem manual. Os limites observados são duas conversas concluídas: históricos longos, respostas regeneradas, páginas de GPTs, fórmulas, artefatos e geração em andamento ainda exigem testes próprios.

## Temas e referência TEC

Inspeção ao vivo em 06/10/2026: a questão de referência usa Jodit no editor de anotações. A anotação existente renderiza títulos, listas e tabelas. Nenhuma anotação foi alterada ou salva.

Cores computadas do corpo da página TEC, verificadas alternando seu controle oficial de tema:

| Propriedade | Claro | Escuro |
| --- | --- | --- |
| Fundo | #FFFFFF | #242525 |
| Texto | #333333 | #D4CFC5 |
| Fonte | Source Sans Pro, Trebuchet MS, Tahoma, sans-serif | Mesma família |

Esses valores orientam a interface e a área de edição. Superfícies, bordas, links, tabelas e estados dos controles devem ser calibrados contra a área de anotações do TEC durante a implementação, sem inventar que já foram medidos. Empacotar fonte licenciada localmente quando disponível; não depender de CDN no uso diário.

Controles: tema da interface claro/escuro/sistema e tema de prévia claro/escuro, inicialmente acompanhando a interface. O tema de prévia permite comparar fundos sem mudar o conteúdo. A prévia é aproximada até a validação de colagem real; mesmo depois, a compatibilidade é declarada por elementos testados, sem promessa universal para qualquer site.

## Cópia e compatibilidade

Copiar tudo formatado e Copiar seleção produzem text/html e text/plain. A seleção deve pertencer ao editor direito; sem seleção válida, o botão fica indisponível. Preservar a estrutura necessária de listas e tabelas quando a seleção for parcial.

A saída usa HTML semântico e estilos mínimos compatíveis com editores ricos. Evitar cores de texto e fundos fixos trazidos da origem; o conteúdo deve herdar as cores do destino. Bordas e espaçamento de tabelas precisam ser legíveis nos dois temas. Não transportar a aparência da interface da extensão para o conteúdo copiado.

Falha de acesso à área de transferência mantém o conteúdo e exibe instrução de cópia manual. Nunca anunciar sucesso se a escrita falhar. Fórmulas complexas, imagens e outros elementos não suportados devem gerar aviso e preservar representação textual disponível, sem perda silenciosa. Renderização de LaTeX e importação de imagens ficam fora da primeira versão.

## Arquitetura e armazenamento

Extensão Manifest V3, com página própria e recursos empacotados localmente. Separar entrada, conversão/sanitização, editor visual, serialização de cópia, persistência e temas. Escolher bibliotecas mantidas de Markdown, sanitização e editor durante o plano; verificar licenças e compatibilidade com CSP de extensões antes de incorporar.

Captura de chats somente por clique explícito no ícone, usando activeTab e scripting, além de armazenamento local e permissões de cópia efetivamente necessárias. Sem acesso permanente amplo aos sites, monitoramento em segundo plano, scripts no TEC ou gravação de anotações no site. A comunicação com o TEC é o copiar/colar feito pelo usuário. A captura direta não exige usar a área de transferência do sistema como intermediária. Referência: https://developer.chrome.com/docs/extensions/develop/concepts/activeTab . O evento action.onClicked não deve ter popup associado.

Salvar um rascunho local com origem, formato de entrada, resultado editado, estado de edição e preferências. Restaurar ao reabrir; falha de armazenamento deve ser visível. Uma ação de limpar pede confirmação quando há conteúdo. Não há sincronização ou backend.

Todo HTML recebido é não confiável: remover scripts, handlers, embeds, URLs perigosas e recursos remotos ativos. Sanitizar antes da renderização e antes da exportação. Links aceitam apenas protocolos explicitamente seguros. A extensão não envia conteúdo a terceiros.

## Validação e critérios de aceite

1. Importar Markdown e HTML com títulos, negritos, listas aninhadas, links, citações, tabela e código; preservar texto e estrutura suportada.
2. Editar à direita, alterar origem manualmente e confirmar que nada é sobrescrito sem confirmação. Uma nova captura pelo ícone substitui origem e resultado sem confirmação. Desfazer/refazer e restaurar rascunho conservam os ajustes dentro da captura atual.
3. Copiar tudo e seleções parciais; inspecionar os dois formatos e colar em editor local de teste.
4. Testar sanitização com HTML ativo, URLs perigosas e imagens remotas; nenhum código ou carregamento remoto deve ocorrer.
5. Comparar interface e editor com referências claras/escuras do TEC; conferir contraste, foco por teclado e textos longos.
6. Carregar a extensão no Chrome e validar abertura, recursos offline, armazenamento e área de transferência. Testes em página comum não substituem esse gate.
7. Validar colagem real no TEC, sem sobrescrever ou salvar anotação existente sem autorização específica. Registrar separadamente o que foi testado no editor, o que foi persistido e o que não foi verificado.
8. Entregar pasta da extensão e instruções de instalação local. Publicação na Chrome Web Store fica fora do escopo.
9. Com Claude e ChatGPT abertos, clicar em cada aba alternadamente: capturar apenas a resposta da aba ativa e reutilizar a mesma aba de conversão, inclusive após reinício do service worker e com cliques rápidos. Captura falha preserva o conteúdo anterior; a última captura válida prevalece.
10. Testar adaptadores com introdução e múltiplos blocos, botões dentro de tabela, mensagens de usuário, raciocínio e ferramentas, conteúdo oculto, resposta em geração e ausência de resposta. Confirmar que só conteúdo da resposta final integra a saída.

## Limites de escopo

Não inclui conta, sincronização, monitoramento contínuo das IAs, envio direto ao TEC, publicação ou integração a outras extensões. A captura por clique está incluída. Não fazer commit, push ou bump de versão sem solicitação. A implementação começa após revisão desta especificação e do plano conforme o fluxo de brainstorming adotado.
