# Quiz relâmpago (`quick-quiz`)

Ícone `icons/games/game-quick-quiz.svg` · Must · Único jogo com **cronômetro**. Também usado na **revisão espaçada**. Motor comum: [README.md](README.md).

## Regras
- **Item:** uma pergunta com 4 opções. Partida = **10 perguntas** (revisão: 1–10).
- Direções alternadas: ímpares **EN → PT** ("O que significa *dog*?"), pares **PT → EN** ("Como se diz *cachorro* em inglês?").
- **Cronômetro por pergunta:** 10 s no ajuste "Padrão"; 20 s em "Tempo em dobro"; nenhum em "Sem cronômetro" (Perfil › Configurações). Começa quando a pergunta
  aparece e para quando o aluno responde, pausa ou abre o report.
- **Acerto:** tocar na opção certa → avança sozinho após `duration.slow`.
- **Erro (custa 1 vida):** opção errada **ou** tempo esgotado → mostra a certa e espera "Próxima".
- **Fim:** vitória após 10 perguntas; derrota com 0 vidas.
- **Dica:** não há (o tempo já é o desafio).
- Distratores: traduções de outras palavras da etapa (mesma classe gramatical quando houver); nunca repete opção.

## Conteúdo
`en`, `pt`, `word_class`; distratores derivados (README › Restrições). EN e PT ≤ 24 caracteres.

## Fluxo

```mermaid
flowchart TD
  A[Pergunta + 4 opções · cronômetro inicia] --> B{responde antes do fim?}
  B -- "opção certa" --> OK[acerto · combo +1 · avança após duration.slow]
  B -- "opção errada" --> ER[erro · −1 vida · mostra a certa · Próxima]
  B -- "tempo esgotou" --> TO[erro por tempo · −1 vida · mostra a certa · Próxima]
  OK --> N{10 perguntas?}
  ER --> N
  TO --> N
  N -- sim --> V[Vitória]
  N -- não --> A
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥            ⏱ 7 s   [ⓘ]   │ GameHUD com cronômetro: glifo timer + segundos
│ ▓▓▓░░░░░░░  3/10         ⚡ Combo ×3 │ typography.number-sm
│ ▓▓▓▓▓▓▓░░░ (barra do tempo)          │ ProgressBar timer: esvazia; últimos 30 % em
├──────────────────────────────────────┤ color.bg.warning + glifo timer
│ O que significa                      │ enunciado typography.body fg.muted
│        dog                           │ palavra typography.display, lang=en
│ ┌──────────────────────────────────┐ │ opções: GameTile (opção) largura total
│ │ 1  cachorro                      │ │ número da opção à esquerda (atalho)
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ 2  gato                          │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ 3  casa                          │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ 4  maçã                          │ │
│ └──────────────────────────────────┘ │
├──────────────────────────────────────┤
│ (Bit) Rápido, mas com calma!         │
│                       [ Próxima ]    │ só após erro
└──────────────────────────────────────┘
```
"Sem cronômetro": o HUD não mostra ⏱ nem a barra de tempo. **≥ `md`:** opções em grade 2 × 2.

### Medidas de grade (justificadas)
- Opções em 360: 1 coluna de 328 px × 52 px (≥ `size.touch-target-comfortable`), 4 × 52 + 3 × 8 = **232 px**.
- ≥ `md`: 2 × 2 com (largura − 8) / 2 por opção; altura 56 px.

## Componentes
GameHUD (com cronômetro), LivesBar, ComboMeter, ProgressBar (default e `timer`), GameTile (opção: front, correct, wrong, disabled), Button (Próxima), MascotBubble,
LottieEffect, ResultPanel.

## Interação
**Toque:** tocar numa opção responde (sem confirmação). Após erro, "Próxima".
**Teclado:**
1. Foco no enunciado ao surgir a pergunta (o leitor lê a pergunta e as opções).
2. 1–4 respondem direto; ou ↑/↓ entre opções + Espaço/Enter.
3. Enter em "Próxima"; Esc pausa (o cronômetro para).

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Acerto | opção `correct` + `check`; demais `disabled` | frase de acerto | `check` | `correct-answer` sobre a opção | "Certo! dog, cachorro." |
| Erro | escolhida `wrong` + `close`; certa `correct` + `check` | frase de erro | `close` | `glitch-error` | "Errado. A resposta certa é cachorro. 4 vidas." |
| Tempo esgotado | certa `correct` + `check`; HUD "0 s" | "O tempo acabou. Olha a resposta." | `timer` | `glitch-error` | "Tempo esgotado. A resposta certa é cachorro. 4 vidas." |
| Faltam 3 s | barra `color.bg.warning` | — | `timer` | — | "Faltam 3 segundos." (uma vez) |

## Vidas, combo e pontuação
Vidas: −1 por erro ou tempo esgotado. Combo: certas seguidas. Partida: "{i}/10". XP só no ResultPanel. Tempo de resposta **não** muda XP (PLANO §19 não prevê).

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Escolha a tradução certa antes do tempo acabar. Você pode ajustar o tempo em Configurações." (com "Sem cronômetro": "Escolha a tradução certa.") ·
enunciados "O que significa" / "Como se diz em inglês" · "O tempo acabou. Olha a resposta." · "Rápido, mas com calma!" · "Próxima".

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 4 palavras: "conteúdo insuficiente" (revisão com < 4 vencidas: distratores de outras palavras já vistas). |
| **Carregando** | Skeleton do enunciado + 4 opções. |
| Pausa | Motor; a pergunta e as opções ficam ocultas sob o scrim; o cronômetro para. |
| **Sucesso — vitória** | ResultPanel (revisão: ResultPanel de revisão). |
| Derrota | ResultPanel de derrota. |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- Pergunta e opções num `radiogroup` com `aria-labelledby` no enunciado; palavra EN com `lang="en"`.
- Cronômetro: `role="timer"` com `aria-live="off"`; um único anúncio aos 3 s.
- **2.2.1:** ajuste "Mais tempo" (dobro ou sem cronômetro) + pausa a qualquer momento + pausa automática ao perder o foco da aba.
- Movimento reduzido: barra do tempo atualiza a cada segundo sem animação contínua; sem Lottie.
