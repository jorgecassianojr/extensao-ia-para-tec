---
name: IA para TEC
description: Editor utilitário local para transformar respostas de IA em anotações.
colors:
  light-bg: "#fff"
  light-fg: "#333"
  light-surface: "#f5f5f5"
  light-border: "#d5d5d5"
  light-muted: "#666"
  light-accent: "#256b87"
  light-hover: "#e9eff1"
  light-focus: "#1879ab"
  light-select: "#c7e6f4"
  light-error: "#a62d22"
  dark-bg: "#242525"
  dark-fg: "#d4cfc5"
  dark-surface: "#2d2e2e"
  dark-border: "#505151"
  dark-muted: "#b3aea6"
  dark-accent: "#74bed8"
  dark-hover: "#353e40"
  dark-focus: "#87cae7"
  dark-select: "#385563"
  dark-error: "#ffaaa0"
typography:
  title:
    fontFamily: "Source Sans Pro, Trebuchet MS, Tahoma, sans-serif"
    fontSize: "23px"
    fontWeight: 600
    lineHeight: 1.15
  pane-title:
    fontFamily: "Source Sans Pro, Trebuchet MS, Tahoma, sans-serif"
    fontSize: "20px"
    fontWeight: 600
  body:
    fontFamily: "Source Sans Pro, Trebuchet MS, Tahoma, sans-serif"
    fontSize: "16px"
  document:
    fontFamily: "Source Sans Pro, Trebuchet MS, Tahoma, sans-serif"
    fontSize: "17px"
    lineHeight: 1.6
  label:
    fontFamily: "Source Sans Pro, Trebuchet MS, Tahoma, sans-serif"
    fontSize: "14px"
  status:
    fontFamily: "Source Sans Pro, Trebuchet MS, Tahoma, sans-serif"
    fontSize: "13px"
rounded:
  control: "5px"
  segment-end: "4px"
spacing:
  compact: "8px"
  controls: "10px"
  group: "14px"
  section: "16px"
  document: "22px"
components:
  button-primary:
    backgroundColor: "{colors.light-accent}"
    textColor: "{colors.light-bg}"
    rounded: "{rounded.control}"
    padding: "7px 11px"
  button-primary-dark:
    backgroundColor: "{colors.dark-accent}"
    textColor: "{colors.dark-bg}"
    rounded: "{rounded.control}"
    padding: "7px 11px"
  button-default:
    backgroundColor: "{colors.light-bg}"
    textColor: "{colors.light-fg}"
    rounded: "{rounded.control}"
    padding: "7px 11px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.light-fg}"
    rounded: "{rounded.control}"
    padding: "7px 11px"
  select:
    backgroundColor: "{colors.light-bg}"
    textColor: "{colors.light-fg}"
    rounded: "{rounded.control}"
    padding: "7px 11px"
  source:
    backgroundColor: "{colors.light-bg}"
    textColor: "{colors.light-fg}"
    padding: "22px"
---

# Design System: IA para TEC

## Overview

**Creative North Star: "Editor utilitário TEC"**

O sistema favorece a transferência de uma resposta de IA para uma anotação editável. A direção confirmada é Operate: controles discretos, texto dominante e temas que acompanham o TEC. O percurso visual segue captura, edição e cópia.

Este registro atualiza a direção anterior com evidência de `src/ui/index.html`, `styles.css`, `themes.css` e `editor.js`. A prévia permanece aproximada: as cores e a tipografia observadas no código não demonstram reprodução exata do editor de destino. Esta documentação não inclui validação em navegador.

**Key Characteristics:**

- Duas colunas de trabalho: origem à esquerda e edição à direita.
- Source Sans Pro local, densidade utilitária e bordas discretas.
- Temas claro e escuro, com prévia selecionável separadamente.
- Estados e ações em português brasileiro.

## Colors

A paleta combina superfícies neutras com um acento azul para ação e orientação. Os pares completos dos dois temas estão no frontmatter, extraídos das variáveis de `themes.css`.

### Primary

O azul de ação (`light-accent` e `dark-accent`) identifica a cópia principal, links e segmento ativo. O foco usa os tokens próprios `light-focus` e `dark-focus`; a seleção textual usa o par `select`. Erros usam o par `error`, em vez de tomar a cor de ação.

### Neutral

Os pares `bg` e `fg` preservam o claro e o escuro confirmados. `surface` diferencia barras de controle e divisor; `border` delimita regiões; `muted` sustenta rótulos e mensagens auxiliares. `hover` indica interação sem elevar as superfícies.

**The Temas Coerentes Rule.** Use os papéis do tema ativo em conjunto; a prévia pode receber tema próprio sem redefinir a identidade da aplicação.

## Typography

Source Sans Pro é distribuída localmente nos pesos 400 e 600, com `font-display: swap`. A interface usa Trebuchet MS, Tahoma e sans-serif como alternativas. O campo de origem usa Source Sans Pro com sans-serif como alternativa direta. Não há papel display promocional.

A hierarquia é curta: título da aplicação, títulos de coluna, corpo, rótulos e estados. A origem usa corpo de 16px com entrelinha 1.65; os documentos usam o papel `document`. No editor, títulos de conteúdo usam 1.8em, 1.5em e 1.25em, sem confundi-los com os títulos da interface.

**The Texto Primeiro Rule.** Reserve o maior espaço e a maior continuidade de leitura para o conteúdo recebido e editável; a identidade e as instruções permanecem compactas.

## Layout

A aplicação ocupa a altura da janela em desktop. Cabeçalho compacto, linha de estado, área de trabalho flexível e rodapé organizam a tela. A área principal começa com origem em 45%, divisor de 9px e resultado no espaço restante; ambas as colunas permitem encolhimento sem forçar a largura do documento. A moldura tem margem lateral de 24px e cantos de 6px. Os documentos compartilham preenchimento de 22px.

O divisor é ajustável, possui papel de separador e expõe valores acessíveis de 25 a 70. Abaixo de 1000px, cabeçalhos de coluna e grupos de ações se reorganizam. Até 720px, as colunas se empilham na ordem origem e resultado, o divisor desaparece, a página passa a altura automática e o título principal usa 20px. As colunas têm altura mínima de 420px nesse arranjo.

**The Origem Antes do Resultado Rule.** Preserve a ordem de comparação entre conteúdo recebido e conteúdo editável, inclusive quando as colunas se empilham.

## Elevation & Depth

As superfícies são planas. Bordas de 1px, fundos discretamente diferenciados e espaço delimitam controles e regiões. O código próprio não define sombras de elevação. A sombra interna no campo de origem é um indicador de foco, não profundidade. O foco geral usa contorno de 2px, com afastamento de 2px; a origem usa anel interno de 2px.

## Shapes

Controles são retangulares, com cantos pequenos. Botões e seletores compartilham o raio `control`; os segmentos só arredondam as extremidades externas, com o raio `segment-end`. A moldura de trabalho reúne as duas colunas sem convertê-las em cartões decorativos.

## Components

### Buttons

A ação principal usa acento com texto do fundo do tema e preenchimento de 7px por 11px. Seu hover reduz o brilho para .93. Botões comuns têm borda discreta e hover tonal; a ação Limpar mantém fundo e borda transparentes em repouso. Todos usam peso 600; desabilitados têm opacidade .5 e cursor padrão. O foco segue o contorno comum.

### Inputs / Fields

Seletores preservam a forma dos botões, com borda discreta. O campo de origem ocupa o espaço disponível, tem altura mínima de 180px, não oferece redimensionamento nativo e usa foco interno. O placeholder emprega texto auxiliar. O seletor de tema oferece Sistema, Claro e Escuro; a prévia oferece Mesmo tema, Claro e Escuro.

### Segmented control

Texto de entrada e Visualizar alternam a apresentação da origem. Os dois botões são contíguos, usam texto de 13px e expõem seleção por `aria-pressed`; a seleção combina fundo de hover e texto de acento.

### Editor

O Jodit fornece edição visual com desfazer/refazer, parágrafo, negrito, itálico, sublinhado, tachado, listas, links, tabelas, linha horizontal e limpeza de formatação. A barra não é sticky nem adaptativa na configuração atual. A integração aplica fundo, texto, bordas e ícones do tema. O documento compartilha a tipografia e o preenchimento da prévia; tabelas usam bordas discretas e preenchimento de 7px por 10px.

### Status and feedback

A origem, o estado de salvamento e a contagem de palavras aparecem junto às regiões correspondentes. O aviso de rodapé usa `role=status` e `aria-live=polite`; erros mudam para o papel de cor próprio. A cópia integral tem maior peso visual que a cópia da seleção. A mensagem de prévia aproximada permanece visível.

## Do's and Don'ts

### Do:

- **Do** preservar os temas confirmados e a Source Sans Pro local.
- **Do** manter foco visível e seleção de controles identificável por estado acessível.
- **Do** reservar o primeiro viewport principalmente às duas regiões de texto.
- **Do** informar em português que a prévia é aproximada.

### Don't:

- **Don't** acrescentar hero, painéis promocionais ou cartões decorativos ao conversor.
- **Don't** apresentar a prévia como reprodução exata do destino.
- **Don't** transformar estilos internos não inspecionados do Jodit em regras do sistema.
