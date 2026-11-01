# Jogo da memória (`memory`)

Ícone `icons/games/game-memory.svg` · Must · Motor comum, HUD, pausa, ResultPanel e envio: [README.md](README.md).

## Regras
- **Item:** um par (carta EN + carta PT da mesma palavra). Partida = **6 pares** (12 cartas) sorteados entre as 10 palavras.
- **Jogada:** virar 2 cartas. Se formam par → ficam abertas (**acerto**). Se não → voltam a fechar.
- **Erro (custa 1 vida):** virar duas cartas que não formam par **quando o par da primeira carta virada já tinha aparecido antes** (erro de memória).
  Errar ao virar cartas ainda nunca vistas não custa vida (é exploração). O erro é atribuído ao par da primeira carta virada (semântica de item do motor).
- **Fim:** vitória ao encontrar os 6 pares; derrota com 0 vidas.
- **Dica:** não há.

## Conteúdo
Campos: `en`, `pt`, `emoji` (opcional). Carta EN = emoji (se houver) + palavra EN; carta PT = só a palavra PT (sem emoji, para o par exigir leitura).
Restrições: EN e PT ≤ 12 caracteres; ≥ 6 palavras (README › Restrições).

## Fluxo

```mermaid
flowchart LR
  A[Toca carta 1: vira] --> B[Toca carta 2: vira]
  B --> C{é par?}
  C -- sim --> D[par fica aberto · acerto · combo +1]
  C -- não --> E{par da carta 1 já foi visto?}
  E -- sim --> F[erro: −1 vida · combo zera]
  E -- não --> G[sem custo]
  F --> H[as 2 fecham após 1 s ou no próximo toque]
  G --> H
  D --> I{6 pares?}
  I -- sim --> V[Vitória]
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │ GameHUD
│ ▓▓░░░░  2/6 pares        ⚡ Combo ×2 │
├──────────────────────────────────────┤
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐          │ 4 colunas × 3 linhas de GameTile (carta 2:3)
│ │ 🍎 │ │maçã│ │ ?  │ │ ?  │          │ aberta: game-tile.front; acertada: game-tile.correct
│ │apple│ │ ✓  │ │    │ │    │         │ + glifo check; fechada: game-tile.back + "?" pixel
│ └────┘ └────┘ └────┘ └────┘          │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐          │
│ │ ?  │ │ ?  │ │ 🐶 │ │ ?  │          │
│ └────┘ └────┘ └────┘ └────┘          │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐          │
│ │ ?  │ │ ?  │ │ ?  │ │ ?  │          │
│ └────┘ └────┘ └────┘ └────┘          │
├──────────────────────────────────────┤
│ (Bit) Muito bem! Você encontrou um par│ MascotBubble
└──────────────────────────────────────┘ sem barra de ações (não há dica)
```
- Carta aberta: emoji Twemoji `size.icon-lg` em cima + palavra `typography.body-sm` peso forte, até 2 linhas, centralizada; EN com `lang="en"`.
- **≥ `md`:** grade 4 × 3 com cartas maiores (até o dobro), centralizada em `size.container-app`.

### Medidas de grade (justificadas)
- Largura útil em 360: 328 px. 4 colunas com intervalo de 8 px (`space.2`): (328 − 3 × 8) / 4 = **76 px** de largura; proporção 2:3 → **114 px** de altura.
- Grade: 3 × 114 + 2 × 8 = **358 px** de altura. Com HUD (~88 px), faixa do Bit (~64 px) e safe areas, cabe em 360 × 640.
- Alvo 76 × 114 ≥ 44 × 44. O Lottie `card-flip` (grade 64 × 96) toca em 1× centralizado na carta (cabe em 76 × 114).
- Em telas < 360 de largura útil, a grade vira 3 colunas × 4 linhas (cartas ≥ 44 de largura garantidas).

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, GameTile (variante carta: back, front, selected, correct, disabled), MascotBubble, LottieEffect, ResultPanel.

## Interação
**Toque:**
1. Toque numa carta fechada → vira (Lottie `card-flip` ou troca direta).
2. Toque na segunda → vira; o par é avaliado na hora.
3. Sem par: as duas fecham após 1 s **ou** imediatamente no próximo toque em qualquer carta (o aluno controla o ritmo).
4. Cartas acertadas e cartas já abertas na jogada ficam `disabled` para toque.

**Teclado:**
1. Foco entra na grade na primeira carta fechada; ←↑→↓ movem o foco; Home/End linha.
2. Espaço ou Enter vira a carta focada.
3. Após a 2ª carta sem par, qualquer tecla de ação fecha as duas e continua.
4. Esc pausa.

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Virar | face aparece | — | — | `card-flip` (1×) | "apple" / "maçã" |
| Par | as 2 cartas `game-tile.correct` + glifo `check` | "Muito bem! Você encontrou um par!" | `check` | `correct-answer` sobre a 2ª carta | "Par! apple, maçã." |
| Sem par (sem custo) | as 2 com borda `game-tile.selected` e fecham | — | — | — | "Não é par." |
| Erro de memória | as 2 `game-tile.wrong` + glifo `close` (tremida curta) | frase de erro | `close` | `glitch-error` | "Errado. Você já tinha visto o par de {palavra}. 4 vidas." |
| Última vida perdida | coração | frase de derrota | — | `heart-break` | ver motor |

## Vidas, combo e pontuação
- Vidas: 5; só erro de memória custa vida.
- Combo: pares seguidos sem nenhuma jogada sem par entre eles (inclusive sem custo). Exibição do motor.
- Pontuação na partida: "{k}/6 pares". XP só no ResultPanel (servidor).

## Lottie
`card-flip` (virar), `correct-answer` (par), `glitch-error` (erro), `heart-break` (última vida), `bit-confetti` e `xp-coin-fly` (ResultPanel).

## Microcopy
Intro: "Ache os pares de palavra em inglês e tradução. Errar um par que você já viu custa uma vida." · HUD "{k}/6 pares" · Bit: frases do motor + "Você encontrou um
par!" · rótulo da carta fechada "Carta {n}, fechada".

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | Menos de 6 palavras aptas: estado "conteúdo insuficiente" do motor. |
| **Carregando** | Skeleton de 12 cartas fechadas. |
| Pausa | Dialog do motor; cartas abertas na jogada fecham ao pausar. |
| **Sucesso — vitória** | 6 pares → ResultPanel (perfeita se nenhum erro de memória). |
| Derrota | 0 vidas → ResultPanel de derrota. |
| **Erro — envio falhou** | Motor (ResultPanel). |

## Acessibilidade
- Grade `role="grid"` com `aria-label="Cartas, 4 colunas e 3 linhas"`; cada carta `role="gridcell"` com botão: fechada "Carta 5, fechada"; aberta "Carta 5, apple";
  acertada "Carta 5, apple, par encontrado".
- **Alternativa para leitor de tela:** o conteúdo da carta virada é anunciado; o aluno pode virar uma carta de cada vez e ouvir as faces — o jogo é jogável sem ver.
  Cartas já vistas mantêm no rótulo o que mostraram ("Carta 7, fechada, era dog") para que a memória não dependa da visão.
- Movimento reduzido: sem virada animada, sem tremida, sem Lottie.
