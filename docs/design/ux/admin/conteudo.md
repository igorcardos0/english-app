# Admin › Conteúdo (RF-17, ADR-007)

Navegar níveis → etapas → palavras, editar, publicar/despublicar, ver erros reportados pelos alunos (RF-25) e "Gerar com IA" (ativo só com a chave de IA
configurada; senão ComingSoonBadge). Padrões: [README.md](README.md).

---

## Tela: Conteúdo (navegação, edição e publicação)

**Objetivo:** corrigir e controlar o que os alunos estudam. **Rotas:** `/admin/conteudo`, `/admin/conteudo/nivel/[id]`, `/admin/conteudo/etapa/[id]`,
`/admin/conteudo/palavra/[id]`, `/admin/conteudo/erros`.

### Fluxo

```mermaid
flowchart TD
  A[/admin/conteudo/] --> T{Tabs}
  T -- "Trilha" --> N[Níveis] --> E[Etapas do nível] --> P[Palavras e frases da etapa] --> W[Editar palavra]
  T -- "Erros reportados" --> R[Fila de reports] --> W
  R --> RS[Marcar como resolvido / Descartar]
  N & E & W --> PB[Publicar / Despublicar ⇢ ConfirmDialog + motivo]
  A --> G{Gerar com IA}
  G -- "chave configurada" --> GD[Dialog: escolher nível + nº de etapas → rascunho despublicado]
  G -- "sem chave" --> CS[botão desativado + ComingSoonBadge]
```

### Layout

**Desktop (≥ `lg`)** — 3 colunas (navegador em colunas + editor)

```
┌ trilho ┬────────────────────────────────────────────────────────────────────────────────────┐
│        │ H1 Conteúdo                          [✨ Gerar com IA] [Em breve] (desativado)       │
│        │ Tabs: [Trilha]  Erros reportados (3)                                                │
│        │ ┌ Níveis ─────────┐┌ Etapas · Nível 2 ──┐┌ Etapa 5 · Palavras (10) ───────────────┐ │
│        │ │ Nível 1 · A1  ● ││ 1  Publicada  ✓    ││ ● Publicada   [Despublicar etapa]       │ │
│        │ │ Nível 2 · A1 ▶ ││ 5  Publicada  ▶    ││ ┌─────────┬──────────┬──────┬────┬──┐  │ │
│        │ │ Nível 3 · A2  ● ││ 6  Despublicada ○  ││ │EN       │PT        │Classe│Emo.│⚑ │  │ │
│        │ │ …               ││ …                  ││ │kitchen  │cozinha   │subst.│🍳  │2 │  │ │
│        │ └─────────────────┘└────────────────────┘│ │bedroom  │quarto    │subst.│🛏  │  │  │ │
│        │                                          │ └─────────┴──────────┴──────┴────┴──┘  │ │
│        │                                          │ Frases da etapa (5)                     │ │
│        │                                          │ Jogos compatíveis: 11 de 12 (falta …)   │ │
│        │                                          └─────────────────────────────────────────┘ │
└────────┴────────────────────────────────────────────────────────────────────────────────────┘
Editar palavra: Sheet lateral (desktop) / página (mobile).
```
Status sempre com texto + glifo: "Publicada" (`check`, `color.fg.success`), "Despublicada" (`eye-off`, `color.fg.muted`). Coluna ⚑ = nº de reports abertos (glifo `flag`).

**Editor de palavra (Sheet lateral / página no mobile)**

```
┌ Editar palavra ─────────────────── [×] ┐
│ Inglês         [ kitchen          ]    │ TextField, lang=en
│ Português      [ cozinha          ]    │
│ Classe         [ substantivo ▾    ]    │ Select
│ Emoji          [ 1f373 ] prévia 🍳     │ código Twemoji + prévia; "Sem emoji" possível
│ Frase (EN)     [ I cook dinner in the kitchen. ] │ multiline, lang=en
│ Frase (PT)     [ Eu faço o jantar na cozinha.  ] │
│ Distratores    [ bedroom ][ garden ][ window ]   │ 3 TextFields, lang=en
│ Pista cruzadas [ A room where you cook. ]  0/60  │ lang=en
│ Respostas aceitas (opcional) [ + adicionar ]     │ chips
│ ⓘ Serve para: Memória, Caça-palavras, Forca… (11)│ compatibilidade calculada (InlineAlert info)
│ ⚠ Não serve para Imagem → palavra: sem emoji.    │ InlineAlert warning quando aplicável
│ Reports abertos (2): "Tradução errada" · ver     │
│ Motivo da alteração [            ]               │ obrigatório
│ [Cancelar]                     [Salvar palavra]  │
└──────────────────────────────────────────────────┘
```

**Mobile:** Tabs "Trilha" / "Erros reportados"; navegação em pilha: lista de níveis → página do nível (etapas) → página da etapa (palavras em cards) → editor em página.
"Gerar com IA" no topo da lista de níveis.

**Aba Erros reportados** (desktop: tabela; mobile: cards)

| Coluna | Conteúdo |
|---|---|
| Palavra | "kitchen — cozinha" (link para o editor) |
| Motivo | "Tradução errada" (+ texto do aluno, truncado) |
| Jogo | ícone + nome do jogo onde foi reportado |
| Reports | quantidade de alunos que reportaram a mesma palavra/motivo |
| Quando | relativo |
| Ações | "Editar palavra" · "Despublicar palavra" · "Marcar como resolvido" · "Descartar" |

Os relatos **não mostram quem reportou** (só a contagem).

### Componentes
AdminShell, Tabs, AdminTable, AdminToolbar, ListItem, Badge (status, `new`), ComingSoonBadge, Sheet, TextField, Select, Chip, InlineAlert, Button, ConfirmDialog (motivo), Dialog
("Gerar com IA"), Toast, Skeleton, EmptyState, ErrorState.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 / Tabs | "Conteúdo" / "Trilha" · "Erros reportados ({n})" |
| Colunas | "Níveis" · "Etapas · Nível {N}" · "Etapa {M} · Palavras ({n})" · "Frases da etapa ({n})" |
| Status | "Publicada" · "Despublicada" |
| Compatibilidade | "Jogos compatíveis: {k} de 12" · "Falta para: {jogos}" |
| Publicar | ConfirmDialog "Publicar {item}?" · "Os alunos passam a ver este conteúdo." · "Motivo" · "Publicar" |
| Despublicar | "Despublicar {item}?" · etapa/nível: "Alunos que estão nesta etapa pulam para a próxima disponível. O progresso já feito é mantido." · palavra: "A palavra sai dos jogos e das revisões." · "Motivo" · "Despublicar" |
| Editor | "Editar palavra" · rótulos "Inglês", "Português", "Classe gramatical", "Emoji (código Twemoji)", "Frase em inglês", "Frase em português", "Distratores", "Pista das cruzadas", "Respostas aceitas (opcional)", "Motivo da alteração" · "Salvar palavra" · Toast "Palavra salva." |
| Validação do editor | "Preencha o inglês." · "Preencha o português." · "A frase em inglês precisa conter a palavra exatamente uma vez." · "Os distratores precisam ser diferentes da palavra e entre si." · "A pista tem no máximo 60 caracteres." · "Código de emoji não encontrado." · `name_filtered`/palavrão: "Este texto tem um termo bloqueado." |
| Erros reportados | motivos (iguais ao Sheet do jogo) · "Editar palavra" · "Despublicar palavra" · "Marcar como resolvido" · "Descartar" · Toast "Report resolvido." |
| Gerar com IA (sem chave) | botão desativado "Gerar com IA" + ComingSoonBadge "Em breve" + texto ao focar/tocar: "Disponível quando a chave de IA estiver configurada." |
| Gerar com IA (com chave) | Dialog "Gerar etapas com IA" · "Nível" (Select) · "Quantas etapas" (1–3) · aviso "O conteúdo gerado entra como rascunho despublicado. Revise antes de publicar. Cada geração tem custo na API de IA." · "Gerar" · progresso "Gerando… isso pode levar alguns minutos." · sucesso "{n} etapas geradas como rascunho." · erro "A geração falhou. Nada foi salvo. Tente de novo." |

### Interação
- Desktop: clicar num nível carrega a coluna de etapas; clicar numa etapa carrega palavras; clicar numa palavra abre o editor lateral. Breadcrumb acima das colunas
  ("Nível 2 › Etapa 5") para leitor de tela e teclado.
- Editor: alterações não salvas → ConfirmDialog "Descartar alterações?" ao fechar. Compatibilidade recalcula ao editar (no cliente, com a tabela de restrições de
  jogos/README.md).
- Teclado: Tab entre colunas; setas dentro de cada lista; Enter abre; Esc fecha o editor.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem níveis (banco sem seed): EmptyState glifo `book` "Nenhum conteúdo carregado" · "Rode o importador do pacote de conteúdo." Erros reportados vazio: "Nenhum erro reportado. Tudo certo por aqui." |
| **Carregando** | Skeleton por coluna; editor com Skeleton de campos. |
| **Erro** | Coluna que falha: InlineAlert com "Tentar de novo" dentro dela. Salvar falhou: InlineAlert no editor (dados mantidos). Publicação falhou: Toast de erro. |
| **Sucesso** | Toasts; status e contadores atualizam; publicação revalida o cache de etapa (ADR-005). |
| Gerar com IA desligado | ComingSoonBadge (estado padrão do MVP). |

### Acessibilidade
Colunas como `nav` aninhadas com `aria-label` ("Níveis", "Etapas", "Palavras") e item atual `aria-current="true"`; campos com `lang="en"` onde o conteúdo é inglês; status com texto;
botão desativado de IA continua focável (`aria-disabled`) para explicar.

### Dados
`levels`, `stages`, `words`, `stage_words`, `sentences` (com `published`), `content_reports` (motivo, jogo, contagem, status), `admin_set_published`, edição de palavra
(RPC admin a confirmar), flag `ai_generation_available` (servidor: existe `ANTHROPIC_API_KEY`).
