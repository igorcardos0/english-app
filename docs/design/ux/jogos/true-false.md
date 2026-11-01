# Verdadeiro ou falso (`true-false`)

Ícone `icons/games/game-true-false.svg` · Should · Botões **com texto** ("Verdadeiro"/"Falso"), não só ✓/✗. Motor comum: [README.md](README.md).

## Regras
- **Item:** uma afirmação "**{en}** significa **{pt}**". Partida = **10 afirmações**, metade verdadeiras (± 1), em ordem aleatória.
- Afirmações falsas usam a tradução de outra palavra da etapa (de preferência da mesma classe gramatical).
- **Acerto:** responder corretamente → avança após `duration.slow`.
- **Erro (custa 1 vida):** resposta errada → mostra a tradução correta e espera "Próxima".
- **Fim:** vitória após 10 itens; derrota com 0 vidas.
- **Dica:** não há.

## Conteúdo
`en`, `pt` (≤ 24 caracteres), `word_class`; falsas derivadas das outras palavras da etapa.

## Fluxo

```mermaid
flowchart LR
  A[Afirmação] --> B{Verdadeiro ou Falso}
  B -- certo --> OK[acerto · combo +1 · avança]
  B -- errado --> ER[erro · −1 vida · mostra a tradução correta · Próxima]
  OK --> N{10 itens?}
  ER --> N
  N -- sim --> V[Vitória]
  N -- não --> A
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │
│ ▓▓▓░░░░░░░  3/10          ⚡ Combo ×2│
├──────────────────────────────────────┤
│ ┌ Card ────────────────────────────┐ │
│ │        dog                       │ │ EN typography.display, lang=en
│ │      significa                   │ │ typography.body fg.muted
│ │        gato                      │ │ PT typography.h2
│ └──────────────────────────────────┘ │
│ ┌───────────────┐ ┌───────────────┐  │ 2 Buttons grandes lado a lado
│ │ [✓] Verdadeiro│ │ [✗] Falso     │  │ glifos check / close + TEXTO
│ └───────────────┘ └───────────────┘  │ button.secondary.*; após resposta: correct/wrong
├──────────────────────────────────────┤
│ (Bit) Verdadeiro ou falso?           │
│                       [ Próxima ]    │ só após erro
└──────────────────────────────────────┘
```

### Medidas de grade (justificadas)
- 2 botões em 360: (328 − 8) / 2 = **160 px** × 64 px (acima de `size.touch-target-comfortable`, alvo grande para resposta rápida).

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, Card, Button (secondary com estados correct/wrong via `game-tile.correct`/`game-tile.wrong`), MascotBubble, LottieEffect, ResultPanel.

## Interação
**Toque:** tocar em "Verdadeiro" ou "Falso" responde.
**Teclado:** foco no Card ao surgir o item; **V** ou **1** = Verdadeiro; **F** ou **2** = Falso; ←/→ entre os botões + Espaço/Enter; Enter em "Próxima"; Esc pausa.
(Teclas de letra só valem com o foco dentro do tabuleiro.)

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Acerto | botão escolhido `game-tile.correct` + `check` | frase de acerto | `check` | `correct-answer` sobre o Card | "Certo! dog significa cachorro." |
| Erro | escolhido `game-tile.wrong` + `close`; Card ganha linha "dog significa **cachorro**" | frase de erro | `close` | `glitch-error` | "Errado. dog significa cachorro. 4 vidas." |

## Vidas, combo e pontuação
Vidas: −1 por erro. Combo: certas seguidas. Partida: "{i}/10". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Diga se a tradução está certa." · "significa" · "Verdadeiro" · "Falso" · "Verdadeiro ou falso?" · após erro: "{en} significa **{pt certo}**." · "Próxima".

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 4 palavras: "conteúdo insuficiente". |
| **Carregando** | Skeleton do Card + 2 botões. |
| Pausa | Motor. |
| **Sucesso — vitória** | ResultPanel. |
| Derrota | ResultPanel de derrota. |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- Card lido como "dog significa gato. Verdadeiro ou falso?" (EN com `lang="en"`).
- Botões com texto visível; glifos `aria-hidden`; resultado nunca só pela cor.
- Movimento reduzido: sem Lottie.
