# Ranking e turmas (RF-10, RF-11)

Regras do PLANO: abas Pessoas/Turmas; períodos Semana/Mês/Temporada (semana fecha segunda 00:00 de Brasília; temporada trimestral, datas em
`settings`); Turmas com Soma de XP ou Média por aluno; pódio com emblemas; destaque "você"/"sua turma"; **uma turma por aluno**, entrada por
código `XXXX-9X9`; só o admin move ou remove alunos de turma (não há "sair da turma" para o aluno no MVP).

---

## Tela: Ranking

**Objetivo:** ver a posição própria e da turma no período. **Ação principal:** trocar filtros; secundária: "Chat da turma".
**Rota:** `/ranking?aba=pessoas|turmas&periodo=semana|mes|temporada&modo=soma|media` (filtros na URL para compartilhar e voltar).

### Fluxo

```mermaid
flowchart TD
  A[/ranking/] --> P{aba}
  P -- Pessoas --> PP[get_ranking people, período, sum]
  P -- Turmas --> PT[get_ranking classes, período, modo]
  PP --> L1[toca numa pessoa → /u/:id]
  PT --> ST{tem turma?}
  ST -- sim --> CH[Chat da turma → /chat/turma]
  ST -- não --> JT[Entrar numa turma → /turma/entrar]
```

### Layout

```
┌──────────────────────────────────────┐
│ [B]                       [🔥12] [💬3]│ AppHeader
├──────────────────────────────────────┤
│ H1 Ranking                           │
│ [👤 Pessoas | 👥 Turmas]             │ SegmentedControl (glifos user/users)
│ [Semana | Mês | Temporada]           │ SegmentedControl
│ Fecha em 2 dias · segunda, 00:00     │ caption fg.muted (período)
│ [Soma de XP da turma | Média por aluno] só na aba Turmas (SegmentedControl)
│                                      │
│      [emb]                           │ Podium: 2º | 1º | 3º
│ [emb] ▇▇ [emb]                       │ Emblem (turmas) / Avatar (pessoas)
│ ▇▇2▇ ▇1▇ ▇3▇                         │ podium.silver/gold/bronze + medal-*
│ nome   nome  nome                    │ nome typography.body-sm, XP number-sm
│ 8.420  12.380 7.950                  │
│ ┌──────────────────────────────────┐ │ lista: RankingRow a partir do 4º
│ │ 4  [emb] Turma Planeta  6.100 XP │ │ (posições 1–3 ficam só no pódio)
│ │ 5  …                             │ │
│ │ …                                │ │
│ └──────────────────────────────────┘ │
│ ┌ você ────────────────────────────┐ │ RankingRow "pinned" fixa acima da BottomNav
│ │ 37 [av] Igor  (você)    420 XP   │ │ quando a própria linha está fora da tela
│ └──────────────────────────────────┘ │
│ Bit + balão (só quando sua turma/você está no top 3) │ MascotBubble trophy
├──────────────────────────────────────┤
│ BottomNav (Ranking ativo)            │
└──────────────────────────────────────┘
```
- Aba Turmas com turma do aluno: abaixo dos filtros, Card `highlight` "Sua turma: {nome} · {p}º · {xp} XP" + botão "Chat da turma".
- Lista: até 50 linhas por página com "Ver mais" (Button ghost) no fim; a linha própria fica destacada (Card `highlight` + Badge "você"/"sua turma").
- Média por aluno: XP exibido como "{x} XP/aluno"; abaixo do nome "{n} alunos".
- **≥ `lg`:** 2 colunas: esquerda (2/3) filtros + pódio + lista; direita (1/3) Card "Sua posição" (você e sua turma, com XP e distância para o próximo
  "Faltam 120 XP para o 36º") + atalho do chat da turma.

### Componentes
AppHeader, SegmentedControl ×3, Podium, RankingRow (default, me, pinned), Avatar, Emblem, Badge (`brand`), Card (highlight), Button (secondary, ghost),
MascotBubble, Skeleton, EmptyState, ErrorState.

### Microcopy

| Elemento | Texto |
|---|---|
| `<title>` / H1 | Ranking · BitEnglish / Ranking |
| Abas | "Pessoas" · "Turmas" |
| Períodos | "Semana" · "Mês" · "Temporada" |
| Modo (Turmas) | "Soma de XP da turma" · "Média por aluno" |
| Período — semana | "Fecha em {d} dias · segunda, 00:00" / último dia: "Fecha hoje à meia-noite" |
| Período — mês | "Fecha em {d} dias · {último dia}/{mês}" |
| Período — temporada | "Temporada: {início} a {fim}" |
| Linha própria | Badge "você" / "sua turma" |
| Sua turma (card) | "Sua turma: {nome}" · "{p}º lugar · {xp} XP" · botão "Chat da turma" |
| Fixa (fora da tela) | "{p} · {nome} (você) · {xp} XP" |
| Distância (desktop) | "Faltam {x} XP para o {p−1}º" / no topo: "Você está em 1º!" |
| Bit (top 3) | pessoas: "Você está no pódio! Segura essa posição." · turmas: "Sua turma está no pódio! Continuem estudando." |
| Empate | posição repetida ("2º" e "2º") + `aria-label` "empatado em 2º" |
| Ver mais | "Ver mais" |

### Interação
- **Toque:** trocar qualquer SegmentedControl recarrega a lista (mantém a rolagem no topo da lista) e atualiza a URL. Linha de pessoa → perfil
  público; linha própria → `/perfil`. Linhas de turma não são links.
- **Teclado:** setas dentro de cada SegmentedControl; Tab entre controles e linhas; Enter abre perfil.
- Pódio: a pessoa/turma em 1º recebe `bit-confetti.json` `size.art-sm` uma vez por período visto (movimento reduzido: nada).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio — sem dados no período** | EmptyState Bit `thinking`: "Ninguém pontuou ainda {nesta semana/neste mês/nesta temporada}" · "Jogue uma partida e apareça no topo." · botão "Jogar agora" (→ etapa atual). Pódio não aparece. |
| **Vazio — aba Turmas sem turma** | Lista de turmas aparece normalmente; no lugar do card "Sua turma": Card "Você ainda não tem turma" · "Tem um código? Entre numa turma para disputar junto." · botão "Entrar numa turma". |
| **Vazio — nenhuma turma existe** | EmptyState "Ainda não há turmas" · "Quando o admin criar turmas, elas aparecem aqui." (sem botão). |
| Menos de 3 no período | Pódio com os lugares que existem; lugares vazios em `color.bg.surface-sunken` com "—". |
| **Carregando** | Skeleton do pódio (3 blocos) + 6 linhas. Troca de filtro: só a lista vira Skeleton (filtros continuam interativos). |
| **Erro** | ErrorState no lugar do pódio/lista: "Não deu para carregar o ranking." + "Tentar de novo". |
| **Sucesso** | Pódio + lista + linha própria destacada/fixada. |
| Empate | Mesma posição exibida; desempate de ordem definido pelo servidor [a confirmar: dados — sugestão: quem chegou primeiro ao XP]. |
| Aluno com 0 XP no período | Não aparece na lista; a linha fixa mostra "Sem pontos neste período" no lugar da posição. |

### Acessibilidade
- Pódio é `ol` (ordem 1, 2, 3 no DOM; reordenação visual por CSS). Lista continua a `ol` com `start="4"`.
- Cada RankingRow: "4º lugar, Turma Planeta, 6.100 XP"; linha própria acrescenta "você".
- Mudança de filtro anuncia (polite) "Ranking de turmas, semana, soma de XP. Sua turma está em 2º."

### Dados
`get_ranking(scope, period, mode)` → linhas, `period {starts_at, ends_at}`, `my_row`. Turma do aluno via `get_home_summary` ou junto do ranking.

---

## Tela: Entrar numa turma

**Objetivo:** entrar numa turma com o código. **Ação principal:** "Entrar na turma". **Rota:** `/turma/entrar?codigo=` (também usada no onboarding e
pelo deep link `/t/:codigo`).

### Fluxo

```mermaid
flowchart TD
  A[Digita ou cola o código] --> V{formato válido?}
  V -- não --> E0[erro local de formato]
  V -- sim --> J[join_class_by_code]
  J -->|ok| OK[Card de sucesso → Ver ranking da turma / Chat da turma]
  J -->|class_code_invalid| E1[Código não encontrado]
  J -->|class_already_member| E2[Já está em outra turma: só o admin muda]
  J -->|class_code_rate_limited| E3[Muitas tentativas: espera 1 hora]
  J -->|class_full reservado| E4[Turma cheia]
  J -->|rede| E5[Sem conexão]
```

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Entrar numa turma               │
├──────────────────────────────────────┤
│ (Bit thinking size.art-md)           │
│ Digite o código que você recebeu.    │
│ Código da turma                      │ ClassCodeField
│ [ RAIO-7K2              ]            │ typography.number, máscara ____-___
│ Exemplo: RAIO-7K2                    │ ajuda
│ [ Entrar na turma ] primary full     │
│ ─────────────────────────            │
│ Uma turma por aluno. Para trocar     │ caption fg.muted, glifo info
│ depois, só o admin pode mudar você.  │
└──────────────────────────────────────┘
Sucesso (substitui o formulário):
│ (confete) [Emblem size.art-sm]       │ bit-confetti size.art-md
│ Você entrou na Turma Relâmpago!      │ h2
│ 18 alunos                            │
│ [ Ver ranking da turma ] primary     │
│ [ Chat da turma ] secondary          │
```

### Componentes
AppHeader, MascotBubble, ClassCodeField, Button, InlineAlert, Emblem, LottieEffect, Card.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 | Entrar numa turma |
| Apoio | Digite o código que você recebeu. |
| Campo / ajuda | "Código da turma" / "Exemplo: RAIO-7K2" |
| Botão | "Entrar na turma" (loading "Entrando…") |
| Nota | "Uma turma por aluno. Para trocar depois, só o admin pode mudar você de turma." |
| Formato | "O código tem 4 letras, um hífen e 3 caracteres, como RAIO-7K2." |
| `class_code_invalid` | "Não encontramos uma turma com esse código. Confira as letras e os números." |
| `class_already_member` | "Você já está na {turma}. Cada aluno fica em uma turma; só o admin pode mudar você de turma." + link "Ver minha turma" |
| `class_code_rate_limited` | "Muitas tentativas. Tente de novo daqui a uma hora." |
| `class_full` | "Essa turma está cheia. Fale com quem passou o código." |
| Rede | "Sem conexão com a internet. Verifique sua rede e tente de novo." |
| Sucesso | "Você entrou na {turma}!" · "{n} alunos" · "Ver ranking da turma" · "Chat da turma" |

### Interação
Colar normaliza o código (maiúsculas, hífen); Enter envia; após erro o campo mantém o valor e recebe foco com o texto selecionado.
Com `?codigo=` válido o campo vem preenchido e o foco vai ao botão (o aluno confirma; nada entra sozinho).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Campo vazio, botão habilitado (validação explica). |
| **Carregando** | Botão "Entrando…". |
| **Erro** | Mensagens da tabela abaixo do campo (`role="alert"`); limite: botão desabilitado até a próxima hora com o texto do erro. |
| **Sucesso** | Card de sucesso com confete. |
| Já tem turma (abriu a tela) | Em vez do formulário: Card "Você está na {turma}" + "Para trocar de turma, só o admin pode mudar você." + botão "Ver minha turma". |

### Acessibilidade
ClassCodeField com rótulo e ajuda; resultado do envio anunciado; foco no `h2` de sucesso.

### Dados
`join_class_by_code(code)` com os códigos de erro do README §9.1 d.

---

## Tela: Minha turma

**Objetivo:** ver a própria turma (emblema, membros, XP da semana) e ir ao chat. **Rota:** `/turma` (sem turma → `/turma/entrar`).

### Fluxo
Entradas: card da turma no Início (toque no nome), Ranking › card "Sua turma", Perfil (emblema). Saídas: "Chat da turma", "Ver ranking", perfil de um
colega (`/u/:id`).

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Minha turma                     │
├──────────────────────────────────────┤
│ [Emblem size.art-sm] Turma Relâmpago │ h2
│ 18 alunos                            │
│ ┌stat┐ ┌stat┐ ┌stat┐                │ StatCard ×3: posição semana, XP semana, média
│ │ 2º │ │8.420│ │468 │                │
│ └────┘ └────┘ └────┘                │
│ [ Chat da turma ] primary            │
│ [ Ver ranking ] secondary            │
│ H2 Colegas (semana)                  │ lista RankingRow (posição interna da turma)
│ 1 [av] Ana Clara        1.240 XP     │
│ 2 [av] Igor (você)        980 XP     │
│ …                                    │
│ Só o admin pode mudar você de turma. │ caption
└──────────────────────────────────────┘
```
≥ `lg`: estatísticas e botões à esquerda, lista à direita.

### Componentes
AppHeader, Emblem, StatCard, Button, RankingRow, Avatar, Badge, Skeleton, ErrorState.

### Microcopy
H1 "Minha turma" · "{n} alunos" · StatCards "{p}º na semana", "{xp} XP na semana", "{m} XP por aluno" · "Chat da turma" · "Ver ranking" · H2 "Colegas
nesta semana" · nota "Só o admin pode mudar você de turma." · vazio da lista: "Ninguém pontuou nesta semana ainda."

### Interação
Linhas de colegas → `/u/:id` (a própria → `/perfil`). Teclado padrão.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem turma → redireciona para `/turma/entrar`. Turma sem XP na semana: lista com todos os membros e "0 XP" + texto de vazio. |
| **Carregando** | Skeleton de cabeçalho, 3 StatCards e 6 linhas. |
| **Erro** | ErrorState + "Tentar de novo". |
| **Sucesso** | Dados exibidos. |
| Removido da turma pelo admin | Ao abrir: InlineAlert info "Você não está mais na {turma}." + botão "Entrar numa turma". |

### Acessibilidade
Lista `ol` de colegas; "você" no rótulo da linha própria.

### Dados
Turma do aluno + membros com XP da semana (`get_ranking` com escopo da turma ou consulta própria [a confirmar: dados]).
