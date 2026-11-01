# Estudar: trilha, etapa, resultado e revisão (RF-05, RF-07, RF-08, RF-09)

Modelo (PLANO §5 e §19): 5 níveis (A1→B1) × 12 etapas × 10 palavras. Cada etapa é concluída jogando **3 jogos sorteados entre os
compatíveis** (jogos/README.md › Restrições de conteúdo). Etapas desbloqueiam em sequência. Revisão espaçada Leitner (1, 2, 4, 7, 15 dias)
jogada em Quiz relâmpago ou Ligar pares. Números de XP, nível e sequência: **sempre devolvidos pelo servidor** (`complete_game_session`).

---

## Tela: Trilha (Estudar)

**Objetivo:** ver onde está na trilha e abrir a etapa atual. **Ação principal:** tocar na etapa disponível (destacada). **Rota:** `/estudar`.

### Fluxo

```mermaid
flowchart TD
  A[/estudar/] --> R[Card Revisão → /revisao]
  A --> T[Card Tutor de IA · Em breve → /tutor]
  A --> N{toca num StageNode}
  N -- disponível / em andamento --> E[/estudar/etapa/:id/]
  N -- concluída --> E2[/estudar/etapa/:id/ modo praticar de novo/]
  N -- bloqueada --> X[Toast: conclua a etapa anterior]
```

### Layout

```
┌──────────────────────────────────────┐
│ [B]                       [🔥12] [💬3]│ AppHeader
├──────────────────────────────────────┤
│ H1 Estudar                           │
│ ┌ Revisão ────────────────────────┐  │ Card interativo: ícone features/review,
│ │ [rev] 3 revisões pendentes    > │  │ texto; zero: "Nenhuma revisão hoje"
│ └─────────────────────────────────┘  │
│ ┌ Tutor de IA  [Em breve] ────────┐  │ Card interativo: ícone features/ai-tutor,
│ │ [ai] Converse em inglês com uma │  │ ComingSoonBadge, → /tutor
│ │ IA que corrige você.          > │  │
│ └─────────────────────────────────┘  │
│ ── Nível 1 · A1 ─────── 12/12 ✓ ──   │ section h2 + ProgressBar success (recolhido
│   (concluído: nós recolhidos; "Ver  │ por padrão: botão "Ver etapas")
│    etapas" expande)                  │
│ ── Nível 2 · A1 ─────── 4/12 ─────   │ h2 + ProgressBar
│        (1✓)                          │ LevelPath em zigue-zague:
│              (2✓)                    │ StageNode size.stage-node, deslocados
│                    (3✓)              │ em 3 posições (esquerda/centro/direita)
│              (4✓)                    │ trilha pontilhada entre nós
│        (5▶) ← etapa atual            │ available: color.bg.brand + shadow.pixel-brand
│              (6🔒)                   │ + Badge "Você está aqui" + Bit side size.art-sm
│                    (7🔒) …(12🔒)     │ ao lado
│ ── Nível 3 · A2  🔒 ─────────────    │ níveis bloqueados: só cabeçalho + texto
│   Conclua o Nível 2 para desbloquear │ "Conclua o Nível 2 para desbloquear"
│ ── Nível 4 · A2  🔒 ── / Nível 5 · B1 🔒
├──────────────────────────────────────┤
│ BottomNav (Estudar ativo)            │
└──────────────────────────────────────┘
```
- Ao abrir, a tela rola até a etapa atual (sem animação com movimento reduzido) — o foco **não** é movido (fica no `h1`).
- Zigue-zague: 3 colunas virtuais; o rótulo "Etapa N" fica abaixo de cada nó em `typography.caption`.
- **≥ `lg`:** 2 colunas — esquerda: Revisão, Tutor e resumo do nível atual (ProgressBar + "Palavras aprendidas: N"); direita: LevelPath.

### Componentes
AppHeader, Card (interactive), ComingSoonBadge, LevelPath, StageNode, ProgressBar (default, success), Badge (`brand` "Você está aqui"), MascotBubble
(só o Bit), Button ghost ("Ver etapas"/"Ocultar etapas"), Toast, Skeleton, ErrorState.

### Microcopy

| Elemento | Texto |
|---|---|
| `<title>` / H1 | Estudar · BitEnglish / Estudar |
| Revisão | "{n} revisões pendentes" / "1 revisão pendente" / "Nenhuma revisão hoje" + "Reforce o que você já aprendeu." / "Você está em dia." |
| Tutor | "Tutor de IA" + badge "Em breve" + "Converse em inglês com uma IA que corrige você." |
| Cabeçalho de nível | "Nível {N} · {rótulo}" (ex.: "Nível 2 · A1") + "{x}/12 etapas" |
| Nível concluído | "Nível {N} concluído" + botão "Ver etapas" / "Ocultar etapas" |
| Nível bloqueado | "Conclua o Nível {N−1} para desbloquear" |
| Nó atual | Badge "Você está aqui" |
| Rótulo do nó | "Etapa {M}" |
| Toque em bloqueada | Toast: "Conclua a Etapa {M−1} para liberar esta." |

### Interação
- **Toque:** nó disponível/em andamento/concluído abre a etapa; bloqueado mostra Toast (o nó é `aria-disabled`, mas continua focável para explicar).
- **Teclado:** Tab percorre os nós em ordem (1→12); Enter abre. Níveis concluídos recolhidos: o botão "Ver etapas" expande (`aria-expanded`).
- Primeira visita após concluir uma etapa: o nó recém-desbloqueado faz um "pulo" pixel de `duration.base` 2 vezes (nunca em loop; sem movimento reduzido).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem conteúdo publicado (admin despublicou tudo): EmptyState Bit `surprised`, "A trilha está em manutenção", "Volte daqui a pouco. Enquanto isso, faça suas revisões." + botão "Ir para Revisão" (desabilitado se zero). |
| **Carregando** | Skeleton: 2 cards + cabeçalho de nível + 6 círculos em zigue-zague. |
| **Erro** | ErrorState "Não deu para carregar a trilha." + "Tentar de novo". |
| **Sucesso** | Trilha com estados dos nós; rolagem até a etapa atual. |
| Trilha concluída | Todos os níveis concluídos: card no topo "Você concluiu a trilha!" com Bit `trophy` + "Continue praticando no hub Jogos." + botão "Ir para Jogos". |
| Etapa despublicada no meio da trilha | O nó some e a numeração exibida é a do servidor; se a etapa atual foi despublicada, a próxima disponível vira a atual. |

### Acessibilidade
- Cada nível é `section` com `h2`; nós em `ol`. Rótulo do nó: "Etapa 5 do Nível 2, disponível, 1 de 3 jogos feitos" / "… bloqueada" / "… concluída".
- Estado do nó nunca só por cor: glifo (`lock`, `check`, número) + texto.
- Linha pontilhada e Bit decorativos (`aria-hidden`).

### Dados
Consulta da trilha (README §9.1 b): níveis com etapas e estado por aluno; `reviews_due_count`; `settings.ai_tutor_enabled` (se verdadeiro no futuro, o
badge some).

---

## Tela: Etapa

**Objetivo:** apresentar as 10 palavras e os 3 jogos da etapa e começar o próximo. **Ação principal:** "Jogar {nome do próximo jogo}".
**Rota:** `/estudar/etapa/[etapaId]`.

### Fluxo

```mermaid
flowchart TD
  E[Etapa 0/3] --> G1[Jogo 1 modo foco] --> RP1[ResultPanel do jogo] --> E1[Etapa 1/3]
  E1 --> G2[Jogo 2] --> RP2[ResultPanel] --> E2[Etapa 2/3]
  E2 --> G3[Jogo 3] --> RP3[ResultPanel: Ver resultado da etapa] --> RES[Resultado da etapa]
  RP1 -- "Próximo jogo" --> G2
  RP2 -- "Próximo jogo" --> G3
  G1 -- "derrota (sem vidas)" --> D[ResultPanel derrota: Tentar de novo / Voltar à etapa]
  D -- "Tentar de novo" --> G1
```
- Os 3 jogos são sorteados **uma vez** pelo servidor ao abrir a etapa pela primeira vez e ficam fixos até ela ser concluída.
- O aluno pode jogar os 3 em qualquer ordem (cards tocáveis); o botão principal sugere o próximo não feito, na ordem do sorteio.
- Etapa já concluída: modo "Praticar de novo" — os 3 jogos ficam disponíveis; XP de repetição conforme `gamificacao.md`.

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Nível 2 · Etapa 5               │ AppHeader sub-rota (h1 = título)
├──────────────────────────────────────┤
│ ▓▓▓▓▓▓░░░░░░  1 de 3 jogos           │ ProgressBar segmented (3) + texto
│ ┌ Jogos desta etapa ───────────────┐ │ h2
│ │ [game-word-search] Caça-palavras ✓│ │ GameCard done (check + "Concluído")
│ │ [game-hangman]     Forca     ▶    │ │ GameCard next (highlight)
│ │ [game-quick-quiz]  Quiz relâmpago │ │ GameCard todo
│ └───────────────────────────────────┘ │
│ ┌ Palavras desta etapa (10) ───────┐ │ h2 + lista 2 colunas no ≥ sm, 1 no mobile
│ │ 🍎 apple — maçã   (substantivo)  │ │ emoji Twemoji size.icon-md (alt PT),
│ │ 🐶 dog — cachorro                │ │ EN typography.title lang=en, PT body fg.muted
│ │ … (mostra 5, botão "Ver todas")  │ │ classe gramatical typography.caption
│ └───────────────────────────────────┘ │
├──────────────────────────────────────┤
│ [ Jogar Forca ] primary full         │ barra fixa acima da BottomNav
├──────────────────────────────────────┤
│ BottomNav (Estudar ativo)            │
└──────────────────────────────────────┘
```
- BottomNav permanece visível (é sub-rota de Estudar); a barra do botão principal fica acima dela.
- **≥ `lg`:** 2 colunas: jogos + botão (esquerda), palavras (direita, todas visíveis).

### Componentes
AppHeader (sub-rota), ProgressBar (segmented), GameCard (estados todo/next/done), Card, ListItem (palavra), Button (primary, ghost "Ver todas"), Skeleton,
ErrorState, EmptyState, InlineAlert.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 | Nível {N} · Etapa {M} |
| Progresso | "{x} de 3 jogos" · concluída: "Etapa concluída" |
| H2 jogos / palavras | "Jogos desta etapa" / "Palavras desta etapa ({n})" |
| Botão principal | "Jogar {nome do jogo}" · concluída: "Praticar de novo" (abre Sheet para escolher o jogo) |
| GameCard estados | "Concluído" · "Próximo" (Badge brand) · sem rótulo para os demais |
| Ver mais | "Ver todas" / "Mostrar menos" |
| Palavra sem emoji | só texto (sem espaço vazio de imagem) |

### Interação
- **Toque:** botão principal abre o jogo sugerido; tocar num GameCard abre aquele jogo; jogo já concluído pode ser repetido (sem mudar o progresso 1/3).
- **Teclado:** Tab: voltar → cards de jogo → palavras ("Ver todas") → botão principal. Enter abre.
- Ao voltar de um jogo, o progresso anima de x para x+1 em `duration.base` (sem animação com movimento reduzido) e o próximo card ganha o destaque.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Etapa sem jogos compatíveis (erro de conteúdo): EmptyState Bit `surprised`, "Esta etapa está sendo ajustada", "Tente outra etapa ou volte mais tarde." + "Voltar para a trilha". |
| **Carregando** | Skeleton de 3 GameCards e 5 linhas de palavra; botão principal em Skeleton. |
| **Erro** | ErrorState "Não deu para carregar a etapa." + "Tentar de novo". Etapa bloqueada aberta por URL: ErrorState Bit `thinking` "Esta etapa ainda está bloqueada" + "Ir para a etapa atual". |
| **Sucesso** | Etapa com estados; após concluir os 3 → tela de Resultado da etapa (uma vez). |
| Offline | Faixa offline; botão principal desabilitado com texto abaixo "Conecte-se para jogar." |

### Acessibilidade
Palavras com `lang="en"` no termo em inglês; emoji `alt` = PT; ProgressBar `aria-valuetext="1 de 3 jogos feitos"`; GameCard rótulo "Forca, próximo jogo".

### Dados
Consulta da etapa (1 requisição, RNF-03): campos no README §9.1 b, incluindo `games[{slug, done}]`.

---

## Tela: Resultado da etapa (e fila de celebrações)

**Objetivo:** celebrar a etapa concluída e mostrar o que mudou. **Ação principal:** "Próxima etapa". **Rota:** `/estudar/etapa/[etapaId]/resultado`
(modo foco, sem BottomNav).

### Fluxo
Aparece **uma vez**, depois do ResultPanel do 3º jogo ("Ver resultado da etapa"). As recompensas vêm acumuladas dos payloads de
`complete_game_session` das 3 partidas (o frontend guarda os payloads da etapa; o último traz `stage.completed_now = true`).

**Fila de celebrações — ordem fixa (do menor para o maior):**

| # | O quê | Onde aparece | Lottie | Bit | Gatilho no payload |
|---|---|---|---|---|---|
| 1 | XP da partida | ResultPanel de **cada** jogo | `xp-coin-fly.json` (moeda voa até o XPCounter) | `correct-answer` | `xp_gained` |
| 2 | Sequência estendida | ResultPanel de cada jogo (linha) | `streak-fire-loop.json` em `size.art-sm` (toca 1 ciclo e para) | — | `streak.extended_today` |
| 2b | Protetor usado | ResultPanel (linha info) | — (ícone `streak-freeze.svg`) | — | `streak.freeze_used` |
| 3 | Meta do dia batida | ResultPanel (linha + anel completo) | — | — | `daily_goal.reached_now` |
| 4 | **Etapa concluída** | **Esta tela** | `bit-confetti.json` `size.art-lg` | `trophy` | `stage.completed_now` |
| 5 | Conquista nova (uma por vez) | Dialog celebração após 4 (ou após o ResultPanel, se a conquista sair num jogo que não fecha etapa) | `bit-confetti.json` `size.art-md` | — (arte da conquista) | `achievements_new[]` |
| 6 | Subiu de nível | Dialog celebração, sempre o último | `level-up.json` `size.art-lg` | `excited` | `level.level_up` |

Regras da fila: um item por vez; nenhum avança sozinho (cada um tem "Continuar"); o aluno pode pular a fila inteira com "Pular celebrações"
(link ghost) a partir do 2º Dialog; itens vistos não reaparecem. Movimento reduzido: cada Lottie mostra o último quadro.

```mermaid
flowchart LR
  RP3[ResultPanel do 3º jogo] --> ER[Etapa concluída] --> C1{conquistas novas?}
  C1 -- sim --> DC[Dialog conquista × n] --> L{subiu de nível?}
  C1 -- não --> L
  L -- sim --> DL[Dialog Subiu de nível] --> FIM
  L -- não --> FIM[Próxima etapa / Voltar à trilha]
```

### Layout

```
┌──────────────────────────────────────┐
│                               [×]    │ IconButton close → trilha
│     (confete) (Bit trophy)           │ LottieEffect bit-confetti size.art-lg atrás
│                                      │ Bit size.art-lg sobre mascot-plate.bg no escuro
│ H1 Etapa 5 concluída!                │ typography.h1, centralizado
│ Nível 2 · 10 palavras novas          │ body fg.muted
│ ┌ Resumo ──────────────────────────┐ │ Card, grade 2×2 de StatCard
│ │ [xp] +58 XP      [🔥] 12 dias     │ │ XP: soma das 3 partidas (servidor)
│ │ [◎] Meta batida  [★] 2 perfeitas  │ │ meta: "7/10 min" se não batida
│ └───────────────────────────────────┘ │
│ ┌ Etapa 6 liberada ────────────────┐ │ Card highlight com StageNode available
│ └───────────────────────────────────┘ │
│ [ Próxima etapa ] primary full       │
│ [ Voltar para a trilha ] ghost       │
└──────────────────────────────────────┘
```
**Dialog de conquista:** arte `achievements/<código>-unlocked.svg` em `size.art-md` + confete atrás; título "Conquista desbloqueada!"; nome em PT
(`typography.h2`); critério (`typography.body`); botões "Continuar" (primary) e "Ver conquistas" (ghost → `/perfil/conquistas` ao fim da fila).
**Dialog de nível:** Lottie `level-up` `size.art-lg`; título "Você chegou ao Nível {N}!"; texto conforme o significado de nível em `gamificacao.md`
[a confirmar: dados — nível de jogador por XP ou nível da trilha]; botão "Continuar".
**≥ `lg`:** mesma composição em coluna central `size.dialog`.

### Componentes
ResultPanel (variante etapa), LottieEffect, MascotBubble (só o Bit), StatCard, XPCounter, StreakCounter, ProgressRing (mini), StageNode, Dialog
(variante celebração), AchievementBadge, Button.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 | Etapa {M} concluída! |
| Subtítulo | Nível {N} · 10 palavras novas |
| StatCards | "+{xp} XP" · "{n} dias seguidos" · "Meta batida" ou "{x}/{meta} min hoje" · "{k} partidas perfeitas" (se k > 0) |
| Teto diário atingido | InlineAlert info: "Você chegou ao limite de XP de hoje. Pode continuar jogando para praticar; o XP volta amanhã." |
| Card de desbloqueio | "Etapa {M+1} liberada" · fim de nível: "Nível {N+1} liberado!" |
| Botões | "Próxima etapa" · "Voltar para a trilha" · fila: "Continuar" · "Pular celebrações" |
| Dialog conquista | "Conquista desbloqueada!" · nome · critério (ver perfil-configuracoes.md › Conquistas) · "Continuar" · "Ver conquistas" |
| Dialog nível | "Você chegou ao Nível {N}!" · "Continue assim: cada etapa conta." · "Continuar" |

### Interação
- **Toque:** "Continuar" avança a fila; `×` fecha (equivale a "Voltar para a trilha", pulando a fila).
- **Teclado:** foco inicial no `h1` desta tela; nos Dialogs, no botão "Continuar"; Esc num Dialog de celebração = "Continuar".
- A soma de XP conta de 0 até o total em `duration.slow` (`easing.pixel`); movimento reduzido: número final direto.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Aberta sem etapa concluída (URL direta): redireciona para a etapa. |
| **Carregando** | Não há busca: usa os payloads já recebidos. Se o aluno recarregou a página: Skeleton do resumo + consulta da etapa para reconstruir (sem Lottie). |
| **Erro** | Payload da 3ª partida não chegou (envio pendente): esta tela não abre; o ResultPanel do jogo mostra o estado de envio (jogos/README.md §6). |
| **Sucesso** | Tela + fila de celebrações. |

### Acessibilidade
- Ao abrir: foco no `h1`; região polite anuncia "Etapa 5 concluída. Você ganhou 58 XP. Sequência de 12 dias."
- Dialogs com `aria-labelledby` no título; Lottie `aria-hidden`; nenhuma celebração depende de animação para ser entendida.

### Dados
Payloads de `complete_game_session` (README §9.1 c). Próxima etapa: `stage.next_stage_id`.

---

## Tela: Revisão espaçada

**Objetivo:** revisar as palavras vencidas da caixa Leitner. **Ação principal:** "Revisar agora". **Rotas:** `/revisao` (intro), `/revisao/jogar` (sessão).

### Fluxo

```mermaid
flowchart TD
  A[/revisao/] --> B{revisões vencidas}
  B -- 0 --> V[Vazio positivo]
  B -- ">= 1" --> C[Escolher jogo: Quiz relâmpago ou Ligar pares]
  C --> S[Sessão até 10 palavras — modo foco]
  S --> R[ResultPanel de revisão]
  R -- "ainda há vencidas" --> C
  R -- "acabou" --> V2[Vazio positivo: em dia]
```
- Sessão: até 10 palavras de `due_reviews(10)`. **Ligar pares** só aparece com ≥ 4 palavras vencidas (precisa de pares suficientes); com 1–3,
  só Quiz relâmpago.
- Palavras erradas voltam para a caixa 1 e acertadas sobem uma caixa (regra no servidor).

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Revisão                         │ sub-rota de Estudar
├──────────────────────────────────────┤
│ (Bit thinking size.art-md)           │
│ H2 12 palavras para revisar          │ (h1 é "Revisão")
│ Revisar na hora certa ajuda a não    │
│ esquecer.                            │
│ Escolha o jogo:                      │ RadioGroup em cards
│ (•) [game-quick-quiz] Quiz relâmpago │
│ ( ) [game-match-pairs] Ligar pares   │
│ [ Revisar agora (10 palavras) ]      │ primary full
│ Próximas revisões: amanhã (5)        │ caption fg.muted
└──────────────────────────────────────┘
```

### Componentes
AppHeader, MascotBubble, RadioGroup (cards com ícone de jogo), Button, EmptyState, Skeleton, ErrorState, ResultPanel (variante revisão).

### Microcopy

| Elemento | Texto |
|---|---|
| H1 | Revisão |
| H2 / apoio | "{n} palavras para revisar" / "Revisar na hora certa ajuda a não esquecer." |
| Escolha | "Escolha o jogo:" · "Quiz relâmpago" · "Ligar pares" · desabilitado: "Ligar pares precisa de pelo menos 4 palavras." |
| Botão | "Revisar agora ({k} palavras)" |
| Próximas | "Próximas revisões: amanhã ({n})" / "em {d} dias ({n})" |
| ResultPanel revisão | título "Revisão feita!" · "{c} de {k} certas" · "As que você errou voltam amanhã." · "+{xp} XP" (do servidor) · botões "Revisar mais {n}" / "Voltar para Estudar" |
| Vazio positivo | Bit `happy`: "Você está em dia!" · "Nenhuma palavra para revisar agora. Que tal avançar na trilha?" · botão "Continuar a trilha" |
| Vazio (nunca estudou) | Bit `thinking`: "Ainda não há o que revisar" · "As palavras que você aprende nas etapas aparecem aqui na hora certa." · botão "Começar a primeira etapa" |

### Interação
Toque/teclado padrão de RadioGroup e Button. A escolha do jogo fica lembrada (por aparelho). A sessão segue o motor comum (jogos/README.md),
com as regras do jogo escolhido aplicadas às palavras da revisão.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Vazio positivo (tabela) ou "nunca estudou". |
| **Carregando** | Skeleton do Bit + título + 2 opções. |
| **Erro** | ErrorState "Não deu para carregar suas revisões." + "Tentar de novo". |
| **Sucesso** | ResultPanel de revisão; volta para a intro com a contagem atualizada. |

### Acessibilidade
Contagem no `h2`; opção desabilitada com motivo em texto ligado por `aria-describedby`.

### Dados
`due_reviews(limit)` (contagem total + próximas datas), sessão via `start_game_session(stage_id = null, game_type)` e `complete_game_session` com
`word_results` [a confirmar: dados — como a revisão se identifica sem etapa].

---

## Card do Tutor em Estudar
Decisão de navegação (navegacao.md §3.2): card "Tutor de IA · Em breve" entre Revisão e a trilha. Especificação completa da tela em tutor.md.
