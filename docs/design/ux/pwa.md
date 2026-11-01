# PWA: offline, instalar, lembrete e nova versão (RF-14, RF-22, ADR-005, ADR-008)

Service worker próprio (`public/sw.js`): app shell mínimo, página offline e push. **Sem conteúdo offline.** Push no iPhone só com o app instalado
(iOS 16.4+).

## Política de exibição dos prompts (vale para as telas abaixo)

| Prompt | Quando mostrar | Quando **não** mostrar / parar de insistir |
|---|---|---|
| Instalar (InstallPrompt) | 1) Onboarding passo 5. 2) Se recusou: uma única nova oferta, como card no **Resultado da etapa** após concluir a 3ª etapa, no mínimo 7 dias depois da recusa. 3) Sempre disponível em Configurações › Lembrete (link "Como instalar") e no rodapé de Perfil › Configurações › Sobre ("Instalar o app"). | Já instalado (`display-mode: standalone` ou `navigator.standalone`); navegador sem suporte e não iOS Safari; recusou 2 vezes (para de oferecer espontaneamente); durante jogo, chat e admin. |
| Lembrete (PushPrompt) | 1) Onboarding passo 6. 2) Se recusou na etapa própria: card no Início no 3º dia de sequência, no mínimo 7 dias depois. 3) Sempre em Configurações (Switch). | Permissão do navegador `denied` (nunca pede de novo; só explica como liberar); iPhone sem o app instalado (mostra "instale primeiro"); recusou 2 vezes na etapa própria; já ativo. |
| Nova versão | Quando o service worker novo fica "waiting". | Durante uma partida em andamento (espera o fim da partida) e durante o envio de mensagem. |

O pedido **do navegador** (`Notification.requestPermission`) só acontece depois de "Ativar lembrete" na etapa própria — nunca ao carregar a página.

---

## Tela: Página offline

**Objetivo:** dizer com clareza que precisa de internet e oferecer tentar de novo. **Rota:** `/offline` (servida pelo service worker quando uma
navegação falha sem rede).

**Restrição técnica:** a página é **autocontida** — HTML + CSS inline, no máximo **1 SVG inline** (o Bit) e as fontes que já estão em cache (se não
estiverem, cai na pilha de sistema). Sem JavaScript de framework; um script inline mínimo para "Tentar de novo" e para ouvir o evento `online`.
Tokens: o CSS inline usa os **valores** de `src/styles/tokens.css` copiados no build da página (o frontend gera; a spec cita tokens).

### Fluxo

```mermaid
flowchart LR
  N[Navegação sem rede] --> O[/offline/]
  O -- "Tentar de novo" --> R{online?}
  R -- sim --> B[recarrega a rota que falhou]
  R -- não --> O2[mensagem: ainda sem conexão]
  O -- evento online --> B
```

### Layout

```
┌──────────────────────────────────────┐
│          [logo em texto]             │ "BitEnglish" em texto com a fonte display
│                                      │ (sem imagem extra: só 1 SVG permitido)
│     ┌──────────────┐                 │
│     │ (Bit sleeping)│                │ SVG inline bit-sleeping, size.art-lg,
│     └──────────────┘                 │ sobre mascot-plate.bg no escuro
│ H1 Sem internet por aqui             │ typography.h1, centralizado
│ O BitEnglish precisa de conexão para │ body, fg.muted
│ carregar suas etapas e salvar seu    │
│ progresso.                           │
│ [ Tentar de novo ] primary           │ button.primary.*
│ (status: Ainda sem conexão…)         │ texto que aparece após tentar
└──────────────────────────────────────┘
```
Desktop: mesma coluna centralizada (`size.dialog`). Tema escuro via `prefers-color-scheme` (a preferência salva no app não é lida aqui).

### Componentes
Versão estática de Button primary, MascotBubble (só o Bit, SVG inline), sem outros componentes.

### Microcopy
`<title>` "Sem internet · BitEnglish" · H1 "Sem internet por aqui" · texto "O BitEnglish precisa de conexão para carregar suas etapas e salvar seu progresso." ·
botão "Tentar de novo" · após tentar sem rede: "Ainda sem conexão. Confira o Wi-Fi ou os dados móveis." · voltou: "Conectado! Carregando…".

### Interação
Toque ou Enter em "Tentar de novo": desabilita por 2 s, tenta recarregar a URL original; o evento `online` recarrega sozinho.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | É o estado da página (sem conteúdo do app). |
| **Carregando** | Ao tentar: botão com texto "Tentando…" (`aria-busy`). |
| **Erro** | Continua sem rede: texto "Ainda sem conexão…" em `role="status"`. |
| **Sucesso** | Rede voltou: "Conectado! Carregando…" e recarrega a rota. |

### Acessibilidade
`lang="pt-BR"`, `h1` único, SVG com `aria-hidden="true"`, status em `role="status"`, foco inicial no botão, contraste igual aos tokens.

### Dados
Nenhum. O service worker guarda a URL que falhou para recarregar.

---

## Tela: Instalar o app (InstallPrompt)

**Objetivo:** levar o aluno a instalar o PWA. **Onde aparece:** onboarding passo 5 (embutido), card de reoferta, Sheet "Como instalar" a partir de Configurações.

### Fluxo

```mermaid
flowchart TD
  P[InstallPrompt] --> D{plataforma}
  D -- "Android/Chrome com beforeinstallprompt" --> A[Instalar o app → diálogo do navegador]
  A -->|aceitou| OK[evento appinstalled → Toast App instalado]
  A -->|recusou| NO[registra recusa]
  D -- "iOS Safari" --> I[Instruções: Compartilhar → Adicionar à Tela de Início] --> J[Já instalei / Agora não]
  D -- "iOS em outro navegador" --> IX[Abra no Safari para instalar]
  D -- "sem suporte" --> H[não mostra]
  P -- "Agora não" --> NO
```

### Layout

**Android (embutido ou card)**

```
┌──────────────────────────────────────┐
│ [app-icon] Instale o BitEnglish      │ logo/app-icon.svg size.icon-xl; h2
│ Fica na tela inicial e abre mais     │
│ rápido.                              │
│ ✓ Abre direto, sem procurar …        │
│ ✓ Ocupa pouco espaço                 │
│ [ Instalar o app ] primary           │ glifo download
│ [ Agora não ] ghost                  │
└──────────────────────────────────────┘
```

**iOS (Sheet com passos)**

```
┌──────────────────────────────────────┐
│ Instale no iPhone               [×]  │
│ 1. Toque em [share-ios] Compartilhar │ glifo share-ios dentro de um "botão
│    na barra do Safari.               │ fake" (Chip estático) para reconhecer
│ 2. Role e toque em                   │
│    [add-to-home] Adicionar à Tela de │ glifo add-to-home
│    Início.                           │
│ 3. Toque em Adicionar.               │
│ (seta pixel apontando para a barra   │ decorativa, aria-hidden; some ≥ md
│  inferior do Safari)                 │
│ [ Já instalei ] primary              │
│ [ Agora não ] ghost                  │
└──────────────────────────────────────┘
```
iOS fora do Safari: "Para instalar, abra o BitEnglish no Safari." + botão "Copiar link" (glifo `copy`).
Desktop (Chrome/Edge): card compacto com "Instalar o app" (mesmo evento); Safari no Mac: não mostra.

### Componentes
InstallPrompt (variantes embutida, card, Sheet iOS), Button, Chip (estático), Sheet, Toast.

### Microcopy
Título "Instale o BitEnglish" / iOS "Instale no iPhone" · apoio "Fica na tela inicial e abre mais rápido." · benefícios (onboarding.md) · "Instalar o app" ·
"Agora não" · passos iOS: "Toque em **Compartilhar** na barra do Safari." / "Role e toque em **Adicionar à Tela de Início**." / "Toque em **Adicionar**." ·
"Já instalei" · outro navegador: "Para instalar, abra o BitEnglish no Safari." · "Copiar link" → Toast "Link copiado." · sucesso: Toast "App instalado! Abra pela
tela inicial." · "Já instalei" sem estar instalado: aceita e não insiste (não há como verificar no iOS fora do app).

### Interação
Android: botão chama `prompt()` do evento guardado; o evento só é usado uma vez. Teclado padrão; Sheet com Esc.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem suporte / já instalado: o componente não renderiza (onboarding pula o passo). |
| **Carregando** | Botão "Instalar o app" em loading enquanto o diálogo do navegador está aberto. |
| **Erro** | `prompt()` indisponível (evento expirou): troca para instruções do navegador "Use o menu do navegador e escolha Instalar app." |
| **Sucesso** | `appinstalled` → Toast; o prompt some para sempre. |

### Acessibilidade
Glifos dos passos com texto ao lado (o nome do botão do Safari escrito); seta decorativa oculta; lista numerada `ol`.

### Dados
Recusas e datas guardadas por aparelho (`localStorage`) e, opcionalmente, no perfil [a confirmar: frontend].

---

## Tela: Ativar lembrete (PushPrompt em duas etapas)

**Objetivo:** pedir permissão de notificação só para quem quer, com contexto. **Onde aparece:** onboarding passo 6, card no Início, Switch em Configurações.

### Fluxo

```mermaid
flowchart TD
  A[Etapa própria: explicação] -- "Ativar lembrete" --> B{plataforma}
  B -- "iPhone sem instalar" --> I[Explica: instale primeiro]
  B -- "suporta push" --> C[Pedido do navegador]
  C -->|permitiu| S[subscribe → salva push_subscriptions → Toast]
  C -->|negou| N[registra negado; mostra como liberar depois]
  C -->|fechou sem responder| L[conta como Agora não]
  A -- "Agora não" --> R[registra recusa]
  S -->|falha ao salvar| E[Toast de erro + Switch volta a desligado]
```

### Layout

```
┌──────────────────────────────────────┐
│ [icons/actions/bell] Quer um lembrete│ card (Início) ou passo do onboarding
│ por dia?                             │ h2
│ Um aviso no começo da noite se você  │
│ ainda não jogou.                     │
│ ┌ prévia de notificação ───────────┐ │ recorte estático, aria-hidden
│ │ [app-icon] BitEnglish · agora    │ │
│ │ Sua sequência de 3 dias está     │ │
│ │ esperando. Bora jogar 5 minutos? │ │
│ └───────────────────────────────────┘ │
│ [ Ativar lembrete ] primary          │
│ [ Agora não ] ghost                  │
└──────────────────────────────────────┘
```

### Componentes
PushPrompt (card e embutido), Card, Button, Switch (Configurações), Toast, InlineAlert.

### Microcopy
Título "Quer um lembrete por dia?" · apoio "Um aviso no começo da noite se você ainda não jogou. Só isso." · prévia [PH] "Sua sequência de {n} dias está esperando. Bora jogar 5
minutos?" · botões "Ativar lembrete" / "Agora não" · permitido: Toast "Lembrete ativado. Até mais tarde!" · negado: "Tudo bem. Se mudar de ideia, libere as notificações
nas configurações do navegador e ative em Perfil › Configurações." · iPhone sem instalar: "No iPhone, o lembrete só funciona com o app instalado." + botão "Como instalar" ·
falha ao salvar: "Não deu para ativar o lembrete. Tente de novo."
Texto da notificação real (enviada pelo servidor, ADR-008) [PH]: título "BitEnglish" · corpo "Sua sequência de {n} dias está esperando. Bora jogar 5 minutos?" ·
sem sequência: "Que tal 5 minutos de inglês hoje?" · toque → `/inicio`.

### Interação
"Ativar lembrete" com loading enquanto o navegador pergunta e a assinatura é salva. Teclado padrão.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Já ativo ou elegível para não insistir: o card não aparece. |
| **Carregando** | Botão em loading até salvar a assinatura. |
| **Erro** | Negado (texto acima); falha ao salvar (Toast + Switch desligado); navegador sem suporte (Switch desativado com "Seu navegador não permite lembretes."). |
| **Sucesso** | Toast; Switch ligado em Configurações; card some do Início. |

### Acessibilidade
A prévia é decorativa; o pedido do navegador só após ação explícita; resultado anunciado pelo Toast.

### Dados
`push_subscriptions {endpoint, keys, user_agent}`; estado da permissão lido no cliente; recusas por aparelho.

---

## Tela: Nova versão disponível

**Objetivo:** atualizar o app quando um service worker novo estiver pronto. **Onde aparece:** Toast persistente em qualquer tela do `(app)`.

### Fluxo
SW novo em "waiting" → Toast com ação "Atualizar" → `skipWaiting` → recarrega a página atual. Se o aluno está numa partida: espera o ResultPanel
(o Toast aparece depois). "Depois": o Toast some e volta na próxima abertura do app.

### Layout
Toast (componentes.md) com glifo `refresh`, texto e dois botões: "Atualizar" (link-botão) e `close`. Posição padrão de Toast; não some sozinho.

### Componentes
Toast (com ação), Button ghost.

### Microcopy
"Nova versão do BitEnglish disponível." · "Atualizar" · `aria-label` do fechar "Depois" · após recarregar (Toast curto): "App atualizado."

### Interação
Toque/Enter em "Atualizar" recarrega; Esc ou `close` adia.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem versão nova: nada aparece. |
| **Carregando** | "Atualizar" em loading até o recarregamento. |
| **Erro** | Falha no `skipWaiting`: recarrega mesmo assim (o SW novo assume no próximo carregamento). |
| **Sucesso** | Página recarregada + Toast "App atualizado." |

### Acessibilidade
Toast `role="status"`; ação acessível por teclado; nunca recarrega sem ação do aluno.

### Dados
Eventos do service worker (`updatefound`, `statechange`, `controllerchange`).
