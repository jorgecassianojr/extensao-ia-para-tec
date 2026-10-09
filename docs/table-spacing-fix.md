# Tabelas — 06/10/2026

Pedido: destacar cabeçalhos e separar Componentes do ESB de Anatomia do item.

Observado no Claude: th com fundo branco a 5% no tema escuro, originado por CSS. Observado na anotação TEC indicada: células com padding 0, tabelas sem margem, contêineres com cores fixas escuras. Isso é consistente com cópia nativa, mas o método usado pelo usuário não foi confirmado. A ferramenta de navegador bloqueou chrome-extension:// por protocolo; não houve inspeção direta dessa aba nem tentativa de contornar.

Correção: módulo compartilhado tables.js aplica destaque rgba(127,127,127,0.16) em th, padding 10px 14px, margens de tabela/título e parágrafo com br antes do título de uma tabela precedida por outra. O parágrafo é idempotente. Conversão, restauração do editor e exportação usam o mesmo tratamento; Ctrl+C na seleção do resultado passa pela exportação segura para evitar cores fixas do tema.

Verificado: 21 testes unitários e 7 Playwright aprovados. Casos novos cobrem cabeçalhos, separação estrutural, não acumular parágrafos e Ctrl+C com HTML/cores nos dois temas. O teste antigo que exigia literalmente <table> foi ajustado para verificar a estrutura DOM, pois a tabela agora inclui estilos próprios. Pacote dist recompilado, sem bump de versão.

Limites: nova colagem no TEC ainda não foi executada; nenhuma anotação alterada/salva. Usuário deve recarregar a extensão em chrome://extensions e atualizar a aba do conversor para carregar o novo código. Rascunho atual é mantido; tabelas são formatadas ao restaurar e copiar.

Os hashes de docs/validation.md se referem ao pacote anterior a esta correção.
