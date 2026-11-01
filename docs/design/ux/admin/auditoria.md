# Admin › Auditoria (RF-20)

Registro somente leitura de toda ação administrativa: quem, o quê, quando, alvo, motivo. **Sem dados pessoais desnecessários** (PLANO §12: a auditoria guarda
só o id; nomes exibidos são resolvidos na hora e somem quando a conta é excluída). Padrões: [README.md](README.md).

---

## Tela: Auditoria

**Objetivo:** responder "quem fez o quê, quando e por quê". **Rota:** `/admin/auditoria` (filtros na URL).

### Fluxo
Lista paginada (mais recentes primeiro) → filtros (período, ação, admin, tipo de alvo) → linha expande o detalhe (motivo completo, valores antes/depois quando houver)
→ link para o alvo (pessoa, turma, palavra, denúncia), se ainda existir. Entradas também a partir de "Ver na auditoria" nos detalhes de Pessoas/Turmas.

### Layout

**Desktop (≥ `lg`)**

```
┌ trilho ┬──────────────────────────────────────────────────────────────────────────────────┐
│        │ H1 Auditoria                                                                       │
│        │ [Período: Últimos 7 dias ▾] [Ação: Todas ▾] [Admin: Todos ▾] [Alvo: Todos ▾]      │
│        │ 128 registros                                                                      │
│        │ ┌──────────────┬──────────────┬─────────────────────┬──────────────────┬────────┐ │
│        │ │Quando        │Quem          │Ação                 │Alvo              │Motivo  │ │ AuditLogRow
│        │ │29/10 14:32   │[av] Igor     │Suspendeu chat (3 d) │Pessoa · Bruno L. │Ofensas…│ │
│        │ │29/10 11:05   │[av] Igor     │Regenerou código     │Turma · Relâmpago │Código …│ │
│        │ │28/10 20:10   │[av] Igor     │Despublicou palavra  │Palavra · kitchen │Tradução│ │
│        │ │28/10 09:00   │[av] Igor     │Excluiu conta        │Pessoa · id 7f3a… │Pedido …│ │ conta excluída:
│        │ │ ▾ detalhe: Motivo completo · Antes: "cosinha" → Depois: "cozinha" · [Ver palavra]  │ │ só id curto
│        │ └───────────────────────────────────────────────────────────────────────────────┘ │
│        │ ‹ Anterior  Página 1 de 6  Próxima ›                                               │
└────────┴──────────────────────────────────────────────────────────────────────────────────┘
```
**Mobile:** cards (Quando + Ação em destaque; Quem e Alvo abaixo; Motivo truncado em 2 linhas; toque expande); filtros em Sheet "Filtros ({n})".

### Componentes
AdminShell, AdminToolbar, AdminTable, AuditLogRow, Select, Chip, Avatar, Badge, Button, Sheet, Skeleton, EmptyState, ErrorState.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 / contagem | "Auditoria" / "{n} registros" |
| Filtros | "Período" (Hoje, Últimos 7 dias, Últimos 30 dias, Personalizado) · "Ação" · "Admin" · "Alvo" (Pessoa, Turma, Conteúdo, Mensagem, Configurações) · "Limpar filtros" |
| Colunas | "Quando" · "Quem" · "Ação" · "Alvo" · "Motivo" |
| Ações (rótulos) | "Mudou papel" · "Moveu de turma" · "Removeu da turma" · "Suspendeu chat ({prazo})" · "Baniu" · "Reativou" · "Excluiu conta" · "Criou turma" · "Editou turma" · "Regenerou código" · "Moveu em lote ({n})" · "Editou palavra" · "Publicou" · "Despublicou" · "Resolveu report" · "Apagou mensagem" · "Restaurou mensagem" · "Descartou denúncia" · "Alterou configurações" · "Desfez ação" |
| Alvo removido | "Pessoa · id {6 caracteres}…" / "Mensagem removida" |
| Detalhe | "Motivo" · "Antes" / "Depois" · "Ver {alvo}" |
| Sem acesso ao conteúdo da mensagem | "Conteúdo da mensagem não é guardado na auditoria." |

### Interação
Clique/Enter numa linha expande o detalhe inline (`aria-expanded`); filtros aplicam na hora; teclado padrão da AdminTable. **Somente leitura**: não há editar nem apagar registros.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem registros: "Nenhuma ação administrativa registrada ainda." Filtros sem resultado: "Nenhum registro com esses filtros." + "Limpar filtros". |
| **Carregando** | Skeleton de 10 linhas. |
| **Erro** | ErrorState "Não deu para carregar a auditoria." + "Tentar de novo". |
| **Sucesso** | Lista paginada (25 por página). |

### Acessibilidade
Tabela com cabeçalhos; datas com `<time datetime>`; linha expansível com botão rotulado "Ver detalhes da ação de 29/10 14:32".

### Dados
`audit_log {id, actor_id, action, target_type, target_id, reason, before, after, created_at}`; nomes resolvidos por join no momento da leitura (sem copiar e-mail, sem conteúdo
de mensagem). `before/after` só para campos de configuração e conteúdo, nunca dados pessoais.
