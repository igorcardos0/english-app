# Guia de marca — BitEnglish

| Versão | Data | Responsável | Fonte da verdade |
|---|---|---|---|
| 1.0 | 2026-10-29 | design-marca-artes (tarefa O0-DS-01.1) | `design/tokens/tokens.json` → `src/styles/tokens.css` |

Este guia transforma a marca BitEnglish (logo, 8 cores, Pixelify Sans + Nunito, mascote Bit, ícones pixel) em regras
de uso e num contrato implementável. Valores de cor, tipo, espaço e movimento **não** são copiados à mão para o código:
vêm dos tokens. Quando este guia e os tokens divergirem, valem os tokens (e o guia deve ser corrigido).

Sumário: [1. Marca em uma página](#1-marca-em-uma-página) · [2. Logo](#2-logo) · [3. Cores](#3-cores) ·
[4. Tipografia](#4-tipografia) · [5. Pixel art](#5-pixel-art) · [6. Mascote Bit](#6-mascote-bit) ·
[7. Avatares, emblemas e conquistas](#7-avatares-emblemas-de-turma-e-conquistas) · [8. Movimento](#8-movimento) ·
[9. Tema escuro](#9-tema-escuro) · [10. Tom de comunicação](#10-tom-de-comunicação) · [11. Integração](#11-integração-para-o-frontend) ·
[12. Origem e licenças](#12-origem-e-licenças) · [13. Changelog](#13-changelog)

---

## 1. Marca em uma página

**Posicionamento.** Para adultos brasileiros que querem aprender vocabulário de inglês mas desistem por falta de constância,
o BitEnglish é um app gratuito de mini-jogos curtos em pixel art que transforma o estudo em hábito diário — "inglês de verdade,
um bit por dia" — com progresso visível, turma e ranking, sem a cara de curso escolar.

**Personalidade.**

| A marca é | A marca não é |
|---|---|
| Brincalhona com propósito (jogo a serviço do aprendizado) | Infantil ou bobinha |
| Encorajadora, celebra o pequeno progresso | Cobradora, culpabilizadora |
| Clara e direta | Cheia de jargão de ensino ou de jogo |
| Nostálgica-moderna (pixel nítido sobre UI limpa) | Retrô sujo, poluído ou difícil de ler |
| Coletiva (turma, ranking, chat) | Competitiva a ponto de humilhar quem está atrás |

**Linguagem visual em uma frase:** pixel art nítida (logo, ícones, mascote, efeitos) sobre uma UI moderna e limpa — cards com
raio 16 px, espaçamento generoso, cores chapadas e sombra pixel sólida de 2 px para baixo e para a direita.

**O que evitar (clichês do setor):** capelo de formatura, bandeiras EUA/Reino Unido como identidade, globo terrestre, livro aberto
genérico, coruja verde (associação direta a concorrente), degradês "tech" e glassmorphism.

---

## 2. Logo

Os arquivos são entregues pela frente de assets (01.2) em `public/brand/logo/` (URL pública `/brand/logo/…`).

| Versão | Arquivo | Quando usar |
|---|---|---|
| Horizontal | `logo-horizontal.svg` | Padrão: cabeçalho da landing, telas de login, e-mails, fundo claro (Cloud White ou branco). |
| Horizontal para fundo escuro | `logo-horizontal-on-dark.svg` | Mesmo uso, sobre Night Navy (tema escuro, rodapé escuro). |
| Empilhado | `logo-stacked.svg` | Espaços quadrados ou verticais: splash, tela de boas-vindas, cartaz. |
| Monocromático navy | `logo-mono-navy.svg` | Impressão a uma cor, carimbos, fundos claros onde a cor competiria. |
| Monocromático branco | `logo-mono-white.svg` | Fundos escuros ou sobre foto (com placa), uma cor. |
| Símbolo | `symbol.svg` | Versão reduzida: avatar de rede social, espaço < 120 px de largura. |
| Símbolo branco | `symbol-white.svg` | Versão reduzida sobre fundo escuro. |
| Ícone do app | `app-icon.svg` / `app-icon-dark.svg` | Ícone PWA e atalhos (gera os PNGs de `public/brand/pwa/`). |
| Favicon | `favicon.svg` | Aba do navegador (desenhado para 16–32 px; não use o símbolo grande reduzido). |
| Motivos | `motifs/motif-*.svg` | Elementos decorativos pixel (chama, coração, raio, balão, estrela, cursor, troféu, moeda XP). Nunca substituem o logo. |

**Tamanho mínimo**

- Horizontal: **120 px de largura** na tela (≈ 32 mm impresso). Abaixo disso, não encolha o logotipo: troque pela versão reduzida.
- Versão reduzida (símbolo sozinho, grande): **64 px** de altura mínima. Abaixo de 64 px, use os ícones desenhados para tamanho pequeno
  (`favicon.svg` 16–32 px, `app-icon.svg` nos ícones do PWA).
- Sempre em múltiplo inteiro da grade do arquivo quando possível, para os pixels caírem inteiros.

**Área de respiro.** 1 bloco = o pixel do símbolo "B" (em `symbol.svg`, 32 unidades numa viewBox de 452 de altura, ≈ 1/14 da altura do
símbolo). Deixe **4 blocos livres** em todos os lados do logo (≈ 0,28 × a altura do símbolo). Nada de texto, borda ou outro elemento
dentro dessa área.

**Fundos permitidos**

| Fundo | Versão |
|---|---|
| Claro: Cloud White `#F6F4FF`, branco | `logo-horizontal.svg`, `logo-stacked.svg`, `logo-mono-navy.svg` |
| Escuro: Night Navy `#14122B` | `logo-horizontal-on-dark.svg`, `symbol-white.svg`, `logo-mono-white.svg` |
| Foto ou ilustração | Somente **com placa** sólida (Cloud White, branco ou Night Navy) com raio 16 px e a área de respiro dentro da placa |
| Cores da marca (violeta, teal, verde, coral, dourado) | Somente `logo-mono-navy.svg` ou `logo-mono-white.svg`, escolhendo a que passar 4,5:1 contra o fundo |

**Usos proibidos**

- Distorcer (esticar, achatar, inclinar) ou mudar a proporção.
- Recolorir fora das versões oficiais (ex.: "Bit" em coral, logotipo em degradê).
- Aplicar sombra borrada, brilho externo, relevo ou contorno.
- Girar ou espelhar.
- Trocar a fonte do logotipo ou redesenhar letras.
- Aplicar sobre foto ou padrão sem placa.
- Suavizar (anti-aliasing forçado) ou reamostrar em escala não inteira em raster: use o SVG.
- Animar letras separadamente fora das animações oficiais.

---

## 3. Cores

### 3.1 As 8 cores da marca

| Nome | HEX | OKLCH | Passo da escala | Papel |
|---|---|---|---|---|
| Night Navy | `#14122B` | `oklch(19.99% 0.0489 284.70)` | `neutral.950` | Texto principal, contorno pixel, fundo do tema escuro |
| Bit Violet | `#6C4CFF` | `oklch(56.37% 0.2493 283.11)` | `violet.600` | Ação primária, marca, foco |
| Byte Teal | `#14B8A6` | `oklch(70.38% 0.1230 182.50)` | `teal.400` | Informação, novidade |
| Level Green | `#2BD67B` | `oklch(77.29% 0.1855 153.63)` | `green.300` | Acerto, sucesso, meta cumprida |
| Glitch Coral | `#FF5A6E` | `oklch(69.20% 0.1996 17.04)` | `coral.400` | Erro, perda de vida, ação destrutiva |
| XP Gold | `#FFC233` | `oklch(84.74% 0.1610 83.38)` | `gold.200` | XP, recompensa, aviso, sequência |
| Cloud White | `#F6F4FF` | `oklch(97.18% 0.0147 294.47)` | `neutral.50` | Fundo do tema claro, realce pixel |
| Pixel Gray | `#8C88A8` | `oklch(64.14% 0.0476 290.72)` | `neutral.500` | Decoração, bordas no escuro (nunca texto no claro: 3,11:1) |

Cada hex exato é um passo da escala (coluna "Passo") e também tem apelido em `primitive.color.brand.<nome>`.

### 3.2 Escalas 50–950

Geradas por `node design/tokens/scales.mjs` em **OKLCH**, com hex sRGB mapeado ao gamut (redução de croma com L e H constantes).
Método: luminosidade-base igual para todas as matizes (50 = 0,97 … 950 = 0,25), a cor da marca ocupa o passo de L mais próximo com o hex
exato, o desvio de L dela se distribui até as pontas, e o croma afunila nos tons muito claros e muito escuros. O dourado deriva para o
âmbar nos tons escuros (matiz −22°) para não esverdear. A neutra tem três âncoras exatas: Cloud White (50), Pixel Gray (500), Night Navy (950).
Em **negrito**, o hex exato da marca.

| Passo | violet | teal | green | coral | gold | neutral |
|---|---|---|---|---|---|---|
| 50 | #F3F4FF | #E8F9F6 | #E8FBED | #FFF1F1 | #FDF4E3 | **#F6F4FF** |
| 100 | #E7E9FF | #B9F7EC | #AAFCC3 | #FFDEDE | #FFE0A5 | #EBE8F8 |
| 200 | #D4D6FF | #66EFDC | #53F295 | #FFC0C2 | **#FFC233** | #D9D6EB |
| 300 | #BCBDFF | #49D7C4 | **#2BD67B** | #FF999E | #ECAB04 | #C3C0D8 |
| 400 | #9E9CFF | **#14B8A6** | #00B867 | **#FF5A6E** | #CE9000 | #A7A3C0 |
| 500 | #8378FF | #009A8B | #009A57 | #E03C55 | #AF7600 | **#8C88A8** |
| 600 | **#6C4CFF** | #007D71 | #007D47 | #C1143D | #915E00 | #6D6A89 |
| 700 | #5729E0 | #00645B | #006539 | #9F002E | #764900 | #53506E |
| 800 | #4500C0 | #004F48 | #00502D | #800023 | #603800 | #3C3A57 |
| 900 | #320091 | #003B36 | #003C22 | #620019 | #4A2800 | #272640 |
| 950 | #1F075F | #002825 | #002A16 | #46000F | #351A00 | **#14122B** |

Extras primitivos: `white` `#FFFFFF` (cards no claro, texto sobre violeta), `ink` `#0B0A1C` (sombra pixel no escuro), `transparent`,
`alpha.navy-60` e `alpha.ink-72` (véus), e a rampa `illustration.*` só para ilustração (seção 7).

### 3.3 Mapeamento semântico (claro × escuro)

O app usa **só** estes nomes (e os de componente); nunca `primitive.*` nem hex solto.

| Token `color.*` | Claro (fundo Cloud White) | Escuro (fundo Night Navy) |
|---|---|---|
| `bg.canvas` | neutral.50 · #F6F4FF | neutral.950 · #14122B |
| `bg.surface` | white · #FFFFFF | neutral.900 · #272640 |
| `bg.surface-raised` | white · #FFFFFF | neutral.800 · #3C3A57 |
| `bg.surface-sunken` | neutral.100 · #EBE8F8 | neutral.950 · #14122B |
| `bg.overlay` | #14122B 60% | #0B0A1C 72% |
| `bg.brand` / `-hover` / `-pressed` | violet.600 / 700 / 800 | igual |
| `bg.brand-subtle` | violet.100 · #E7E9FF | violet.900 · #320091 |
| `bg.brand-muted` | violet.200 · #D4D6FF | violet.800 · #4500C0 |
| `bg.brand-indicator` | violet.600 · #6C4CFF | violet.400 · #9E9CFF |
| `bg.success` · `bg.danger` · `bg.warning` · `bg.info` · `bg.xp` | #2BD67B · #FF5A6E · #FFC233 · #14B8A6 · #FFC233 | igual (cores da marca) |
| `bg.danger-hover` / `-pressed` | coral.300 / coral.200 | igual |
| `bg.success-strong` | green.600 · #007D47 | green.300 · #2BD67B |
| `bg.*-subtle` (success, danger, warning, info) | passo 50 da matiz | passo 950 da matiz |
| `bg.disabled` | neutral.200 · #D9D6EB | neutral.800 · #3C3A57 |
| `bg.inverse` | neutral.950 | neutral.50 |
| `fg.default` | neutral.950 · #14122B | neutral.50 · #F6F4FF |
| `fg.muted` | neutral.700 · #53506E | neutral.300 · #C3C0D8 |
| `fg.brand` / `fg.link` | violet.700 · #5729E0 | violet.300 · #BCBDFF |
| `fg.on-brand` | white | white |
| `fg.success` · `fg.danger` · `fg.warning` · `fg.info` | green.700 · coral.700 · gold.700 · teal.700 | green.300 · coral.300 · gold.200 · teal.300 |
| `fg.on-success` · `on-danger` · `on-warning` · `on-info` · `on-xp` | Night Navy | Night Navy |
| `fg.disabled` | neutral.600 · #6D6A89 | neutral.400 · #A7A3C0 |
| `fg.inverse` | neutral.50 | neutral.950 |
| `border.default` | neutral.200 · #D9D6EB | neutral.800 · #3C3A57 |
| `border.strong` | neutral.600 · #6D6A89 | neutral.500 · #8C88A8 |
| `border.brand` | violet.600 | violet.400 |
| `border.success` | green.600 · #007D47 | green.400 · #00B867 |
| `border.danger` | coral.600 · #C1143D | coral.400 · #FF5A6E |
| `border.focus` · `focus-ring.color` | violet.600 · #6C4CFF | violet.300 · #BCBDFF |
| `shadow.pixel` | neutral.200 · #D9D6EB | ink · #0B0A1C |
| `shadow.pixel-brand` | violet.800 · #4500C0 | violet.950 · #1F075F |
| `decor.navy` … `decor.gray` | as 8 cores da marca | **iguais** (não mudam com o tema) |

Regras que os tokens já garantem:

- **Texto sobre cor de estado é sempre Night Navy** (`fg.on-success`, `fg.on-danger`, `fg.on-warning`, `fg.on-info`, `fg.on-xp`).
  Nunca texto branco sobre coral, teal, verde ou dourado (branco sobre coral 3,03:1; sobre teal 2,49:1).
- Texto colorido sobre fundo claro usa o tom **700** da matiz (`fg.success`, `fg.danger`, `fg.warning`, `fg.info`, `fg.brand`).
- `fg.muted` no claro é `neutral.700`, não o Pixel Gray puro.
- No escuro, `fg.brand`/`fg.link` usam `violet.300`: o Bit Violet puro sobre Night Navy dá 3,58:1 e reprova texto.
- `decor.*` é só ilustração e decoração (placas de avatar, gráficos, pixels soltos), **nunca texto**.

**Cor nunca é o único portador de significado.** Acerto, erro, seleção, link e estado de formulário sempre têm um segundo sinal:
ícone (check, x-mark, warning), texto ("Correto!", "Código incompleto"), contorno (`border.success`/`border.danger` no tile do jogo),
sublinhado no link, ou mudança de peso/forma. Gráficos do admin usam rótulo direto ou padrão além da cor.

### 3.4 Contraste medido

Pares fg/bg efetivamente usados, nos dois temas. A tabela abaixo é **gerada** — não edite à mão; rode
`node design/tokens/contrast.mjs --write` depois de mudar os tokens (o comando sai com código 1 se algum par reprovar).
Pares que não entram: `border.default` (decorativa: o card não depende dela), `skeleton.*` (decorativo), `heart.*` (o contorno
Night Navy do ícone garante o contraste), `decor.*` (nunca texto). Botões só de texto não precisam de limite contrastante pela WCAG
1.4.11; mesmo assim o CTA primário passa 3:1 contra a página nos dois temas. Os `fg.on-*` e `fg.inverse` são medidos só sobre o
fundo correspondente, e `fg.disabled` só sobre `bg.disabled`.

<!-- contrast:start -->
Gerado por `node design/tokens/contrast.mjs --write` a partir de `design/tokens/tokens.json`. 272 pares verificados (135 no claro, 137 no escuro); todos aprovados. Mínimos: texto 4,5:1 · texto grande 3:1 · componente/foco 3:1 · inativo 3:1 (regra interna).

**Tema claro (fundo Cloud White)**

| Primeiro plano | Fundo | Cores | Razão | Mín. | Categoria | Resultado |
|---|---|---|---:|---:|---|---|
| `color.fg.default` | `color.bg.canvas` | #14122B / #F6F4FF | 16,77 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.surface` | #14122B / #FFFFFF | 18,24 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.surface-raised` | #14122B / #FFFFFF | 18,24 | 4,50 | texto | aprovado |
| `color.fg.muted` | `color.bg.canvas` | #53506E / #F6F4FF | 7,04 | 4,50 | texto | aprovado |
| `color.fg.muted` | `color.bg.surface` | #53506E / #FFFFFF | 7,66 | 4,50 | texto | aprovado |
| `color.fg.muted` | `color.bg.surface-raised` | #53506E / #FFFFFF | 7,66 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.canvas` | #5729E0 / #F6F4FF | 6,90 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.surface` | #5729E0 / #FFFFFF | 7,50 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.surface-raised` | #5729E0 / #FFFFFF | 7,50 | 4,50 | texto | aprovado |
| `color.fg.link` | `color.bg.canvas` | #5729E0 / #F6F4FF | 6,90 | 4,50 | texto | aprovado |
| `color.fg.link` | `color.bg.surface` | #5729E0 / #FFFFFF | 7,50 | 4,50 | texto | aprovado |
| `color.fg.link` | `color.bg.surface-raised` | #5729E0 / #FFFFFF | 7,50 | 4,50 | texto | aprovado |
| `color.fg.success` | `color.bg.canvas` | #006539 / #F6F4FF | 6,61 | 4,50 | texto | aprovado |
| `color.fg.success` | `color.bg.surface` | #006539 / #FFFFFF | 7,19 | 4,50 | texto | aprovado |
| `color.fg.success` | `color.bg.surface-raised` | #006539 / #FFFFFF | 7,19 | 4,50 | texto | aprovado |
| `color.fg.danger` | `color.bg.canvas` | #9F002E / #F6F4FF | 7,68 | 4,50 | texto | aprovado |
| `color.fg.danger` | `color.bg.surface` | #9F002E / #FFFFFF | 8,35 | 4,50 | texto | aprovado |
| `color.fg.danger` | `color.bg.surface-raised` | #9F002E / #FFFFFF | 8,35 | 4,50 | texto | aprovado |
| `color.fg.warning` | `color.bg.canvas` | #764900 / #F6F4FF | 7,09 | 4,50 | texto | aprovado |
| `color.fg.warning` | `color.bg.surface` | #764900 / #FFFFFF | 7,71 | 4,50 | texto | aprovado |
| `color.fg.warning` | `color.bg.surface-raised` | #764900 / #FFFFFF | 7,71 | 4,50 | texto | aprovado |
| `color.fg.info` | `color.bg.canvas` | #00645B / #F6F4FF | 6,49 | 4,50 | texto | aprovado |
| `color.fg.info` | `color.bg.surface` | #00645B / #FFFFFF | 7,06 | 4,50 | texto | aprovado |
| `color.fg.info` | `color.bg.surface-raised` | #00645B / #FFFFFF | 7,06 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.surface-sunken` | #14122B / #EBE8F8 | 15,14 | 4,50 | texto | aprovado |
| `color.fg.muted` | `color.bg.surface-sunken` | #53506E / #EBE8F8 | 6,36 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.surface-sunken` | #5729E0 / #EBE8F8 | 6,23 | 4,50 | texto | aprovado |
| `color.fg.on-brand` | `color.bg.brand` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `color.fg.on-brand` | `color.bg.brand-hover` | #FFFFFF / #5729E0 | 7,50 | 4,50 | texto | aprovado |
| `color.fg.on-brand` | `color.bg.brand-pressed` | #FFFFFF / #4500C0 | 10,43 | 4,50 | texto | aprovado |
| `color.fg.on-success` | `color.bg.success` | #14122B / #2BD67B | 9,56 | 4,50 | texto | aprovado |
| `color.fg.on-danger` | `color.bg.danger` | #14122B / #FF5A6E | 6,03 | 4,50 | texto | aprovado |
| `color.fg.on-danger` | `color.bg.danger-hover` | #14122B / #FF999E | 8,95 | 4,50 | texto | aprovado |
| `color.fg.on-danger` | `color.bg.danger-pressed` | #14122B / #FFC0C2 | 11,79 | 4,50 | texto | aprovado |
| `color.fg.on-warning` | `color.bg.warning` | #14122B / #FFC233 | 11,31 | 4,50 | texto | aprovado |
| `color.fg.on-info` | `color.bg.info` | #14122B / #14B8A6 | 7,33 | 4,50 | texto | aprovado |
| `color.fg.on-xp` | `color.bg.xp` | #14122B / #FFC233 | 11,31 | 4,50 | texto | aprovado |
| `color.fg.inverse` | `color.bg.inverse` | #F6F4FF / #14122B | 16,77 | 4,50 | texto | aprovado |
| `color.fg.success` | `color.bg.success-subtle` | #006539 / #E8FBED | 6,66 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.success-subtle` | #14122B / #E8FBED | 16,90 | 4,50 | texto | aprovado |
| `color.fg.danger` | `color.bg.danger-subtle` | #9F002E / #FFF1F1 | 7,60 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.danger-subtle` | #14122B / #FFF1F1 | 16,60 | 4,50 | texto | aprovado |
| `color.fg.warning` | `color.bg.warning-subtle` | #764900 / #FDF4E3 | 7,06 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.warning-subtle` | #14122B / #FDF4E3 | 16,70 | 4,50 | texto | aprovado |
| `color.fg.info` | `color.bg.info-subtle` | #00645B / #E8F9F6 | 6,49 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.info-subtle` | #14122B / #E8F9F6 | 16,78 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.brand-subtle` | #5729E0 / #E7E9FF | 6,25 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.brand-muted` | #5729E0 / #D4D6FF | 5,31 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.brand-subtle` | #14122B / #E7E9FF | 15,20 | 4,50 | texto | aprovado |
| `color.fg.disabled` | `color.bg.disabled` | #6D6A89 / #D9D6EB | 3,63 | 3,00 | inativo | aprovado |
| `color.border.strong` | `color.bg.canvas` | #6D6A89 / #F6F4FF | 4,74 | 3,00 | componente | aprovado |
| `color.border.focus` | `color.bg.canvas` | #6C4CFF / #F6F4FF | 4,69 | 3,00 | componente | aprovado |
| `focus-ring.color` | `color.bg.canvas` | #6C4CFF / #F6F4FF | 4,69 | 3,00 | componente | aprovado |
| `color.border.strong` | `color.bg.surface` | #6D6A89 / #FFFFFF | 5,16 | 3,00 | componente | aprovado |
| `color.border.focus` | `color.bg.surface` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `focus-ring.color` | `color.bg.surface` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `color.border.strong` | `color.bg.surface-raised` | #6D6A89 / #FFFFFF | 5,16 | 3,00 | componente | aprovado |
| `color.border.focus` | `color.bg.surface-raised` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `focus-ring.color` | `color.bg.surface-raised` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `color.border.strong` | `color.bg.surface-sunken` | #6D6A89 / #EBE8F8 | 4,28 | 3,00 | componente | aprovado |
| `color.border.focus` | `color.bg.surface-sunken` | #6C4CFF / #EBE8F8 | 4,24 | 3,00 | componente | aprovado |
| `focus-ring.color` | `color.bg.surface-sunken` | #6C4CFF / #EBE8F8 | 4,24 | 3,00 | componente | aprovado |
| `color.border.brand` | `color.bg.canvas` | #6C4CFF / #F6F4FF | 4,69 | 3,00 | componente | aprovado |
| `color.border.brand` | `color.bg.surface` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `color.border.success` | `color.bg.canvas` | #007D47 / #F6F4FF | 4,80 | 3,00 | componente | aprovado |
| `color.border.success` | `color.bg.surface` | #007D47 / #FFFFFF | 5,22 | 3,00 | componente | aprovado |
| `color.border.danger` | `color.bg.canvas` | #C1143D / #F6F4FF | 5,62 | 3,00 | componente | aprovado |
| `color.border.danger` | `color.bg.surface` | #C1143D / #FFFFFF | 6,11 | 3,00 | componente | aprovado |
| `button.primary.fg` | `button.primary.bg` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `button.primary.fg` | `button.primary.bg-hover` | #FFFFFF / #5729E0 | 7,50 | 4,50 | texto | aprovado |
| `button.primary.fg` | `button.primary.bg-pressed` | #FFFFFF / #4500C0 | 10,43 | 4,50 | texto | aprovado |
| `button.secondary.fg` | `button.secondary.bg` | #5729E0 / #FFFFFF | 7,50 | 4,50 | texto | aprovado |
| `button.secondary.fg` | `button.secondary.bg-hover` | #5729E0 / #E7E9FF | 6,25 | 4,50 | texto | aprovado |
| `button.secondary.fg` | `button.secondary.bg-pressed` | #5729E0 / #D4D6FF | 5,31 | 4,50 | texto | aprovado |
| `button.danger.fg` | `button.danger.bg` | #14122B / #FF5A6E | 6,03 | 4,50 | texto | aprovado |
| `button.danger.fg` | `button.danger.bg-hover` | #14122B / #FF999E | 8,95 | 4,50 | texto | aprovado |
| `button.danger.fg` | `button.danger.bg-pressed` | #14122B / #FFC0C2 | 11,79 | 4,50 | texto | aprovado |
| `button.ghost.fg` | `button.ghost.bg (sobre color.bg.surface)` | #5729E0 / #14122B@0 sobre #FFFFFF | 7,50 | 4,50 | texto | aprovado |
| `button.ghost.fg` | `button.ghost.bg (sobre color.bg.canvas)` | #5729E0 / #14122B@0 sobre #F6F4FF | 6,90 | 4,50 | texto | aprovado |
| `button.ghost.fg` | `button.ghost.bg-hover` | #5729E0 / #E7E9FF | 6,25 | 4,50 | texto | aprovado |
| `button.ghost.fg` | `button.ghost.bg-pressed` | #5729E0 / #D4D6FF | 5,31 | 4,50 | texto | aprovado |
| `button.secondary.border` | `color.bg.surface` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `button.secondary.border` | `color.bg.canvas` | #6C4CFF / #F6F4FF | 4,69 | 3,00 | componente | aprovado |
| `button.danger.border` | `color.bg.surface` | #C1143D / #FFFFFF | 6,11 | 3,00 | componente | aprovado |
| `button.primary.bg` | `color.bg.canvas` — limite do CTA primário sobre a página | #6C4CFF / #F6F4FF | 4,69 | 3,00 | componente | aprovado |
| `input.fg` | `input.bg` | #14122B / #FFFFFF | 18,24 | 4,50 | texto | aprovado |
| `input.placeholder` | `input.bg` | #53506E / #FFFFFF | 7,66 | 4,50 | texto | aprovado |
| `input.border` | `input.bg` | #6D6A89 / #FFFFFF | 5,16 | 3,00 | componente | aprovado |
| `input.border-focus` | `input.bg` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `input.border-error` | `input.bg` | #C1143D / #FFFFFF | 6,11 | 3,00 | componente | aprovado |
| `input.border` | `color.bg.surface` | #6D6A89 / #FFFFFF | 5,16 | 3,00 | componente | aprovado |
| `input.border-focus` | `color.bg.surface` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `input.border-error` | `color.bg.surface` | #C1143D / #FFFFFF | 6,11 | 3,00 | componente | aprovado |
| `input.border` | `color.bg.canvas` | #6D6A89 / #F6F4FF | 4,74 | 3,00 | componente | aprovado |
| `input.border-focus` | `color.bg.canvas` | #6C4CFF / #F6F4FF | 4,69 | 3,00 | componente | aprovado |
| `input.border-error` | `color.bg.canvas` | #C1143D / #F6F4FF | 5,62 | 3,00 | componente | aprovado |
| `tab.fg` | `tab.bg` | #53506E / #EBE8F8 | 6,36 | 4,50 | texto | aprovado |
| `tab.fg-selected` | `tab.bg-selected` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `tab.bg-selected` | `tab.bg` — aba selecionada × não selecionada | #6C4CFF / #EBE8F8 | 4,24 | 3,00 | componente | aprovado |
| `chip.fg` | `chip.bg` | #14122B / #EBE8F8 | 15,14 | 4,50 | texto | aprovado |
| `chip.fg-selected` | `chip.bg-selected` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `chip.border` | `color.bg.surface` | #6D6A89 / #FFFFFF | 5,16 | 3,00 | componente | aprovado |
| `chip.bg-selected` | `chip.bg` — chip selecionado × não selecionado | #6C4CFF / #EBE8F8 | 4,24 | 3,00 | componente | aprovado |
| `badge.xp.fg` | `badge.xp.bg` | #14122B / #FFC233 | 11,31 | 4,50 | texto | aprovado |
| `badge.streak.fg` | `badge.streak.bg` | #14122B / #FDF4E3 | 16,70 | 4,50 | texto | aprovado |
| `badge.new.fg` | `badge.new.bg` | #14122B / #14B8A6 | 7,33 | 4,50 | texto | aprovado |
| `badge.admin.fg` | `badge.admin.bg` | #F6F4FF / #14122B | 16,77 | 4,50 | texto | aprovado |
| `badge.coming-soon.fg` | `badge.coming-soon.bg` | #5729E0 / #E7E9FF | 6,25 | 4,50 | texto | aprovado |
| `bottom-nav.fg` | `bottom-nav.bg` | #53506E / #FFFFFF | 7,66 | 4,50 | texto | aprovado |
| `bottom-nav.fg-active` | `bottom-nav.bg` | #5729E0 / #FFFFFF | 7,50 | 4,50 | texto | aprovado |
| `bottom-nav.indicator` | `bottom-nav.bg` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `game-tile.back-fg` | `game-tile.back` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `game-tile.front-fg` | `game-tile.front` | #14122B / #FFFFFF | 18,24 | 4,50 | texto | aprovado |
| `game-tile.front-fg` | `game-tile.selected` | #14122B / #E7E9FF | 15,20 | 4,50 | texto | aprovado |
| `game-tile.state-fg` | `game-tile.correct` | #14122B / #2BD67B | 9,56 | 4,50 | texto | aprovado |
| `game-tile.state-fg` | `game-tile.wrong` | #14122B / #FF5A6E | 6,03 | 4,50 | texto | aprovado |
| `game-tile.disabled-fg` | `game-tile.disabled` | #6D6A89 / #D9D6EB | 3,63 | 3,00 | inativo | aprovado |
| `game-tile.border` | `color.bg.canvas` | #6D6A89 / #F6F4FF | 4,74 | 3,00 | componente | aprovado |
| `game-tile.border` | `color.bg.surface` | #6D6A89 / #FFFFFF | 5,16 | 3,00 | componente | aprovado |
| `color.border.success` | `game-tile.front` — contorno do tile certo (além do ícone) | #007D47 / #FFFFFF | 5,22 | 3,00 | componente | aprovado |
| `color.border.danger` | `game-tile.front` — contorno do tile errado (além do ícone) | #C1143D / #FFFFFF | 6,11 | 3,00 | componente | aprovado |
| `progress.fill` | `progress.track` | #6C4CFF / #E7E9FF | 4,25 | 3,00 | componente | aprovado |
| `progress.fill` | `color.bg.surface` | #6C4CFF / #FFFFFF | 5,10 | 3,00 | componente | aprovado |
| `progress.fill-success` | `progress.track` | #007D47 / #E7E9FF | 4,35 | 3,00 | componente | aprovado |
| `progress.fill-success` | `color.bg.surface` | #007D47 / #FFFFFF | 5,22 | 3,00 | componente | aprovado |
| `chat-bubble.own-fg` | `chat-bubble.own-bg` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `chat-bubble.other-fg` | `chat-bubble.other-bg` | #14122B / #FFFFFF | 18,24 | 4,50 | texto | aprovado |
| `chat-bubble.system-fg` | `chat-bubble.system-bg` | #53506E / #EBE8F8 | 6,36 | 4,50 | texto | aprovado |
| `chat-bubble.removed-fg` | `chat-bubble.other-bg` | #53506E / #FFFFFF | 7,66 | 4,50 | texto | aprovado |
| `chat-bubble.removed-fg` | `color.bg.canvas` | #53506E / #F6F4FF | 7,04 | 4,50 | texto | aprovado |
| `toast.fg` | `toast.bg` | #F6F4FF / #14122B | 16,77 | 4,50 | texto | aprovado |
| `color.fg.default` | `sheet.bg` | #14122B / #FFFFFF | 18,24 | 4,50 | texto | aprovado |
| `color.fg.on-warning` | `podium.gold` | #14122B / #FFC233 | 11,31 | 3,00 | texto grande | aprovado |
| `color.fg.on-warning` | `podium.silver` | #14122B / #C3C0D8 | 10,30 | 3,00 | texto grande | aprovado |
| `color.fg.on-warning` | `podium.bronze` | #14122B / #E8A06A | 8,40 | 3,00 | texto grande | aprovado |

**Tema escuro (fundo Night Navy)**

| Primeiro plano | Fundo | Cores | Razão | Mín. | Categoria | Resultado |
|---|---|---|---:|---:|---|---|
| `color.fg.default` | `color.bg.canvas` | #F6F4FF / #14122B | 16,77 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.surface` | #F6F4FF / #272640 | 13,43 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.surface-raised` | #F6F4FF / #3C3A57 | 9,98 | 4,50 | texto | aprovado |
| `color.fg.muted` | `color.bg.canvas` | #C3C0D8 / #14122B | 10,30 | 4,50 | texto | aprovado |
| `color.fg.muted` | `color.bg.surface` | #C3C0D8 / #272640 | 8,24 | 4,50 | texto | aprovado |
| `color.fg.muted` | `color.bg.surface-raised` | #C3C0D8 / #3C3A57 | 6,13 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.canvas` | #BCBDFF / #14122B | 10,30 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.surface` | #BCBDFF / #272640 | 8,25 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.surface-raised` | #BCBDFF / #3C3A57 | 6,13 | 4,50 | texto | aprovado |
| `color.fg.link` | `color.bg.canvas` | #BCBDFF / #14122B | 10,30 | 4,50 | texto | aprovado |
| `color.fg.link` | `color.bg.surface` | #BCBDFF / #272640 | 8,25 | 4,50 | texto | aprovado |
| `color.fg.link` | `color.bg.surface-raised` | #BCBDFF / #3C3A57 | 6,13 | 4,50 | texto | aprovado |
| `color.fg.success` | `color.bg.canvas` | #2BD67B / #14122B | 9,56 | 4,50 | texto | aprovado |
| `color.fg.success` | `color.bg.surface` | #2BD67B / #272640 | 7,66 | 4,50 | texto | aprovado |
| `color.fg.success` | `color.bg.surface-raised` | #2BD67B / #3C3A57 | 5,69 | 4,50 | texto | aprovado |
| `color.fg.danger` | `color.bg.canvas` | #FF999E / #14122B | 8,95 | 4,50 | texto | aprovado |
| `color.fg.danger` | `color.bg.surface` | #FF999E / #272640 | 7,17 | 4,50 | texto | aprovado |
| `color.fg.danger` | `color.bg.surface-raised` | #FF999E / #3C3A57 | 5,32 | 4,50 | texto | aprovado |
| `color.fg.warning` | `color.bg.canvas` | #FFC233 / #14122B | 11,31 | 4,50 | texto | aprovado |
| `color.fg.warning` | `color.bg.surface` | #FFC233 / #272640 | 9,05 | 4,50 | texto | aprovado |
| `color.fg.warning` | `color.bg.surface-raised` | #FFC233 / #3C3A57 | 6,73 | 4,50 | texto | aprovado |
| `color.fg.info` | `color.bg.canvas` | #49D7C4 / #14122B | 10,25 | 4,50 | texto | aprovado |
| `color.fg.info` | `color.bg.surface` | #49D7C4 / #272640 | 8,21 | 4,50 | texto | aprovado |
| `color.fg.info` | `color.bg.surface-raised` | #49D7C4 / #3C3A57 | 6,10 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.surface-sunken` | #F6F4FF / #14122B | 16,77 | 4,50 | texto | aprovado |
| `color.fg.muted` | `color.bg.surface-sunken` | #C3C0D8 / #14122B | 10,30 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.surface-sunken` | #BCBDFF / #14122B | 10,30 | 4,50 | texto | aprovado |
| `color.fg.on-brand` | `color.bg.brand` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `color.fg.on-brand` | `color.bg.brand-hover` | #FFFFFF / #5729E0 | 7,50 | 4,50 | texto | aprovado |
| `color.fg.on-brand` | `color.bg.brand-pressed` | #FFFFFF / #4500C0 | 10,43 | 4,50 | texto | aprovado |
| `color.fg.on-success` | `color.bg.success` | #14122B / #2BD67B | 9,56 | 4,50 | texto | aprovado |
| `color.fg.on-danger` | `color.bg.danger` | #14122B / #FF5A6E | 6,03 | 4,50 | texto | aprovado |
| `color.fg.on-danger` | `color.bg.danger-hover` | #14122B / #FF999E | 8,95 | 4,50 | texto | aprovado |
| `color.fg.on-danger` | `color.bg.danger-pressed` | #14122B / #FFC0C2 | 11,79 | 4,50 | texto | aprovado |
| `color.fg.on-warning` | `color.bg.warning` | #14122B / #FFC233 | 11,31 | 4,50 | texto | aprovado |
| `color.fg.on-info` | `color.bg.info` | #14122B / #14B8A6 | 7,33 | 4,50 | texto | aprovado |
| `color.fg.on-xp` | `color.bg.xp` | #14122B / #FFC233 | 11,31 | 4,50 | texto | aprovado |
| `color.fg.inverse` | `color.bg.inverse` | #14122B / #F6F4FF | 16,77 | 4,50 | texto | aprovado |
| `color.fg.success` | `color.bg.success-subtle` | #2BD67B / #002A16 | 8,20 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.success-subtle` | #F6F4FF / #002A16 | 14,38 | 4,50 | texto | aprovado |
| `color.fg.danger` | `color.bg.danger-subtle` | #FF999E / #46000F | 8,13 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.danger-subtle` | #F6F4FF / #46000F | 15,23 | 4,50 | texto | aprovado |
| `color.fg.warning` | `color.bg.warning-subtle` | #FFC233 / #351A00 | 10,02 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.warning-subtle` | #F6F4FF / #351A00 | 14,86 | 4,50 | texto | aprovado |
| `color.fg.info` | `color.bg.info-subtle` | #49D7C4 / #002825 | 8,87 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.info-subtle` | #F6F4FF / #002825 | 14,51 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.brand-subtle` | #BCBDFF / #320091 | 7,68 | 4,50 | texto | aprovado |
| `color.fg.brand` | `color.bg.brand-muted` | #BCBDFF / #4500C0 | 5,89 | 4,50 | texto | aprovado |
| `color.fg.default` | `color.bg.brand-subtle` | #F6F4FF / #320091 | 12,50 | 4,50 | texto | aprovado |
| `color.fg.disabled` | `color.bg.disabled` | #A7A3C0 / #3C3A57 | 4,47 | 3,00 | inativo | aprovado |
| `color.border.strong` | `color.bg.canvas` | #8C88A8 / #14122B | 5,39 | 3,00 | componente | aprovado |
| `color.border.focus` | `color.bg.canvas` | #BCBDFF / #14122B | 10,30 | 3,00 | componente | aprovado |
| `focus-ring.color` | `color.bg.canvas` | #BCBDFF / #14122B | 10,30 | 3,00 | componente | aprovado |
| `color.border.strong` | `color.bg.surface` | #8C88A8 / #272640 | 4,31 | 3,00 | componente | aprovado |
| `color.border.focus` | `color.bg.surface` | #BCBDFF / #272640 | 8,25 | 3,00 | componente | aprovado |
| `focus-ring.color` | `color.bg.surface` | #BCBDFF / #272640 | 8,25 | 3,00 | componente | aprovado |
| `color.border.strong` | `color.bg.surface-raised` | #8C88A8 / #3C3A57 | 3,21 | 3,00 | componente | aprovado |
| `color.border.focus` | `color.bg.surface-raised` | #BCBDFF / #3C3A57 | 6,13 | 3,00 | componente | aprovado |
| `focus-ring.color` | `color.bg.surface-raised` | #BCBDFF / #3C3A57 | 6,13 | 3,00 | componente | aprovado |
| `color.border.strong` | `color.bg.surface-sunken` | #8C88A8 / #14122B | 5,39 | 3,00 | componente | aprovado |
| `color.border.focus` | `color.bg.surface-sunken` | #BCBDFF / #14122B | 10,30 | 3,00 | componente | aprovado |
| `focus-ring.color` | `color.bg.surface-sunken` | #BCBDFF / #14122B | 10,30 | 3,00 | componente | aprovado |
| `color.border.brand` | `color.bg.canvas` | #9E9CFF / #14122B | 7,52 | 3,00 | componente | aprovado |
| `color.border.brand` | `color.bg.surface` | #9E9CFF / #272640 | 6,02 | 3,00 | componente | aprovado |
| `color.border.success` | `color.bg.canvas` | #00B867 / #14122B | 6,99 | 3,00 | componente | aprovado |
| `color.border.success` | `color.bg.surface` | #00B867 / #272640 | 5,60 | 3,00 | componente | aprovado |
| `color.border.danger` | `color.bg.canvas` | #FF5A6E / #14122B | 6,03 | 3,00 | componente | aprovado |
| `color.border.danger` | `color.bg.surface` | #FF5A6E / #272640 | 4,83 | 3,00 | componente | aprovado |
| `button.primary.fg` | `button.primary.bg` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `button.primary.fg` | `button.primary.bg-hover` | #FFFFFF / #5729E0 | 7,50 | 4,50 | texto | aprovado |
| `button.primary.fg` | `button.primary.bg-pressed` | #FFFFFF / #4500C0 | 10,43 | 4,50 | texto | aprovado |
| `button.secondary.fg` | `button.secondary.bg` | #BCBDFF / #272640 | 8,25 | 4,50 | texto | aprovado |
| `button.secondary.fg` | `button.secondary.bg-hover` | #BCBDFF / #320091 | 7,68 | 4,50 | texto | aprovado |
| `button.secondary.fg` | `button.secondary.bg-pressed` | #BCBDFF / #4500C0 | 5,89 | 4,50 | texto | aprovado |
| `button.danger.fg` | `button.danger.bg` | #14122B / #FF5A6E | 6,03 | 4,50 | texto | aprovado |
| `button.danger.fg` | `button.danger.bg-hover` | #14122B / #FF999E | 8,95 | 4,50 | texto | aprovado |
| `button.danger.fg` | `button.danger.bg-pressed` | #14122B / #FFC0C2 | 11,79 | 4,50 | texto | aprovado |
| `button.ghost.fg` | `button.ghost.bg (sobre color.bg.surface)` | #BCBDFF / #14122B@0 sobre #272640 | 8,25 | 4,50 | texto | aprovado |
| `button.ghost.fg` | `button.ghost.bg (sobre color.bg.canvas)` | #BCBDFF / #14122B@0 sobre #14122B | 10,30 | 4,50 | texto | aprovado |
| `button.ghost.fg` | `button.ghost.bg-hover` | #BCBDFF / #320091 | 7,68 | 4,50 | texto | aprovado |
| `button.ghost.fg` | `button.ghost.bg-pressed` | #BCBDFF / #4500C0 | 5,89 | 4,50 | texto | aprovado |
| `button.secondary.border` | `color.bg.surface` | #9E9CFF / #272640 | 6,02 | 3,00 | componente | aprovado |
| `button.secondary.border` | `color.bg.canvas` | #9E9CFF / #14122B | 7,52 | 3,00 | componente | aprovado |
| `button.danger.border` | `color.bg.surface` | #FF5A6E / #272640 | 4,83 | 3,00 | componente | aprovado |
| `button.primary.bg` | `color.bg.canvas` — limite do CTA primário sobre a página | #6C4CFF / #14122B | 3,58 | 3,00 | componente | aprovado |
| `input.fg` | `input.bg` | #F6F4FF / #14122B | 16,77 | 4,50 | texto | aprovado |
| `input.placeholder` | `input.bg` | #C3C0D8 / #14122B | 10,30 | 4,50 | texto | aprovado |
| `input.border` | `input.bg` | #8C88A8 / #14122B | 5,39 | 3,00 | componente | aprovado |
| `input.border-focus` | `input.bg` | #BCBDFF / #14122B | 10,30 | 3,00 | componente | aprovado |
| `input.border-error` | `input.bg` | #FF5A6E / #14122B | 6,03 | 3,00 | componente | aprovado |
| `input.border` | `color.bg.surface` | #8C88A8 / #272640 | 4,31 | 3,00 | componente | aprovado |
| `input.border-focus` | `color.bg.surface` | #BCBDFF / #272640 | 8,25 | 3,00 | componente | aprovado |
| `input.border-error` | `color.bg.surface` | #FF5A6E / #272640 | 4,83 | 3,00 | componente | aprovado |
| `input.border` | `color.bg.canvas` | #8C88A8 / #14122B | 5,39 | 3,00 | componente | aprovado |
| `input.border-focus` | `color.bg.canvas` | #BCBDFF / #14122B | 10,30 | 3,00 | componente | aprovado |
| `input.border-error` | `color.bg.canvas` | #FF5A6E / #14122B | 6,03 | 3,00 | componente | aprovado |
| `tab.fg` | `tab.bg` | #C3C0D8 / #14122B | 10,30 | 4,50 | texto | aprovado |
| `tab.fg-selected` | `tab.bg-selected` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `tab.bg-selected` | `tab.bg` — aba selecionada × não selecionada | #6C4CFF / #14122B | 3,58 | 3,00 | componente | aprovado |
| `chip.fg` | `chip.bg` | #F6F4FF / #14122B | 16,77 | 4,50 | texto | aprovado |
| `chip.fg-selected` | `chip.bg-selected` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `chip.border` | `color.bg.surface` | #8C88A8 / #272640 | 4,31 | 3,00 | componente | aprovado |
| `chip.bg-selected` | `chip.bg` — chip selecionado × não selecionado | #6C4CFF / #14122B | 3,58 | 3,00 | componente | aprovado |
| `badge.xp.fg` | `badge.xp.bg` | #14122B / #FFC233 | 11,31 | 4,50 | texto | aprovado |
| `badge.streak.fg` | `badge.streak.bg` | #F6F4FF / #351A00 | 14,86 | 4,50 | texto | aprovado |
| `badge.new.fg` | `badge.new.bg` | #14122B / #14B8A6 | 7,33 | 4,50 | texto | aprovado |
| `badge.admin.fg` | `badge.admin.bg` | #14122B / #F6F4FF | 16,77 | 4,50 | texto | aprovado |
| `badge.coming-soon.fg` | `badge.coming-soon.bg` | #BCBDFF / #320091 | 7,68 | 4,50 | texto | aprovado |
| `bottom-nav.fg` | `bottom-nav.bg` | #C3C0D8 / #272640 | 8,24 | 4,50 | texto | aprovado |
| `bottom-nav.fg-active` | `bottom-nav.bg` | #BCBDFF / #272640 | 8,25 | 4,50 | texto | aprovado |
| `bottom-nav.indicator` | `bottom-nav.bg` | #9E9CFF / #272640 | 6,02 | 3,00 | componente | aprovado |
| `game-tile.back-fg` | `game-tile.back` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `game-tile.front-fg` | `game-tile.front` | #F6F4FF / #272640 | 13,43 | 4,50 | texto | aprovado |
| `game-tile.front-fg` | `game-tile.selected` | #F6F4FF / #320091 | 12,50 | 4,50 | texto | aprovado |
| `game-tile.state-fg` | `game-tile.correct` | #14122B / #2BD67B | 9,56 | 4,50 | texto | aprovado |
| `game-tile.state-fg` | `game-tile.wrong` | #14122B / #FF5A6E | 6,03 | 4,50 | texto | aprovado |
| `game-tile.disabled-fg` | `game-tile.disabled` | #A7A3C0 / #3C3A57 | 4,47 | 3,00 | inativo | aprovado |
| `game-tile.border` | `color.bg.canvas` | #8C88A8 / #14122B | 5,39 | 3,00 | componente | aprovado |
| `game-tile.border` | `color.bg.surface` | #8C88A8 / #272640 | 4,31 | 3,00 | componente | aprovado |
| `color.border.success` | `game-tile.front` — contorno do tile certo (além do ícone) | #00B867 / #272640 | 5,60 | 3,00 | componente | aprovado |
| `color.border.danger` | `game-tile.front` — contorno do tile errado (além do ícone) | #FF5A6E / #272640 | 4,83 | 3,00 | componente | aprovado |
| `progress.fill` | `progress.track` | #9E9CFF / #320091 | 5,60 | 3,00 | componente | aprovado |
| `progress.fill` | `color.bg.surface` | #9E9CFF / #272640 | 6,02 | 3,00 | componente | aprovado |
| `progress.fill-success` | `progress.track` | #2BD67B / #320091 | 7,13 | 3,00 | componente | aprovado |
| `progress.fill-success` | `color.bg.surface` | #2BD67B / #272640 | 7,66 | 3,00 | componente | aprovado |
| `chat-bubble.own-fg` | `chat-bubble.own-bg` | #FFFFFF / #6C4CFF | 5,10 | 4,50 | texto | aprovado |
| `chat-bubble.other-fg` | `chat-bubble.other-bg` | #F6F4FF / #272640 | 13,43 | 4,50 | texto | aprovado |
| `chat-bubble.system-fg` | `chat-bubble.system-bg` | #C3C0D8 / #14122B | 10,30 | 4,50 | texto | aprovado |
| `chat-bubble.removed-fg` | `chat-bubble.other-bg` | #C3C0D8 / #272640 | 8,24 | 4,50 | texto | aprovado |
| `chat-bubble.removed-fg` | `color.bg.canvas` | #C3C0D8 / #14122B | 10,30 | 4,50 | texto | aprovado |
| `toast.fg` | `toast.bg` | #14122B / #F6F4FF | 16,77 | 4,50 | texto | aprovado |
| `color.fg.default` | `sheet.bg` | #F6F4FF / #3C3A57 | 9,98 | 4,50 | texto | aprovado |
| `color.fg.on-warning` | `podium.gold` | #14122B / #FFC233 | 11,31 | 3,00 | texto grande | aprovado |
| `color.fg.on-warning` | `podium.silver` | #14122B / #C3C0D8 | 10,30 | 3,00 | texto grande | aprovado |
| `color.fg.on-warning` | `podium.bronze` | #14122B / #E8A06A | 8,40 | 3,00 | texto grande | aprovado |
| `mascot-plate.bg` | `color.decor.navy` — placa × corpo quase preto do Bit | #E7E9FF / #14122B | 15,20 | 3,00 | componente | aprovado |
| `mascot-plate.bg` | `color.bg.canvas` — placa × fundo Night Navy | #E7E9FF / #14122B | 15,20 | 3,00 | componente | aprovado |

<!-- contrast:end -->

---

## 4. Tipografia

### 4.1 Papéis

| Família | Papel | Onde | Nunca |
|---|---|---|---|
| **Pixelify Sans** (display) | Personalidade pixel | Títulos ≥ 20 px (`display`, `h1`, `h2`), números, placares, XP, contadores, HUD de jogo (`number-*`) | Parágrafos, rótulos de formulário, botões, texto < 14 px, textos longos |
| **Nunito** (texto) | Leitura | Todo texto corrido, rótulos, botões, campos, legendas, `h3` e títulos de card | — |

### 4.2 Escala (`typography.*`)

Tamanhos em rem (1 rem = 16 px por padrão, respeitando o tamanho de fonte escolhido no sistema). Corpo de 16 px no mobile;
nenhum texto de interface abaixo de 12 px.

| Nível | Família | Tamanho | Altura de linha | Peso | Tracking | Uso |
|---|---|---|---|---|---|---|
| `display` | Pixelify Sans | 40 px | 1,10 | 700 | 0 | Hero da landing, tela de nível concluído |
| `h1` | Pixelify Sans | 32 px | 1,15 | 700 | 0 | Título de tela ("Turmas", "Olá, Igor") |
| `h2` | Pixelify Sans | 24 px | 1,20 | 700 | 0 | Título de seção, nome da turma no detalhe |
| `h3` | Nunito | 20 px | 1,25 | 800 | 0 | Título de card de destaque |
| `title` | Nunito | 18 px | 1,30 | 800 | 0 | Título de card, item de lista forte |
| `body-lg` | Nunito | 18 px | 1,55 | 400 | 0 | Texto de abertura, landing |
| `body` | Nunito | 16 px | 1,50 | 400 | 0 | Texto padrão |
| `body-sm` | Nunito | 14 px | 1,45 | 400 | 0 | Texto secundário, descrição |
| `caption` | Nunito | 12 px | 1,35 | 600 | +0,2 px | Legenda, carimbo de hora, rótulo da navegação |
| `label` | Nunito | 14 px | 1,30 | 700 | +0,2 px | Rótulo de campo, aba, chip |
| `button` | Nunito | 16 px | 1,25 | 800 | 0 | Botões |
| `number-xl` | Pixelify Sans | 48 px | 1,00 | 700 | 0 | Placar final, XP grande |
| `number-lg` | Pixelify Sans | 32 px | 1,00 | 700 | 0 | "+50 XP", contador de tela |
| `number` | Pixelify Sans | 20 px | 1,10 | 600 | 0 | Sequência, posição no ranking |
| `number-sm` | Pixelify Sans | 14 px | 1,10 | 600 | +0,5 px | XP em lista, selos |

Regras: Pixelify Sans nunca em parágrafo nem em texto que a pessoa precise ler com atenção (instruções, erros, termos);
no máximo uma linha de título em Pixelify por bloco; números do jogo sempre em Pixelify (contadores que mudam de valor ganham largura mínima fixa para não "pular");
não usar caixa alta em frases longas; não usar itálico em Pixelify (não existe — o navegador falsificaria).

### 4.3 Cobertura PT-BR (verificada)

O espécime `docs/design/previews/brand/typography-specimen.png` (fonte: `previews/brand/src/typography.html`) renderiza
`á à â ã é ê í ó ô õ ú ü ç Á À Â Ã É Ê Í Ó Ô Õ Ú Ü Ç`, dígitos 0–9 e pontuação (`. , ; : ! ? … ( ) [ ] / – — " “ ” ‘ ’ « » @ # % & + = R$ º ª`)
nas duas famílias e mede cada glifo no canvas trocando o fallback (monospace × serif): **67 de 67 glifos vêm da própria fonte**,
em Pixelify Sans (700) e em Nunito (400). Nenhum caractere cai em fonte de sistema.

### 4.4 Licença e carregamento

- Pixelify Sans — SIL Open Font License 1.1 (Google Fonts). Nunito — SIL Open Font License 1.1 (Google Fonts).
  A OFL permite uso, embutir no app e redistribuir; não permite vender a fonte isolada.
- Integração com `next/font/google` (o frontend declara as variáveis; os tokens já as consomem com fallback seguro):

```ts
import { Nunito, Pixelify_Sans } from "next/font/google";
export const nunito = Nunito({ subsets: ["latin", "latin-ext"], variable: "--font-nunito", display: "swap" });
export const pixelify = Pixelify_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-pixelify-sans", display: "swap" });
// <html className={`${nunito.variable} ${pixelify.variable}`}>
```

```css
--bt-font-family-display: var(--font-pixelify-sans, "Pixelify Sans"), ui-sans-serif, system-ui, sans-serif;
--bt-font-family-body:    var(--font-nunito, "Nunito"), ui-sans-serif, system-ui, sans-serif;
```

---

## 5. Pixel art

| Regra | Como aplicar |
|---|---|
| Grade | Cada asset tem uma grade fixa (glifos 24, navegação e ações 32, gamificação 40, jogos e recursos 64, avatares/emblemas/conquistas 32, mascote 32–41 por pose, efeitos 64×64 ou 96×96 — tabela em `docs/design/icones.md` §2). Todo pixel é um retângulo de coordenadas inteiras. |
| Escala inteira | Exiba em 1×, 2×, 3× da grade (32 → 32/64/96; 40 → 40/80; 64 → 64/128). Os tokens `size.icon-*` (24/32/40/64 + `icon-glyph-lg` 48) e `size.avatar-*` seguem as grades; `size.art-*` é caixa máxima: arte de grade que não divide a caixa usa `k = floor(caixa / grade)` e fica centralizada. |
| SVG | `shape-rendering="crispEdges"` em todo SVG pixel; `viewBox` igual à grade; sem `transform`; só `<path>`/`<rect>` retos. |
| Raster | `image-rendering: pixelated` em PNG/WebP de pixel art; nunca redimensionar com suavização. |
| Contorno | Night Navy `#14122B`, 1 pixel da grade, em volta da silhueta. |
| Realce | Cloud White `#F6F4FF` em 1–3 pixels no canto superior esquerdo (brilho). |
| Paleta | Limitada: as 8 cores da marca + tons da mesma escala para sombra + a rampa `illustration.*` (pele, cabelo, bronze). Sem degradê. |
| Sombra | Sombra pixel sólida, deslocada 2 px para baixo e para a direita, sem desfoque (`shadow.pixel-sm`). Nada de `blur`. |
| UI moderna × elemento pixel | Cards, campos, sheets e botões usam raio (`radius.card` 16 px, `radius.button`/`radius.md` 12 px). Elementos pixel (tiles do jogo, ícones, avatares, emblemas) têm **borda dura** (`radius.none`) — os cantos "arredondados" deles são degraus de pixel desenhados no próprio asset. |
| Movimento | Elementos pixel animam em degraus (`easing.pixel` = `steps()`), não deslizam suavemente (seção 8). |

---

## 6. Mascote Bit

Bit é um corvo pixel quase preto com uma antena de bit dourado. Ele é o **guia e torcedor** do aluno: aparece para dar boas-vindas,
explicar, comemorar e consolar — nunca para dar bronca. Arquivos: `public/brand/mascot/svg/bit-<pose>.svg` e `…/webp/bit-<pose>.webp` (frente 01.2).

| Pose | Quando usar |
|---|---|
| `front` | Apresentação neutra: onboarding, telas vazias genéricas |
| `three-quarter` | Card "Continuar" e cabeçalhos ilustrados (pose padrão de UI) |
| `side` | Transições, indicando direção ("vamos para a próxima etapa") |
| `back` | Raramente: tela "fim da trilha", olhando o horizonte |
| `happy` | Mensagem positiva comum, meta do dia em andamento |
| `excited` | Etapa concluída, conquista nova, convite para instalar o app |
| `correct-answer` | Resultado com acertos, partida concluída |
| `wrong-answer-glitch` | Resultado com muitos erros (com texto de incentivo, nunca de culpa) |
| `sad-encouraging` | Perdeu todas as vidas, sequência quebrada: "Acontece. Bora de novo?" |
| `thinking` | Carregando conteúdo, dica do jogo, "Tutor de IA — Em breve" |
| `surprised` | Novidade, ranking mudou, mensagem fixada |
| `sleeping` | Lembrete diário, sem conexão (página offline), noite |
| `streak-on-fire` | Sequência de dias, protetor ganho |
| `trophy` | Pódio, campeão da turma, fim de temporada |

Regras: uma pose por tela; o mascote não cobre conteúdo nem botões; sem balão de fala em Pixelify (use Nunito em `MascotBubble`);
tamanho em múltiplo inteiro do asset. **No tema escuro o Bit sempre fica sobre uma placa clara** (`mascot-plate.bg` = violet.100 no
escuro; no claro a placa é transparente), nunca direto sobre Night Navy — o corpo quase preto sumiria.

---

## 7. Avatares, emblemas de turma e conquistas

### 7.1 Avatares (`public/brand/avatars/`, desta frente)

O aluno escolhe um entre 12 retratos pixel (sem upload de foto). `avatar-removed.svg` substitui o avatar de conta excluída ou banida.
`avatars.json` lista `key` (= `profiles.avatar_key`), `file`, `alt` (descrição curta em PT-BR para `<img alt>`), `bg` (token `decor.*` da placa) e `selectable` (`false` só em `avatar-removed`, que não aparece no seletor).

| Key | Retrato | Placa |
|---|---|---|
| `avatar-01` | Mulher jovem, pele clara, cabelo ruivo liso e comprido, sorrindo | `decor.violet` |
| `avatar-02` | Mulher jovem, pele retinta, cabelo crespo volumoso, sorrindo | `decor.gold` |
| `avatar-03` | Homem, pele morena, cabelo preto curto e liso, óculos | `decor.teal` |
| `avatar-04` | Homem, pele marrom, cabeça raspada, barba cheia | `decor.coral` |
| `avatar-05` | Homem idoso, pele clara, calvo, cabelo e barba grisalhos, óculos | `decor.green` |
| `avatar-06` | Mulher, pele morena, hijab violeta, sorrindo | `decor.gold` |
| `avatar-07` | Mulher, pele marrom, cabelo cacheado volumoso | `decor.teal` |
| `avatar-08` | Mulher idosa, pele clara, cabelo grisalho ondulado, óculos | `decor.violet` |
| `avatar-09` | Mulher jovem, pele morena, tranças longas com contas douradas | `decor.green` |
| `avatar-10` | Pessoa jovem, pele morena, cabelo curto tingido de violeta, laterais raspadas | `decor.gray` |
| `avatar-11` | Homem adulto, pele retinta, cabelo crespo curto, barba cheia | `decor.gray` |
| `avatar-12` | Pessoa jovem, pele clara, cabelo preto liso com franja | `decor.coral` |
| `avatar-removed` | Silhueta neutra em cinza ("Usuário removido") | `decor.gray` |

Construção: grade 32×32, `viewBox="0 0 32 32"`, `shape-rendering="crispEdges"`, só `<path>` com retângulos inteiros; placa quadrada com
cantos em degrau de 2 px; cabeça e ombros; contorno Night Navy automático em volta da silhueta; olhos 2×2 com brilho Cloud White;
sombra de pele na lateral direita e sob o queixo. Diversidade: 6 tons de pele (do claro ao retinto, 2 avatares cada), cabelos liso,
ondulado, cacheado, crespo, tranças, raspado e calvo, idades de jovem adulto a 60+, expressões de gênero variadas, óculos, barba e hijab.
Sem acessórios de orelha e sem traços exagerados por etnia: todos compartilham o mesmo rosto-base, olhos e boca.

Rampa de ilustração (`primitive.color.illustration.*`, só para avatares e pódio):

| Tom | Base | Sombra |
|---|---|---|
| Pele 1 (muito clara) | `#FFE1CF` | `#F0BFA2` |
| Pele 2 (clara) | `#F6C9A2` | `#DFA57C` |
| Pele 3 (morena clara) | `#DDA371` | `#C08254` |
| Pele 4 (morena) | `#B97C4C` | `#9A5F36` |
| Pele 5 (marrom) | `#8B5534` | `#6F3F24` |
| Pele 6 (retinta) | `#5C3521` | `#442516` |
| Cabelo preto · castanho-escuro · castanho · ruivo · loiro · grisalho | `#2B2440` · `#4B2E20` · `#7B4A2B` · `#B4472C` · `#EDBB4E` · `#CFCCDF` | tons de sombra no gerador |
| Bochecha | `#FF8F9C` | — |
| Bronze (pódio) | `#E8A06A` | — |

Uso: `Avatar` em 32 (`size.avatar-sm`), 64 (`size.avatar-md`) ou 96 px (`size.avatar-lg`), com `image-rendering: pixelated`, borda dura
(o degrau já está no SVG; não aplique `border-radius`). O nome da pessoa vem sempre ao lado — o avatar não identifica sozinho.
Prévia: `docs/design/previews/brand/avatars-{light,dark}-{1x,4x}.png`.

### 7.2 Emblemas de turma e conquistas (frente 01.2)

- **Emblemas** (`public/brand/emblems/<símbolo>-{full,gray,navy}.svg`): 8 símbolos × 3 cores; identificam a turma no ranking, no pódio
  e no card da turma. Sempre acompanhados do nome da turma. A cor do emblema não indica posição nem desempenho.
- **Conquistas** (`public/brand/achievements/<código>-{locked,unlocked}.svg`): 10 conquistas. Bloqueada = versão cinza + ícone
  `lock` + texto "Bloqueada"; desbloqueada = cores cheias + nome + data. Ao desbloquear, `bit-confetti.json` uma vez (seção 8).
- Ambos seguem as regras de pixel art (seção 5) e não recebem raio, sombra borrada nem recoloração.

---

## 8. Movimento

| Token | Valor | Uso |
|---|---|---|
| `duration.instant` | 60 ms | Resposta ao toque (pressionar) |
| `duration.fast` | 120 ms | Hover, troca de cor, chips |
| `duration.base` | 200 ms | Toast, sheet curto, troca de aba |
| `duration.slow` | 320 ms | Sheet inteiro, transição de página |
| `duration.celebrate` | 800 ms | Pulo/brilho de celebração |
| `duration.toast-visible` | 6000 ms | Tempo de leitura de um Toast informativo (não é animação: **não** zera com movimento reduzido) |
| `easing.standard` | `cubic-bezier(0.22, 1, 0.36, 1)` | Padrão de entrada/saída da UI moderna |
| `easing.emphasized` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Leve ultrapassagem: recompensa entrando |
| `easing.pixel` | `steps(4, jump-end)` | Elementos pixel (tile virando, ícone pulando). Sprites usam `steps(<nº de quadros>)`. O DTCG não tem tipo "steps": o `$value` é linear e o CSS sai como `steps()` via `$extensions`. |

**Efeitos Lottie** (`public/brand/lottie/`, 12 fps, sem loop exceto o fogo; exibir em múltiplos inteiros da grade):

| Arquivo | Grade | Quando |
|---|---|---|
| `correct-answer.json` | 64 | Acerto, par encontrado |
| `glitch-error.json` | 64 | Erro, vida perdida |
| `xp-coin-fly.json` | 64 | XP indo para o contador |
| `level-up.json` | 96 | Subiu de nível |
| `bit-confetti.json` | 64 | Rodada perfeita, conquista, etapa concluída |
| `heart-break.json` | 64 | Perdeu a última vida |
| `card-flip.json` | 64×96 | Carta virando (jogo da memória) |
| `streak-fire-loop.json` | 64 | Contador de sequência (único em loop) |

**Movimento reduzido** — vale para `prefers-reduced-motion: reduce` **e** para o ajuste do app "Reduzir animações":

- Todas as durações de animação (`instant`, `fast`, `base`, `slow`, `celebrate`) viram 0 ms (o bloco já está em `tokens.css`; nenhum
  feedback essencial depende de transição — a cor e o texto do estado mudam na hora). Exceção essencial: `duration.toast-visible`
  continua 6000 ms, porque é tempo para ler, não movimento.
- Lottie: mostrar só o último quadro ou um ícone estático equivalente; `streak-fire-loop` fica parado.
- Sem tremida de erro, sem confete, sem parallax, sem pulo do mascote; troque por mudança de cor + ícone + texto.
- Nada pisca mais de 3 vezes por segundo, em nenhum modo.
- O ajuste do app grava `data-motion="reduce"` no `<html>`; o CSS dos tokens aplica as mesmas durações zeradas
  (`:root[data-motion="reduce"]`). No JavaScript, combine os dois sinais:
  `const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";`

---

## 9. Tema escuro

| Muda | Não muda |
|---|---|
| Fundo da página → Night Navy; superfícies → `neutral.900`/`800`; campos rebaixados → Night Navy | `decor.*` (as 8 cores da marca) |
| Texto → Cloud White; secundário → `neutral.300` | Cores de ação e estado (`bg.brand`, `bg.success`, `bg.danger`, `bg.warning`, `bg.info`, `bg.xp`) |
| Texto/links de marca → `violet.300`; texto de estado → tons 200–300 | Texto sobre cores de estado: Night Navy |
| Bordas e foco mais claros (`border.strong` = Pixel Gray, foco `violet.300`) | Avatares, emblemas, conquistas (as placas e cores são fixas) |
| Fundos suaves de estado → passo 950 da matiz | Raios, espaços, tipografia, movimento |
| Sombra pixel → `ink` | |
| Mascote ganha placa clara (`mascot-plate.bg`) | |
| Logo e ícones multicoloridos usam as variantes `-on-dark` (`logo-horizontal-on-dark.svg`, `icons/**/<nome>-on-dark.svg`) | Ícones `ui/` em `currentColor` acompanham a cor do texto sozinhos |

Prévia lado a lado: `docs/design/previews/brand/tokens-sample-light-dark.png`.

---

## 10. Tom de comunicação

PT-BR do Brasil, tratando por **"você"**, frases curtas, verbos no imperativo gentil. Encorajador sem infantilizar: o aluno é
adulto. Erros nunca culpam a pessoa; dizem o que aconteceu e o que fazer. Termos em inglês só no conteúdo de estudo (e "XP").

| Situação | Faça | Não faça |
|---|---|---|
| Boas-vindas | "Bora começar? Leva 5 minutos." | "Seja muito bem-vindo(a) à nossa plataforma de ensino!" |
| Resposta errada | "Quase! A certa é *apple*." | "Errado. Preste mais atenção." |
| Perdeu as vidas | "Acontece. Quer tentar de novo?" | "Você falhou. Game over." |
| Sequência quebrada | "Sua sequência recomeçou. Hoje é um bom dia para o dia 1." | "Você perdeu sua sequência de 12 dias!" |
| Meta cumprida | "Meta do dia feita! Até amanhã." | "Parabéns, campeão!!! Você é incrível!!!" |
| Erro de rede | "Sem conexão. Tente de novo em instantes." | "Erro 503: falha na requisição." |
| Campo inválido | "O código tem 8 caracteres, como RAIO-7K2." | "Código inválido." |
| Recurso futuro | "Tutor de IA — Em breve." | "Desbloqueie agora!" |
| Moderação | "Mensagem removida: o chat é só em inglês e sem ofensas." | "Você violou as regras e foi punido." |

Regras rápidas: um ponto de exclamação no máximo; números com separador brasileiro (1.250 XP); datas "29 out"; botões com verbo
("Continuar", "Entrar na turma"), nunca "OK" solto; sem emojis no texto da interface (os ícones pixel cumprem esse papel; as imagens Twemoji das palavras são conteúdo de estudo, não texto da interface).

---

## 11. Integração (para o frontend)

### 11.1 Arquivos e comandos

| O quê | Onde |
|---|---|
| Fonte dos tokens (W3C DTCG 2025.10) | `design/tokens/tokens.json` |
| Gerar o CSS | `node design/tokens/build.mjs` → `src/styles/tokens.css` (não edite o CSS) |
| Conferir no CI | `node design/tokens/build.mjs --check` (código 1 se o CSS estiver desatualizado) |
| Contraste | `node design/tokens/contrast.mjs` (código 1 se algum par reprovar); `--write` atualiza a seção 3.4 |
| Escalas de cor | `node design/tokens/scales.mjs --write` / `--check` |

### 11.2 Importar e alternar tema

```css
/* src/app/globals.css */
@import "tailwindcss";
@import "../styles/tokens.css";
```

- Tema: atributo `data-theme="light" | "dark"` no `<html>`. Sem atributo, segue o sistema (`prefers-color-scheme`). O atributo também
  funciona numa sub-árvore (ex.: uma seção escura na landing) — as variáveis de componente são redeclaradas no próprio elemento.
- Para evitar o "piscar" do tema, aplique o atributo antes da pintura (script inline no `<head>` lendo a preferência salva).
- Movimento: `data-motion="reduce"` no `<html>` quando o ajuste "Reduzir animações" estiver ligado.
- Como os temas trocam variáveis, **não use a variante `dark:`** do Tailwind para cores; `bg-surface` já é claro ou escuro.

### 11.3 Regra de consumo

Apps e componentes usam **só tokens semantic e component** — via utilidade Tailwind ou `var(--bt-…)`. Primitives não existem em CSS.
Nada de hex, `rgb()` ou cor do Tailwind no código. A paleta padrão do Tailwind foi **desligada** (`--color-*: initial`):
`bg-red-500`, `text-gray-600` etc. não geram CSS. Precisa de uma cor nova? Peça um token semântico.

### 11.4 Token → variável → classe

| Token | Variável CSS | Classe Tailwind |
|---|---|---|
| `color.bg.canvas` | `--bt-color-bg-canvas` | `bg-canvas` (shadcn: `bg-background`) |
| `color.bg.surface` | `--bt-color-bg-surface` | `bg-surface` (shadcn: `bg-card`) |
| `color.bg.surface-sunken` | `--bt-color-bg-surface-sunken` | `bg-surface-sunken` (shadcn: `bg-muted`) |
| `color.bg.brand` | `--bt-color-bg-brand` | `bg-brand`, `hover:bg-brand-hover` (shadcn: `bg-primary`) |
| `color.bg.success` / `danger` / `warning` / `info` / `xp` | `--bt-color-bg-…` | `bg-success`, `bg-danger`, `bg-warning`, `bg-info`, `bg-xp` |
| `color.fg.default` | `--bt-color-fg-default` | `text-fg` (shadcn: `text-foreground`) |
| `color.fg.muted` | `--bt-color-fg-muted` | `text-fg-muted` (shadcn: `text-muted-foreground`) |
| `color.fg.brand` / `fg.link` | `--bt-color-fg-brand` / `-link` | `text-fg-brand`, `text-fg-link` |
| `color.fg.on-brand` | `--bt-color-fg-on-brand` | `text-fg-on-brand` (shadcn: `text-primary-foreground`) |
| `color.border.default` | `--bt-color-border-default` | `border-default` (shadcn: `border-border`) |
| `color.border.strong` | `--bt-color-border-strong` | `border-strong` (shadcn: `border-input`) |
| `color.border.focus` | `--bt-color-border-focus` | `border-focus`, `ring-focus` |
| `color.border.brand` / `success` / `danger` | `--bt-color-border-…` | `border-line-brand`, `border-line-success`, `border-line-danger` |
| `focus-ring.color` | `--bt-focus-ring-color` | `ring-ring`, `outline-ring` |
| `color.decor.*` | `--bt-color-decor-*` | `bg-decor-violet` … (só ilustração) |
| `font.family.display` / `body` | `--bt-font-family-display` / `-body` | `font-display`, `font-body` (= `font-sans`) |
| `typography.h1` … | `--bt-typography-h1-font-size` … (+ atalho `--bt-typography-h1` para `font:`) | `type-h1` (completo) ou `text-h1` + `font-display` |
| `space.4` | `--bt-space-4` | `p-4`, `gap-4` (`--spacing: 0.25rem`) |
| `space.gutter` / `card-padding` / `section` / `stack-*` | `--bt-space-…` | `px-gutter`, `p-card-padding`, `py-section`, `gap-stack-md` |
| `size.touch-target` | `--bt-size-touch-target` | `size-touch-target`, `min-h-touch-target` |
| `size.icon-*` / `avatar-*` / `header` / `bottom-nav` | `--bt-size-…` | `size-icon-md`, `size-avatar-md`, `h-header`, `h-bottom-nav` |
| `size.container-app` / `landing` / `admin` / `reading` · `size.dialog` | `--bt-size-container-…` · `--bt-size-dialog` | `max-w-app`, `max-w-landing`, `max-w-admin`, `max-w-reading`, `max-w-dialog` |
| `size.art-sm` / `art-md` / `art-lg` · `stage-node` · `game-cell-max` · `side-rail` | `--bt-size-…` | `size-art-md`, `size-stage-node`, `max-w-game-cell-max`, `w-side-rail` |
| `radius.card` / `button` / `md` / `sm` / `pill` | `--bt-radius-…` | `rounded-card`, `rounded-button`, `rounded-md`, `rounded-sm`, `rounded-pill` |
| `shadow.pixel-sm` / `pixel-md` / `pixel-brand` | `--bt-shadow-…` | `shadow-pixel-sm`, `shadow-pixel-md`, `shadow-pixel-brand` |
| `easing.standard` / `emphasized` / `pixel` | `--bt-easing-…` | `ease-standard`, `ease-emphasized`, `ease-pixel` |
| `duration.*` | `--bt-duration-…` | `duration-(--bt-duration-fast)` (sem namespace no Tailwind v4) |
| `z.*` | `--bt-z-…` | `z-(--bt-z-modal)` |
| `button.primary.bg` (e demais `component.*`) | `--bt-button-primary-bg` | `bg-(--bt-button-primary-bg)` ou CSS do componente |

Notas: `rounded-lg` (shadcn) = `--radius` = `radius.md` (12 px) e `rounded-xl` = `radius.card` (16 px). As utilidades `type-*`
(`type-display` … `type-number-sm`) aplicam família, tamanho, peso, altura de linha e tracking de uma vez. Breakpoints: os padrões do
Tailwind (`sm` 640, `md` 768, `lg` 1024, `xl` 1280), mobile first.

### 11.5 Modelagem dos modos no `tokens.json`

- `$value` = tema claro (padrão). Tema escuro em `$extensions["app.bitenglish"].modes.dark`; movimento reduzido em
  `modes["reduced-motion"]`. Um só arquivo, um só caminho por token.
- `$extensions["app.bitenglish"].css` troca só a saída CSS quando o DTCG não expressa o valor (fallback do `next/font`, `steps()`, `none`);
  o `$value` continua válido para outras ferramentas.
- Tokens marcados "[acréscimo ao contrato]" foram adicionados aos nomes mínimos: `bg.brand-muted`, `bg.brand-indicator`,
  `bg.success-strong`, `bg.danger-hover`, `bg.danger-pressed`, `bg.inverse`, `shadow.pixel-brand`, `font.weight.*` (nomes), `chip.border`,
  `game-tile.state-fg`, `game-tile.disabled-fg`; e, a pedido da spec UX (01.3, "tokens solicitados"), `size.container-reading` (720),
  `size.dialog` (480), `size.side-rail` (240), `size.art-sm`/`art-md`/`art-lg` (64/128/192), `size.stage-node` (64),
  `size.game-cell-max` (56) e `duration.toast-visible` (6000 ms).

---

## 12. Origem e licenças

| Asset | Origem | Licença |
|---|---|---|
| Logo, símbolo, ícones, mascote, emblemas, conquistas, Lottie | Arte original do projeto (pasta de marca do dono), importada pela frente 01.2 | Propriedade do projeto |
| Avatares `avatar-01` … `avatar-12`, `avatar-removed` | Desenhados para o BitEnglish nesta tarefa (pixel a pixel, sem referência de terceiros) | Propriedade do projeto |
| Pixelify Sans | Google Fonts | SIL OFL 1.1 |
| Nunito | Google Fonts | SIL OFL 1.1 |
| Imagens das palavras (Twemoji) | Usadas pelo conteúdo, não pela marca | CC BY 4.0 (crédito no app) |

Nenhuma foto de banco de imagens é usada pela marca.

---

## 13. Changelog

- **1.0 — 2026-10-29** — Primeira versão: tokens DTCG em 3 camadas com tema claro/escuro e movimento reduzido, escalas OKLCH,
  build sem dependências para CSS + Tailwind v4 + shadcn/ui, tabela de contraste gerada (todos os pares aprovados), 12 avatares +
  avatar removido, espécime tipográfico com cobertura PT-BR verificada.
