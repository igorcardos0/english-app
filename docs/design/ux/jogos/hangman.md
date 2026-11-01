# Forca (`hangman`)

Ícone `icons/games/game-hangman.svg` · Must · Motor comum: [README.md](README.md).

**Regra de projeto:** sem forca e **sem figura humana**. O "contador de chances" é a **Energia do Bit**: uma barra de 6 bits que esvazia a cada letra errada,
com o Bit mudando de pose. Nada de corpo sendo desenhado.

## Regras
- **Item:** uma palavra. Partida = **6 palavras**.
- Pista exibida: tradução em PT, classe gramatical e emoji (se houver). O aluno descobre a palavra em inglês letra a letra.
- **Letra certa:** aparece em todas as posições. **Letra errada:** −1 bit de energia (de 6). Letra já usada não pode ser repetida.
- **Acerto:** completar a palavra antes de a energia acabar.
- **Erro (custa 1 vida):** a energia chega a 0 → a palavra é revelada, o item conta como erro e o aluno toca "Próxima".
- **Fim:** vitória após as 6 palavras (com vidas sobrando); derrota com 0 vidas (5 palavras perdidas).
- **Dica (até 3 por partida):** revela uma letra ainda oculta (não gasta energia).

## Conteúdo
`en` (3–10 letras, só A–Z), `pt`, `word_class`, `emoji` opcional.

## Fluxo

```mermaid
flowchart TD
  A[Nova palavra: energia 6/6] --> B[Escolhe letra]
  B --> C{está na palavra?}
  C -- sim --> D[revela posições]
  D --> E{palavra completa?}
  E -- sim --> OK[acerto · combo +1 · avança após duration.slow]
  E -- não --> B
  C -- não --> F[energia −1]
  F --> G{energia 0?}
  G -- não --> B
  G -- sim --> ER[erro · −1 vida · combo zera · revela a palavra · Próxima]
  OK --> H{6 palavras?}
  ER --> H
  H -- sim --> V[Vitória]
  H -- não --> A
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │ GameHUD
│ ▓▓░░░░  2/6 palavras     ⚡ Combo ×2 │
├──────────────────────────────────────┤
│ 🍳  cozinha  (substantivo)           │ pista: emoji size.icon-lg + PT typography.h3
│                                      │ + classe typography.caption fg.muted
│  K  _  T  C  H  _  N                 │ casas da palavra (não interativas)
│ ─── ─── ─── ─── ─── ─── ───          │ letra typography.number-lg, lang=en
│ Energia do Bit  [lightning]          │ ProgressBar segmented (6), cheia: progress.fill
│ ▮▮▮▮▯▯   4 de 6                      │ ≤ 2: color.bg.warning; texto sempre visível
├──────────────────────────────────────┤
│ [A][B][C][D][E][F][G]                │ teclado LetterKey alfabético, 7 colunas
│ [H][I][J][K][L][M][N]                │ usada certa: game-tile.correct + check
│ [O][P][Q][R][S][T][U]                │ usada errada: game-tile.wrong + close
│ [V][W][X][Y][Z]                      │
├──────────────────────────────────────┤
│ (Bit thinking) Qual letra vem agora? │ MascotBubble; pose acompanha a energia
│ [💡 Dica 3]                          │
└──────────────────────────────────────┘
```
Pose do Bit pela energia: 6–4 `thinking` · 3–2 `surprised` · 1 `sad-encouraging` · palavra completa `correct-answer` · energia 0 `wrong-answer-glitch`.
**≥ `md`:** teclado em 9 colunas (QWERTY alfabético não é exigido) com teclas até `size.touch-target-comfortable` de largura; palavra maior.

### Medidas de grade (justificadas)
- Teclado em 360 (328 px úteis): 7 colunas com intervalo horizontal de 2 px → (328 − 6 × 2) / 7 = 45,1 → **45 px** de largura × 48 px de altura
  (`size.touch-target-comfortable`); 4 linhas (7, 7, 7, 5) com intervalo vertical de 4 px = 4 × 48 + 3 × 4 = **204 px**.
- Por que 7 colunas: 10 colunas (QWERTY) daria (328 − 18) / 10 = 31 px < 44 px — proibido.
- Casas da palavra (não interativas): até 10 letras → (328 − 9 × 4) / 10 = 29 px por casa, letra `typography.number-lg` cabe.

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar (segmented, "Energia do Bit"), LetterKey (default, used-correct, used-wrong, disabled), MascotBubble, Button (Dica,
Próxima), LottieEffect, ResultPanel.

## Interação
**Toque:** tocar numa LetterKey tenta a letra; a tecla fica `used-*` e desabilitada. Palavra perdida: aparece "Próxima".
**Teclado:**
1. Digitar uma letra A–Z (teclado físico) tenta a letra, com o foco em qualquer lugar do tabuleiro.
2. Alternativa: Tab entra no teclado da tela; ←↑→↓ movem entre teclas; Espaço/Enter tenta.
3. Enter em "Próxima" avança; Esc pausa. A dica é pelo botão "Dica" (a tecla D digita a letra D).

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Letra certa | casas revelam a letra; tecla `used-correct` | — (só em combo) | `check` na tecla | — | "Tem T: posições 3 e 7." |
| Letra errada | tecla `used-wrong`; 1 bit apaga | — | `close` na tecla | — | "Não tem Z. Energia: 4 de 6." |
| Palavra completa | casas `game-tile.correct` | frase de acerto | `check` | `correct-answer` sobre a palavra | "Certo! kitchen, cozinha." |
| Energia 0 | casas faltantes reveladas em `color.fg.danger` | frase de erro | `close` | `glitch-error` | "A palavra era kitchen. 4 vidas." |
| Energia ≤ 2 | barra `color.bg.warning` | "Cuidado, pouca energia!" | `warning` | — | "Energia baixa: 2 de 6." |

## Vidas, combo e pontuação
- Vidas: 5; cada palavra perdida custa 1. Energia (6 por palavra) é separada das vidas.
- Combo: palavras acertadas seguidas.
- Pontuação na partida: "{k}/6 palavras". XP só no ResultPanel.

## Lottie
`correct-answer` (palavra completa), `glitch-error` (palavra perdida), `heart-break` (última vida); ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Descubra a palavra em inglês. Cada letra errada gasta um pouco da energia do Bit." · "Energia do Bit" · "{e} de 6" · "Qual letra vem agora?" · "Cuidado, pouca
energia!" · após perder: "A palavra era **{en}**." + botão "Próxima" + link "Reportar erro" · Dica: "Uma ajudinha: revelei uma letra."

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 4 palavras aptas: "conteúdo insuficiente". (Com 4–5 aptas, a partida usa as que houver.) |
| **Carregando** | Skeleton das casas + teclado. |
| Pausa | Motor; o teclado físico fica inativo. |
| **Sucesso — vitória** | ResultPanel após a 6ª palavra. |
| Derrota | 0 vidas → ResultPanel de derrota. |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- Casas da palavra: `role="img"` com rótulo atualizado "Palavra de 7 letras: K, vazia, T, C, H, vazia, N".
- Teclado da tela: `role="group"` "Letras"; teclas com estado no rótulo ("Z, já usada, não está na palavra").
- **Alternativa para leitor de tela:** digitar pelo teclado físico/virtual do sistema funciona sem navegar pelas teclas; cada tentativa anuncia o resultado e a energia.
- A pista em PT é texto real; emoji com `alt` = PT.
- Movimento reduzido: sem Lottie; bits apagam sem animação.
