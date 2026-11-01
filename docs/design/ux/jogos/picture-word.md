# Imagem → palavra (`picture-word`)

Ícone `icons/games/game-picture-word.svg` · Must · Imagens: emoji Twemoji (CC BY 4.0). Motor comum: [README.md](README.md).

## Regras
- **Item:** uma imagem (emoji da palavra) e 4 opções em inglês (a palavra + 3 distratores). Partida = **6 imagens** (mínimo 4 com emoji).
- **Acerto:** escolher a palavra certa → avança após `duration.slow`.
- **Erro (custa 1 vida):** opção errada → mostra a certa (com a tradução PT) e espera "Próxima".
- **Fim:** vitória após 6 itens; derrota com 0 vidas.
- **Dica "Ver em português" (até 3 por partida):** mostra a palavra em PT abaixo da imagem; conta em `hints_used`.
- Distratores: `distractors_en[3]`; nunca outra palavra com o mesmo emoji.

## Conteúdo
`en` (≤ 16 caracteres), `pt`, `emoji` (**obrigatório**, código Twemoji), `distractors_en[3]`.

## Fluxo

```mermaid
flowchart LR
  A[Imagem + 4 opções] --> H{Ver em português?}
  H -- sim --> P[mostra PT · dica usada]
  H -- não --> B
  P --> B{opção}
  B -- certa --> OK[acerto · combo +1 · avança]
  B -- errada --> ER[erro · −1 vida · mostra a certa · Próxima]
  OK --> N{6 itens?}
  ER --> N
  N -- sim --> V[Vitória]
  N -- não --> A
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │
│ ▓▓░░░░  2/6               ⚡ Combo ×2│
├──────────────────────────────────────┤
│           ┌──────────┐               │ Card color.bg.surface, radius.card
│           │   🍎     │               │ emoji Twemoji em size.art-md
│           └──────────┘               │
│      [ Ver em português ] ghost      │ dica (glifo eye); usada: mostra "maçã"
│ ┌───────────────┐ ┌───────────────┐  │ opções 2 × 2, lang=en
│ │ 1  apple      │ │ 2  orange     │  │
│ └───────────────┘ └───────────────┘  │
│ ┌───────────────┐ ┌───────────────┐  │
│ │ 3  bread      │ │ 4  egg        │  │
│ └───────────────┘ └───────────────┘  │
├──────────────────────────────────────┤
│ (Bit) Que palavra é essa em inglês?  │
│                       [ Próxima ]    │ só após erro
└──────────────────────────────────────┘
```

### Medidas de grade (justificadas)
- Opções 2 × 2 em 360: (328 − 8) / 2 = **160 px** × 56 px. Imagem em `size.art-md` (múltiplo inteiro da grade do Twemoji 36/72: o frontend usa SVG, sem borrar).

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, Card, GameTile (opção), Button (ghost "Ver em português", Próxima), MascotBubble, LottieEffect, ResultPanel.

## Interação
**Toque:** tocar numa opção responde; "Ver em português" mostra a tradução (não volta a esconder no item).
**Teclado:** foco na imagem ao surgir o item (o leitor lê o `alt`); 1–4 respondem; setas na grade + Espaço/Enter; P = "Ver em português"; Enter em "Próxima"; Esc pausa.

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Acerto | opção `correct` + `check`; abaixo da imagem "apple — maçã" | frase de acerto | `check` | `correct-answer` sobre a imagem | "Certo! apple, maçã." |
| Erro | escolhida `wrong` + `close`; certa `correct`; "apple — maçã" | frase de erro | `close` | `glitch-error` | "Errado. A resposta é apple, maçã. 4 vidas." |
| Dica | PT aparece abaixo da imagem | "Uma ajudinha: em português é {pt}." | `eye` | — | "Em português: maçã." |

## Vidas, combo e pontuação
Vidas: −1 por erro. Combo: certas seguidas. Partida: "{i}/6". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Veja a imagem e escolha a palavra em inglês." · "Que palavra é essa em inglês?" · "Ver em português" · "Próxima" · rodapé do ResultPanel: "Imagens: Twemoji (CC BY 4.0)".

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 4 palavras com emoji: "conteúdo insuficiente". |
| **Carregando** | Skeleton da imagem + 4 opções. Imagem que falha ao carregar: o item é trocado pelo próximo apto; se não houver, mostra a palavra PT no lugar da imagem (vira tradução, sem custo). |
| Pausa | Motor. |
| **Sucesso — vitória** | ResultPanel. |
| Derrota | ResultPanel de derrota. |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- **Alternativa para o jogo visual:** a imagem tem `alt="Imagem: {pt}"` — para quem usa leitor de tela o jogo vira "tradução PT → EN" com a mesma regra; a dica
  "Ver em português" fica oculta para leitor de tela (não faz sentido), e o uso do `alt` **não** conta como dica.
- Opções em `radiogroup` com `lang="en"`.
- Movimento reduzido: sem Lottie.
