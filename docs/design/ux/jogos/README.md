# Jogos: hub, motor comum e regras transversais (RF-06, RF-08, RF-25, RNF-03, RNF-09)

Os 12 jogos usam **o mesmo motor**: carregar palavras → `start_game_session` → jogar 100 % no cliente (resposta ao toque < 100 ms) →
`complete_game_session` → exibir recompensas devolvidas pelo servidor. Cada arquivo de jogo descreve só o que é próprio dele.

| Slug | Nome | Ícone | Spec | Prioridade |
|---|---|---|---|---|
| `memory` | Jogo da memória | `icons/games/game-memory.svg` | [memory.md](memory.md) | Must |
| `word-search` | Caça-palavras | `icons/games/game-word-search.svg` | [word-search.md](word-search.md) | Must |
| `hangman` | Forca | `icons/games/game-hangman.svg` | [hangman.md](hangman.md) | Must |
| `word-scramble` | Palavra embaralhada | `icons/games/game-word-scramble.svg` | [word-scramble.md](word-scramble.md) | Must |
| `match-pairs` | Ligar pares | `icons/games/game-match-pairs.svg` | [match-pairs.md](match-pairs.md) | Must |
| `quick-quiz` | Quiz relâmpago | `icons/games/game-quick-quiz.svg` | [quick-quiz.md](quick-quiz.md) | Must |
| `fill-blank` | Complete a frase | `icons/games/game-fill-blank.svg` | [fill-blank.md](fill-blank.md) | Must |
| `picture-word` | Imagem → palavra | `icons/games/game-picture-word.svg` | [picture-word.md](picture-word.md) | Must |
| `crossword` | Palavras cruzadas | `icons/games/game-crossword.svg` | [crossword.md](crossword.md) | Must |
| `sentence-order` | Ordene a frase | `icons/games/game-sentence-order.svg` | [sentence-order.md](sentence-order.md) | Should |
| `true-false` | Verdadeiro ou falso | `icons/games/game-true-false.svg` | [true-false.md](true-false.md) | Should |
| `type-translation` | Digite a tradução | `icons/games/game-type-translation.svg` | [type-translation.md](type-translation.md) | Should |

Ícones no tema escuro: `icons/games/game-<slug>-on-dark.svg`.

**Slug × código no banco.** O slug (kebab-case) nomeia rotas, arquivos de spec e ícones; o banco usa `game_types.code` em snake_case
(seed do lead-dados em `supabase/migrations/20261029120200_content.sql`). Regra: trocar `-` por `_`, com **uma exceção**:
`word-scramble` ↔ `scramble`. Os nomes dos assets **não mudam**. O frontend mantém esse mapa num único lugar, exatamente assim
(conferido contra o seed em 2026-11-01):

| Slug (rota, spec, ícone) | `game_types.code` (RPCs `start_game_session`/`complete_game_session`, `content_reports.game_type`) |
|---|---|
| `memory` | `memory` |
| `word-search` | `word_search` |
| `hangman` | `hangman` |
| `word-scramble` | **`scramble`** (exceção: não é `word_scramble`) |
| `match-pairs` | `match_pairs` |
| `quick-quiz` | `quick_quiz` |
| `fill-blank` | `fill_blank` |
| `picture-word` | `picture_word` |
| `crossword` | `crossword` |
| `sentence-order` | `sentence_order` |
| `true-false` | `true_false` |
| `type-translation` | `type_translation` |

Se o lead-dados renomear `scramble` para `word_scramble` no banco, só a linha `word-scramble` deste mapa muda. Limites de itens por partida
(`game_types.min_items`/`max_items`) e tempo mínimo são do banco; os números de "Itens por partida" da tabela de restrições abaixo estão
dentro desses limites, exceto a revisão em Quiz relâmpago com menos de 5 palavras vencidas (`quick_quiz.min_items` = 5) — regra pendente com o lead-dados.

---

## Tela: Hub Jogos

**Objetivo:** jogar livremente qualquer jogo com palavras de uma etapa já desbloqueada. **Ação principal:** tocar num jogo. **Rotas:** `/jogos`,
`/jogos/[slug]` (escolher etapa), `/jogos/[slug]/jogar?etapa=[etapaId]`.

### Fluxo

```mermaid
flowchart LR
  H[/jogos/] --> G[toca num GameCard] --> S[/jogos/:slug escolher etapa/]
  S -- "etapa atual pré-selecionada → Jogar" --> J[jogo livre modo foco] --> R[ResultPanel livre]
  R -- "Jogar de novo" --> J
  R -- "Escolher outro jogo" --> H
  S -- "etapa incompatível" --> X[opção desativada com motivo]
```

### Layout

```
┌──────────────────────────────────────┐
│ [B]                       [🔥12] [💬3]│ AppHeader
├──────────────────────────────────────┤
│ H1 Jogos                             │
│ Pratique as palavras das etapas que  │ body fg.muted
│ você já liberou.                     │
│ ┌──────────────┐ ┌──────────────┐    │ grade 2 colunas (sm: 3, lg: 4) de GameCard
│ │ [icon xl]    │ │ [icon xl]    │    │ ícone size.icon-xl, nome typography.title,
│ │ Jogo da      │ │ Caça-palavras│    │ descrição 1–2 linhas body-sm fg.muted
│ │ memória      │ │ Encontre as  │    │ altura mínima igual por linha
│ │ Ache os pares│ │ palavras…    │    │
│ └──────────────┘ └──────────────┘    │ space.3 entre cards
│ … 12 cards                           │
├──────────────────────────────────────┤
│ BottomNav (Jogos ativo)              │
└──────────────────────────────────────┘
```
**Escolher etapa** (`/jogos/[slug]`): header sub-rota com nome do jogo; GameCard grande do jogo com a regra em 2 linhas; Select/RadioGroup "Etapa" agrupado
por nível com as etapas liberadas (atual pré-selecionada; incompatíveis desativadas com o motivo); botão primário "Jogar". ≥ `lg`: grade de 4 colunas; a escolha
de etapa abre como Dialog sobre o hub.

### Componentes
AppHeader, GameCard (default, unavailable), RadioGroup (lista de etapas), Button, Skeleton, EmptyState, ErrorState.

### Microcopy

| Slug | Nome | Descrição de 1 linha (GameCard) |
|---|---|---|
| `memory` | Jogo da memória | Ache os pares de palavra e tradução. |
| `word-search` | Caça-palavras | Encontre as palavras escondidas na grade. |
| `hangman` | Forca | Descubra a palavra letra por letra. |
| `word-scramble` | Palavra embaralhada | Coloque as letras na ordem certa. |
| `match-pairs` | Ligar pares | Ligue cada palavra à sua tradução. |
| `quick-quiz` | Quiz relâmpago | Escolha a tradução certa antes do tempo acabar. |
| `fill-blank` | Complete a frase | Escolha a palavra que falta na frase. |
| `picture-word` | Imagem → palavra | Veja a imagem e escolha a palavra em inglês. |
| `crossword` | Palavras cruzadas | Preencha a grade com as pistas. |
| `sentence-order` | Ordene a frase | Monte a frase com as palavras na ordem certa. |
| `true-false` | Verdadeiro ou falso | Diga se a tradução está certa. |
| `type-translation` | Digite a tradução | Escreva a palavra em inglês. |

Outros: H1 "Jogos" · apoio "Pratique as palavras das etapas que você já liberou." · escolher etapa: rótulo "Etapa" · grupo "Nível {N} · {rótulo}" · opção "Etapa {M}" ·
desativada "Sem palavras para este jogo" · botão "Jogar" · GameCard indisponível: "Desbloqueie mais etapas".

### Interação
Toque/Enter no GameCard → escolher etapa. RadioGroup por setas. A última etapa usada em cada jogo fica lembrada.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Nenhuma etapa liberada compatível com um jogo: GameCard `unavailable` (continua focável, explica). Nenhum conteúdo publicado: EmptyState Bit `surprised` "Os jogos estão em manutenção." |
| **Carregando** | Skeleton de 12 cards (ícones são estáticos e podem aparecer antes). |
| **Erro** | ErrorState "Não deu para carregar os jogos." + "Tentar de novo". |
| **Sucesso** | Grade completa. |

### Acessibilidade
Lista `ul` de 12 links; rótulo "Caça-palavras. Encontre as palavras escondidas na grade."; indisponível: "…, indisponível: desbloqueie mais etapas".

### Dados
Etapas liberadas com compatibilidade por jogo (o servidor calcula a partir da tabela de restrições abaixo).

---

## Motor comum

### Fluxo

```mermaid
flowchart TD
  L[Carrega palavras da etapa/revisão] --> C{conteúdo suficiente?}
  C -- não --> INS[Estado: conteúdo insuficiente]
  C -- sim --> ST[start_game_session] --> I[Intro curta: regra em 1 frase + Começar]
  I --> P[Partida: itens em sequência]
  P -- acerto --> A[feedback de acerto; combo +1]
  P -- erro --> E[feedback de erro; −1 vida; combo zera; mostra a resposta certa]
  E -- "vidas = 0" --> D[Derrota]
  A --> N{último item?}
  E --> N
  N -- não --> P
  N -- sim --> V[Vitória → ResultPanel enviando]
  V --> S[complete_game_session]
  S -->|ok| RW[recompensas + fila de celebrações]
  S -->|falha| F[falha de envio: guardado no aparelho + Tentar de novo]
  F --> S
  P -- "Esc / pausa / voltar" --> PA[Pausa]
  PA -- Continuar --> P
  PA -- Reiniciar --> I
  PA -- Sair --> CF[ConfirmDialog] --> OUT[sai sem salvar]
  P -- "Reportar erro" --> RP[Sheet de report; partida pausada] --> P
  D --> DS[envia sessão como falha, sem XP — a confirmar: dados] --> DR[ResultPanel derrota: Tentar de novo]
```

**Semântica de item (para o payload):** cada item termina **uma vez** como *acerto* (resolvido sem perder vida nele) ou *erro* (perdeu vida nele
ou foi revelado). Assim `correct + wrong ≤ items` sempre vale (itens não alcançados numa derrota ficam fora). Vidas perdidas que não pertencem a um
item (ex.: seleção inválida no Caça-palavras) vão em `lives_lost`. O cliente envia: `session_id`, `correct`, `wrong`, `items`, `lives_lost`, `hints_used`,
`max_combo`, `word_results[] {word_id, correct, near_miss}` [a confirmar: dados].

**Intro (antes do 1º item):** sobreposição curta no tabuleiro com o ícone do jogo, regra em 1 frase e botão "Começar" (Enter). Não aparece de novo no
mesmo jogo depois de 3 partidas (fica um IconButton `info` no HUD para rever). O cronômetro (quando houver) só começa após "Começar".

### Layout

**Estrutura da tela de jogo (modo foco, sem BottomNav nem AppHeader)**

```
┌──────────────────────────────────────┐ ← safe-area-inset-top
│ [⏸] ♥♥♥♥♡            ⏱ 0:08 [ⓘ]    │ GameHUD linha 1: IconButton pausa (secondary),
│                                      │ LivesBar, cronômetro (só Quiz), info (regra)
│ ▓▓▓▓▓░░░░░  3/10       ⚡ Combo ×3   │ GameHUD linha 2: ProgressBar + "3/10" + ComboMeter
├──────────────────────────────────────┤
│                                      │
│          TABULEIRO DO JOGO           │ área central; regras de medida em cada jogo
│                                      │
├──────────────────────────────────────┤
│ (Bit) ┌ Muito bem! ───────────────┐  │ MascotBubble inline (Bit size.art-sm)
│       │ Você encontrou um par!    │  │ some após duration.celebrate ou no próximo item
│       └───────────────────────────┘  │
│ [💡 Dica 3] [ação do jogo] [Verificar]│ barra de ações (botões ≥ size.touch-target)
└──────────────────────────────────────┘ ← safe-area-inset-bottom
```
- Fundo `color.bg.canvas`; tabuleiro sem Card (usa a largura útil = largura − 2 × `space.gutter`).
- O MascotBubble ocupa uma faixa de altura fixa (reserva espaço para não empurrar o layout — CLS); sem fala, a faixa mostra a instrução do item atual.
- **≥ `md`:** tabuleiro centralizado com largura máxima `size.container-app`; MascotBubble à esquerda da barra de ações; células crescem até `size.game-cell-max`.
- **Paisagem no celular:** HUD à esquerda em coluna, tabuleiro à direita (o frontend pode bloquear em retrato só se o tabuleiro não couber — não recomendado).

#### Medidas de grade (justificadas)
Medidas do HUD em 360 de largura (largura útil 328 px = 360 − 2 × 16 px de `space.gutter`):
- Linha 1: pausa 44 px + LivesBar (5 corações de 24 px + 4 intervalos de 4 px = 136 px) + cronômetro até 72 px + info 44 px = 296 px + 3 intervalos de 8 px = 320 px ≤ 328 px.
- Linha 2: ProgressBar flexível + "10/10" (cerca de 40 px) + ComboMeter (até 96 px).
- Corações não são alvos de toque (só leitura); por isso podem ter 24 px.

### Componentes
GameHUD, LivesBar, ComboMeter, ProgressBar (default e `timer`), IconButton, GameTile, LetterKey, MascotBubble, LottieEffect, Button, Dialog (pausa), ConfirmDialog,
Sheet (reportar), ResultPanel, InlineAlert, Toast, Skeleton, EmptyState.

### Microcopy

**HUD e pausa**

| Elemento | Texto |
|---|---|
| IconButton pausa | `aria-label` "Pausar" |
| Progresso | "{i}/{n}" · rótulo "Item {i} de {n}" |
| Combo | "Combo ×{k}" |
| Intro | título = nome do jogo · regra (no arquivo do jogo) · botão "Começar" |
| Pausa (Dialog) | título "Pausado" · "Continuar" · "Reiniciar" · "Reportar erro no conteúdo" · "Sair do jogo" · nota "O cronômetro está parado." (só Quiz) |
| Reiniciar (ConfirmDialog) | "Reiniciar a partida?" · "Você volta ao começo com 5 vidas." · "Cancelar" / "Reiniciar" |
| Sair (ConfirmDialog) | "Sair do jogo?" · "O progresso desta partida será perdido." · "Continuar jogando" / "Sair sem salvar" |
| Dica | "Dica" + contador "{k}" · esgotada: "Sem dicas" (desativado) |
| Verificar | "Verificar" (jogos com resposta montada) |
| Mostrando a resposta após erro | "Resposta certa: {resposta}" · botão "Próxima" · link "Reportar erro" (glifo `flag`) |

**MascotBubble — frases (sorteio sem repetir a anterior; PT-BR; nunca culpa)**

| Situação | Pose | Frases |
|---|---|---|
| Acerto | `correct-answer` | "Mandou bem!" · "Isso aí!" · "Certinho!" · "Boa!" · "Acertou em cheio!" · "Arrasou!" |
| Acerto específico | `correct-answer` | Memória: "Você encontrou um par!" · Caça-palavras: "Achou {palavra}!" · Forca: "Descobriu!" |
| Combo ≥ 3 | `excited` | "Combo de {k}! Segue o ritmo." · "{k} seguidas! Tá voando." · "Sequência quente!" |
| Erro | `wrong-answer-glitch` | "Quase! Olha a resposta certa." · "Errar faz parte. Bora para a próxima." · "Essa era difícil. Você pega na próxima." · "Tudo bem, agora você já sabe essa." |
| Última vida | `sad-encouraging` | "Última vida. Com calma!" · "Respira. Você consegue." |
| Dica usada | `thinking` | "Uma ajudinha: {dica}" |
| Vitória | `trophy` | "Partida concluída!" · "Mais palavras na memória!" |
| Partida perfeita | `excited` | "Perfeita! Nenhum erro." |
| Derrota | `sad-encouraging` | "Acabaram as vidas desta vez. Tente de novo: agora as palavras já estão mais familiares." |

**Reportar erro (RF-25)** — Sheet "Reportar erro nesta palavra": mostra "{EN} — {PT}"; pergunta "O que está errado?"; motivos (RadioGroup): "Tradução errada" ·
"Palavra escrita errado" · "Frase de exemplo estranha" · "Imagem não combina" · "Pista confusa" · "Outro"; "Conte mais (opcional)" (máx. 300); botão "Enviar";
sucesso Toast "Obrigado! Vamos revisar esta palavra."; duplicado: "Você já reportou esta palavra. Obrigado!"; erro: "Não deu para enviar agora. Tente de novo.".
Com mais de uma palavra no item (Ligar pares, Ordene a frase), o Sheet começa com "Qual palavra?" (lista das palavras do item).

### Interação

**Atalhos de teclado comuns** (ativos só com o foco dentro do tabuleiro, nunca em campos de texto — WCAG 2.1.4):

| Tecla | Ação |
|---|---|
| Esc | Pausa (com pausa aberta: Continuar) |
| Enter | Confirmar / Verificar / Próxima / Começar |
| Espaço | Selecionar o elemento focado (carta, célula, opção, palavra) |
| ← ↑ → ↓ | Mover o foco em grades (roving tabindex; não passa da borda) |
| Home / End | Primeira / última célula da linha |
| 1–4 | Escolher a opção correspondente (jogos de opções) |
| A–Z | Digitar letra (Forca, Cruzadas, Embaralhada) |
| Backspace | Apagar a última letra (Cruzadas, Embaralhada) |
| ? | Abrir a regra do jogo (`info`) |
| D | Usar dica (onde houver). **Não vale** nos jogos em que as letras A–Z digitam resposta (Forca, Palavra embaralhada, Palavras cruzadas, Digite a tradução): neles a dica e as demais ações são só pelos botões (Tab até eles) |

- **Toque:** sempre tocar simples; arrastar é opcional e sempre tem alternativa por toques (2.5.7).
- **Pausa automática:** a aba fica oculta (`visibilitychange`), o app vai para segundo plano, o Sheet de report abre, ou a conexão de tela é perdida → pausa.
- **Voltar do sistema:** abre a pausa (navegacao.md §5).
- **Foco:** ao começar e a cada novo item de jogos de opções, o foco vai para o enunciado do item (`tabindex="-1"`); em grades, o foco fica na grade
  (na primeira célula livre). Após erro com resposta revelada, o foco vai para "Próxima".

**Ajuste "Mais tempo nos jogos com cronômetro"** (Configurações; padrão "Padrão"): Padrão = tempo do jogo; Tempo em dobro = × 2; Sem cronômetro = o HUD não
mostra cronômetro e o tempo nunca causa erro. Hoje só o Quiz relâmpago usa cronômetro.

**Combo (exibição):** conta acertos seguidos; aparece a partir de 2; ×3 em diante dispara frase do Bit (`excited`) e anúncio; erro zera com o ComboMeter
sumindo (sem animação dramática). O efeito do combo no XP é **conforme `gamificacao.md`** — a tela não mostra XP durante a partida.

**Pontuação exibida:** durante a partida, só **progresso de itens**, **vidas** e **combo** (não há "pontos" nem XP estimado). No fim, o ResultPanel mostra
acertos locais imediatamente e o **XP devolvido pelo servidor** (`xp_gained` + `xp_breakdown`).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio — conteúdo insuficiente** | Antes da partida: EmptyState Bit `surprised` "Esta etapa não tem palavras suficientes para {jogo}." · "Escolha outra etapa ou outro jogo." · botões "Escolher outra etapa" / "Voltar". (Nunca acontece nos 3 jogos sorteados da etapa — o servidor só sorteia compatíveis.) |
| **Carregando** | Skeleton do HUD + forma do tabuleiro do jogo; > 8 s: "Está demorando mais que o normal…" + "Tentar de novo". `start_game_session` falhou: ErrorState "Não deu para começar a partida." + "Tentar de novo". |
| Intro | Sobreposição com regra e "Começar". |
| Jogando | HUD + tabuleiro + barra de ações. |
| Pausa | Dialog "Pausado"; tabuleiro coberto pelo scrim (conteúdo oculto para não dar vantagem no Quiz). |
| **Sucesso — vitória** | ResultPanel vitória (abaixo). |
| Derrota | ResultPanel derrota (abaixo). |
| **Erro — envio falhou** | ResultPanel em "Não deu para salvar" (abaixo). |
| Sessão expirada no envio | Resultado guardado; login; reenvio automático ao voltar (README §5). |
| Offline durante a partida | A partida continua (lógica local); faixa offline discreta no topo do tabuleiro; o envio espera a rede. |
| Partida rápida demais (`game_session_invalid`) | ResultPanel: "Não deu para validar esta partida. Jogue de novo para ganhar XP." + "Jogar de novo". |
| Teto diário (`daily_cap_reached`) | InlineAlert info no ResultPanel: "Você chegou ao limite de XP de hoje. Continue praticando; o XP volta amanhã." |

### Acessibilidade

**Região `aria-live="polite"` do jogo** (uma por tela; textos curtos; nunca dois anúncios em menos de 1 s — o último vence):

| Evento | Anúncio |
|---|---|
| Início | "{Jogo}. {regra}. {n} itens, 5 vidas." |
| Novo item | conteúdo do item (ex.: "Pergunta 3 de 10: dog. Opções: 1 cachorro, 2 gato, 3 casa, 4 maçã.") |
| Acerto | "Certo! {detalhe}." (ex.: "Certo! dog, cachorro.") |
| Erro | "Errado. A resposta certa é {resposta}. Você tem {v} vidas." |
| Combo ≥ 3 | "Combo de {k}." |
| Última vida | "Atenção: última vida." |
| Cronômetro | "Faltam 5 segundos." (uma vez por item; desligado com "Sem cronômetro") |
| Dica | "Dica: {texto da dica}." |
| Pausa | "Jogo pausado." / "Jogo retomado." |
| Fim | vitória: "Partida concluída. {c} de {n} certas. Salvando…" → "Você ganhou {xp} XP." · derrota: "Acabaram as vidas. Sem XP nesta partida." |
| Envio falhou | (assertive) "Não deu para salvar sua partida. Use Tentar de novo." |

- GameHUD é `header` do jogo com `aria-label="Status da partida"`; tabuleiro em `main` com `h1` visualmente oculto = nome do jogo.
- Feedback nunca só por cor: GameTile `correct` (cor + glifo `check`), `wrong` (cor + glifo `close`) + texto do Bit + anúncio.
- **Movimento reduzido** (sistema ou "Reduzir animações"): sem Lottie (último quadro ou ícone), sem tremida de erro, sem viradas de carta (troca direta), sem
  confete; transições ≤ `duration.fast`.
- Alvos: toda célula/tecla/opção ≥ `size.touch-target`; os jogos provam o encaixe em 360.
- Pausa e "Mais tempo" garantem 2.2.1; o Quiz também pausa sozinho ao abrir o Sheet de report.

---

## ResultPanel (fim de partida)

### Layout

```
VITÓRIA                                   DERROTA
┌──────────────────────────────────┐     ┌──────────────────────────────────┐
│ (Lottie bit-confetti se perfeita)│     │ (Lottie heart-break size.art-md) │
│ (Bit trophy / excited) size.art-lg│    │ (Bit sad-encouraging)            │
│ H1 Partida concluída!            │     │ H1 Acabaram as vidas             │
│ 8 de 10 certas · Combo máx. ×5   │     │ Você acertou 4 de 10.            │
│ ┌ XP ───────────────────────────┐│     │ Sem XP desta vez.                │
│ │ +18 XP   [xp-coin] (conta)    ││     │ ┌ Palavras para reforçar ──────┐ │
│ │ Jogo concluído        +10     ││     │ │ dog — cachorro      [flag]   │ │
│ │ Acertos               +8      ││     │ └──────────────────────────────┘ │
│ └───────────────────────────────┘│     │ [ Tentar de novo ] primary       │
│ 🔥 Sequência: 12 dias (+1 hoje)  │     │ [ Voltar à etapa ] ghost         │
│ ◎ Meta do dia: 8/10 min          │     └──────────────────────────────────┘
│ ┌ Palavras para reforçar (2) ───┐│
│ │ kitchen — cozinha     [flag]  ││ lista dos itens errados (EN lang=en — PT)
│ └───────────────────────────────┘│ flag = Reportar erro
│ [ Próximo jogo: Forca ] primary  │ etapa: próximo/“Ver resultado da etapa”
│ [ Voltar à etapa ] ghost         │ livre: "Jogar de novo"/"Escolher outro jogo"
└──────────────────────────────────┘ revisão: estudar.md
```
- Modo foco, sem BottomNav; ≥ `md` em Card central `size.dialog`.
- Linhas de sequência/meta/protetor só aparecem quando o payload indica mudança (estudar.md › fila de celebrações).

### Estados do envio (dentro do ResultPanel de vitória)

| Estado | O que aparece |
|---|---|
| **Carregando — enviando** | Acertos e combo locais já visíveis; bloco de XP em Skeleton com "Calculando seu XP…"; botões de próxima ação já habilitados (o envio continua em segundo plano e o resultado vai junto para a tela seguinte). |
| **Sucesso** | XP conta até `xp_gained` com `xp-coin-fly.json` voando até o XPCounter; linhas de sequência/meta; depois a fila de celebrações (conquistas, nível). |
| **Erro — falha de rede** | InlineAlert warning: "Não deu para salvar sua partida. Ela está guardada neste aparelho e será enviada quando a conexão voltar." + Button "Tentar de novo". Reenvio automático 3 vezes (após 2 s, 5 s e 10 s) e ao voltar a rede; depois só manual. O resultado fica no `localStorage` por `session_id` até a confirmação e é reenviado ao abrir o app. |
| Erro — sair com envio pendente | ConfirmDialog: "Sua partida ainda não foi salva. Se sair agora, ela será enviada quando a conexão voltar." · "Ficar" / "Sair mesmo assim" (o envio pendente continua guardado). |
| Erro — servidor recusou | `game_session_invalid`: mensagem do motor; sem reenvio. |

### Microcopy
Vitória "Partida concluída!" · perfeita "Partida perfeita!" · "{c} de {n} certas" · "Combo máx. ×{k}" · XP "+{xp} XP" · linhas do `xp_breakdown`: "Jogo concluído", "Acertos",
"Partida perfeita", "Combo" (se existir), "Limite diário atingido" · "Sequência: {n} dias (+1 hoje)" · "Protetor de sequência usado" · "Meta do dia: {x}/{meta} min" /
"Meta do dia batida!" · "Palavras para reforçar ({k})" · botões etapa: "Próximo jogo: {nome}" / "Ver resultado da etapa" / "Voltar à etapa"; livre: "Jogar de novo" /
"Escolher outro jogo"; derrota: "Acabaram as vidas" / "Você acertou {c} de {n}." / "Sem XP desta vez." / "Tentar de novo" / "Voltar à etapa".

### Acessibilidade
Foco no `h1` do painel ao abrir; resumo anunciado (tabela acima); a lista de palavras é `ul` com `lang="en"` no termo; o botão `flag` tem rótulo "Reportar erro em kitchen".

---

## Mapa de uso dos 8 Lottie

| Arquivo | Onde | Tamanho | Movimento reduzido |
|---|---|---|---|
| `lottie/correct-answer.json` | Sobre o item/célula/carta certa (todos os jogos) | `size.art-sm` | ícone `icons/actions/check.svg` estático por `duration.base` |
| `lottie/glitch-error.json` | Sobre o item errado e sobre o coração que se perdeu | `size.art-sm` | nada (o glifo `close` e o coração vazio bastam) |
| `lottie/xp-coin-fly.json` | ResultPanel: da área de XP até o XPCounter | `size.art-sm` | não toca; número final direto |
| `lottie/level-up.json` | Dialog "Você chegou ao Nível N" | `size.art-lg` | último quadro |
| `lottie/bit-confetti.json` | Partida perfeita (ResultPanel), Etapa concluída, Conquista, pódio 1º | `size.art-md` / `size.art-lg` | não toca |
| `lottie/heart-break.json` | Perdeu a última vida (sobre a LivesBar) e ResultPanel de derrota | `size.art-sm` / `size.art-md` | ícone `heart-empty` estático |
| `lottie/card-flip.json` | Jogo da memória: virada da carta | 1× (grade 64 × 96) dentro da carta | troca direta de face |
| `lottie/streak-fire-loop.json` | StreakCounter do Início e linha de sequência do ResultPanel (1 ciclo) | `size.art-sm` | quadro parado |

Regra: no máximo **um** Lottie de feedback por vez no tabuleiro (o novo cancela o anterior); Lottie nunca bloqueia a interação (o próximo toque já vale).

---

## Restrições de conteúdo por jogo

Tabela para o lead-dados (validador O1-DA-02 e sorteio dos 3 jogos da etapa). "Letras" = só A–Z após remover maiúsculas; palavras com espaço, hífen ou
apóstrofo não entram nos jogos de grade/letras. "Mín. para sortear" = palavras (ou frases) aptas na etapa para o jogo ser compatível.

| Jogo | Itens por partida | Mín. para sortear | Tamanho da palavra (EN) | Emoji | Frase | Distratores | Pista | Outros requisitos |
|---|---|---|---|---|---|---|---|---|
| `memory` | 6 pares (12 cartas) | 6 palavras | EN e PT ≤ 12 caracteres | opcional (exibido na carta) | não | não | não | — |
| `word-search` | 6 palavras (mín. 4) | 4 palavras aptas | 3–7 letras, só A–Z | opcional (lista) | não | não | não | Grade 7 × 7 gerada no cliente; PT usado na lista |
| `hangman` | 6 palavras | 4 palavras aptas | 3–10 letras, só A–Z | opcional (dica visual) | não | não | não | PT exibido como pista |
| `word-scramble` | 6 palavras | 4 palavras aptas | 3–8 letras, só A–Z, embaralhamento ≠ original | opcional | não | não | não | PT exibido como pista |
| `match-pairs` | 10 palavras (2 rodadas de 5) | 5 palavras | EN e PT ≤ 16 caracteres | não | não | não | não | Traduções distintas entre si na rodada |
| `quick-quiz` | 10 perguntas | 4 palavras | EN e PT ≤ 24 caracteres | não | não | 3 por pergunta (traduções de outras palavras da etapa; mesma classe gramatical quando houver) | não | Alterna EN→PT e PT→EN |
| `fill-blank` | 5 frases | 3 palavras com frase válida | — | não | `example_en` contém a palavra exatamente 1 vez (fronteira de palavra) + `example_pt` | `distractors_en[3]` da mesma classe gramatical | não | Frase EN ≤ 80 caracteres |
| `picture-word` | 6 imagens | 4 palavras com emoji | EN ≤ 16 caracteres | **obrigatório** (código Twemoji) | não | `distractors_en[3]` | não | Emoji representa a palavra sem ambiguidade (validador) |
| `crossword` | 5–7 palavras | layout pré-gerado com ≥ 5 palavras | 3–7 letras, só A–Z | não | não | não | **obrigatória** (`crossword_clue`, EN simples, ≤ 60 caracteres) | `crossword_layout` com no máximo 7 × 7 células |
| `sentence-order` | 4 frases | 3 frases | — | não | `sentences[]` com 3–8 blocos, ≤ 60 caracteres, uma única ordem correta | não | não | Pontuação final fora dos blocos; tradução PT exibida |
| `true-false` | 10 afirmações | 4 palavras | EN e PT ≤ 24 caracteres | não | não | traduções de outras palavras da etapa (para as falsas) | não | Metade verdadeiras (±1) |
| `type-translation` | 6 palavras | 4 palavras | EN ≤ 20 caracteres | opcional | não | não | não | `accepted_answers[]` opcional (sinônimos/variantes, ex.: "color"/"colour") |

Revisão espaçada: usa `quick-quiz` (1–10 palavras vencidas; com menos de 4, distratores vêm de outras palavras já vistas) ou `match-pairs` (≥ 4 vencidas; rodadas de 4–5).
