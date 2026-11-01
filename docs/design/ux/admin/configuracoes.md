# Admin › Configurações (RF-19)

Datas da temporada, meta diária padrão, limites do chat e flag do tutor de IA. Lidas pelo app a partir de `settings`. Padrões: [README.md](README.md).

---

## Tela: Configurações do app

**Objetivo:** ajustar parâmetros globais com segurança. **Rota:** `/admin/configuracoes`.

### Fluxo

```mermaid
flowchart LR
  A[Formulário por seção] --> B[edita campos] --> C[Salvar seção ⇢ ConfirmDialog com resumo + motivo]
  C -->|ok| D[Toast + auditoria]
  C -->|validação| E[erros de campo]
  A --> T[Tutor de IA: Switch]
  T -- "sem chave no servidor" --> X[Switch desativado + explicação]
  T -- "com chave" --> C
```
Cada seção salva separadamente (um Card = um "Salvar"), para que uma mudança não carregue outras por engano.

### Layout

**Desktop (≥ `lg`)** — coluna de formulário `size.container-app` dentro do conteúdo admin, com sumário de seções à direita (âncoras)

```
┌ trilho ┬──────────────────────────────────────────────┬ Nesta página ─────┐
│        │ H1 Configurações                              │ Temporada         │
│        │ ┌ Temporada do ranking ────────────────────┐ │ Meta diária       │
│        │ │ Início [ 01/10/2026 ]  Fim [ 31/12/2026 ]│ │ Chat              │
│        │ │ Temporada atual: 29 dias restantes        │ │ Tutor de IA       │
│        │ │ [Salvar temporada]                        │ │                   │
│        │ └───────────────────────────────────────────┘ │                   │
│        │ ┌ Meta diária padrão ──────────────────────┐ │                   │
│        │ │ (•) 5 min ( ) 10 min ( ) 15 min           │ │                   │
│        │ │ Vale para quem ainda vai fazer o onboarding│ │                  │
│        │ │ [Salvar meta]                             │ │                   │
│        │ └───────────────────────────────────────────┘ │                   │
│        │ ┌ Limites do chat ─────────────────────────┐ │                   │
│        │ │ Mensagens por minuto  [ 20 ]              │ │                   │
│        │ │ Mensagens por dia     [ 300 ]             │ │                   │
│        │ │ Tamanho máximo: 500 caracteres (fixo)     │ │                   │
│        │ │ [Salvar limites]                          │ │                   │
│        │ └───────────────────────────────────────────┘ │                   │
│        │ ┌ Tutor de IA ─────────────────────────────┐ │                   │
│        │ │ Mostrar o tutor para os alunos  [○ Desl.] │ │                   │
│        │ │ ⓘ A chave de IA não está configurada no   │ │                   │
│        │ │   servidor. O tutor continua "Em breve".  │ │                   │
│        │ └───────────────────────────────────────────┘ │                   │
└────────┴───────────────────────────────────────────────┴───────────────────┘
```
**Mobile:** os mesmos 4 Cards empilhados, sem sumário lateral; botão "Salvar" de cada Card em largura total.

### Componentes
AdminShell, Card, TextField (`date`, `number`), RadioGroup, Switch, InlineAlert, Button, ConfirmDialog (resumo + motivo), Toast, Skeleton, ErrorState.

### Microcopy

| Elemento | Texto |
|---|---|
| H1 | Configurações |
| Temporada | título "Temporada do ranking" · "Início" · "Fim" · "Temporada atual: {d} dias restantes" / "Nenhuma temporada ativa." · "Salvar temporada" |
| Erros temporada | "Informe as duas datas." · "O fim precisa ser depois do início." · "A temporada precisa ter pelo menos 7 dias." |
| Aviso temporada | ConfirmDialog: "Mudar as datas recalcula o ranking da temporada para todos." · resumo "De {antes} para {depois}" · "Motivo" · "Salvar" |
| Meta | título "Meta diária padrão" · opções "5 min" / "10 min" / "15 min" · "Vale para quem ainda vai fazer o onboarding. Quem já escolheu continua com a própria meta." · "Salvar meta" |
| Chat | título "Limites do chat" · "Mensagens por minuto" · "Mensagens por dia" · "Tamanho máximo: 500 caracteres (fixo)" · "Salvar limites" |
| Erros chat | "Use um número entre 1 e 60." (por minuto) · "Use um número entre 10 e 1.000." (por dia) · "O limite por dia precisa ser maior que o por minuto." |
| Tutor | título "Tutor de IA" · Switch "Mostrar o tutor para os alunos" · sem chave: "A chave de IA não está configurada no servidor. O tutor continua \"Em breve\"." · com chave, ao ligar: ConfirmDialog "Ligar o tutor de IA?" · "Cada conversa tem custo na API de IA, com limite diário por aluno." · "Motivo" · "Ligar tutor" |
| Toasts | "Temporada salva." · "Meta padrão salva." · "Limites do chat salvos." · "Tutor de IA ligado." / "Tutor de IA desligado." |
| Sair com alterações | ConfirmDialog "Descartar alterações?" · "Você mudou {seção} e não salvou." · "Continuar editando" / "Descartar" |

### Interação
"Salvar" de cada Card só habilita com alteração; Enter num campo salva o Card dele (abre o ConfirmDialog). Teclado: Tab pelos campos; setas no RadioGroup; Espaço no Switch.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | `settings` sem valores: campos com os padrões do PLANO (meta 10, 20/min, 300/dia) e InlineAlert info "Valores padrão. Salve para confirmar."; temporada vazia: "Nenhuma temporada ativa." |
| **Carregando** | Skeleton de 4 Cards. |
| **Erro** | Carregar: ErrorState. Salvar: InlineAlert danger no Card ("Não deu para salvar. Nada foi alterado.") com os valores mantidos. |
| **Sucesso** | Toast; botão volta a desabilitado; valor novo vale para todos (chat: imediato; meta: novos onboardings; temporada: ranking recalculado). |

### Acessibilidade
Cada Card é `section` com `h2`; ajuda ligada aos campos; Switch desativado com motivo em texto (`aria-describedby`); datas em campo nativo com formato acessível.

### Dados
`settings` (`season_start`, `season_end`, `default_daily_goal`, `chat_rate_per_minute`, `chat_rate_per_day`, `ai_tutor_enabled`), flag do servidor `ai_key_configured`;
`admin_update_settings`; auditoria.
