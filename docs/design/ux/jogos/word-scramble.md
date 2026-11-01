# Palavra embaralhada (`word-scramble`)

Ícone `icons/games/game-word-scramble.svg` · Must · Motor comum: [README.md](README.md).

## Regras
- **Item:** uma palavra com as letras embaralhadas. Partida = **6 palavras**.
- Pista: tradução em PT + emoji (se houver). O aluno toca nas letras do banco para montá-las nas casas, na ordem.
- **Verificar** fica ativo quando todas as casas estão preenchidas.
- **Acerto:** a ordem forma a palavra (ou um anagrama aceito em `accepted_answers`, se houver).
- **Erro (custa 1 vida):** ordem errada → a palavra certa é mostrada, o item conta como erro e o aluno toca "Próxima". **Uma tentativa por palavra.**
- **Fim:** vitória após 6 palavras; derrota com 0 vidas.
- **Dica (até 3 por partida):** coloca a próxima letra certa na próxima casa vazia (se houver letra errada antes dela, a dica primeiro devolve essa letra ao banco).
- **Embaralhar** (glifo `shuffle`, livre): reordena as letras que ainda estão no banco.
- O embaralhamento nunca coincide com a palavra certa.

## Conteúdo
`en` (3–8 letras, só A–Z), `pt`, `emoji` opcional, `accepted_answers[]` opcional.

## Fluxo

```mermaid
flowchart TD
  A[Banco com letras embaralhadas] --> B[Toca letra: vai para a próxima casa vazia]
  B --> C{todas as casas cheias?}
  C -- não --> B
  B -. Apagar / Limpar .-> A
  C -- sim --> D[Verificar]
  D --> E{correta?}
  E -- sim --> OK[acerto · combo +1 · avança após duration.slow]
  E -- não --> ER[erro · −1 vida · mostra a palavra · Próxima]
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │ GameHUD
│ ▓░░░░░  1/6 palavras                 │
├──────────────────────────────────────┤
│ 🐶  cachorro                         │ pista: emoji + PT typography.h3
│ ┌──┐┌──┐┌──┐                         │ casas (não interativas), typography.number-lg
│ │D ││O ││  │                         │ preenchida: game-tile.front; vazia: borda tracejada
│ └──┘└──┘└──┘                         │ color.border.default
│                                      │
│ [ G ] [   ] [   ]                    │ banco: LetterKey; letra usada deixa a vaga
│                                      │ vazia (game-tile.disabled) para manter a posição
├──────────────────────────────────────┤
│ [↶ Apagar] [Limpar] [⤨ Embaralhar]  │ Button secondary (glifos undo, close, shuffle)
│ (Bit) Monte a palavra em inglês.     │
│ [💡 Dica 3]          [ Verificar ]   │ Verificar = primary
└──────────────────────────────────────┘
```
**≥ `md`:** banco e casas maiores (até `size.game-cell-max` × 2 de largura), ações em uma linha.

### Medidas de grade (justificadas)
- Banco em 360 (328 px úteis), intervalo de 8 px:
  - até 6 letras, 1 linha: largura = (328 − (n − 1) × 8) / n → 6 letras = (328 − 40) / 6 = **48 px**; altura 48 px.
  - 7–8 letras, 2 linhas de 4: (328 − 3 × 8) / 4 = **76 px** × 48 px.
  - Mínimo garantido: 48 × 48 ≥ 44 × 44.
- Casas (não interativas): 8 letras → (328 − 7 × 4) / 8 = 37 px; letra `typography.number-lg` cabe.
- Botões de ação: 3 lado a lado = (328 − 2 × 8) / 3 = 104 px × `button.height`.

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, LetterKey (banco), GameTile (casas: front, correct, wrong), Button (secondary, primary), MascotBubble, LottieEffect, ResultPanel.

## Interação
**Toque:**
1. Toque numa letra do banco → vai para a próxima casa vazia.
2. "Apagar" devolve a última letra colocada; "Limpar" devolve todas; "Embaralhar" reordena o banco.
3. "Verificar" (habilitado com tudo preenchido) confere.

**Teclado:**
1. Digitar uma letra usa a primeira letra igual disponível no banco.
2. Backspace = Apagar; Delete = Limpar; Enter = Verificar (ou Próxima).
3. Alternativa sem digitar: Tab entra no banco; ←/→ entre letras; Espaço/Enter coloca a letra.
4. Embaralhar e Dica são pelos botões (Tab até eles), porque as letras A–Z digitam; Esc = pausa.

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Letra colocada | casa preenchida | — | — | — | "D, posição 1 de 3." |
| Acerto | casas `game-tile.correct` | frase de acerto | `check` | `correct-answer` | "Certo! dog, cachorro." |
| Erro | casas com letra errada `game-tile.wrong` + `close`; abaixo, a palavra certa em `game-tile.correct` | frase de erro | `close` | `glitch-error` | "Errado. A palavra é dog. 4 vidas." |
| Dica | letra entra com destaque `color.bg.info-subtle` + `lightbulb` | "Uma ajudinha: a próxima letra é {letra}." | `lightbulb` | — | idem |

## Vidas, combo e pontuação
Vidas: −1 por palavra errada. Combo: palavras certas seguidas. Partida: "{k}/6 palavras". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti`/`xp-coin-fly`.

## Microcopy
Intro: "Coloque as letras na ordem certa para formar a palavra em inglês." · "Monte a palavra em inglês." · "Apagar" · "Limpar" · "Embaralhar" · "Verificar" · "Próxima" ·
erro: "A palavra é **{en}**." · Verificar desabilitado: texto de ajuda "Preencha todas as casas para verificar."

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 4 palavras aptas: "conteúdo insuficiente". |
| **Carregando** | Skeleton de casas e banco. |
| Pausa | Motor; o que foi montado é mantido. |
| **Sucesso — vitória** | ResultPanel após 6 palavras. |
| Derrota | ResultPanel de derrota. |
| **Erro — envio falhou** | Motor. |

## Acessibilidade
- Casas: `role="img"` "Resposta: D, O, vazia".
- Banco: `role="group"` "Letras disponíveis"; letra usada some da ordem de foco e fica `aria-hidden` (a vaga visual é só para não pular o layout).
- **Alternativa para leitor de tela:** digitar direto as letras; o anúncio confirma cada posição.
- Movimento reduzido: letra "pula" para a casa sem animação.
