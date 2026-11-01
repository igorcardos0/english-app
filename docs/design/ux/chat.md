# Chat entre alunos (RF-12, RNF-04, ADR-006)

Salas: **Geral** (todo aluno autenticado não banido), **Minha turma** (membros da turma), **Privadas** (DM entre 2 pessoas). Mensagens de texto
puro, ≤ 500 caracteres, limite 20/min e 300/dia por aluno, filtro de palavrões PT/EN, links **não clicáveis**, aviso fixo "English only",
denunciar mensagem/pessoa, bloquear pessoa (bloqueado não envia DM), remoção pela moderação, suspensão/banimento. Retenção 180 dias.
Códigos de erro do banco → mensagens: README §9.1 d.

Decisão de navegação (navegacao.md §3.1): IconButton no AppHeader com não lidas + atalho no Início + "Chat da turma" + "Enviar mensagem" no perfil
público; ≥ `lg` vira item do trilho lateral.

---

## Tela: Lista de salas

**Objetivo:** escolher onde conversar. **Rota:** `/chat`.

### Fluxo

```mermaid
flowchart TD
  L[/chat/] --> G[Geral → /chat/geral]
  L --> T{tem turma?}
  T -- sim --> TT[Minha turma → /chat/turma]
  T -- não --> TJ[item desativado → Entrar numa turma]
  L --> D[Privada → /chat/dm/:id]
  L --> N[Nova mensagem privada ⇢ Sheet de busca]
  L --> AI[Tutor de IA · Em breve → /tutor]
```

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Chat                            │ sub-rota (voltar → aba de origem)
├──────────────────────────────────────┤
│ SALAS                                │ h2 typography.label fg.muted
│ [#] Geral                  14:32  [3]│ ChatRoomItem: glifo hash, prévia 1 linha,
│     Ana: Hi everyone! How…           │ hora, Badge badge.new
│ [emb] Turma Relâmpago      ontem     │ ChatRoomItem com Emblem
│     Bruno: See you tomorrow          │
│ PRIVADAS                [+ Nova]     │ h2 + Button ghost sm (glifo plus)
│ [av] Carla Souza           10:05  [1]│ ChatRoomItem com Avatar
│     You: Thanks!                     │
│ [av] usuário removido      12/10     │ autor excluído: avatar-removed
│ OUTROS                               │
│ [ai] Tutor de IA  [Em breve]       > │ ChatRoomItem coming-soon → /tutor
└──────────────────────────────────────┘
```
- A lista **mantém** a BottomNav (é ponto de navegação); ela some só dentro de uma sala no mobile.
- Ordem: Geral, Minha turma (fixas), Privadas por última atividade, Tutor por último.
- **≥ `lg`:** 2 colunas — lista (coluna estreita, 1/3) + sala aberta (2/3); sem sala aberta: EmptyState "Escolha uma conversa".

### Componentes
AppHeader, ChatRoomItem (default, disabled, coming-soon), Avatar, Emblem, Badge (`new`), ComingSoonBadge, Button ghost, Sheet, TextField `search`,
Skeleton, EmptyState, ErrorState.

### Microcopy

| Elemento | Texto |
|---|---|
| `<title>` / H1 | Chat · BitEnglish / Chat |
| Grupos | "Salas" · "Privadas" · "Outros" |
| Geral | "Geral" · prévia "{nome}: {texto}" / "Você: {texto}" |
| Turma (sem turma) | "Minha turma" · "Entre numa turma para conversar com ela." (link "Entrar numa turma") |
| Nova DM | botão "Nova" · Sheet: título "Nova mensagem privada", busca "Buscar pelo nome", dica "Você também pode abrir o perfil de alguém no ranking e tocar em Enviar mensagem." |
| Privadas vazio | "Nenhuma conversa privada ainda." |
| Tutor | "Tutor de IA" + "Em breve" |
| Prévia removida | "Mensagem removida" |

### Interação
- **Toque:** item abre a sala. "Nova" abre Sheet com busca por nome (mín. 2 letras, resultados com Avatar; pessoas bloqueadas por você aparecem com
  "Bloqueado" e não abrem DM; quem bloqueou você aparece normalmente e a recusa só vem no envio, para não revelar o bloqueio).
- **Teclado:** setas ↑/↓ na lista (roving tabindex), Enter abre; Tab sai da lista.
- Não lidas atualizam em tempo real (Realtime) e somem ao abrir a sala.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sempre existe a Geral; "Privadas" vazio mostra a frase da tabela. |
| **Carregando** | Skeleton de 4 ChatRoomItem. |
| **Erro** | ErrorState "Não deu para carregar suas conversas." + "Tentar de novo". |
| **Sucesso** | Lista com não lidas. |
| Banido | Rota redireciona para `/conta-bloqueada`. |
| Suspenso | Lista normal + InlineAlert warning no topo "Seu chat está suspenso até {data}, {hora}. Você pode ler, mas não pode enviar mensagens." |

### Acessibilidade
A lista é `ul` dentro de `main` (não é `nav`) com `h1` "Chat" e `h2` por grupo. Rótulo do item: "Geral, 3 mensagens não lidas, última de Ana às 14:32".

### Dados
`chat_rooms` do aluno com `unread_count`, `last_message` (autor, texto truncado, hora); busca de perfis por nome (só `display_name` e `avatar_key`).

---

## Tela: Sala de chat (Geral, Minha turma e Privada)

**Objetivo:** ler e enviar mensagens em inglês. **Rotas:** `/chat/geral`, `/chat/turma`, `/chat/dm/[conversaId]`. Modo foco no mobile (sem BottomNav).

### Fluxo

```mermaid
flowchart TD
  O[Abre a sala] --> C[carrega últimas 50 + assina Realtime]
  C --> R[lê; rola para cima → carregar mais antigas]
  C --> W[digita ≤ 500] --> S[Enviar]
  S -->|ok| OK[bolha own sent]
  S -->|chat_filtered| F[texto volta ao composer + alerta]
  S -->|chat_rate_minute / chat_rate_day| RL[alerta + composer bloqueado com tempo]
  S -->|chat_suspended| SU[composer desativado com motivo e prazo]
  S -->|chat_banned| BA[/conta-bloqueada/]
  S -->|chat_blocked DM| BL[alerta: não é possível enviar]
  S -->|rede| FA[bolha failed: tocar para reenviar]
  C -->|conexão caiu| RC[faixa Reconectando… → busca o que perdeu]
  R --> M[menu da mensagem: copiar, ver perfil, denunciar, bloquear]
```

### Layout

```
┌──────────────────────────────────────┐
│ [←] Turma Relâmpago            [⋮]   │ header da sala: título h1 typography.title;
│     18 alunos                        │ DM: Avatar sm + nome; ⋮ = Menu (DM: Ver perfil,
├──────────────────────────────────────┤ Bloquear, Denunciar pessoa)
│ ⓘ English only. Practice your        │ EnglishOnlyNotice fixo (color.bg.info-subtle),
│   English and be kind.     [Rules]   │ lang=en; "Rules" abre Sheet com regras em PT
├──────────────────────────────────────┤
│ [Faixa: Reconectando…] (quando houver)│ InlineAlert warning, glifo wifi-off
│        [ Carregar mais antigas ]     │ Button ghost (também automático ao rolar ao topo)
│ ──────── Hoje ────────               │ separador de dia, typography.caption
│ [av] Ana Clara  14:30                │ ChatBubble other: Avatar + nome na 1ª do grupo
│ ┌──────────────────────┐             │
│ │ Hi! Did you finish   │             │
│ │ stage 5?             │             │
│ └──────────────────────┘             │
│             ┌──────────────────────┐ │ ChatBubble own, à direita
│             │ Yes! The crossword   │ │
│             │ was hard. 14:31 ✓    │ │
│             └──────────────────────┘ │
│ ┆ Mensagem removida pela moderação ┆ │ ChatBubble removed (glifo shield)
│ [av-removed] usuário removido 14:33  │ ChatBubble author-removed
│             ┌ ⚠ Não enviada. ──────┐ │ ChatBubble failed (border.danger)
│             │ Toque para tentar de │ │
│             │ novo.                │ │
│             └──────────────────────┘ │
│ ──── 3 novas mensagens ↓ ────        │ marcador de não lidas / botão flutuante
├──────────────────────────────────────┤
│ ┌──────────────────────────┐ [➤]    │ ChatComposer: TextField multiline 1–5 linhas,
│ │ Write in English…        │         │ IconButton send (button.primary.*)
│ └──────────────────────────┘ 432/500 │ contador aparece a partir de 400
└──────────────────────────────────────┘ ← safe-area-inset-bottom; sobe com o teclado
```
- Bolhas: largura máx. 80 % da coluna; agrupamento por autor em sequência (< 5 min); hora em `typography.caption`.
- Quando chegam mensagens e o aluno está lendo acima: não rola sozinho; aparece o botão flutuante "{n} novas ↓" (`button.secondary.*`, `z.raised`).
- **≥ `lg`:** sala na coluna direita do layout de 2 colunas; header da sala dentro da coluna; BottomNav já não existe (trilho).

### Componentes
ChatBubble (own, other, system, removed, author-removed; sending/failed/sent), ChatComposer, EnglishOnlyNotice, InlineAlert, Button (ghost, secondary),
IconButton (send, more-vertical), Menu, Sheet (regras, denúncia), ConfirmDialog (bloquear), Avatar, Badge, Skeleton, EmptyState, ErrorState, Toast.

### Microcopy

| Elemento | Texto |
|---|---|
| Títulos | "Geral" · "{nome da turma}" (subtítulo "{n} alunos") · DM: "{nome}" |
| EnglishOnlyNotice (`lang="en"`) | "English only. Practice your English and be kind." · link "Rules" |
| Sheet de regras (PT) | Título "Regras do chat" · "Escreva em inglês, mesmo que com erros: é para praticar." · "Respeito sempre. Ofensas, assédio e spam levam a suspensão ou banimento." · "Não compartilhe dados pessoais (telefone, endereço, senhas)." · "Links não abrem aqui. Desconfie de quem pede para você sair do app." · "Viu algo errado? Toque na mensagem e escolha Denunciar." · botão "Entendi" |
| Placeholder do composer (`lang="en"`) | "Write in English…" |
| Rótulo do composer (oculto) | "Mensagem" |
| Botão enviar | `aria-label` "Enviar mensagem" |
| Contador | "{n}/500" (a partir de 400; acima de 500 em `color.fg.danger` + "Passou {k} caracteres") |
| Enviando | hora trocada por "Enviando…" |
| Falha de rede | "Não enviada. Toque para tentar de novo." |
| `chat_filtered` | InlineAlert danger acima do composer: "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo." |
| `chat_rate_minute` | "Você enviou muitas mensagens em pouco tempo. Espere um minuto e tente de novo." (botão enviar desativado com contagem "Enviar em 42 s") |
| `chat_rate_day` | Composer desativado: "Você chegou ao limite de mensagens de hoje. Volte amanhã." |
| `chat_too_long` | "A mensagem passou de 500 caracteres. Encurte e tente de novo." |
| `chat_suspended` | Composer substituído por InlineAlert warning: "Seu chat está suspenso até {data}, {hora}. Motivo: {motivo}." |
| `chat_blocked` (DM, você foi bloqueado) | InlineAlert: "Não é possível enviar mensagens para esta pessoa." (composer desativado) |
| DM com alguém que você bloqueou | Composer substituído: "Você bloqueou {nome}. Desbloqueie para conversar." + botão "Desbloquear" |
| Sala da turma depois de sair/ser movido | "Você não participa mais desta turma." + botão "Voltar ao chat" |
| Removida pela moderação | "Mensagem removida pela moderação" |
| Autor excluiu a conta | nome "usuário removido" |
| Sistema | "{nome} entrou na turma." · "Início da conversa com {nome}." |
| Separadores | "Hoje" · "Ontem" · "{dia}/{mês}" · "Novas mensagens" |
| Carregar antigas | "Carregar mais antigas" · fim: "Este é o começo da conversa." |
| Reconectando | "Reconectando ao chat…" · voltou: (some) + anúncio "Chat conectado." |
| Novas ao rolar | "{n} novas ↓" |
| Menu da mensagem (de outra pessoa) | "Copiar texto" · "Ver perfil" · "Denunciar mensagem" · "Bloquear {nome}" |
| Menu da mensagem (sua) | "Copiar texto" (não há editar nem apagar no MVP) |
| Copiou | Toast "Texto copiado." |

### Interação
- **Toque:** enviar pelo botão; toque longo na bolha (500 ms) ou no botão `more-vertical` (aparece ao focar) abre o Menu (Sheet no mobile). Toque
  numa bolha `failed` reenvia (mesmo `client_id`, sem duplicar). Links aparecem como texto comum, **sem** sublinhado, sem ação ao tocar.
- **Teclado (≥ `md` / teclado físico):** Enter envia; Shift+Enter quebra linha; no mobile com teclado virtual, Enter quebra linha e só o botão envia.
  Esc no composer limpa o foco. ↑ com o composer vazio foca a última mensagem; dentro da lista, ↑/↓ entre mensagens (`article` com `tabindex="-1"`
  e roving), Shift+F10 ou tecla Menu abre o Menu da mensagem.
- **Rolagem:** abre no fim (última mensagem) ou na primeira não lida se houver > 10 não lidas (com o separador "Novas mensagens"). Rolar até o topo
  carrega mais 50 automaticamente, mantendo a posição de leitura.
- **Composer:** cresce até 5 linhas e depois rola por dentro; texto não enviado fica salvo por sala (rascunho por aparelho).
- **Tempo real:** mensagens chegam via Realtime; se a conexão cair, a faixa "Reconectando…" aparece após 3 s; o composer continua aceitando texto,
  mas o envio fica desativado com o texto "Sem conexão. Sua mensagem fica aqui até voltar." Ao reconectar, busca as mensagens desde a última recebida.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sala sem mensagens: EmptyState Bit `happy` dentro da lista — Geral: "Ninguém falou nada ainda. Que tal dizer *Hi*?" · Turma: "Comece a conversa da turma em inglês." · DM: "Diga oi para {nome} em inglês." (sem botão; o composer é a ação). |
| **Carregando** | Skeleton de 6 bolhas alternadas; EnglishOnlyNotice e composer já visíveis (composer desativado até carregar). Carregar antigas: Skeleton de 2 bolhas no topo. |
| **Erro** | Falha ao carregar: ErrorState na lista "Não deu para carregar as mensagens." + "Tentar de novo". Falha ao enviar: bolha `failed`. Erros do servidor: tabela de microcopy. |
| **Sucesso** | Bolha `own` passa de "Enviando…" para hora + glifo `check`. |
| Reconectando | Faixa warning; envio desativado; texto preservado. |
| Não lidas | Separador "Novas mensagens" e botão "{n} novas ↓". |
| Suspenso | Composer substituído pelo InlineAlert com prazo e motivo; leitura continua. |
| Banido | `/conta-bloqueada`. |
| Bloqueado (DM) | Ver microcopy (dois sentidos). |
| Limite atingido | Minuto: contagem regressiva no botão; dia: composer desativado até 00:00. |
| Sem permissão | Sala da turma sem ser membro / DM de outros: ErrorState Bit `thinking` "Você não participa desta conversa." + "Voltar ao chat". |
| Mensagem removida enquanto aberta | A bolha troca para `removed` em tempo real, sem anúncio. |

### Acessibilidade
- Lista de mensagens: `role="log"` com `aria-live="polite"` **desligado** durante o carregamento de antigas; novas mensagens anunciadas de forma
  agrupada ("3 novas mensagens de Ana e Bruno"), no máximo uma vez a cada 5 s; mensagens próprias não são anunciadas.
- Cada mensagem: `article` com `aria-label="{autor}, {hora}"` e corpo com `lang="en"`.
- Composer: `textarea` com rótulo "Mensagem", contador ligado por `aria-describedby` e anunciado só ao passar de 450 e de 500.
- EnglishOnlyNotice: `role="note"`, primeira coisa lida após o `h1`.
- Estados que desativam o composer explicam o motivo em texto (nunca só o botão cinza).
- Foco ao abrir a sala: `h1` (não o composer, para não abrir o teclado sozinho no mobile); no desktop o composer pode receber foco.

### Dados
`messages` por sala (paginação por cursor `created_at`, 50 por página), Realtime (inserts e updates de `deleted_at`), `chat_rooms`, `blocks`, estado de
suspensão (`until`, `reason`), contagem de não lidas (marcar como lida ao ver). Envio com `client_id` para idempotência [a confirmar: dados].

---

## Tela: Iniciar mensagem privada

**Objetivo:** abrir uma DM com alguém. **Entradas:** perfil público (`/u/:id` → "Enviar mensagem"), menu de uma mensagem ("Ver perfil" → "Enviar
mensagem"), Ranking (linha → perfil), lista do chat ("Nova").

### Fluxo
"Enviar mensagem" → se já existe DM entre os dois, abre `/chat/dm/:id`; senão cria a conversa e abre vazia (EmptyState "Diga oi…"). Se você bloqueou a
pessoa: o botão vira "Desbloquear para conversar" (ConfirmDialog). Se a pessoa excluiu a conta: o perfil não existe (404).

### Layout
Sheet "Nova mensagem privada" (mobile) / popover (desktop):

```
┌──────────────────────────────────────┐
│ Nova mensagem privada           [×]  │
│ [🔍 Buscar pelo nome            ]    │ TextField search, mín. 2 letras
│ [av] Ana Clara                    >  │ ListItem (resultados até 20)
│ [av] Bruno Lima        Bloqueado     │ bloqueado: sem ação, texto
│ Você também pode abrir o perfil de   │ caption
│ alguém no ranking.                   │
└──────────────────────────────────────┘
```

### Componentes
Sheet, TextField (`search`), ListItem, Avatar, Button, ConfirmDialog, Skeleton, EmptyState.

### Microcopy
"Nova mensagem privada" · "Buscar pelo nome" · menos de 2 letras: "Digite pelo menos 2 letras." · sem resultado: "Ninguém com esse nome." · "Bloqueado"
· perfil: botão "Enviar mensagem" / "Desbloquear para conversar".

### Interação
Busca com espera de 300 ms após digitar; ↑/↓ nos resultados, Enter abre. No perfil, o botão é o primeiro do bloco de ações.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Campo vazio: só a dica; sem resultado: "Ninguém com esse nome." |
| **Carregando** | Skeleton de 3 ListItem. |
| **Erro** | InlineAlert "Não deu para buscar agora." + "Tentar de novo". |
| **Sucesso** | Abre a DM. |
| Suspenso | O botão "Enviar mensagem" fica desativado com o texto do prazo da suspensão. |

### Acessibilidade
Resultados num `listbox`/lista com contagem anunciada ("5 pessoas encontradas").

### Dados
Busca de perfis por `display_name` (sem e-mail), `blocks`, criação/abertura de `chat_rooms` tipo `direct` + `chat_members`.

---

## Tela: Denunciar (mensagem ou pessoa)

**Objetivo:** enviar uma denúncia para a moderação. **Entradas:** Menu da mensagem ("Denunciar mensagem"), Menu da DM e perfil público
("Denunciar {nome}").

### Fluxo

```mermaid
flowchart LR
  A[Denunciar] --> B[Sheet: motivo obrigatório + detalhes opcionais] --> C{Enviar}
  C -->|ok| D[Toast + oferta: Bloquear também?]
  C -->|já denunciou| E[Toast: você já denunciou]
  C -->|rede| F[InlineAlert + Tentar de novo]
```

### Layout

```
┌──────────────────────────────────────┐
│ Denunciar mensagem              [×]  │ Sheet
│ "Hi! Did you finish stage 5?"        │ citação da mensagem (lang=en), 3 linhas máx.
│ Qual o problema?                     │ RadioGroup (lista)
│ ( ) Ofensa ou assédio                │
│ ( ) Spam ou propaganda               │
│ ( ) Golpe ou link suspeito           │
│ ( ) Conteúdo sexual ou violento      │
│ ( ) Dados pessoais expostos          │
│ ( ) Outro                            │
│ Conte mais (opcional)                │ TextField multiline, máx. 300, contador
│ [                    ]   0/300       │
│ [ Enviar denúncia ] danger full      │
│ A pessoa não fica sabendo quem       │ caption fg.muted
│ denunciou.                           │
└──────────────────────────────────────┘
```
Denunciar pessoa: igual, sem citação; título "Denunciar {nome}". Desktop: Dialog `size.dialog`.

### Componentes
Sheet/Dialog, RadioGroup, TextField multiline, Button danger, InlineAlert, Toast.

### Microcopy
Títulos "Denunciar mensagem" / "Denunciar {nome}" · "Qual o problema?" · motivos (acima) · "Conte mais (opcional)" · "Enviar denúncia" (loading "Enviando…")
· nota "A pessoa não fica sabendo quem denunciou." · erro sem motivo: "Escolha um motivo." · sucesso Toast "Denúncia enviada. Obrigado por ajudar a manter o
chat seguro." com ação "Bloquear {nome}" · duplicada: "Você já denunciou esta mensagem." · rede: "Não deu para enviar. Verifique sua conexão e tente de novo."

### Interação
Setas no RadioGroup; Enter no botão; Esc fecha (o rascunho é descartado sem confirmação, pois é curto).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Nenhum motivo marcado; botão habilitado (validação explica). |
| **Carregando** | Botão em loading. |
| **Erro** | Sem motivo (erro de campo); rede (InlineAlert); duplicada (Toast). |
| **Sucesso** | Sheet fecha, Toast com ação "Bloquear". A mensagem continua visível para quem denunciou (a moderação decide). |

### Acessibilidade
RadioGroup com legenda "Qual o problema?"; foco inicial na primeira opção; citação com `lang="en"`.

### Dados
`reports {target_type: message|user, target_id, reason: offense|spam|scam|sexual_violent|personal_data|other, details}` [a confirmar: dados].

---

## Tela: Bloquear e desbloquear

**Objetivo:** impedir DMs e esconder mensagens de alguém. **Entradas:** Menu da mensagem, Menu da DM, perfil público, Toast pós-denúncia. Desbloquear:
perfil público, DM bloqueada, Perfil › Configurações › "Pessoas bloqueadas".

### Fluxo
Bloquear → ConfirmDialog → bloqueado: DMs com a pessoa ficam somente leitura para os dois lados; mensagens dela nas salas Geral/Turma aparecem
recolhidas ("Mensagem de pessoa bloqueada · Mostrar"). Desbloquear → ConfirmDialog → volta ao normal.

### Layout
ConfirmDialog padrão. Lista "Pessoas bloqueadas" (Configurações): ListItem com Avatar + nome + Button secondary sm "Desbloquear".

### Componentes
ConfirmDialog, ListItem, Avatar, Button, ChatBubble (variante recolhida = `system` com ação), Toast, EmptyState.

### Microcopy
Bloquear: título "Bloquear {nome}?" · corpo "Essa pessoa não vai poder enviar mensagens privadas para você, e as mensagens dela nas salas ficam
escondidas para você. Ela não é avisada." · botões "Cancelar" / "Bloquear" · Toast "Você bloqueou {nome}." · Desbloquear: título "Desbloquear {nome}?" /
corpo "Vocês voltam a poder conversar no privado." / botão "Desbloquear" · Toast "Você desbloqueou {nome}." · recolhida: "Mensagem de pessoa bloqueada" +
"Mostrar" · lista vazia: "Você não bloqueou ninguém."
Regra de concordância: textos com o nome da pessoa usam construções neutras ("Você bloqueou {nome}", "Essa pessoa…"), nunca "bloqueado(a)".

### Interação
Foco inicial em "Cancelar"; "Mostrar" numa mensagem recolhida expande só aquela (não desbloqueia).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Lista de bloqueados vazia: "Você não bloqueou ninguém." |
| **Carregando** | Botão de confirmação em loading; lista com Skeleton. |
| **Erro** | Toast de erro "Não deu para bloquear agora. Tente de novo." (o estado anterior é mantido). |
| **Sucesso** | Toast; DM passa a mostrar o composer substituído. |

### Acessibilidade
ConfirmDialog `role="alertdialog"`; mensagens recolhidas são botões "Mostrar mensagem de pessoa bloqueada".

### Dados
`blocks {blocker_id, blocked_id}`; filtro de exibição no cliente para salas; trigger impede DM (`chat_blocked`).
