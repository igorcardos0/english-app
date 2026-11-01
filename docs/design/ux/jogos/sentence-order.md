# Ordene a frase (`sentence-order`)

Ícone `icons/games/game-sentence-order.svg` · Should · Operável **só com toques** (tocar para mover); arrastar é opcional. Motor comum: [README.md](README.md).

## Regras
- **Item:** uma frase da etapa (`sentences`) dividida em blocos (palavras), embaralhados. Partida = **4 frases**.
- A tradução da frase em PT aparece como enunciado.
- O aluno toca nos blocos do banco para montá-los na linha de resposta, em ordem. Tocar num bloco da resposta o devolve ao banco.
- **Verificar** fica ativo quando o banco está vazio.
- **Acerto:** ordem exata da frase → avança após `duration.slow`.
- **Erro (custa 1 vida):** ordem diferente → mostra a frase certa e espera "Próxima". **Uma tentativa por frase.**
- **Fim:** vitória após 4 frases; derrota com 0 vidas.
- **Dica (até 3 por partida):** coloca o próximo bloco certo na posição certa (devolvendo blocos errados à frente dele).
- Pontuação final (ponto, interrogação) é fixa no fim da linha, não é bloco. A primeira palavra aparece com maiúscula onde estiver (não denuncia a posição: todos
  os blocos são exibidos em minúsculas, exceto nomes próprios e "I").

## Conteúdo
`sentences[] {en, pt}` com 3–8 blocos e ≤ 60 caracteres, uma única ordem correta (validador).

## Fluxo

```mermaid
flowchart TD
  A[PT + banco embaralhado] --> B[toca bloco do banco → vai para o fim da resposta]
  B --> C[toca bloco da resposta → volta ao banco]
  C --> B
  B --> D{banco vazio?}
  D -- sim --> E[Verificar]
  E --> F{ordem certa?}
  F -- sim --> OK[acerto · combo +1 · avança]
  F -- não --> ER[erro · −1 vida · frase certa · Próxima]
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │
│ ▓▓░░  2/4                 ⚡ Combo ×2│
├──────────────────────────────────────┤
│ Eu estudo inglês todos os dias.      │ enunciado PT typography.h3
│ ┌ Sua resposta ────────────────────┐ │ área de resposta: color.bg.surface-sunken,
│ │ [i] [study] [english]          . │ │ borda tracejada; blocos = Chip (selected)
│ │ ________________________________ │ │ linhas-guia; altura mín. 2 linhas
│ └──────────────────────────────────┘ │
│ [every] [day]                        │ banco: Chip (default), quebra em linhas
│                                      │ vaga do bloco usado some (reflow)
├──────────────────────────────────────┤
│ [↶ Apagar] [Limpar]                  │ Button secondary (glifos undo, close)
│ (Bit) Monte a frase em inglês.       │
│ [💡 Dica 3]          [ Verificar ]   │
└──────────────────────────────────────┘
```
**≥ `md`:** área de resposta e banco mais largos; mesma lógica.

### Medidas de grade (justificadas)
- Bloco (Chip): altura 44 px (`size.touch-target`), largura = texto + 2 × 12 px de padding, **mínimo 44 px**; intervalo de 8 px; quebra de linha automática.
- Pior caso em 360 (328 px úteis): 8 blocos de até 10 caracteres ≈ 3 linhas de banco (3 × 44 + 2 × 8 = 148 px) e 3 na resposta.

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, Chip (bloco: default, selected, correct, wrong), Button, MascotBubble, LottieEffect, ResultPanel.

## Interação
**Toque:**
1. Toque num bloco do banco → vai para o fim da resposta.
2. Toque num bloco da resposta → volta ao banco (na posição original).
3. "Apagar" devolve o último bloco; "Limpar" devolve todos; "Verificar" confere.
4. **Opcional:** arrastar um bloco da resposta para outra posição dentro dela (reordenar) ou de volta ao banco.

**Teclado:**
1. Tab entra no banco; ←/→ entre blocos; Espaço/Enter move o bloco para a resposta.
2. Tab até a resposta; ←/→ entre blocos; Espaço/Enter devolve ao banco; **Alt+←/Alt+→** move o bloco focado uma posição na resposta.
3. Backspace = Apagar; Enter (com banco vazio) = Verificar; Esc pausa.

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Bloco movido | bloco aparece na resposta | — | — | — | "study, posição 2 de 5." |
| Acerto | blocos `correct` + `check` no fim | frase de acerto | `check` | `correct-answer` | "Certo! I study English every day." |
| Erro | blocos fora de lugar `wrong` + `close`; abaixo, a frase certa em `color.fg.success` | frase de erro | `close` | `glitch-error` | "Errado. A frase certa é: I study English every day. 4 vidas." |

## Vidas, combo e pontuação
Vidas: −1 por frase errada. Combo: frases certas seguidas. Partida: "{i}/4". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Monte a frase em inglês tocando nas palavras na ordem certa." · "Sua resposta" · "Monte a frase em inglês." · "Apagar" · "Limpar" · "Verificar" · "Próxima" · ajuda de
Verificar desabilitado: "Use todas as palavras para verificar."

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 3 frases aptas: "conteúdo insuficiente". |
| **Carregando** | Skeleton do enunciado, da área de resposta e de 5 blocos. |
| Pausa | Motor; a montagem é mantida. |
| **Sucesso — vitória** | ResultPanel. |
| Derrota | ResultPanel de derrota (frases erradas em "Para reforçar"). |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- Banco e resposta são `role="group"` com rótulos "Palavras disponíveis" e "Sua resposta: I, study, English" (rótulo atualizado).
- Blocos são botões com `lang="en"`; Alt+setas para reordenar é anunciado na intro do jogo para quem usa teclado.
- **Arrastar nunca é necessário** (2.5.7).
- Movimento reduzido: sem animação de movimento dos blocos; sem Lottie.
