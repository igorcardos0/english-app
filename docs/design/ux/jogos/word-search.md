# Caça-palavras (`word-search`)

Ícone `icons/games/game-word-search.svg` · Must · Motor comum: [README.md](README.md).

## Regras
- **Item:** uma palavra escondida. Partida = **6 palavras** (mínimo 4) numa grade **7 × 7** gerada no cliente.
- Direções: horizontal (→), vertical (↓) e diagonal (↘) — sem palavras de trás para frente (público iniciante). O aluno pode selecionar do fim para o começo;
  conta igual.
- A lista mostra a **tradução em PT** (+ emoji, se houver); o aluno procura a palavra **em inglês**.
- **Acerto:** selecionar exatamente a sequência de uma palavra da lista.
- **Erro (custa 1 vida):** selecionar uma linha reta de 3 ou mais letras que não é palavra da lista. Não é atribuído a item (`lives_lost`).
  Seleção de 1–2 letras ou fora de linha reta é ignorada, sem custo (toque acidental).
- **Fim:** vitória ao achar todas; derrota com 0 vidas.
- **Dica (até 3 por partida):** destaca a primeira letra de uma palavra ainda não encontrada.
- Gerador: letras de preenchimento A–Z aleatórias; não pode formar por acaso outra palavra da lista nem termos da lista de palavrões (validação no gerador).

## Conteúdo
`en` (3–7 letras, só A–Z), `pt`, `emoji` opcional. Restrições na tabela do README.

## Fluxo

```mermaid
flowchart TD
  A[Toca 1ª letra: marcada como início] --> B[Toca última letra]
  A -. ou arrasta do início ao fim .-> B
  B --> C{linha reta?}
  C -- não --> X[ignora: Selecione em linha reta]
  C -- sim --> D{forma palavra da lista?}
  D -- sim --> OK[palavra encontrada · acerto · combo +1]
  D -- "não, ≥ 3 letras" --> ER[erro · −1 vida · combo zera]
  D -- "não, < 3 letras" --> X
  OK --> F{todas encontradas?}
  F -- sim --> V[Vitória]
```

## Layout

```
┌──────────────────────────────────────┐
│ [⏸] ♥♥♥♥♥                    [ⓘ]    │ GameHUD
│ ▓▓▓░░░  2/6 palavras     ⚡ Combo ×2 │
├──────────────────────────────────────┤
│ K I T C H E N                        │ grade 7 × 7 de GameTile (célula)
│ A P P L E Q D                        │ letra typography.number, maiúscula
│ Z O B W Y T O                        │ encontrada: game-tile.correct (faixa contínua
│ L R E D U V G                        │ sobre as células da palavra) + traço
│ M A D O R S X                        │ início marcado: game-tile.selected + borda
│ F N S U B Y I                        │ dica: color.bg.info-subtle + glifo lightbulb
│ H T W O C A T                        │
├──────────────────────────────────────┤
│ ✓ cozinha  KITCHEN   🍎 maçã         │ lista 2 colunas, NÃO interativa
│   cachorro           ✓ cama  BED     │ (PT + emoji; achada: glifo check + a palavra EN
│   gato               🍊 laranja      │  ao lado em color.fg.success)
├──────────────────────────────────────┤
│ (Bit) Achou kitchen!                 │ MascotBubble
│ [💡 Dica 3]                          │ barra de ações
└──────────────────────────────────────┘
```
- Palavras encontradas ficam marcadas com faixa `game-tile.correct` contínua **e** glifo `check` na primeira célula (não só cor).
- **≥ `md`:** grade à esquerda (células até `size.game-cell-max`), lista à direita em 1 coluna.

### Medidas de grade (justificadas)
- Largura útil em 360: 328 px. 7 células com intervalo de 2 px: (328 − 6 × 2) / 7 = 45,1 → **45 px** por célula; grade = 7 × 45 + 6 × 2 = **327 px** ≤ 328 px.
- Célula 45 × 45 ≥ 44 × 44 (`size.touch-target`). Em telas maiores: célula = min(`size.game-cell-max`, (largura útil − 12) / 7).
- Altura: grade 327 px + lista (3 linhas não interativas de ~28 px = 84 px + intervalos) + HUD ~88 px + Bit ~64 px + ações 64 px ≈ 650 px. Em telas com altura
  < 680 px, a faixa do Bit mostra só o texto (sem o Bit) e a área do tabuleiro rola; HUD e ações ficam fixos.
- Por que 7 × 7 e não maior: 8 colunas daria (328 − 14) / 8 = 39 px < 44 px — proibido. Palavras de até 7 letras cabem em qualquer direção.

## Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar, GameTile (célula: default, selected, correct, hint), MascotBubble, Button (Dica), LottieEffect, ResultPanel.

## Interação
**Toque (seleção em duas etapas — padrão):**
1. Toque na primeira letra → fica marcada como início (`selected`) e o Bit diz "Agora toque na última letra.".
2. Toque na última letra → o app avalia a linha reta entre as duas.
3. Tocar de novo no início cancela a seleção.

**Toque (arrastar — opcional):** pressione na primeira letra, deslize e solte na última; durante o arrasto, a linha entre início e posição atual fica `selected`
(sempre "encaixada" na reta mais próxima: horizontal, vertical ou diagonal).

**Teclado:**
1. Foco entra na grade (célula 1,1); ←↑→↓ movem; Home/End início/fim da linha.
2. Espaço ou Enter marca o **início**.
3. Mova até a última letra e Espaço/Enter marca o **fim** → avaliação.
4. Com início marcado, Esc cancela a seleção (um segundo Esc pausa).
5. D usa dica.

## Feedback
| Evento | Visual | Texto (Bit) | Ícone | Lottie | Anúncio |
|---|---|---|---|---|---|
| Início marcado | célula `selected` | "Agora toque na última letra." | — | — | "Início: linha 2, coluna 3, letra P." |
| Palavra encontrada | faixa `correct` + `check`; item da lista com `check` + EN | "Achou {palavra}!" | `check` | `correct-answer` sobre a última letra | "Achou apple, maçã. Faltam 4." |
| Fora de linha reta | nenhuma mudança | "Selecione em linha reta." | — | — | igual ao texto |
| Erro | células da seleção `wrong` por `duration.slow` + `close` | frase de erro | `close` | `glitch-error` | "Não é uma palavra da lista. 4 vidas." |
| Dica | 1ª letra de uma palavra com `hint` + `lightbulb` | "Uma ajudinha: a palavra de {pt} começa aqui." | `lightbulb` | — | "Dica: a palavra de maçã começa na linha 2, coluna 1." |

## Vidas, combo e pontuação
- Vidas: 5; só seleção inválida de 3+ letras custa.
- Combo: palavras encontradas seguidas sem erro.
- Pontuação na partida: "{k}/6 palavras". XP só no ResultPanel.

## Lottie
`correct-answer`, `glitch-error`, `heart-break`; ResultPanel `bit-confetti` (perfeita) e `xp-coin-fly`.

## Microcopy
Intro: "Encontre em inglês as palavras da lista. Toque na primeira e na última letra." · HUD "{k}/6 palavras" · "Selecione em linha reta." · "Agora toque na última
letra." · Dica "Dica" · lista: título oculto "Palavras para encontrar".

## Estados
| Estado | Tratamento |
|---|---|
| **Vazio** | < 4 palavras aptas: "conteúdo insuficiente" (motor). |
| **Carregando** | Skeleton da grade 7 × 7 e de 6 itens de lista. |
| Pausa | Motor; seleção em andamento é cancelada. |
| **Sucesso — vitória** | Todas encontradas → ResultPanel. |
| Derrota | 0 vidas → ResultPanel de derrota (palavras não encontradas aparecem em "Palavras para reforçar"). |
| **Erro — envio falhou** | Motor. Falha do gerador (não conseguiu encaixar): gera de novo com outra semente; após 3 falhas, usa 5 palavras; com < 4, "conteúdo insuficiente". |

## Acessibilidade
- Grade `role="grid"` com `aria-label="Grade de letras, 7 por 7"`; células "Linha 2, coluna 3, P" (+ ", parte de apple, encontrada" / ", início da seleção").
- Lista é texto real (`ul`), lida antes da grade: "Palavras para encontrar: maçã, cozinha…".
- **Alternativa para leitor de tela:** navegação célula a célula com anúncio da letra; a dica anuncia a coordenada; após cada achado, o progresso é anunciado.
- Movimento reduzido: sem Lottie, sem tremida; a faixa aparece sem animação.
