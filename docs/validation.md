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
