# Palavras cruzadas (`crossword`)

Ícone `icons/games/game-crossword.svg` · Must · Layouts **pré-gerados** por etapa (PLANO §17). Motor comum: [README.md](README.md).

## Regras
- **Item:** uma palavra da grade. Partida = **5 a 7 palavras** num layout de no máximo **7 × 7** células.
- Cada palavra tem número, direção (horizontal/vertical) e pista (`crossword_clue`, inglês simples).
- O aluno preenche letras; **"Verificar palavra"** confere a palavra selecionada (só com todas as letras dela preenchidas).
- **Acerto:** palavra certa na 1ª verificação → trava (`correct`).
- **Erro (custa 1 vida):** verificação com letras erradas → as erradas ficam marcadas e editáveis; o item já conta como erro. Na **2ª verificação errada da mesma
  palavra**, ela é revelada e travada (sem custo extra).
- **Fim:** vitória com todas as palavras travadas; derrota com 0 vidas.
- **Dica (até 3 por partida):** revela a letra da célula selecionada (fica travada com `lightbulb`).
- **"Ver tradução"** da pista selecionada: mostra a palavra em PT; conta como dica.

## Conteúdo
`en` (3–7 letras, só A–Z), `pt`, `crossword_clue` (≤ 60 caracteres, EN), `crossword_layout` (posição, direção, número) pré-gerado.

## Fluxo

```mermaid
flowchart TD
  A[Toca célula: seleciona palavra horizontal] --> B[digita letras: avança na palavra]
  A -. "toca de novo na célula de cruzamento" .-> A2[troca para a vertical]
  B --> C{palavra completa?}
  C -- sim --> D[Verificar palavra]
  D --> E{certa?}
  E -- sim --> OK[trava · acerto · combo +1 · seleciona a próxima não travada]
  E -- "não (1ª vez)" --> ER[erro · −1 vida · marca letras erradas]
  E -- "não (2ª vez)" --> RV[revela e trava]
  OK --> F{todas travadas?}
  RV --> F
  F -- sim --> V[Vitória]
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥             [≡] [ⓘ]       │ GameHUD + IconButton "Todas as pistas" (clipboard-list)
│ ▓▓░░░  2/6 palavras       ⚡ Combo ×2│
├──────────────────────────────────────┤
│ ┌─┬─┬─┬─┬─┬─┬─┐                      │ grade 7 × 7: GameTile (célula)
│ │1│ │ │ │■│■│■│                      │ ■ = bloqueio (color.bg.surface-sunken, sem toque)
│ │K│I│T│C│H│E│N│ ← palavra 1 →        │ número typography.caption no canto
│ ├─┼─┼─┼─┼─┼─┼─┤                      │ palavra selecionada: color.bg.brand-subtle
│ │■│■│ │■│2│■│■│                      │ célula atual: game-tile.selected + borda
│ │ … (rola se a tela for baixa)       │ travada: game-tile.correct; errada: borda
│ └─┴─┴─┴─┴─┴─┴─┘                      │ border.danger + glifo close no canto
├──────────────────────────────────────┤
│ [‹] 1 → A room where you cook. [›]  │ barra da pista: IconButton chevron-left/right,
│      [Ver tradução]  [Verificar palavra]│ texto lang=en; Button ghost + primary sm
├──────────────────────────────────────┤
│ [A][B][C][D][E][F][G]                │ LetterKey alfabético 7 colunas + Apagar (⌫)
│ [H][I][J][K][L][M][N]                │
│ [O][P][Q][R][S][T][U]                │
│ [V][W][X][Y][Z][ ⌫ ][💡]             │ ⌫ = Apagar; 💡 = Dica (contador)
└──────────────────────────────────────┘
```
- Barra da pista e teclado ficam **fixos** no rodapé; a grade rola se a altura não bastar, mantendo a célula atual visível.
- O teclado da tela substitui o teclado do sistema no celular (não abre o teclado nativo). Com teclado físico, ele continua visível (pode ser recolhido por
  um botão "Esconder teclado" ≥ `md`).
- **≥ `md`:** grade à esquerda; à direita a lista completa de pistas (Horizontais / Verticais) sempre visível; teclado da tela some se houver teclado físico.

### Medidas de grade (justificadas)
- Grade em 360 (328 px úteis): 7 células com intervalo de 2 px → (328 − 12) / 7 = **45 px**; grade 7 × 45 + 12 = **327 px** (largura e altura).
- Teclado: 7 colunas de 45 px × 48 px, 4 linhas (7, 7, 7, 7 com ⌫ e Dica na última) = 4 × 48 + 3 × 4 = **204 px**.
- Barra da pista: 2 linhas, ~96 px. Total ≈ 88 (HUD) + 327 + 96 + 204 = 715 px → em telas < 740 px de altura a área da grade rola (HUD, pista e teclado fixos).
- Por que 7 × 7: 8 colunas daria 39 px < 44 px — proibido. O lead-dados gera layouts com até 7 colunas e 7 linhas.

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, GameTile (célula: default, selected, correct, wrong, hint, bloqueio), LetterKey, IconButton, Button, Sheet ("Todas as
pistas"), MascotBubble (só no ResultPanel e na intro, para poupar altura), LottieEffect, ResultPanel.

## Interação
**Toque:**
1. Toque numa célula → seleciona a célula e a palavra horizontal (se não houver, a vertical). Toque de novo na mesma célula → alterna a direção.
2. Toque numa LetterKey → escreve na célula atual e avança para a próxima célula vazia da palavra.
3. ⌫ apaga a célula atual (ou a anterior, se a atual estiver vazia).
4. ‹ › trocam para a pista anterior/próxima não travada; "Todas as pistas" abre Sheet com as listas (tocar numa pista seleciona a palavra).
5. "Verificar palavra" fica habilitado quando a palavra selecionada está completa.

**Teclado:**
1. A–Z escrevem; Backspace apaga; ←↑→↓ movem entre células (pulam bloqueios); Espaço alterna a direção.
2. Tab / Shift+Tab: próxima/anterior pista. Enter: Verificar palavra.
3. Dica e "Ver tradução" pelos botões (Tab até eles); Esc pausa.

## Feedback
| Evento | Visual | Texto | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Selecionar palavra | células da palavra `brand-subtle` | pista na barra | — | — | "1 horizontal, 7 letras: A room where you cook. 2 de 7 preenchidas." |
| Letra digitada | letra na célula | — | — | — | "K." |
| Acerto | palavra `correct` + `check` no número | Toast curto do Bit "Mandou bem!" (sem MascotBubble fixo) | `check` | `correct-answer` sobre a palavra | "Certo! kitchen, cozinha." |
| Erro | letras erradas com borda `border.danger` + glifo `close` | "Algumas letras não batem. Ajuste e verifique de novo." | `close` | `glitch-error` | "Errado: letras 2 e 5 não batem. 4 vidas." |
| Revelada (2º erro) | palavra preenchida, `correct` com `lightbulb` | "Essa vai revelada. Bora para a próxima." | `lightbulb` | — | "A palavra era kitchen." |
| Dica | célula preenchida com `hint` | — | `lightbulb` | — | "Dica: letra 3 é T." |

## Vidas, combo e pontuação
Vidas: −1 na 1ª verificação errada de cada palavra. Combo: palavras certas seguidas na 1ª verificação. Partida: "{k}/{n} palavras". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Preencha a grade com as palavras em inglês. Use as pistas e verifique cada palavra." · "Verificar palavra" · "Ver tradução" (mostra "Em português: {pt}") ·
"Todas as pistas" · Sheet: "Horizontais" / "Verticais" · "Algumas letras não batem. Ajuste e verifique de novo." · "Esconder teclado" / "Mostrar teclado".

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | Etapa sem `crossword_layout` válido: "conteúdo insuficiente". |
| **Carregando** | Skeleton da grade 7 × 7, barra da pista e teclado. |
| Pausa | Motor; letras preenchidas são mantidas. |
| **Sucesso — vitória** | Todas travadas → ResultPanel. |
| Derrota | ResultPanel de derrota (palavras não travadas em "Palavras para reforçar"). |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- Grade `role="grid"`; células: "Linha 1, coluna 3, 1 horizontal letra 3 de 7, T" / "vazia" / "bloqueio" (bloqueios fora da ordem de foco).
- Pista sempre em texto real com `lang="en"`; a lista completa no Sheet é navegável.
- **Alternativa para leitor de tela:** navegar por pista (Tab), digitar a palavra inteira e verificar — o jogo funciona sem enxergar a grade.
- Movimento reduzido: sem Lottie; sem tremida.
