# Admin › Moderação (RF-18, ADR-006)

Fila de denúncias (mensagens e pessoas), ver contexto, apagar mensagem, suspender com prazo, banir, desfazer. Padrões: [README.md](README.md).

---

## Tela: Moderação (fila e detalhe da denúncia)

**Objetivo:** resolver denúncias rápido e com contexto. **Rotas:** `/admin/moderacao?status=abertas|resolvidas`, `/admin/moderacao/[denunciaId]`.

### Fluxo

```mermaid
flowchart TD
  F[Fila: abertas, mais antigas primeiro] --> D[Detalhe: mensagem + contexto + histórico do autor]
  D --> AP[Apagar mensagem ⇢ motivo]
  D --> SU[Suspender chat do autor ⇢ prazo + motivo]
  D --> BA[Banir autor ⇢ motivo]
  D --> DE[Descartar denúncia ⇢ motivo]
  AP & SU & BA & DE --> R[denúncia vai para Resolvidas · Toast com Desfazer]
  R --> U[Desfazer: restaurar mensagem / tirar suspensão / reativar / reabrir]
  AP & SU & BA & DE & U --> AU[(audit_log)]
```

### Layout

**Desktop (≥ `lg`)**

```
┌ trilho ┬──────────────────────────────────────────┬ detalhe ─────────────────────────────────┐
│        │ H1 Moderação                              │ Denúncia de mensagem · Sala Geral        │
│        │ [Abertas (5)] [Resolvidas]  SegmentedCtl  │ 3 denúncias · motivo mais citado:        │
│        │ [Tipo: Todas ▾] [Motivo ▾]                │ "Ofensa ou assédio"                      │
│        │ ┌───────────────────────────────────────┐ │ Contexto (5 antes · 5 depois)            │
│        │ │ ⚑ Mensagem · Geral · Ofensa ·  3 · 2 h│ │ ┌ [av] Ana 14:30  Hi everyone!         ┐ │
│        │ │   "You are so …" — Bruno L.           │ │ │ [av] Bruno 14:31 ▶ You are so …  ⚑  │ │ mensagem denunciada destacada
│        │ │ ⚑ Pessoa · Spam · 1 · 5 h             │ │ │ [av] Carla 14:32 Stop it.            │ │ (borda border.danger + flag)
│        │ │   Diego A.                            │ │ └──────────────────────────────────────┘ │
│        │ └───────────────────────────────────────┘ │ Autor: [av] Bruno Lima · Ativo           │
│        │                                           │ Histórico: 1 suspensão (set/2026), 4 den.│
│        │                                           │ Detalhes dos denunciantes: (textos, sem  │
│        │                                           │ nomes)                                   │
│        │                                           │ Ações                                    │
│        │                                           │ [Apagar mensagem] [Suspender chat ▾]     │
│        │                                           │ [Banir] danger   [Descartar denúncia]    │
└────────┴───────────────────────────────────────────┴──────────────────────────────────────────┘
```
- Agrupamento: denúncias da **mesma mensagem** (ou da mesma pessoa) viram **uma** linha com contagem.
- Ordenação padrão: mais antigas primeiro (fila); alternativa "Mais denunciadas".
- Denúncia de pessoa: o detalhe mostra as últimas 20 mensagens públicas da pessoa (salas Geral/Turma) no lugar do contexto. **DMs não são exibidas**, exceto a mensagem
  denunciada e seu contexto, quando a denúncia for de uma mensagem de DM feita por um dos participantes [a confirmar: segurança/LGPD].

**Mobile**

```
┌──────────────────────────────────────┐
│ [←] Moderação                        │
│ [Abertas (5) | Resolvidas]           │
│ [Filtros]                            │
│ ┌ ⚑ Mensagem · Geral · 3 · há 2 h ─┐ │ card → página de detalhe
│ │ "You are so …" — Bruno L.        │ │
│ │ Ofensa ou assédio                │ │
│ └──────────────────────────────────┘ │
└──────────────────────────────────────┘
Detalhe mobile: contexto, autor e histórico em página; ações numa barra fixa no rodapé: [Apagar] [Suspender] [Mais ⋮] (Banir, Descartar).
```

### Componentes
AdminShell, SegmentedControl, AdminToolbar, AdminTable (cards), ChatBubble (variante admin: contexto, denunciada destacada), Avatar, Badge (status, `new`), Button, Menu,
ConfirmDialog (motivo), RadioGroup (prazo), Toast (com Desfazer), Skeleton, EmptyState, ErrorState.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 / filtros | "Moderação" · "Abertas ({n})" · "Resolvidas" · "Tipo" (Todas, Mensagens, Pessoas) · "Motivo" (lista de motivos do chat) |
| Linha | "Mensagem · {sala} · {motivo} · {n} denúncias · {tempo}" / "Pessoa · {motivo} · …" |
| Detalhe | "Denúncia de mensagem · Sala {sala}" · "{n} denúncias · motivo mais citado: {motivo}" · "Contexto" · "Autor" · "Histórico: {k} suspensões, {d} denúncias" · "Detalhes enviados" (textos dos denunciantes, sem nome) |
| Apagar | "Apagar esta mensagem?" · "Ela some para todos e aparece como \"Mensagem removida pela moderação\"." · "Motivo" · "Apagar" · Toast "Mensagem apagada." + "Desfazer" |
| Suspender | "Suspender o chat de {nome}?" · prazos "1 dia" · "3 dias" · "7 dias" · "30 dias" · "Até uma data" · "Motivo (a pessoa verá este texto)" · "Suspender" · Toast "Chat de {nome} suspenso até {data}." + "Desfazer" |
| Banir | "Banir {nome}?" · "A pessoa perde o acesso ao app até você reativar." · "Motivo (a pessoa verá este texto)" · "Banir" · Toast "Conta de {nome} banida." + "Desfazer" |
| Descartar | "Descartar esta denúncia?" · "Nada acontece com a mensagem nem com a pessoa." · "Motivo" · "Descartar" |
| Resolvidas | linha com resultado: "Mensagem apagada por {admin} · {data}" + ação "Desfazer" (restaurar/tirar suspensão/reativar/reabrir) |
| Desfazer | ConfirmDialog "Desfazer esta ação?" · "Motivo" · "Desfazer" · Toast "Ação desfeita." |
| Mensagem já apagada | InlineAlert "Esta mensagem já foi apagada." |
| Autor excluiu a conta | "usuário removido" (ações sobre a pessoa desativadas) |

### Interação
- Após resolver, o detalhe avança para a **próxima denúncia aberta** (atalho do fluxo de fila) e o foco vai para o título dela; "Desfazer" do Toast continua disponível.
- Teclado: setas na fila e Enter para abrir; ações por Tab (sem atalhos de letra, para não disparar ação destrutiva por engano).
- Suspensão "Até uma data": seletor de data nativo (mín. amanhã).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | "Nenhuma denúncia aberta. O chat está tranquilo." (glifo `shield`). Resolvidas vazia: "Nenhuma denúncia resolvida ainda." |
| **Carregando** | Skeleton de 5 linhas; detalhe com Skeleton de 6 bolhas. |
| **Erro** | Fila: ErrorState. Ação: Toast de erro, denúncia continua aberta. Desfazer falhou: Toast "Não deu para desfazer. Tente de novo." |
| **Sucesso** | Toast com "Desfazer"; denúncia vai para Resolvidas; Badge da seção no trilho diminui. |
| Conflito | Outro admin resolveu antes: InlineAlert "Esta denúncia já foi resolvida por {admin}." e ações desativadas. |

### Acessibilidade
Contexto como `role="log"` estático (sem `aria-live`); a mensagem denunciada tem rótulo "Mensagem denunciada" além da borda; ações com rótulo completo; Toast com "Desfazer" focável e
sem sumir enquanto focado.

### Dados
`reports` agrupados por alvo, `messages` (contexto ± 5, `deleted_at`), `bans`/suspensão, histórico do autor, `admin_delete_message`, `admin_suspend_user`, `admin_ban_user`,
desfazer (RPCs a confirmar), `audit_log`.
