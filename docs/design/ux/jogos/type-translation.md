# Digite a tradução (`type-translation`)

Ícone `icons/games/game-type-translation.svg` · Should · Motor comum: [README.md](README.md).

## Regras
- **Item:** uma palavra em PT (com emoji e classe gramatical); o aluno **digita em inglês**. Partida = **6 palavras**.
- **Verificar** com o campo não vazio.
- **Acerto:** resposta igual à palavra (ou a uma de `accepted_answers`) após a normalização abaixo; ou **quase certa** pela tolerância de digitação.
- **Erro (custa 1 vida):** qualquer outra resposta → mostra a palavra certa e espera "Próxima". **Uma tentativa por palavra.**
- **Fim:** vitória após 6 palavras; derrota com 0 vidas.
- **Dica (até 3 por partida):** mostra a primeira letra no campo como prefixo fixo (ex.: "k…").

### Tolerância (decisão e justificativa)
| Regra | Exemplo aceito | Por quê |
|---|---|---|
| Ignora maiúsculas/minúsculas | "Kitchen" = "kitchen" | Não é o que se avalia. |
| Ignora espaços no começo/fim e espaços repetidos | " kitchen  " | Erro mecânico do teclado. |
| Ignora acentos e diacríticos | "café" = "cafe" | Teclados BR inserem acento; inglês quase não usa. |
| Normaliza apóstrofo curvo/reto e hífen/espaço | "don’t" = "don't"; "ice-cream" = "ice cream" | Teclados diferentes. |
| Partícula/artigo inicial opcional | "to run" = "run"; "an apple" = "apple" | O alvo é a palavra, não o artigo. |
| `accepted_answers[]` | "colour" = "color" | Variantes legítimas (lead-dados). |
| **1 erro de digitação** (uma letra trocada, sobrando, faltando ou duas vizinhas invertidas) **só em palavras com 6+ letras** | "kitchn", "kitcehn" | Em palavras longas o erro é quase sempre do teclado do celular; o aluno lembrou a palavra (o objetivo é vocabulário). |
| **Sem tolerância em palavras de até 5 letras** | "cat" ≠ "cut" | Uma letra muda a palavra (cat/cut, bed/bad, hat/hot); aceitar ensinaria errado. |
| A tolerância não vale se o resultado for **outra palavra da etapa** ou de `accepted_answers` de outra palavra | — | Evita aceitar troca de significado. |

Quase certo conta como **acerto** (combo continua, sem perder vida), mostra a grafia correta e vai em `word_results[].near_miss = true` (efeito em Leitner/XP conforme
`gamificacao.md`).

## Conteúdo
`en` (≤ 20 caracteres), `pt`, `word_class`, `emoji` opcional, `accepted_answers[]` opcional.

## Fluxo

```mermaid
flowchart TD
  A[PT + campo] --> B[digita] --> C[Verificar]
  C --> D{normalizada = resposta?}
  D -- sim --> OK[acerto · combo +1 · avança]
  D -- não --> E{6+ letras e 1 erro de digitação?}
  E -- sim --> NM[quase certo: acerto + mostra grafia · Próxima]
  E -- não --> ER[erro · −1 vida · mostra a certa · Próxima]
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │
│ ▓▓░░░░  2/6               ⚡ Combo ×2│
├──────────────────────────────────────┤
│ 🍳 cozinha                           │ emoji + PT typography.h2
│ substantivo                          │ caption fg.muted
│ Em inglês                            │ rótulo do TextField
│ ┌──────────────────────────────────┐ │ TextField (input.*), typography.h3,
│ │ kitchen                          │ │ lang=en, autocapitalize=off, autocorrect=off,
│ └──────────────────────────────────┘ │ spellcheck=false, enterkeyhint=done
│ [💡 Dica 3]          [ Verificar ]   │ ações logo abaixo do campo (ficam acima do
├──────────────────────────────────────┤ teclado do sistema)
│ (Bit) Como se escreve em inglês?     │ faixa do Bit fica abaixo e pode ficar sob o
└──────────────────────────────────────┘ teclado (não essencial)
```
O conteúdo sobe para que campo e "Verificar" fiquem visíveis com o teclado do sistema aberto (`visualViewport`). **≥ `md`:** mesma coluna, mais larga.

### Medidas de grade (justificadas)
- Campo: largura 328 px em 360, altura `input.height` (≥ 48 px). Botões "Dica" e "Verificar" lado a lado: (328 − 8) / 2 = 160 px × `button.height`.

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, TextField, Button (Dica, Verificar, Próxima), MascotBubble, LottieEffect, ResultPanel.

## Interação
**Toque:** tocar no campo abre o teclado do sistema; "Verificar" (ou "Concluído" do teclado) confere; após erro/quase, "Próxima" (o teclado fecha).
**Teclado:** foco vai para o campo ao surgir o item; Enter = Verificar (e depois Próxima); Esc tira o foco do campo (um segundo Esc pausa). Dica pelo botão (as letras digitam).

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Acerto | borda do campo `border.success` + `check` | frase de acerto | `check` | `correct-answer` | "Certo! kitchen, cozinha." |
| Quase certo | borda `border.success` + linha "A grafia certa é **kitchen**." | "Quase perfeito! Olha a grafia." | `check` | `correct-answer` | "Quase! Conta como certo. A grafia é k-i-t-c-h-e-n." |
| Erro | borda `input.border-error` + `close`; abaixo "Resposta certa: **kitchen**" | frase de erro | `close` | `glitch-error` | "Errado. A resposta é kitchen. 4 vidas." |
| Campo vazio | "Verificar" desabilitado + ajuda | — | — | — | — |

## Vidas, combo e pontuação
Vidas: −1 por erro. Combo: certas (inclui quase certas) seguidas. Partida: "{i}/6". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Escreva a palavra em inglês. Maiúsculas e acentos não contam." · rótulo "Em inglês" · placeholder (`lang="en"`) "Type here" · "Verificar" · "Próxima" · "Como se escreve em
inglês?" · quase: "A grafia certa é **{en}**." · erro: "Resposta certa: **{en}**" · ajuda com campo vazio: "Digite sua resposta para verificar." · Dica: "Começa com {letra}."

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 4 palavras: "conteúdo insuficiente". Campo vazio: Verificar desabilitado com ajuda. |
| **Carregando** | Skeleton da pista e do campo. |
| Pausa | Motor; o texto digitado é mantido. |
| **Sucesso — vitória** | ResultPanel. |
| Derrota | ResultPanel de derrota. |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- Campo com rótulo visível "Em inglês" e `aria-describedby` para a pista ("cozinha, substantivo") e para a mensagem de resultado.
- Resultado anunciado; a grafia certa é soletrada no anúncio do "quase".
- Sem limite de tempo. Movimento reduzido: sem Lottie.
