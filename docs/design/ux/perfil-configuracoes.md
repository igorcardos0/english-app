# Perfil, conquistas e configurações (RF-09, RF-13, RF-23)

---

## Tela: Perfil

**Objetivo:** ver o próprio progresso e chegar às conquistas e configurações. **Rota:** `/perfil` (aba Perfil).

### Fluxo
`/perfil` → "Ver todas" → `/perfil/conquistas` · → IconButton configurações (`icons/actions/settings.svg`) → `/perfil/configuracoes` · → emblema da turma →
`/turma` · → toque no avatar → configurações › avatar.

### Layout

```
┌──────────────────────────────────────┐
│ [B]                  [🔥12] [💬] [⚙] │ AppHeader + IconButton Configurações
├──────────────────────────────────────┤
│        [Avatar size.avatar-lg]       │ toque → editar avatar
│ H1 Igor                              │ typography.h1, centralizado
│ Nível 3 · 4.210 XP                   │ Badge level (icons/gamification/level-badge.svg)
│ [Emblem sm] Turma Relâmpago  >       │ link → /turma; sem turma: "Sem turma · Entrar numa turma"
│ ┌stat───────┐┌stat───────┐          │ grade 2×2 de StatCard
│ │🔥 12      ││🏆 21      │          │ sequência atual · maior sequência
│ │dias seguid.││maior seq. │          │
│ ├───────────┤├───────────┤          │
│ │📖 86      ││⭐ 17      │          │ palavras aprendidas · etapas concluídas
│ └───────────┘└───────────┘          │
│ ┌ Conquistas  4/10        Ver todas ┐│ Card: linha de 5 AchievementBadge (desbloqueadas
│ │ [a][a][a][a][🔒]                  ││ primeiro, mais recentes à esquerda)
│ └───────────────────────────────────┘│
├──────────────────────────────────────┤
│ BottomNav (Perfil ativo)             │
└──────────────────────────────────────┘
```
≥ `lg`: 2 colunas — identidade + estatísticas à esquerda; conquistas (grade completa) à direita.

### Componentes
AppHeader, IconButton, Avatar, Badge, Emblem, StatCard (ícones `streak-flame`, `trophy`, `features/vocabulary`, `star`), Card, AchievementBadge, Skeleton, ErrorState.

### Microcopy
H1 "{nome}" · "Nível {n} · {xp} XP" · turma: "{turma}" / "Sem turma" + link "Entrar numa turma" · StatCards: "dias seguidos", "maior sequência",
"palavras aprendidas", "etapas concluídas" · Card "Conquistas" + "{k}/10" + "Ver todas" · IconButton `aria-label` "Configurações".

### Interação
Toque e teclado padrão; StatCards não são interativos; AchievementBadge abre o detalhe (Sheet).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Aluno novo: StatCards com 0, conquistas todas bloqueadas e texto no card "Sua primeira conquista vem ao concluir uma etapa." |
| **Carregando** | Skeleton de avatar, nome, 4 StatCards e linha de conquistas. |
| **Erro** | ErrorState + "Tentar de novo". |
| **Sucesso** | Dados exibidos. |

### Acessibilidade
`h1` = nome; StatCards em `ul`; "Palavras aprendidas" tem dica (`aria-describedby`) "Palavras que você acertou em várias revisões seguidas." (definição: caixa Leitner ≥ 3).

### Dados
`profiles` (nome, avatar, nível, XP), `streaks` (atual, maior), palavras aprendidas, etapas concluídas, `user_achievements`, turma.

---

## Tela: Perfil público

**Objetivo:** ver outro aluno e iniciar DM, bloquear ou denunciar. **Rota:** `/u/[perfilId]` (a própria → redireciona para `/perfil`).

### Fluxo
Entradas: Ranking, Minha turma, Menu de mensagem ("Ver perfil"). Ações: "Enviar mensagem" (chat.md › Iniciar DM), Menu `more-vertical` → "Bloquear",
"Denunciar".

### Layout
Como o Perfil, **sem** estatísticas privadas: Avatar, nome, "Nível {n}", emblema e nome da turma, conquistas desbloqueadas (só as desbloqueadas, grade
compacta) e o botão primário "Enviar mensagem". Header sub-rota com `more-vertical`.

### Componentes
AppHeader (sub-rota), Avatar, Badge, Emblem, AchievementBadge, Button primary, Menu, ConfirmDialog, Sheet (denúncia).

### Microcopy
"Enviar mensagem" · bloqueada por você: "Desbloquear para conversar" · Menu: "Bloquear {nome}", "Denunciar {nome}" · sem conquistas: "{nome} ainda não tem
conquistas." · você está suspenso: botão desativado + "Seu chat está suspenso até {data}."

### Interação
Padrão; Menu como em componentes.md.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem conquistas: frase da microcopy. |
| **Carregando** | Skeleton de avatar, nome e botão. |
| **Erro** | ErrorState + "Tentar de novo". Perfil inexistente/excluído: 404 com Bit `surprised` "Perfil não encontrado". |
| **Sucesso** | Perfil exibido. |

### Acessibilidade
`h1` = nome; nunca mostra e-mail; ações com rótulo completo.

### Dados
`display_name`, `avatar_key`, `level`, turma (nome + emblema), conquistas desbloqueadas, `blocks` (estado).

---

## Tela: Conquistas

**Objetivo:** ver as 10 conquistas, o que falta e quando cada uma foi desbloqueada. **Rota:** `/perfil/conquistas`.

### Fluxo
Grade → toque numa conquista ⇢ Sheet de detalhe (critério, data ou "Bloqueada"). Também aberta pelo Dialog de celebração ("Ver conquistas").

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Conquistas                      │
├──────────────────────────────────────┤
│ 4 de 10 desbloqueadas                │ ProgressBar + texto
│ ┌────┐┌────┐┌────┐                  │ grade 3 colunas (≥ sm: 5)
│ │art │ │art │ │art │                 │ AchievementBadge size.art-sm
│ │Prim.│ │7 dias│ │30🔒│              │ nome typography.caption (2 linhas máx.)
│ └────┘└────┘└────┘                  │ bloqueada: arte -locked + glifo lock
│ …                                    │ "Nova" (Badge new) nas recém-desbloqueadas
└──────────────────────────────────────┘
Sheet de detalhe:
│ [arte size.art-md]                   │
│ Partida perfeita    (h2)             │
│ Termine um jogo sem errar.           │ critério
│ Desbloqueada em 12/11/2026           │ ou "Bloqueada" + glifo lock
│ [ Fechar ]                           │
```

### Componentes
AppHeader, ProgressBar, AchievementBadge (locked/unlocked/new), Sheet, Badge, Button.

### Microcopy — as 10 conquistas (nomes em PT; códigos só no código)

| Código | Nome na tela | Critério exibido | Arte |
|---|---|---|---|
| `first-lesson` | Primeira lição | Conclua sua primeira etapa. | `achievements/first-lesson-{locked,unlocked}.svg` |
| `streak-7-days` | Sequência de 7 dias | Jogue 7 dias seguidos. | `achievements/streak-7-days-{…}.svg` |
| `streak-30-days` | Sequência de 30 dias | Jogue 30 dias seguidos. | `achievements/streak-30-days-{…}.svg` |
| `words-100` | 100 palavras | Aprenda 100 palavras (caixa 3 ou mais na revisão). | `achievements/words-100-{…}.svg` |
| `words-500` | 500 palavras | Aprenda 500 palavras (caixa 3 ou mais na revisão). | `achievements/words-500-{…}.svg` |
| `perfect-round` | Rodada perfeita | Termine um jogo sem nenhum erro. | `achievements/perfect-round-{…}.svg` |
| `class-champion` | Turma campeã | Sua turma terminou a semana em 1º lugar no ranking. | `achievements/class-champion-{…}.svg` |
| `early-bird` | Madrugador | Conclua um jogo entre 5h e 8h (horário de Brasília). | `achievements/early-bird-{…}.svg` |
| `night-owl-mode` | Coruja | Conclua um jogo entre 22h e 2h (horário de Brasília). | `achievements/night-owl-mode-{…}.svg` |
| `fast-talker` | Bom de papo | Envie 50 mensagens no chat. | `achievements/fast-talker-{…}.svg` |

**Fonte da verdade dos textos:** `achievements.title_pt` e `achievements.description_pt` (seed do lead-dados em
`supabase/migrations/20261029120200_content.sql`). O frontend exibe o que vem do banco; a tabela acima reproduz o seed de 2026-10-29.
Critérios conforme PLANO §19 e `gamificacao.md`. Outros textos: "{k} de 10 desbloqueadas" · "Desbloqueada em {data}" · "Bloqueada" ·
"Nova" · botão "Fechar".

### Interação
Grade navegável por setas (roving); Enter abre o detalhe. Ao abrir a tela, as conquistas "Nova" são marcadas como vistas.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | 0 desbloqueadas: todas bloqueadas + MascotBubble (`thinking`) "Sua primeira conquista vem ao concluir uma etapa." |
| **Carregando** | Skeleton de 10 quadrados. |
| **Erro** | ErrorState + "Tentar de novo". |
| **Sucesso** | Grade com estados. |

### Acessibilidade
Grade como lista de botões: "Rodada perfeita, desbloqueada em 12/11" / "Bom de papo, bloqueada: envie 50 mensagens no chat". Estado nunca só pela arte cinza.

### Dados
`achievements` (10 códigos) + `user_achievements {code, unlocked_at, seen}`.

---

## Tela: Configurações

**Objetivo:** ajustar conta, estudo, lembrete, aparência, acessibilidade e acessar Admin/sair/excluir. **Rota:** `/perfil/configuracoes`.

### Fluxo

```mermaid
flowchart TD
  C[/perfil/configuracoes/] --> N[Nome ⇢ Sheet editar]
  C --> A[Avatar ⇢ Sheet AvatarPicker]
  C --> M[Meta diária ⇢ Sheet RadioGroup]
  C --> L[Lembrete diário: Switch → PushPrompt]
  C --> AP[Aparência: Sistema/Claro/Escuro]
  C --> RA[Reduzir animações: Switch]
  C --> TM[Mais tempo nos jogos com cronômetro ⇢ Sheet]
  C --> TU[Turma → /turma ou /turma/entrar]
  C --> BL[Pessoas bloqueadas ⇢ lista]
  C --> SE[Segurança → MFA, só admin]
  C --> TE[Termos / Privacidade / Créditos]
  C --> AD[Admin → /admin, só admin]
  C --> S[Sair ⇢ ConfirmDialog]
  C --> X[Excluir conta → /perfil/configuracoes/excluir-conta]
```

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Configurações                   │
├──────────────────────────────────────┤
│ CONTA                                │ h2 typography.label fg.muted
│ [user] Nome            Igor        > │ ListItem
│ [av]   Avatar          [av sm]     > │
│ [mail] E-mail     igor@exemplo.com   │ só leitura (sem chevron)
│ ESTUDO                               │
│ [timer] Meta diária     10 min     > │
│ [users] Turma     Turma Relâmpago  > │
│ NOTIFICAÇÕES                         │
│ [bell] Lembrete diário   [Ligado ●] │ Switch + subtítulo "Por volta das 19h"
│ APARÊNCIA                            │
│ Tema  (•) Sistema ( ) Claro ( ) Escuro│ RadioGroup em linha (mobile: empilhado)
│ ACESSIBILIDADE                       │
│ [sliders] Reduzir animações  [○]    │ Switch + subtítulo
│ [timer] Mais tempo nos jogos       > │ valor: "Padrão" / "Tempo em dobro" / "Sem cronômetro"
│         com cronômetro               │
│ PRIVACIDADE                          │
│ [block] Pessoas bloqueadas    2    > │
│ SOBRE                                │
│ [book] Termos de uso               > │
│ [book] Política de privacidade     > │
│ [info] Créditos                    > │ Twemoji CC BY 4.0, fontes
│ ADMINISTRAÇÃO (só admin)             │
│ [shield] Admin  [Admin]            > │ Badge badge.admin
│ [lock] Segurança (verificação em     │
│        duas etapas)                > │
│ ──────────────                       │
│ [logout] Sair                        │ ListItem (icons/actions/logout.svg)
│ [trash] Excluir conta                │ ListItem texto color.fg.danger
│ BitEnglish v{versão}                 │ caption
└──────────────────────────────────────┘
```
≥ `lg`: coluna única `size.container-app`; Sheets viram Dialogs.

### Componentes
AppHeader, ListItem, Switch, RadioGroup, Sheet/Dialog, TextField, AvatarPicker, PushPrompt, Badge, ConfirmDialog, Toast, InlineAlert.

### Microcopy

| Item | Texto | Edição |
|---|---|---|
| Nome | "Nome" | Sheet "Editar nome": campo "Nome de exibição", ajuda "Aparece no ranking e no chat.", botões "Cancelar"/"Salvar"; erros iguais ao onboarding; Toast "Nome atualizado." |
| Avatar | "Avatar" | Sheet "Escolha seu avatar" com AvatarPicker; "Salvar"; Toast "Avatar atualizado." |
| E-mail | "E-mail" | só leitura; dica "Para trocar o e-mail, crie uma conta nova." [a confirmar: dados — troca de e-mail fora do MVP] |
| Meta diária | "Meta diária" · valor "{n} min" | Sheet RadioGroup 5/10/15 (mesmos textos do onboarding); Toast "Meta atualizada. Vale a partir de hoje." |
| Turma | "Turma" · valor nome ou "Nenhuma" | → `/turma` ou `/turma/entrar` |
| Lembrete | "Lembrete diário" · subtítulo "Por volta das 19h, se você ainda não jogou." [a confirmar: infra — horário do cron] | Switch liga → PushPrompt (pwa.md); desliga → Toast "Lembrete desligado." |
| Lembrete (iPhone sem instalar) | Switch desativado + "No iPhone, instale o app para receber lembretes." + link "Como instalar" | — |
| Lembrete (negado no navegador) | Switch desativado + "As notificações estão bloqueadas no navegador. Libere nas configurações do navegador e volte aqui." | — |
| Tema | "Tema" · "Sistema" · "Claro" · "Escuro" | aplica na hora |
| Reduzir animações | "Reduzir animações" · subtítulo "Desliga efeitos, confetes e tremidas. Já vem ligado se o seu aparelho pede menos movimento." | aplica na hora |
| Cronômetro | "Mais tempo nos jogos com cronômetro" | Sheet RadioGroup: "Padrão" · "Tempo em dobro" · "Sem cronômetro" + nota "Vale para o Quiz relâmpago." |
| Bloqueadas | "Pessoas bloqueadas" · contagem | lista (chat.md › Bloquear e desbloquear) |
| Sobre | "Termos de uso" · "Política de privacidade" · "Créditos" | Créditos: "Imagens de emoji: Twemoji, CC BY 4.0. Fontes: Pixelify Sans e Nunito (SIL Open Font License)." |
| Admin | "Admin" | → `/admin` |
| Segurança | "Segurança" · subtítulo "Verificação em duas etapas" | → auth.md › MFA |
| Sair | "Sair" | auth.md › Sair |
| Excluir | "Excluir conta" | → tela Excluir conta |
| Versão | "BitEnglish v{versão}" | — |

### Interação
- **Toque:** ListItem com chevron abre Sheet/rota; Switch alterna na hora (otimista, desfaz se o servidor falhar); RadioGroup aplica na hora.
- **Teclado:** Tab pela lista; Espaço alterna Switch; setas no RadioGroup.
- Preferências de aparência, animações e cronômetro valem **por conta** (salvas no perfil) e são lidas antes da primeira pintura (sem piscar o tema)
  [a confirmar: dados — colunas `theme`, `reduce_motion`, `timer_mode`; fallback por aparelho].
- "Reduzir animações" começa ligado quando `prefers-reduced-motion: reduce` e o aluno nunca mexeu nele.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Não se aplica (sempre há itens); "Pessoas bloqueadas" com 0 mostra "Nenhuma". |
| **Carregando** | Skeleton de 10 ListItem; Sheets com botão "Salvar" em loading. |
| **Erro** | Falha ao salvar: Toast de erro "Não deu para salvar. Tente de novo." e o valor volta ao anterior. Falha ao carregar: ErrorState. |
| **Sucesso** | Toasts da tabela; valores atualizados na linha. |
| Offline | Switches e Sheets desativados com a faixa offline global. |

### Acessibilidade
Seções com `h2`; cada ListItem com rótulo + valor ("Meta diária, 10 minutos"); Switch com estado em texto; Sheets com foco no primeiro campo.

### Dados
`profiles` (nome, avatar, meta, preferências), `push_subscriptions`, `blocks` (contagem), `profiles.role` (Admin/Segurança), fator MFA.

---

## Tela: Excluir conta

**Objetivo:** permitir ao aluno apagar a própria conta com segurança (LGPD, RF-23). **Rota:** `/perfil/configuracoes/excluir-conta`.

### Fluxo

```mermaid
flowchart TD
  A[Configurações › Excluir conta] --> B[Explicação do que é apagado]
  B --> C[Senha atual + digitar EXCLUIR]
  C --> D[Excluir minha conta]
  D -->|senha errada| E1[erro no campo senha]
  D -->|muitas tentativas| E2[espera]
  D -->|rede/servidor| E3[InlineAlert + tentar de novo; nada foi apagado]
  D -->|ok| F[sessão encerrada → landing / com Toast Sua conta foi excluída]
  B -->|Cancelar| G[volta para Configurações]
```

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Excluir conta                   │
├──────────────────────────────────────┤
│ (Bit sad-encouraging size.art-md)    │
│ H2 Antes de excluir, saiba:          │
│ ✗ Seu perfil, progresso, XP,         │ lista com glifo trash (o que é apagado)
│   sequência e conquistas são apagados│
│ ✗ Seus lembretes são desligados      │
│ ✗ Você sai da sua turma e do ranking │
│ ⓘ Suas mensagens no chat continuam,  │ glifo info (o que fica)
│   mas aparecem como "usuário removido"│
│ ⓘ Não dá para desfazer.              │ InlineAlert danger
│ Senha atual                          │ PasswordField (current-password)
│ [            ] (olho)                │
│ Para confirmar, digite EXCLUIR       │ TextField, autocapitalize characters
│ [            ]                       │
│ [ Excluir minha conta ] danger full  │ habilita só com EXCLUIR digitado
│ [ Cancelar ] ghost                   │
└──────────────────────────────────────┘
```
≥ `lg`: coluna `size.dialog` centralizada.

### Componentes
AppHeader, MascotBubble, InlineAlert (danger), PasswordField, TextField, Button (danger, ghost), Toast.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 | Excluir conta |
| H2 | Antes de excluir, saiba: |
| Apagado | "Seu perfil, progresso, XP, sequência e conquistas são apagados." · "Seus lembretes são desligados." · "Você sai da sua turma e do ranking." |
| Fica | "Suas mensagens no chat continuam visíveis, mas aparecem como \"usuário removido\"." |
| Alerta | "Não dá para desfazer." |
| Senha | "Senha atual" |
| Confirmação | "Para confirmar, digite EXCLUIR" |
| Botões | "Excluir minha conta" (loading "Excluindo…") · "Cancelar" |
| Erros | senha vazia: "Digite sua senha atual." · senha errada: "Senha incorreta." · confirmação: "Digite EXCLUIR, em letras maiúsculas." · limite: "Muitas tentativas. Espere alguns minutos." · servidor/rede: "Não deu para excluir agora. Nada foi apagado. Tente de novo." |
| Sucesso (Toast na landing) | "Sua conta foi excluída. Obrigado por estudar com a gente." |

### Interação
Botão "Excluir minha conta" desabilitado até a confirmação bater exatamente (o motivo aparece abaixo do botão: "Digite EXCLUIR para habilitar.");
Enter no último campo envia se habilitado. Sem ConfirmDialog extra (a confirmação digitada já é a barreira).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Campos vazios; botão desabilitado com explicação. |
| **Carregando** | "Excluindo…"; campos e "Cancelar" desabilitados; navegação bloqueada até a resposta. |
| **Erro** | Tabela de erros; nada é apagado em caso de erro. |
| **Sucesso** | Sessão encerrada no aparelho, redireciona para `/` com Toast. |

### Acessibilidade
Lista do que é apagado em `ul`; alerta "Não dá para desfazer" com `role="note"`; erro de senha anunciado; foco no campo com erro.

### Dados
Reautenticação com a senha **no servidor** antes de `delete_my_account()` (README §9.2); remoção das assinaturas de push; anonimização das mensagens.
