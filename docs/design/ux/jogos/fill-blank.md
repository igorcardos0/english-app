# Complete a frase (`fill-blank`)

Ícone `icons/games/game-fill-blank.svg` · Must · Motor comum: [README.md](README.md).

## Regras
- **Item:** a frase de exemplo de uma palavra com a palavra trocada por uma lacuna; 4 opções em inglês (a palavra + 3 distratores). Partida = **5 frases**.
- A tradução da frase em PT aparece abaixo como apoio.
- **Acerto:** escolher a palavra certa → a lacuna é preenchida e avança após `duration.slow`.
- **Erro (custa 1 vida):** opção errada → mostra a frase completa certa e espera "Próxima".
- **Fim:** vitória após 5 frases; derrota com 0 vidas.
- **Dica:** não há.
- Comparação exata da forma que aparece na frase (o validador garante que `example_en` contém a palavra exatamente 1 vez).

## Conteúdo
`en`, `example_en` (≤ 80 caracteres), `example_pt`, `distractors_en[3]` da mesma classe gramatical.

## Fluxo

```mermaid
flowchart LR
  A[Frase com lacuna + 4 opções] --> B{opção}
  B -- certa --> OK[lacuna preenchida · acerto · combo +1 · avança]
  B -- errada --> ER[erro · −1 vida · frase certa · Próxima]
  OK --> N{5 frases?}
  ER --> N
  N -- sim --> V[Vitória]
  N -- não --> A
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │
│ ▓▓░░░  2/5                ⚡ Combo ×2│
├──────────────────────────────────────┤
│ ┌ Card ────────────────────────────┐ │ Card color.bg.surface
│ │ I cook dinner in the ________.   │ │ frase typography.h3, lang=en; lacuna = caixa
│ │                                  │ │ tracejada color.border.strong com largura da
│ │ Eu faço o jantar na cozinha.     │ │ maior opção; PT typography.body fg.muted
│ └──────────────────────────────────┘ │
│ ┌───────────────┐ ┌───────────────┐  │ opções 2 × 2: GameTile (opção), lang=en
│ │ 1  kitchen    │ │ 2  bedroom    │  │
│ └───────────────┘ └───────────────┘  │
│ ┌───────────────┐ ┌───────────────┐  │
│ │ 3  garden     │ │ 4  window     │  │
│ └───────────────┘ └───────────────┘  │
├──────────────────────────────────────┤
│ (Bit) Qual palavra completa a frase? │
│                       [ Próxima ]    │ só após erro
└──────────────────────────────────────┘
```

### Medidas de grade (justificadas)
- Opções 2 × 2 em 360: (328 − 8) / 2 = **160 px** × 56 px; grade = 2 × 56 + 8 = **120 px**. Palavras até 16 caracteres cabem em `typography.body`.

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, Card, GameTile (opção), Button, MascotBubble, LottieEffect, ResultPanel.

## Interação
**Toque:** tocar numa opção responde; após erro, "Próxima".
**Teclado:** foco no Card da frase ao surgir o item; 1–4 respondem; ou setas entre opções (grade 2 × 2) + Espaço/Enter; Enter em "Próxima"; Esc pausa.

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Acerto | lacuna preenchida com a palavra em `color.fg.success` + opção `correct` + `check` | frase de acerto | `check` | `correct-answer` sobre a lacuna | "Certo! I cook dinner in the kitchen." |
| Erro | escolhida `wrong` + `close`; certa `correct`; lacuna preenchida com a certa | frase de erro | `close` | `glitch-error` | "Errado. A resposta é kitchen: I cook dinner in the kitchen. 4 vidas." |

## Vidas, combo e pontuação
Vidas: −1 por erro. Combo: certas seguidas. Partida: "{i}/5". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Escolha a palavra que completa a frase em inglês." · "Qual palavra completa a frase?" · "Próxima" · rótulo da lacuna "lacuna".

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 3 palavras com frase válida: "conteúdo insuficiente". |
| **Carregando** | Skeleton do Card + 4 opções. |
| Pausa | Motor. |
| **Sucesso — vitória** | ResultPanel. |
| Derrota | ResultPanel de derrota. |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- A frase é lida com a lacuna como "lacuna" ("I cook dinner in the, lacuna, ponto"); PT lido em seguida.
- Opções em `radiogroup` com `aria-labelledby` na frase; `lang="en"` nas opções e na frase.
- Movimento reduzido: sem Lottie; a palavra entra na lacuna sem animação.
