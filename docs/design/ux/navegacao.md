# Navegação e arquitetura de informação

Requisitos: RF-04 (atalho do chat no Início), RF-12 (chat), RF-13 (Admin em Configurações), RF-21 (Tutor "Em breve").

## 1. Mapa do app

```mermaid
flowchart TD
  subgraph MKT["(marketing) — sem login"]
    L["/ Landing"] --> T["/termos"]
    L --> P["/privacidade"]
  end
  subgraph AUTH["(auth)"]
    E["/entrar"] --> MFA["/entrar/verificacao (admin com MFA)"]
    C["/cadastrar"] --> V["/verificar-email"]
    E --> R["/recuperar-senha"] --> RS["/redefinir-senha"]
  end
  L -- "Começar grátis" --> C
  L -- "Entrar" --> E
  V -- "link do e-mail" --> ONB["/onboarding (6 passos)"]
  E -- "1º acesso" --> ONB
  E -- "já fez onboarding" --> INI
  ONB --> INI

  subgraph APP["(app) — BottomNav: Início · Estudar · Jogos · Ranking · Perfil"]
    INI["/inicio"]
    EST["/estudar (trilha)"] --> ETA["/estudar/etapa/:id"] --> JOGO["jogo da etapa (modo foco)"] --> RES["resultado da etapa"]
    EST --> REV["/revisao"] --> JOGOR["Quiz relâmpago ou Ligar pares (modo foco)"]
    EST --> TUT["/tutor (Em breve)"]
    JOG["/jogos (hub)"] --> JSL["/jogos/:slug (escolher etapa)"] --> JOGOL["jogo livre (modo foco)"]
    RAN["/ranking"] --> TUR["/turma · /turma/entrar"]
    PER["/perfil"] --> CONQ["/perfil/conquistas"]
    PER --> CFG["/perfil/configuracoes"] --> DEL["excluir conta"]
    CFG --> SEG["segurança (MFA, só admin)"]
    CFG --> ADM
    CHAT["/chat (lista de salas)"] --> SG["/chat/geral"]
    CHAT --> ST["/chat/turma"]
    CHAT --> DM["/chat/dm/:id"]
    CHAT --> TUT
    PUB["/u/:id perfil público"] --> DM
  end
  INI --> EST
  INI --> REV
  INI --> TUR
  INI --> CHAT
  RAN --> PUB
  RAN -- "Chat da turma" --> ST

  subgraph ADMG["admin — AdminShell (só papel admin)"]
    ADM["/admin"] --> AP["Pessoas"]
    ADM --> AT["Turmas"]
    ADM --> AC["Conteúdo"]
    ADM --> AM["Moderação"]
    ADM --> ACF["Configurações"]
    ADM --> AA["Auditoria"]
  end
```

## 2. Navegação principal: BottomNav (5 itens, fixa)

| Ordem | Rótulo | Rota | Ícone (inativo / ativo) | Destino |
|---|---|---|---|---|
| 1 | Início | `/inicio` | `icons/nav/home-inactive.svg` / `icons/nav/home-active.svg` | Resumo do dia |
| 2 | Estudar | `/estudar` | `icons/nav/study-inactive.svg` / `icons/nav/study-active.svg` | Trilha, revisão, Tutor |
| 3 | Jogos | `/jogos` | `icons/nav/games-inactive.svg` / `icons/nav/games-active.svg` | Hub dos 12 jogos (jogo livre) |
| 4 | Ranking | `/ranking` | `icons/nav/ranking-inactive.svg` / `icons/nav/ranking-active.svg` | Pessoas/Turmas |
| 5 | Perfil | `/perfil` | `icons/nav/profile-inactive.svg` / `icons/nav/profile-active.svg` | Perfil, conquistas, configurações, Admin |

- Item ativo: ícone `-active`, rótulo `bottom-nav.fg-active`, indicador `bottom-nav.indicator` (barra inferior) e `aria-current="page"`.
  Inativo: `bottom-nav.fg`. Cada item ocupa 1/5 da largura (≥ 72 em 360) × `size.bottom-nav` — acima de `size.touch-target`.
- Tocar no item já ativo rola a tela até o topo (e, numa sub-rota da aba, volta para a raiz da aba).
- O item ativo também fica ativo nas sub-rotas da aba (ex.: `/estudar/etapa/…` acende "Estudar"; `/perfil/configuracoes` acende "Perfil").
- `/chat/**` e `/u/:id` não acendem nenhum item (são alcançados pelo AppHeader e por links).

## 3. Decisão: onde ficam o Chat e o Tutor

### 3.1 Chat — **hipótese do lead validada, com um ajuste**

**Decisão:**
1. **IconButton "Chat" no AppHeader**, à direita do StreakCounter, presente nas 5 abas principais. Glifo `icons/ui/message.svg`,
   `size.touch-target`, com `Badge` `badge.new` mostrando não lidas (1–9, depois "9+"). Rótulo acessível: "Chat, 3 mensagens não lidas"
   (ou "Chat" sem não lidas). Leva a `/chat`.
2. **Atalho no Início** (RF-04): card compacto "Chat" com a última atividade ("3 novas na sala da turma") e botão "Abrir chat".
3. **Botão "Chat da turma"** no card da turma do Início e na linha/topo "Sua turma" do Ranking › Turmas → `/chat/turma`.
4. **"Enviar mensagem"** no perfil público (`/u/:id`) → abre/cria a DM. Também a partir do menu de uma mensagem ("Ver perfil").
5. **Ajuste ao lado da hipótese:** no desktop (≥ `lg`) o Chat vira um **6º item do trilho lateral** (abaixo de Perfil, separado por
   divisor), porque ali há espaço vertical e o header fica mais limpo; o IconButton do header some nesse breakpoint.

**Por quê:** o chat é social e secundário ao estudo (o objetivo nº 1 do PLANO é o hábito diário de estudo), mas precisa estar a
um toque em qualquer aba para o aluno em turma (persona 2). O contador no header dá visibilidade sem roubar uma aba de estudo.

**Alternativas consideradas e descartadas:**

| Alternativa | Por que foi descartada |
|---|---|
| Chat como 6º item da BottomNav | Em 360 cada item cairia para 60 de largura com rótulos longos ("Ranking", "Estudar") quebrando; diretrizes de navegação inferior recomendam 3–5 destinos; o briefing fixa 5 itens. |
| Trocar "Jogos" por "Chat" na BottomNav | Jogos é o núcleo do produto (RF-06) e o caminho do jogo livre; perderia descoberta. |
| Chat dentro da aba Ranking (sub-aba) | Esconde DMs e a sala geral, que não têm relação com ranking; o aluno sem turma nunca acharia o chat. |
| Botão flutuante (FAB) | Cobre conteúdo dos cards e conflita com a barra de ações dos jogos e com a BottomNav; mais um alvo fixo no polegar. |
| Chat dentro do Perfil | Dois toques para uma função diária; perfil é sobre "mim", não sobre conversas. |

### 3.2 Tutor de IA — **hipótese do lead validada e ampliada**

**Decisão:**
1. **Card "Tutor de IA · Em breve"** na tela Estudar, depois do card de Revisão e antes da trilha (ícone `icons/features/ai-tutor.svg`,
   `ComingSoonBadge`), levando a `/tutor` (tela explicativa, sem formulário).
2. **Item fixo "Tutor de IA" na lista de salas do Chat**, último item, com `ComingSoonBadge` e o mesmo destino `/tutor`. Atende o
   "entrada no menu" do RF-21: a lista de conversas é o menu natural de um tutor que conversa por texto, e prepara o lugar onde ele
   vai morar quando a flag ligar.
3. Quando `ai_tutor_enabled` virar verdadeiro (futuro), o badge some e `/tutor` vira a conversa — sem mudar a navegação.

**Alternativas descartadas:**

| Alternativa | Por que foi descartada |
|---|---|
| Item na BottomNav | Função inexistente hoje ocupando um dos 5 lugares; frustra o toque. |
| Só no Perfil/Configurações | Ninguém procura um recurso de estudo em configurações. |
| Banner no Início | Compete com "Continuar" (ação principal do dia) e vira ruído diário. |

## 4. AppHeader por contexto

| Contexto | Esquerda | Centro/Título | Direita |
|---|---|---|---|
| Abas principais (Início, Estudar, Jogos, Ranking, Perfil) | `logo/symbol.svg` (escuro: `logo/symbol-white.svg`), link para `/inicio`, `aria-label="BitEnglish, ir para o Início"` | — (o `h1` fica no conteúdo) | StreakCounter (link para `/perfil`) + IconButton Chat |
| Sub-rotas (etapa, turma, conquistas, configurações, perfil público, tutor, chat lista) | IconButton voltar (`icons/ui/arrow-left.svg`, "Voltar") | Título da tela `typography.title` (é o `h1`) | Ação contextual (ex.: `more-vertical`) ou nada |
| Sala de chat | Voltar | Nome da sala + subtítulo | `more-vertical` (bloquear/denunciar em DM) |
| Jogo | GameHUD substitui o AppHeader (jogos/README.md) | | |
| Admin | AdminShell (admin/README.md) | | |

## 5. Comportamento de voltar

| Onde | Botão voltar do app | Voltar do sistema/navegador |
|---|---|---|
| Raiz de uma aba | não existe | sai do app/volta ao histórico do navegador (comportamento nativo) |
| Sub-rota | `router.back()`; se não há histórico do app (abriu por deep link), vai para a raiz da aba | igual |
| Jogo em andamento | abre a **pausa** (não sai) | abre a pausa; o histórico recebe uma entrada de guarda ao iniciar a partida para interceptar |
| Pausa aberta | "Sair do jogo" pede confirmação | fecha a pausa (volta ao jogo) |
| Resultado do jogo/etapa | vai para a etapa (ou Início se veio dele) | igual; nunca volta para dentro da partida concluída |
| Onboarding | volta um passo (passo 1: sem voltar) | igual |
| Dialog/Sheet aberto | — | fecha a sobreposição primeiro |
| Formulário com alteração não salva (configurações, admin) | ConfirmDialog "Descartar alterações?" | igual (`beforeunload` só no admin) |

## 6. Modo foco (o que some)

| Tela | BottomNav | AppHeader | Observação |
|---|---|---|---|
| Jogo (etapa, livre, revisão) | some | trocado pelo GameHUD | Barra de ações do jogo ocupa o rodapé com safe area |
| Resultado do jogo/etapa | some | só "Fechar" (`close`) | Celebrações em fila |
| Sala de chat no mobile | some | header da sala | ChatComposer fica no rodapé e sobe com o teclado |
| Onboarding | some | barra de progresso + voltar + "Pular" quando houver | |
| Auth | some | logo centralizado | |
| Admin | some | AdminShell | Link "Voltar ao app" |
| Página offline / conta bloqueada / 404 | some | logo | |

## 7. Deep links

| Entrada | Destino logado | Destino deslogado |
|---|---|---|
| `/t/RAIO-7K2` (link de convite que o admin pode compartilhar) | `/turma/entrar?codigo=RAIO-7K2` com o campo preenchido e foco em "Entrar na turma" | `/cadastrar?codigo=RAIO-7K2` → após verificar e-mail, o onboarding abre o passo Turma já preenchido. Em `/entrar`, o código é preservado em `?voltar=` |
| Notificação push de sequência | `/inicio` (o service worker foca a janela aberta ou abre uma nova) | `/entrar?voltar=/inicio` |
| Link de confirmação de e-mail | `/auth/callback` → `/onboarding` (1º acesso) ou `/inicio` | idem |
| Link de redefinição de senha | `/auth/callback` → `/redefinir-senha` | idem |
| `/admin/**` com papel aluno | 404 | `/entrar?voltar=/admin` e, após login como aluno, 404 |
| Qualquer rota `(app)` sem onboarding concluído | `/onboarding` (no passo em que parou) | `/entrar` |

O parâmetro `voltar` só aceita caminhos internos começando com `/` (evita redirecionamento aberto).

## 8. Onde fica o Admin

- Caminho: **Perfil → Configurações → seção "Administração" → item "Admin"** (glifo `icons/ui/shield.svg`, `Badge` `badge.admin` "Admin").
- O item só é renderizado se `profiles.role = 'admin'` (decisão do servidor; nada no HTML do aluno).
- `/admin` abre o AdminShell em modo foco; "Voltar ao app" leva a `/perfil/configuracoes`.
- Aluno digitando `/admin`: 404 (ver README §5).

## 9. Adaptação ≥ `lg` (regra geral)

- Trilho lateral (`size.side-rail`) com logo, 5 itens + Chat; item ativo com `bottom-nav.indicator` à esquerda.
- Telas com conteúdo de lista + detalhe (Chat, Ranking) usam 2 colunas dentro de `size.container-landing`:
  Chat = lista de salas (coluna estreita) + sala aberta; Ranking = pódio/lista + card "Sua posição".
- Demais telas: 1 coluna centralizada em `size.container-app`; cards de resumo do Início em grade de 2 colunas.
