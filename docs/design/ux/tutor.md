# Tutor de IA — "Em breve" (RF-21, ADR-007)

A integração com o Claude existe no servidor, desligada por `AI_TUTOR_ENABLED=false`. A interface **não** tem formulário ativo: só explica o que
vem aí. Entradas (navegacao.md §3.2): card em Estudar e item "Tutor de IA" na lista do Chat.

---

## Tela: Tutor de IA (Em breve)

**Objetivo:** apresentar o recurso futuro sem frustrar e devolver o aluno ao estudo. **Ação principal:** "Continuar estudando". **Rota:** `/tutor`.

### Fluxo

```mermaid
flowchart LR
  E[Estudar › card Tutor] --> T[/tutor Em breve/]
  C[Chat › Tutor de IA] --> T
  T -- "Continuar estudando" --> S[/estudar/]
  T -- "Praticar no chat" --> CH[/chat/geral/]
  T -- voltar --> O[origem]
```
Futuro (fora do MVP): com `ai_tutor_enabled = true`, `/tutor` vira a conversa; esta tela deixa de existir.

### Layout

```
┌──────────────────────────────────────┐
│ [←]  Tutor de IA                     │ sub-rota; h1 = "Tutor de IA"
├──────────────────────────────────────┤
│ [features/ai-tutor size.icon-xl]     │ ícone ilustrado (-on-dark no escuro)
│ [Em breve]                           │ ComingSoonBadge
│ H2 Converse em inglês com uma IA     │
│ texto: o que vai fazer (3 itens)     │ lista com glifo check
│ ✓ Conversa por texto, no seu ritmo   │
│ ✓ Corrige seus erros com explicação  │
│ ✓ Usa as palavras que você estudou   │
│ ┌ prévia (desativada) ─────────────┐ │ Card color.bg.surface-sunken, inert:
│ │ (Bit) "Hi! What did you learn    │ │ MascotBubble thinking, lang=en
│ │       today?"                    │ │ campo fake com cadeado (glifo lock)
│ │ [🔒 Em breve                   ] │ │ — não é um input
│ └───────────────────────────────────┘ │
│ Enquanto isso, pratique com outros   │
│ alunos no chat.                      │
│ [ Continuar estudando ] primary      │
│ [ Praticar no chat ] secondary       │
└──────────────────────────────────────┘
```
≥ `lg`: coluna `size.container-app` centralizada; prévia à direita do texto.

### Componentes
AppHeader, ComingSoonBadge, MascotBubble (`thinking`), Card, Button (primary, secondary).

### Microcopy

| Elemento | Texto |
|---|---|
| `<title>` / H1 | Tutor de IA · BitEnglish / Tutor de IA |
| Badge | Em breve |
| H2 | Converse em inglês com uma IA |
| Itens | "Conversa por texto, no seu ritmo" · "Corrige seus erros com explicação" · "Usa as palavras que você estudou" |
| Prévia (`lang="en"`) | "Hi! What did you learn today?" |
| Campo da prévia | "Em breve" (com glifo `lock`) |
| Apoio | "Enquanto isso, pratique com outros alunos no chat." |
| Botões | "Continuar estudando" · "Praticar no chat" |

### Interação
Toque/teclado só nos dois botões e no voltar; a prévia é `inert` (não focável, não recebe toque).

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | É o próprio estado da tela (recurso indisponível). |
| **Carregando** | Página estática dentro do app: sem busca; Skeleton não necessário. |
| **Erro** | Não há chamada; se a leitura da flag falhar, mostra esta mesma tela (padrão seguro = "Em breve"). |
| **Sucesso** | Tela exibida; os botões levam ao estudo/chat. |
| Sem turma / suspenso | "Praticar no chat" leva à sala Geral; suspenso: botão secundário some e o apoio troca para "Enquanto isso, continue praticando nos jogos." |

### Acessibilidade
`h1` "Tutor de IA"; Badge lido junto do título ("Tutor de IA, em breve"); prévia `aria-hidden="true"` (é ilustração); nenhum campo de texto falso focável.

### Dados
`settings.ai_tutor_enabled` (lido no servidor). Nenhuma chamada à API de IA com a flag desligada (critério do PLANO O3-FE-03).
