# Admin › Pessoas (RF-15)

Buscar, ver progresso, mudar papel, mover de turma, suspender/banir, reativar, excluir. Padrões de tabela e ações destrutivas: [README.md](README.md).

---

## Tela: Pessoas (lista e detalhe)

**Objetivo:** encontrar uma pessoa e agir sobre a conta dela. **Rotas:** `/admin/pessoas`, `/admin/pessoas/[id]`.

### Fluxo

```mermaid
flowchart TD
  L[Lista com busca e filtros] --> D[Detalhe da pessoa]
  L --> B[Seleção em lote → Mover para turma / Remover da turma]
  D --> R[Mudar papel ⇢ ConfirmDialog + motivo]
  D --> M[Mover de turma ⇢ Select + motivo]
  D --> RT[Remover da turma ⇢ motivo]
  D --> S[Suspender chat ⇢ prazo + motivo]
  D --> BN[Banir ⇢ motivo]
  D --> RA[Reativar: tirar suspensão/banimento ⇢ motivo]
  D --> X[Excluir conta ⇢ motivo + digitar nome]
  R & M & RT & S & BN & RA & X --> AU[(audit_log)]
```

### Layout

**Desktop (≥ `lg`)**

```
┌ trilho ┬───────────────────────────────────────────────────────────────┬ detalhe ───────────────────┐
│        │ H1 Pessoas                                                    │ [Avatar lg] Ana Clara      │
│        │ [🔍 Buscar por nome ou e-mail] [Turma ▾] [Status ▾] [Papel ▾] │ ana@exemplo.com            │
│        │ 312 pessoas                                                   │ Badge Ativa · Aluna        │
│        │ ┌─┬──────────────┬──────────────┬───────┬────────┬────────┐   │ Turma Relâmpago            │
│        │ │☐│Nome          │Turma         │XP sem.│Último  │Status  │   │ ┌stat┐┌stat┐┌stat┐┌stat┐ │
│        │ │☐│[av] Ana Clara│Relâmpago     │ 1.240 │hoje    │Ativa   │   │ │N3  ││4.210││🔥12││86  │ │
│        │ │☐│[av] Bruno    │Foguete       │   980 │ontem   │Suspenso│   │ └────┘└────┘└────┘└────┘ │
│        │ │…                                                          │ │ Nível 3 · Etapa 5        │
│        │ └──────────────────────────────────────────────────────────┘   │ Ações                     │
│        │ ‹ Anterior  Página 1 de 13  Próxima ›                         │ [Mover de turma]          │
│        │ [barra de lote: 3 selecionados · Mover para turma ▾ · Remover]│ [Remover da turma]        │
│        │                                                               │ [Mudar papel]             │
│        │                                                               │ [Suspender chat]          │
│        │                                                               │ [Banir] danger            │
│        │                                                               │ [Excluir conta] danger    │
└────────┴───────────────────────────────────────────────────────────────┴───────────────────────────┘
```
Colunas: Nome (Avatar sm + nome), Turma, XP na semana, Último acesso, Status (Badge status: Ativa/Suspensa/Banida + glifo), Papel (só se admin: Badge `admin`).
E-mail aparece **só no detalhe** (dado pessoal mínimo na lista). Ordenação padrão: Último acesso (desc).

**Mobile**

```
┌──────────────────────────────────────┐
│ [←] Pessoas                          │
│ [🔍 Buscar por nome ou e-mail     ]  │
│ [Filtros (1)]            312 pessoas │ Chip abre Sheet de filtros
│ ┌ ☐ [av] Ana Clara        Ativa ───┐ │ card por pessoa
│ │   Relâmpago · 1.240 XP · hoje    │ │ toque → /admin/pessoas/:id
│ └──────────────────────────────────┘ │
│ …                                    │
│ ‹ Anterior   1 de 13   Próxima ›     │
│ [3 selecionados · Mover · Remover]   │ barra fixa no rodapé
└──────────────────────────────────────┘
Detalhe mobile: página com cabeçalho (avatar, nome, e-mail, status), StatCards 2×2, lista de ações (ListItem), histórico curto
"Últimas ações sobre esta pessoa" (3 itens da auditoria + "Ver na auditoria").
```

### Componentes
AdminShell, AdminToolbar, AdminTable, Checkbox, Badge (status, admin), Avatar, StatCard, Button, Select, ConfirmDialog (motivo; confirmação digitada), RadioGroup (prazo),
Sheet, Toast, Skeleton, EmptyState, ErrorState, AuditLogRow.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 / busca | "Pessoas" / "Buscar por nome ou e-mail" |
| Filtros | "Turma" (Todas, Sem turma, cada turma) · "Status" (Ativa, Suspensa, Banida) · "Papel" (Aluno, Admin) · "Limpar filtros" |
| Contagem | "{n} pessoas" |
| Colunas | "Nome" · "Turma" · "XP na semana" · "Último acesso" · "Status" |
| Status | "Ativa" · "Suspensa até {data}" · "Banida" |
| Detalhe | StatCards "Nível {n}", "{xp} XP total", "{d} dias seguidos", "{p} palavras aprendidas" · "Trilha: Nível {N} · Etapa {M}" |
| Mudar papel | título "Mudar o papel de {nome}?" · RadioGroup "Aluno" / "Admin" · aviso ao promover: "Admins veem dados de todas as pessoas e podem moderar o chat." · "Motivo" · "Salvar papel" |
| Mover de turma | "Mover {nome} para outra turma" · Select "Turma de destino" · "Motivo" · "Mover" · Toast "{nome} agora está na {turma}." |
| Remover da turma | "Remover {nome} da {turma}?" · "A pessoa sai do ranking e do chat da turma. O XP dela continua." · "Motivo" · "Remover" |
| Suspender chat | "Suspender o chat de {nome}?" · "A pessoa continua estudando, mas não envia mensagens." · prazo: "1 dia" · "3 dias" · "7 dias" · "30 dias" · "Até uma data" (date picker) · "Motivo (a pessoa verá este texto)" · "Suspender" · Toast "{nome} está com o chat suspenso até {data}." + "Desfazer" |
| Banir | "Banir {nome}?" · "A pessoa perde o acesso ao app até você reativar a conta." · "Motivo (a pessoa verá este texto)" · "Banir" · Toast "Conta de {nome} banida." + "Desfazer" |
| Reativar | "Reativar a conta de {nome}?" · "Motivo" · "Reativar" · Toast "Conta de {nome} reativada." |
| Excluir conta | "Excluir a conta de {nome}?" · "O perfil e o progresso são apagados e as mensagens aparecem como \"usuário removido\". Não dá para desfazer." · "Motivo" · "Digite {nome} para confirmar" · "Excluir conta" · Toast "Conta excluída." |
| Lote | "{n} selecionados" · "Mover para turma" · "Remover da turma" · "Limpar seleção" · ConfirmDialog "Mover {n} pessoas para {turma}?" + motivo |
| Próprio usuário | ações desativadas com "Você não pode fazer isso com a sua própria conta." |

Regra de texto: Toasts de pessoa usam forma neutra ("Conta de {nome} banida.").

### Interação
- Desktop: clique na linha abre o detalhe lateral; ações abrem ConfirmDialog; após confirmar, o detalhe e a linha atualizam sem recarregar a lista.
- Mobile: card → página de detalhe; ações em lista.
- Teclado: padrões do README (setas na tabela, Enter abre, Espaço marca, "/" busca).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem pessoas: EmptyState "Ainda não há pessoas cadastradas." Busca/filtro sem resultado: "Ninguém encontrado com esses filtros." + "Limpar filtros". |
| **Carregando** | Skeleton de 10 linhas (desktop) / 6 cards (mobile); detalhe com Skeleton de cabeçalho + 4 StatCards. |
| **Erro** | Lista: ErrorState + "Tentar de novo". Ação: Toast de erro com a mensagem do servidor; o ConfirmDialog permanece aberto com o motivo preenchido. |
| **Sucesso** | Toast específico; Badge de status e linha atualizados; nova entrada no histórico do detalhe. |
| **Sem permissão** | 404 (README). |

### Acessibilidade
Tabela com `<th scope="col">` e `aria-sort`; Badges de status com texto; ConfirmDialog com motivo ligado ao erro de validação; foco volta à linha após fechar o detalhe.

### Dados
Busca paginada de `profiles` + turma + XP semanal + último acesso + status (suspensão/ban); RPCs `admin_set_role`, `admin_move_user`, `admin_suspend_user`, `admin_ban_user`,
reativar e excluir (nomes a confirmar em `docs/dados/modelo.md`); `audit_log` filtrado pelo alvo.
