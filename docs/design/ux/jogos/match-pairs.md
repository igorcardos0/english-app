# Ligar pares (`match-pairs`)

Ícone `icons/games/game-match-pairs.svg` · Must · Também usado na **revisão espaçada**. Motor comum: [README.md](README.md).

## Regras
- **Item:** um par palavra EN ↔ tradução PT. Partida = **10 palavras em 2 rodadas de 5** (revisão: 4–5 por rodada).
- Duas colunas: à esquerda as palavras em inglês, à direita as traduções, em ordens diferentes.
- **Jogada:** selecionar um item de uma coluna e depois um da outra (qualquer ordem).
- **Acerto:** o par corresponde → os dois ficam travados como certos, com o mesmo número de par.
- **Erro (custa 1 vida):** o par não corresponde → os dois mostram erro por `duration.slow` e voltam ao normal. O erro é atribuído ao par do **primeiro** item selecionado.
- Rodada termina quando os 5 pares estão travados; a 2ª rodada entra com uma transição curta.
- **Fim:** vitória após as 2 rodadas; derrota com 0 vidas.
- **Dica:** não há.

## Conteúdo
`en`, `pt` (≤ 16 caracteres cada); traduções distintas dentro da rodada.

## Fluxo

```mermaid
flowchart LR
  A[Seleciona item da coluna A] --> B[Seleciona item da coluna B]
  B --> C{par certo?}
  C -- sim --> D[trava os dois · acerto · combo +1]
  C -- não --> E[erro · −1 vida · combo zera · voltam ao normal]
  D --> F{5 pares travados?}
  F -- sim --> G{rodada 2 feita?}
  G -- não --> R2[Rodada 2]
  G -- sim --> V[Vitória]
  A -. "toca de novo no mesmo item" .-> X[desseleciona]
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │ GameHUD
│ ▓▓▓▓░░  Rodada 1 · 2/5   ⚡ Combo ×2 │
├──────────────────────────────────────┤
│  INGLÊS            PORTUGUÊS         │ rótulos de coluna typography.label fg.muted
│ ┌──────────────┐  ┌──────────────┐   │ GameTile (opção): front
│ │ dog       ①✓ │  │ maçã         │   │ travado: game-tile.correct + check + nº do par
│ └──────────────┘  └──────────────┘   │
│ ┌──────────────┐  ┌──────────────┐   │ selecionado: game-tile.selected + borda
│ │ apple   [sel]│  │ cachorro  ①✓ │   │ border-width.pixel
│ └──────────────┘  └──────────────┘   │
│ ┌──────────────┐  ┌──────────────┐   │
│ │ house        │  │ casa         │   │
│ └──────────────┘  └──────────────┘   │
│ … 5 linhas                           │
├──────────────────────────────────────┤
│ (Bit) Agora escolha a tradução.      │ MascotBubble
└──────────────────────────────────────┘
```
**≥ `md`:** colunas com largura máx. de metade de `size.container-app`, centralizadas; itens mais altos.

### Medidas de grade (justificadas)
- 2 colunas em 360 (328 px úteis) com intervalo de 16 px: (328 − 16) / 2 = **156 px** de largura; altura 48 px (`size.touch-target-comfortable`).
- 5 linhas: 5 × 48 + 4 × 8 = **272 px**. Texto até 16 caracteres em `typography.body` cabe em 156 px (2 linhas no pior caso, altura cresce).

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, GameTile (opção: front, selected, correct, wrong), Badge (nº do par), MascotBubble, LottieEffect, ResultPanel.

## Interação
**Toque:**
1. Toque num item (qualquer coluna) → `selected`.
2. Toque num item da **outra** coluna → avaliação. Toque noutro item da **mesma** coluna troca a seleção. Tocar no selecionado desseleciona.
3. Itens travados não respondem ao toque.

**Teclado:**
1. Tab entra na coluna Inglês; ↑/↓ movem dentro da coluna; ←/→ trocam de coluna (mesma linha).
2. Espaço/Enter seleciona; a seleção na outra coluna avalia.
3. 1–5 escolhem o item da coluna focada pela posição.
4. Esc com item selecionado desseleciona; Esc de novo pausa.

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Seleção | `selected` | "Agora escolha a tradução." / "Agora escolha a palavra em inglês." | — | — | "dog selecionado. Escolha a tradução." |
| Acerto | os 2 `correct` + `check` + Badge "①" | frase de acerto | `check` | `correct-answer` sobre o 2º | "Certo! dog, cachorro. Faltam 3." |
| Erro | os 2 `wrong` + `close` por `duration.slow` | frase de erro | `close` | `glitch-error` | "Errado: dog não é maçã. 4 vidas." |
| Nova rodada | lista troca | "Rodada 2!" | — | — | "Rodada 2 de 2." |

## Vidas, combo e pontuação
Vidas: −1 por par errado. Combo: pares certos seguidos (atravessa rodadas). Partida: "Rodada {r} · {k}/5". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Ligue cada palavra em inglês à sua tradução." · colunas "Inglês" / "Português" · "Agora escolha a tradução." · "Agora escolha a palavra em inglês." · "Rodada 2!"

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 5 palavras: "conteúdo insuficiente" (na revisão: < 4 → só Quiz relâmpago). |
| **Carregando** | Skeleton de 2 colunas × 5 itens. |
| Pausa | Motor; seleção desfeita. |
| **Sucesso — vitória** | ResultPanel (na revisão: ResultPanel de revisão). |
| Derrota | ResultPanel de derrota. |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- Cada coluna é um `listbox` (`aria-label="Inglês"` / `"Português"`) com opções; travadas `aria-disabled` + "par 1, certo".
- **Alternativa para leitor de tela:** fluxo totalmente por lista: escolhe na primeira lista, a segunda é anunciada; resultados anunciados.
- Nº do par (Badge) garante que a ligação não depende de cor nem de linha desenhada.
- Movimento reduzido: sem Lottie e sem tremida.
