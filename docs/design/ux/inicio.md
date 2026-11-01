# Início (RF-04)

---

## Tela: Início

**Objetivo:** mostrar em 3 segundos o que fazer hoje e levar à próxima etapa. **Ação principal:** "Continuar" (StageCard).
**Rota:** `/inicio`. Aba "Início" da BottomNav.

### Fluxo

```mermaid
flowchart TD
  I[/inicio/] --> C[Continuar → etapa atual /estudar/etapa/:id]
  I --> M[Meta do dia → /perfil/configuracoes#meta]
  I --> R{revisões pendentes > 0}
  R -- sim --> RV[/revisao/]
  R -- não --> RV0[card mostra vazio positivo, sem ação]
  I --> T{tem turma}
  T -- sim --> TR[/ranking?aba=turmas/] 
  T -- sim --> CT[Chat da turma → /chat/turma]
  T -- não --> JT[Entrar numa turma → /turma/entrar]
  I --> CH[Atalho Chat → /chat]
  I --> PP{push oferecido e não decidido}
  PP -- sim --> PUSH[card PushPrompt — pwa.md]
```

### Layout

**Mobile**

```
┌──────────────────────────────────────┐
│ [B]                       [🔥12] [💬3]│ AppHeader: symbol, StreakCounter, IconButton Chat + Badge badge.new
├──────────────────────────────────────┤
│ H1 "Olá, Igor"  typography.h1        │ saudação (h1 da página)
│ subtítulo body fg.muted              │ "Bora manter a sequência?" (varia por estado)
│ [InlineAlert sequência em risco]     │ só no estado "em risco"
│ ┌ StageCard ───────────────────────┐ │ Card, h2 "Continuar: Nível 2 · Etapa 5"
│ │ Continuar: Nível 2 · Etapa 5 (Bit)│ │ Bit happy size.art-sm (decorativo)
│ │ ▓▓▓▓▓▓░░░░░░  1 de 3 jogos        │ │ ProgressBar segmented (3) + texto
│ │ [ Continuar  > ] primary full     │ │
│ └───────────────────────────────────┘ │ space.stack-md
│ ┌ Meta do dia ───┐ ┌ Revisões ──────┐ │ 2 Cards lado a lado (≥ 360 cabe: cada
│ │ (anel 7/10 min)│ │ [features/review]│ │ coluna = (360 − 2·gutter − space.3)/2)
│ │ Mais um pouco  │ │ 3 revisões      │ │ Card interativo cada
│ │ e você chega!  │ │ pendentes   >   │ │ ProgressRing size.art-md
│ └────────────────┘ └────────────────┘ │
│ ┌ Turma ────────────────────────────┐ │ Card interativo → ranking turmas
│ │ [Emblem] Turma Relâmpago        > │ │ h2 nome da turma
│ │ 2º lugar na semana · 8.420 XP     │ │ typography.body-sm; XP typography.number-sm
│ │ [ Chat da turma ] secondary sm    │ │ botão próprio (z.raised sobre o card)
│ └───────────────────────────────────┘ │
│ ┌ Chat ─────────────────────────────┐ │ Card compacto (atalho RF-04)
│ │ [features/chat] 3 novas na turma >│ │ ListItem dentro de Card
│ └───────────────────────────────────┘ │
│ [PushPrompt card — só quando elegível]│
├──────────────────────────────────────┤
│ BottomNav (Início ativo)             │
└──────────────────────────────────────┘
```
- Ordem fixa: saudação → (alerta de risco) → Continuar → Meta + Revisões → Turma → Chat → (PushPrompt).
- **≥ `lg`:** 2 colunas: esquerda (2/3) saudação + StageCard + Meta/Revisões; direita (1/3) Turma + Chat + PushPrompt. Trilho lateral no lugar da BottomNav.
- `sm`–`md`: mesma pilha do mobile centralizada em `size.container-app`.

### Componentes
AppHeader, StreakCounter, IconButton + Badge (`badge.new`), StageCard, ProgressBar (segmented), ProgressRing, Card (interactive, highlight), Emblem,
Button (primary, secondary sm), ListItem, InlineAlert (warning), PushPrompt (variante card), MascotBubble (vazio), Skeleton, ErrorState, Toast.

### Microcopy

| Elemento | Texto |
|---|---|
| `<title>` | Início · BitEnglish |
| H1 | Olá, {nome} (nome truncado com reticências em 1 linha) |
| Subtítulo (padrão) | Bora manter a sequência? |
| Subtítulo (já jogou hoje, meta não batida) | Bom ritmo! Falta pouco para a meta. |
| Subtítulo (meta batida) | Meta de hoje batida. Mandou bem! |
| Subtítulo (sequência 0) | Comece uma sequência hoje. |
| StageCard | "Continuar: Nível {N} · Etapa {M}" · progresso "{x} de 3 jogos" · botão "Continuar" |
| StageCard nível concluído | "Nível {N} concluído! Próximo: Nível {N+1} · Etapa 1" · botão "Começar" |
| StageCard trilha toda concluída | "Você concluiu a trilha!" · "Pratique no hub Jogos e faça suas revisões." · botão "Ir para Jogos" |
| Meta (andamento) | h2 "Meta do dia" · anel "{x}/{meta} min" · "Mais um pouco e você chega!" |
| Meta (0 min) | "Jogue uma partida para começar." |
| Meta (batida) | anel completo + glifo check · "Meta batida!" |
| Revisões (com itens) | h2 "{n} revisões pendentes" (singular: "1 revisão pendente") · "Reforce o que você já aprendeu." |
| Revisões (zero) | h2 "Nenhuma revisão hoje" · "Você está em dia. Volte amanhã." |
| Turma | h2 "{turma}" · "{p}º lugar na semana · {xp} XP" · botão "Chat da turma" |
| Turma (sem XP na semana) | "Ninguém pontuou ainda nesta semana. Seja o primeiro!" |
| Sem turma | h2 "Estude com uma turma" · "Tem um código? Entre e dispute o ranking da semana." · botão "Entrar numa turma" |
| Chat | "{n} novas na {sala}" · sem novas: "Pratique inglês conversando com outros alunos" |
| Sequência em risco | InlineAlert warning (glifo `warning`): "Sua sequência de {n} dias termina à meia-noite. Uma partida já garante o dia." · ação "Jogar agora" |
| Em risco com protetor | "Você tem {k} protetor(es) de sequência. Se não jogar hoje, um deles será usado." (InlineAlert info, ícone `icons/gamification/streak-freeze.svg`) |
| Protetor usado ontem | Toast ao abrir: "Um protetor salvou sua sequência ontem." |

### Interação
- **Toque:** cada card interativo é um alvo único; "Chat da turma" e "Continuar" são botões próprios. Pull-to-refresh nativo não é implementado;
  dados revalidam ao voltar para a aba.
- **Teclado:** Tab: header (logo, streak, chat) → h1 → alerta → Continuar → Meta → Revisões → Turma → Chat da turma → Chat → BottomNav.
- "Jogar agora" (alerta) = mesmo destino do "Continuar".
- Quando a meta é batida nesta visita (voltando de um jogo), o anel completa com `duration.slow` e o card recebe `bit-confetti.json` em `size.art-sm`
  uma vez (movimento reduzido: estado final direto).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio / primeiro acesso** | StageCard "Comece pelo Nível 1 · Etapa 1" + MascotBubble (`happy`): "Bem-vindo, {nome}! Sua primeira etapa leva uns 5 minutos." · botão "Começar"; Meta 0; Revisões zero com texto "Suas revisões aparecem depois das primeiras etapas."; Turma ou convite; sequência 0. |
| **Carregando** | Skeleton com a forma: linha do h1, StageCard, 2 cards quadrados, card da turma. Header já mostra logo; StreakCounter e Chat em Skeleton pequeno. |
| **Erro** | Falha total de `get_home_summary`: ErrorState no lugar dos cards ("Não deu para carregar seu resumo." + "Tentar de novo"); BottomNav funciona. Falha parcial (ex.: ranking da turma): InlineAlert dentro do card da turma com "Tentar de novo". |
| **Sucesso** | Cards preenchidos. Meta batida: estado da tabela + subtítulo de meta batida. |
| Sequência em risco | Sequência > 0, não jogou hoje e hora local ≥ 18:00 (fuso `America/Sao_Paulo`): InlineAlert warning no topo. |
| Sem turma | Card "Estude com uma turma" (Card `static` com Button secondary). |
| Offline | Faixa offline global; dados da última visita **não** ficam em cache (sem conteúdo offline — ADR-005): mostra ErrorState com glifo `wifi-off`. |

### Acessibilidade
- `h1` = saudação; cada card tem `h2`. Meta: ProgressRing com rótulo "Meta do dia: 7 de 10 minutos".
- StreakCounter no header: "Sequência de 12 dias. Você ainda não jogou hoje."
- Alerta de risco aparece no carregamento (sem `role="alert"`, para não interromper); quando surge com a tela aberta (virou 18:00), não é anunciado.
- Confete do card de meta é decorativo (`aria-hidden`).

### Dados
`get_home_summary()` (campos no README §9.1 b). Revalidar ao voltar de um jogo (o payload de `complete_game_session` atualiza o cache local da meta,
sequência e etapa sem nova chamada, se o frontend preferir).
