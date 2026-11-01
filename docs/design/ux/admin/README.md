# Área admin — AdminShell e padrões (RF-15 a RF-20)

Área do dono, dentro do mesmo app (Perfil → Configurações → Admin). Rota `/admin` protegida **no servidor** (middleware + checagem na rota); aluno
recebe **404**. Toda ação administrativa grava em `audit_log` (RF-20). MFA TOTP recomendado (auth.md). Seções:

| Seção | Rota | Spec | RF |
|---|---|---|---|
| Pessoas | `/admin/pessoas` | [pessoas.md](pessoas.md) | RF-15 |
| Turmas | `/admin/turmas` | [turmas.md](turmas.md) | RF-16 |
| Conteúdo | `/admin/conteudo` | [conteudo.md](conteudo.md) | RF-17 |
| Moderação | `/admin/moderacao` | [moderacao.md](moderacao.md) | RF-18 |
| Configurações | `/admin/configuracoes` | [configuracoes.md](configuracoes.md) | RF-19 |
| Auditoria | `/admin/auditoria` | [auditoria.md](auditoria.md) | RF-20 |

---

## Tela: AdminShell (entrada e navegação)

**Objetivo:** chegar a qualquer seção em 1 toque e ver o que pede atenção. **Rota:** `/admin`.

### Fluxo

```mermaid
flowchart TD
  P[Perfil › Configurações › Admin] --> G{papel admin no servidor?}
  G -- não --> N404[404]
  G -- "sim, MFA ativo e aal1" --> MFA[/entrar/verificacao/]
  G -- sim --> A[/admin/]
  A -- mobile --> L[lista de 6 seções] --> S[página da seção com voltar]
  A -- "≥ lg" --> R[trilho lateral + seção Pessoas aberta]
  A --> V[Voltar ao app → /perfil/configuracoes]
```

### Layout

**Mobile (< `lg`)**

```
┌──────────────────────────────────────┐
│ [←] Admin                 [Admin]    │ header: voltar = "Voltar ao app"; Badge badge.admin
├──────────────────────────────────────┤
│ H1 Administração                     │
│ ┌ [user] Pessoas               >   ┐ │ ListItem por seção, com contador relevante:
│ │ 312 alunos                       │ │
│ ├ [users] Turmas                >  ┤ │ "8 turmas"
│ ├ [book] Conteúdo               >  ┤ │ "3 erros reportados" (Badge new)
│ ├ [flag] Moderação              >  ┤ │ "5 denúncias abertas" (Badge new)
│ ├ [sliders] Configurações       >  ┤ │ "Temporada até 31/12"
│ └ [clipboard-list] Auditoria    >  ┘ │ "Última ação há 2 h"
└──────────────────────────────────────┘
Seção no mobile: header com voltar (→ /admin) + título; AdminToolbar; lista de cards (AdminTable em modo card);
detalhe abre como página (/admin/pessoas/:id) com voltar.
```
Glifos das seções (`icons/ui/`): Pessoas `user`, Turmas `users`, Conteúdo `book`, Moderação `flag`, Configurações `sliders`, Auditoria `clipboard-list`.

**Desktop (≥ `lg`) — mestre-detalhe**

```
┌────────────────┬───────────────────────────────────────────────┬──────────────────────────┐
│ [logo]  Admin  │ H1 Turmas                      [+ Nova turma] │ DETALHE (Sheet lateral   │
│                │ AdminToolbar: [🔍 Buscar] [Filtros] 8 turmas  │ fixo, coluna 1/3)        │
│ ▸ Pessoas      │ ┌ AdminTable ───────────────────────────────┐ │ [Emblem] Turma Relâmpago │
│ ▸ Turmas  ●    │ │☐│Emblema│Nome         │Alunos│XP sem.│Cód.│ │ ✎                        │
│ ▸ Conteúdo (3) │ │☐│ [e]   │Turma Foguete│  24  │12.380 │FOGU│ │ Código: RAIO-7K2 [copiar]│
│ ▸ Moderação (5)│ │☑│ [e]   │Turma Relâm. │  18  │ 8.420 │RAIO│ │ 18 alunos · 8.420 · 468  │
│ ▸ Configurações│ │ … paginação: ‹ 1 2 3 ›                    │ │ Tabs: Alunos|Progresso|… │
│ ▸ Auditoria    │ └───────────────────────────────────────────┘ │ …                        │
│                │                                               │ [×] fecha                │
│ ← Voltar ao app│                                               │                          │
└────────────────┴───────────────────────────────────────────────┴──────────────────────────┘
 size.side-rail   conteúdo até size.container-admin                 detalhe
```
- Trilho: item ativo com indicador `bottom-nav.indicator` à esquerda + `aria-current="page"`; contadores com Badge `new`.
- O detalhe abre ao clicar numa linha (a URL muda para `/admin/<secao>/:id`, permitindo link direto); `×` ou Esc fecha e devolve o foco à linha.
- `md` (768–1023): sem trilho (lista de seções como no mobile), tabela com colunas reduzidas, detalhe como página.

### Componentes
AdminShell, ListItem, Badge (`admin`, `new`), AdminToolbar, AdminTable, Sheet (lateral), Tabs, Button, Menu, ConfirmDialog (com motivo), Toast, Skeleton, EmptyState, ErrorState.

### Microcopy
H1 "Administração" · "Voltar ao app" · contadores: "{n} alunos", "{n} turmas", "{n} erros reportados", "{n} denúncias abertas", "Temporada até {data}", "Última ação há {tempo}" ·
`<title>` "{Seção} · Admin · BitEnglish".

### Interação
Toque/clique nos itens; teclado: trilho é `nav` com links (Tab), tabela com Tab até os controles e setas entre linhas (ver AdminTable). Atalho "/" foca a busca da seção (só fora de campos).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Contadores zerados: "Nenhuma denúncia aberta", "Nenhum erro reportado" (sem Badge). |
| **Carregando** | Skeleton dos 6 itens/contadores. |
| **Erro** | Contadores que falham mostram "—" e a seção continua acessível; falha total: ErrorState + "Tentar de novo". |
| **Sucesso** | Lista/trilho com contadores. |
| **Sem permissão** | Aluno: 404. Admin rebaixado durante a sessão: próxima ação devolve 404 e redireciona para `/inicio` com Toast "Você não tem mais acesso à administração." |

### Acessibilidade
`nav aria-label="Administração"`; `h1` por seção; detalhe lateral é `aside` com `aria-labelledby` (não modal no desktop: foco vai para o título do detalhe, Esc fecha).

### Dados
Contadores agregados (alunos, turmas, `content_reports` abertos, `reports` abertos, temporada de `settings`, última `audit_log`).

---

## Padrões comuns

### AdminToolbar e AdminTable

| Parte | Regra |
|---|---|
| Busca | TextField `search` com espera de 300 ms; busca no servidor; termo na URL (`?q=`). |
| Filtros | Chips (mobile: Sheet "Filtros" com contagem "Filtros (2)"); "Limpar filtros". Na URL. |
| Ordenação | Cabeçalho clicável com `aria-sort`; glifo `chevron-down` girado. Padrão por seção. |
| Paginação | 25 por página; "‹ Anterior" / "Próxima ›" + "Página 2 de 13" + total "312 resultados". Na URL (`?pagina=`). |
| Seleção em lote | Checkbox por linha + "selecionar página" (indeterminado); barra de ações em lote aparece fixa no rodapé: "{n} selecionados" + ações + "Limpar seleção". Seleção não atravessa páginas. |
| Linha | Altura ≥ `size.touch-target-comfortable`; clique abre o detalhe; Menu `more-vertical` com ações rápidas. |
| Mobile | Tabela vira lista de cards (campos principais + Badge de status); seleção por Checkbox no card. |
| Teclado | Tab até a tabela; ↑/↓ entre linhas (roving); Enter abre o detalhe; Espaço marca o Checkbox; Shift+F10 abre o Menu da linha. |

### Ações destrutivas
- Sempre **ConfirmDialog com campo "Motivo"** (obrigatório, 5–300 caracteres): suspender, banir, excluir conta, mudar papel, remover da turma, mover em lote,
  regenerar código, apagar mensagem, despublicar conteúdo. O motivo vai para a auditoria.
- Excluir conta de aluno exige também **confirmação digitada** (o nome de exibição da pessoa).
- Ações reversíveis mostram Toast com **"Desfazer"** por `duration.toast-visible` (desfazer também grava auditoria) e continuam reversíveis no detalhe.

### Toasts
Sucesso: "{Ação} feita." específica ("Ana Clara foi suspensa até 12/11."). Erro: "Não deu para {ação}. Tente de novo." + detalhe quando o servidor explicar
(ex.: "Você não pode remover o próprio papel de admin.").

### Permissões
- Só `role = admin`. Um admin **não pode** rebaixar a si mesmo nem se suspender/banir/excluir pela área admin (ações desativadas com o motivo "Você não pode fazer isso
  com a sua própria conta.").
- Deve existir sempre ao menos 1 admin (o servidor recusa rebaixar o último: "É preciso manter pelo menos um admin.").
