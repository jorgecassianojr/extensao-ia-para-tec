# Validação — 06/10/2026

## Executado e aprovado

- `npm test`: 18 testes aprovados. Captura por provedor, conteúdo oculto, sanitização, Markdown, seleção de listas/tabelas, revisão de rascunho, quota simulada e aba única.
- `npm run build`: pacote dist gerado com bibliotecas/fontes locais e avisos de licença.
- `npx playwright test`: 6 cenários aprovados. UI no Chrome instalado; edição/regeneração/rascunho, claro/escuro, viewport 390 e desktop 1440, ClipboardItem HTML+texto, sanitização na origem e no editor, invalidação de seleção externa.
- Integração da extensão em Chromium isolado: service worker, injeção do capture.js, importação, troca Claude→ChatGPT, reutilização da aba, reload, corrida de edição durante importação e rejeição de pending inválido. Páginas sintéticas reproduzem os marcadores DOM observados. A cópia temporária de teste usa o manifesto de produção e uma ponte para chamar o handler do ícone; dist não contém essa ponte. O acesso a todos os sites foi autorizado para a captura de PNG após selecionar outra aba.
- Inspeção anterior ao código: DOM de duas conversas reais concluídas Claude/ChatGPT; TEC usa Jodit; cores do corpo TEC claro #FFFFFF/#333333 e escuro #242525/#D4CFC5, Source Sans Pro. Isso orienta implementação, mas não valida captura real pela extensão.

## Revisão e correções

Revisão independente registrada em review-final.md (histórico anterior às correções). Achados F1–F4 receberam regressões que falharam antes e passaram depois:

1. Snapshot de edição antiga durante importação nova: saves agora vinculados à geração local do rascunho, descartados quando applyDraft muda a geração.
2. Descendentes ocultos por CSS: excluídos do clone pela visibilidade do DOM original.
3. Seleção externa: invalida range salvo, preservando apenas o trânsito aos botões de copiar.
4. Pending sem conteúdo após limpeza: descartado pelo ID; rascunho confirmado restaurado e aviso mostrado.

F5: texto do controle de linha horizontal tematizado. Capturas atualizadas em .impeccable/review/. Veredito visual em review-visual-verdict.md: resolved / disposition: ship, limitado a essa correção visual.

Teste adicional de dois cliques simultâneos revelou duplicação durante o carregamento inicial da aba. Corrigido reservando seu ID até o registro do contexto; o cenário de integração passou depois da correção. npm test foi repetido: 18/18.

Identidade do pacote final (SHA-256): manifest.json `3053D9906A4BFC06A2FA82C0AEAAC85FB6B9967F34A965D8B8CE5EB496DC7A08`; app.js `D3B5CF261846DB606B87C6BCE6C8849C8BC4DD5B89B1C65E75037F9ADA1A8186`; background.js `A4E7D0C0B55AA63F395661E6B1F2A869C186BE4B6B78F3171F8A4216DA881E45`; capture.js `1CD74D73596F0826DEE744F49968B63DD3AB087613B89D1866EA3A3309DFAC2B`.

O detector Impeccable executou em modo degradado (dependências de parser ausentes), usando regex. Não se considera prova de contraste ou acessibilidade. Inspeção visual independente e testes de overflow complementam a verificação.

## Não verificado no perfil do usuário

- Instalação e clique físico no ícone do Chrome com concessão activeTab.
- Captura real das conversas autenticadas pelo pacote instalado, incluindo geração em andamento, regenerações e históricos longos.
- Reinício real do service worker (a lógica de reencontrar aba foi testada com API simulada; recarregamento da página foi real no perfil isolado).
- Colagem no editor real do TEC, alternância de tema após colagem e conteúdo persistido pelo site. Nenhuma anotação foi alterada ou salva para testes.
- Igualdade pixel a pixel dos detalhes do editor TEC. A identidade de cores base está verificada, a prévia continua aproximada.

Não houve commit, push, publicação, alteração de outra extensão ou envio de mensagens às IAs.

## Consolidação — 22/10/2026

- Nome do manifesto alterado para **Extensão IA → Tec Concursos**; versão técnica `0.1.0` e permissões preservadas.
- `extensao-chrome/` é a única saída instalável. Compilação, servidor local e testes agora consomem essa pasta. `dist/` foi removida após a validação.
- `npm run build`: aprovado. Comparação binária dos 14 arquivos com o pacote anterior: os 13 arquivos além do manifesto permaneceram idênticos; no manifesto mudou somente o nome. Bibliotecas, fontes, ícones e licenças estão dentro do pacote.
- `node --test --test-isolation=none tests/*.test.js`: **30 aprovados**, nenhum ignorado.
- `npm run test:ui`: **19 aprovados**, nenhum ignorado, incluindo instalação em perfil isolado, captura de Claude/ChatGPT sintéticos, reutilização da aba, geração de PNG original/editado, persistência de preferências, cópia e sanitização.
- As duas alterações locais preexistentes nos testes (uso de `chromium.executablePath()`) foram preservadas. Evidências visuais históricas foram preservadas sem substituição pelas imagens desta execução.
- Limpeza: removidos o pacote duplicado `dist/`, resultados temporários de testes e o backup temporário criado para preservar as evidências. Código, dependências de desenvolvimento, testes, documentação, arte original e histórico Git mantidos. Nenhum arquivo `.har` foi encontrado no projeto.
- Limites: testes de integração usam cópia temporária e ponte para acionar o handler; não verificam o gesto real no ícone no perfil pessoal, conversas autenticadas, migração dos dados da instalação antiga ou colagem no TEC real. A instalação da nova pasta no perfil pessoal não foi executada.
