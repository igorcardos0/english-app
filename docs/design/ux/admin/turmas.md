# Admin › Turmas (RF-16)

Criar/editar (nome e emblema com EmblemPicker 8 símbolos × 3 cores), código de convite com copiar, gerar/regenerar (o antigo para de funcionar), membros, mover em
lote, remover. Referência de estilo: mockup admin (lista de turmas + painel da turma). Padrões: [README.md](README.md).

---

## Tela: Turmas (lista, criar/editar e detalhe)

**Objetivo:** organizar turmas e seus alunos. **Rotas:** `/admin/turmas`, `/admin/turmas/[id]`, `/admin/turmas/nova`.

### Fluxo

```mermaid
flowchart TD
  L[Lista de turmas] --> N[+ Nova turma ⇢ Dialog: nome + EmblemPicker] --> C[criada com código gerado]
  L --> D[Detalhe da turma]
  D --> E[Editar nome/emblema ⇢ Dialog]
  D --> CP[Copiar código / Copiar link de convite]
  D --> RG[Regenerar código ⇢ ConfirmDialog + motivo]
  D --> T{Tabs}
  T -- Alunos --> M[selecionar → Mover para turma / Remover da turma ⇢ motivo]
  T -- Progresso --> P[XP semana, média, posição, etapas]
  T -- Configurações --> CF[nome, emblema; arquivar fora do MVP]
```

### Layout

**Desktop (≥ `lg`)** — lista à esquerda, detalhe à direita (como no mockup)

```
┌ trilho ┬───────────────────────────────────┬ detalhe da turma ─────────────────────────┐
│        │ H1 Turmas                          │ [Emblem art-sm] Turma Relâmpago  [✎]     │
│        │ Gerencie turmas, alunos e o        │ Código de convite                         │
│        │ progresso.                         │ [ RAIO-7K2             ] [copy] [refresh] │ typography.number
│        │ [+ Nova turma] primary             │ [Copiar link de convite] ghost            │ /t/RAIO-7K2
│        │ [🔍 Buscar turma]                  │ ┌stat┐ ┌stat┐ ┌stat┐                     │
│        │ ┌ [e] Turma Foguete          ⋮ ┐   │ │ 18 │ │8.420│ │468 │                    │
│        │ │ 24 alunos · 12.380 XP        │   │ │alun│ │XP s.│ │méd.│                    │
│        │ │ FOGU-9T3 [copy]              │   │ └────┘ └────┘ └────┘                     │
│        │ ├ [e] Turma Relâmpago (sel.) ⋮ ┤   │ Tabs: [Alunos] Progresso  Configurações   │
│        │ │ 18 alunos · 8.420 XP         │   │ [🔍 Buscar aluno]                         │
│        │ │ RAIO-7K2 [copy]              │   │ ☑ [av] Ana Clara      1.240 XP   ⋮        │
│        │ └ …                            ┘   │ ☑ [av] Bruno Lima       980 XP   ⋮        │
│        │                                    │ ☐ [av] Diego Alves      870 XP   ⋮        │
│        │                                    │ ┌ 2 alunos selecionados       [🗑] ┐      │ barra de lote
│        │                                    │ │ Mover para… [Selecionar turma ▾] │      │
│        │                                    │ │ [ Mover alunos ] primary         │      │
│        │                                    │ └──────────────────────────────────┘      │
└────────┴────────────────────────────────────┴──────────────────────────────────────────┘
```
Card da turma selecionada: Card `highlight`. Lista ordenada por XP da semana (desc).

**Mobile**

```
┌──────────────────────────────────────┐
│ [←] Turmas            [+ Nova turma] │ Button primary sm (ícone plus + texto)
│ [🔍 Buscar turma                  ]  │
│ ┌ [e] Turma Foguete            ⋮ ┐   │ cards; toque → detalhe (página)
│ │ 24 alunos · 12.380 XP          │   │
│ │ FOGU-9T3 [copy]                │   │
│ └────────────────────────────────┘   │
└──────────────────────────────────────┘
Detalhe mobile: cabeçalho (emblema, nome, editar), código + copiar/regenerar, 3 StatCards, Tabs; na aba Alunos a barra de lote
fica fixa no rodapé.
```

**Dialog Nova/Editar turma**

```
┌ Nova turma ──────────────────── [×] ┐
│ Nome da turma                       │ TextField 3–30 caracteres, contador
│ [ Turma Relâmpago            ]      │
│ Emblema                             │ EmblemPicker
│ Símbolo: [crown][flame][lightning]  │ grade 4 × 2
│          [mountain][planet][rocket] │
│          [stars][wave]              │
│ Cor:  (•) Colorido ( ) Cinza ( ) Marinho │
│ Prévia: [emblema grande]            │ Emblem size.art-sm
│ O código de convite é gerado        │ caption
│ automaticamente.                    │
│ [Cancelar]           [Criar turma]  │
└─────────────────────────────────────┘
```

### Componentes
AdminShell, AdminToolbar, Card (interactive, highlight), Emblem, EmblemPicker, TextField, IconButton (`copy`, `refresh`, `edit`, `more-vertical`), StatCard, Tabs, AdminTable
(membros), Checkbox, Select, Button, Dialog, ConfirmDialog (motivo), Menu, Toast, Skeleton, EmptyState, ErrorState.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 / apoio | "Turmas" / "Gerencie turmas, alunos e o progresso." |
| Botão | "Nova turma" |
| Card | "{n} alunos · {xp} XP" (XP da semana) · código |
| Copiar | `aria-label` "Copiar código RAIO-7K2" · Toast "Código copiado." · "Copiar link de convite" · Toast "Link copiado." |
| Regenerar | `aria-label` "Gerar novo código" · ConfirmDialog "Gerar um novo código para {turma}?" · "O código {antigo} vai parar de funcionar na hora. Quem já está na turma continua nela." · "Motivo" · "Gerar novo código" · Toast "Novo código: {novo}." |
| StatCards | "alunos" · "XP na semana" · "XP médio por aluno" |
| Tabs | "Alunos" · "Progresso" · "Configurações" |
| Progresso | "{p}º no ranking da semana" · "{p}º na temporada" · lista de alunos com etapa atual e XP da semana |
| Dialog | "Nova turma" / "Editar turma" · "Nome da turma" · "Emblema" · "Símbolo" · "Cor" · opções "Colorido" / "Cinza" / "Marinho" · nomes dos símbolos (rótulos): Coroa, Chama, Raio, Montanha, Planeta, Foguete, Estrelas, Onda · "O código de convite é gerado automaticamente." · "Criar turma" / "Salvar" |
| Erros do Dialog | "Dê um nome à turma." · "Use de 3 a 30 caracteres." · "Já existe uma turma com esse nome." · `name_filtered`: "Esse nome não é permitido." |
| Lote | "{n} alunos selecionados" · "Mover para…" · "Selecionar turma" · "Mover alunos" · IconButton `trash` "Remover da turma" · ConfirmDialogs com motivo · Toasts "{n} alunos movidos para {turma}." / "{n} alunos removidos da turma." |
| Menu do aluno | "Ver pessoa" (→ Pessoas) · "Mover para outra turma" · "Remover da turma" |

### Interação
- Desktop: clicar num card abre o detalhe à direita; Dialog de criação devolve o foco ao novo card criado (selecionado).
- Copiar usa a API de área de transferência; se falhar: o código fica selecionado no campo com "Copie com Ctrl+C".
- Teclado: setas na lista de turmas; Tabs com setas; seleção de alunos com Espaço; EmblemPicker com setas.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Nenhuma turma: EmptyState sem mascote (o Bit não aparece no admin), com o glifo `icons/ui/users.svg` em `size.icon-glyph-lg`: "Nenhuma turma ainda" · "Crie a primeira e compartilhe o código com os alunos." · "Nova turma". Turma sem alunos: "Ninguém entrou nesta turma ainda. Compartilhe o código {código}." + "Copiar código". |
| **Carregando** | Skeleton de 4 cards + detalhe (cabeçalho, código, 3 StatCards, 6 linhas). |
| **Erro** | Lista: ErrorState. Ação: Toast de erro; Dialog mantém os dados. Regenerar falhou: o código antigo continua valendo (texto do Toast diz isso). |
| **Sucesso** | Toasts da tabela; card e detalhe atualizados. |

### Acessibilidade
EmblemPicker com dois `radiogroup` rotulados e prévia anunciada; código com `aria-label` soletrado; barra de lote anuncia a contagem (`role="status"`).

### Dados
`classes` (nome, `emblem_symbol`, `emblem_color`, `invite_code`), membros com XP semanal, `get_ranking` por turma, RPCs `admin_create_class`/`update`,
`admin_regenerate_invite_code`, `admin_move_user` (lote), remoção de membro; auditoria.
