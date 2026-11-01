# BitEnglish — Especificação UX/UI (índice e regras globais)

| Versão | Data | Autor | Status |
|---|---|---|---|
| 1.0 | 2026-10-29 | design-ux-ui (tarefa O0-DS-01.3) | Entregue ao lead-design para revisão |

Esta pasta é o contrato de interface entre design, frontend e QA. O frontend constrói o app a partir daqui e o QA escreve os E2E a
partir dos estados e da microcopy. **Se algo não está aqui, pergunte ao lead-design antes de inventar.**

Fontes: `docs/techlead/PLANO.md` (§3, §4, §5, §6, §12, §19), contrato comum `docs/techlead/tarefas/O0-DS-01.0-contrato-comum.md`,
ADR-004 a ADR-008. Regras numéricas de gamificação: **somente** `docs/dados/gamificacao.md` (lead-dados).

---

## 1. Índice

| Arquivo | Conteúdo | Requisitos |
|---|---|---|
| [navegacao.md](navegacao.md) | Arquitetura de informação, mapa do app, decisão de Chat e Tutor, voltar, modo foco, deep links, acesso ao Admin | RF-04, RF-12, RF-13, RF-21 |
| [componentes.md](componentes.md) | Catálogo de componentes, regras de ícone e de mascote, tokens solicitados | todos |
| [landing.md](landing.md) | Landing, Termos, Privacidade | RF-01, RF-23 |
| [auth.md](auth.md) | Entrar, cadastrar, verificar e-mail, recuperar e redefinir senha, sair, MFA do admin | RF-02 |
| [onboarding.md](onboarding.md) | 6 passos do primeiro acesso | RF-03 |
| [inicio.md](inicio.md) | Início | RF-04 |
| [estudar.md](estudar.md) | Trilha, etapa, resultado da etapa e celebrações, revisão espaçada, card do Tutor | RF-05, RF-07, RF-08, RF-09 |
| [ranking-turmas.md](ranking-turmas.md) | Ranking de pessoas e turmas, entrar em turma por código, minha turma | RF-10, RF-11 |
| [chat.md](chat.md) | Salas, DM, composer, moderação do lado do aluno | RF-12 |
| [perfil-configuracoes.md](perfil-configuracoes.md) | Perfil, perfil público, conquistas, configurações, excluir conta | RF-09, RF-13, RF-23 |
| [tutor.md](tutor.md) | Tutor de IA "Em breve" | RF-21 |
| [pwa.md](pwa.md) | Página offline, instalar, lembrete (push), nova versão | RF-14, RF-22 |
| [jogos/README.md](jogos/README.md) | Hub Jogos, motor comum, HUD, pausa, fim de partida, envio, Lottie, restrições de conteúdo | RF-06, RF-08, RF-25 |
| `jogos/<slug>.md` (12) | Um arquivo por jogo | RF-06 |
| [admin/README.md](admin/README.md) | AdminShell, padrões de tabela, ações destrutivas | RF-15 a RF-20 |
| `admin/<secao>.md` (6) | Pessoas, Turmas, Conteúdo, Moderação, Configurações, Auditoria | RF-15 a RF-20 |

## 2. Como ler a spec

Cada tela (ou jogo, ou seção admin) segue sempre a mesma ordem de seções:

| Seção | O que contém |
|---|---|
| Objetivo / Rota | Para que a tela existe e a rota sugerida (o frontend fecha as rotas em `docs/frontend/rotas.md`) |
| `Fluxo` | Caminhos possíveis, em Mermaid quando há mais de um caminho |
| `Layout` | Wireframe mobile em ASCII anotado (componente + tokens) e a adaptação desktop |
| `Componentes` | Componentes do catálogo usados e a variante |
| `Microcopy` | Textos exatos em PT-BR (conteúdo de estudo e o aviso "English only" em inglês) |
| `Interação` | Toque e teclado, passo a passo |
| `Estados` | Sempre com **Vazio, Carregando, Erro e Sucesso** nomeados; offline, sem permissão e outros quando couber |
| `Acessibilidade` | Ordem de leitura, landmarks, rótulos, foco, anúncios |
| `Dados` | RPCs e campos necessários (nomes provisórios, **a confirmar em `docs/dados/modelo.md`**) |

Marcadores usados no texto:
- **[PH]** = placeholder de texto ou dado de exemplo (o frontend troca pelo dado real; não é microcopy final).
- **[a confirmar: área]** = depende de decisão de outra área (listada em "Requisitos para outras áreas").
- `→` em fluxos = navegação; `⇢` = ação que abre sobreposição (Sheet/Dialog).

## 3. Convenções

### 3.1 Tokens
- Tokens são citados **pelo caminho sem a camada**, em código: `color.bg.surface`, `space.4`, `radius.card`, `button.primary.bg`.
  Em CSS viram `--bt-` + caminho com `-` (ex.: `color.bg.surface` → `--bt-color-bg-surface`).
- **Nunca** hex e nunca medida solta. A única exceção são as **medidas de grade de jogo**, sempre dentro de uma seção chamada
  "Medidas de grade (justificadas)" com a conta que prova o encaixe em 360 de largura.
- Números entre parênteses ao lado de um token (ex.: `size.touch-target` (44)) são **apenas o valor de referência** do contrato; a
  fonte da verdade é `design/tokens/tokens.json` (01.1).
- Consumidores usam só tokens `semantic` e `component`. Tokens que esta spec precisou e não estão no contrato estão em
  [componentes.md › Tokens solicitados](componentes.md#tokens-solicitados).
- Tipografia sempre por papel (`typography.h1`, `typography.body`, `typography.number-lg`); números de placar, XP, contadores e
  códigos de turma usam `typography.number*` (Pixelify Sans).

### 3.2 Assets
- Caminhos citados como no mapa §3 do contrato, a partir de `public/brand/` (URL pública sem `public/`): ex.
  `public/brand/icons/games/game-hangman.svg` → `/brand/icons/games/game-hangman.svg`. Nos textos curtos usamos a forma
  `icons/games/game-hangman.svg` (relativa a `public/brand/`).
- Ícones ilustrados multicoloridos têm variante `-on-dark` no tema escuro. Glifos `icons/ui/*` usam `currentColor`.
- Mascote: `mascot/svg/bit-<pose>.svg`; no tema escuro sempre sobre `mascot-plate.bg` (ver componentes.md › MascotBubble).

### 3.3 Breakpoints (mobile first, padrões do Tailwind)

| Faixa | Nome | Comportamento geral |
|---|---|---|
| < 640 | base (mobile) | 1 coluna, `space.gutter` nas laterais, BottomNav fixa embaixo |
| ≥ 640 | `sm` | igual ao base; cards podem ir para 2 colunas onde a tela disser |
| ≥ 768 | `md` | conteúdo centralizado em `size.container-app`; BottomNav continua embaixo |
| ≥ 1024 | `lg` | BottomNav vira **trilho lateral** à esquerda (`size.side-rail`); área de conteúdo até `size.container-landing`; telas podem usar 2 colunas |
| ≥ 1280 | `xl` | igual a `lg`, com mais respiro; admin usa `size.container-admin` |

Largura mínima suportada: 360. Todos os wireframes de jogo provam o encaixe em 360.

## 4. Layout-base do app (grupo `(app)`)

```
┌──────────────────────────────────────┐ ← safe-area-inset-top (iOS) somado ao AppHeader
│ AppHeader  size.header, z.header      │  sticky; color.bg.canvas; borda inferior border.default ao rolar
│ [símbolo/Título]      [🔥12] [💬•3]   │  StreakCounter + IconButton Chat (Badge badge.new)
├──────────────────────────────────────┤
│                                      │
│  <main id="conteudo">                │  max-width size.container-app, centralizado
│  padding-inline space.gutter         │  padding-top space.4
│  pilha de cards com space.stack-md   │  padding-bottom = size.bottom-nav + safe-area + space.6
│                                      │
├──────────────────────────────────────┤
│ BottomNav  size.bottom-nav, z.bottom-nav  bottom-nav.bg, borda superior bottom-nav.border
│ Início  Estudar  Jogos  Ranking  Perfil   ícones icons/nav/*-{active,inactive}.svg
└──────────────────────────────────────┘ ← safe-area-inset-bottom
```

- `viewport-fit=cover`; AppHeader soma `env(safe-area-inset-top)`; BottomNav, ChatComposer e a barra de ações dos jogos somam
  `env(safe-area-inset-bottom)`. Laterais somam `env(safe-area-inset-left/right)` em paisagem.
- **≥ `lg`**: a BottomNav some e os mesmos 5 itens + "Chat" aparecem num trilho lateral fixo (`size.side-rail`, `color.bg.surface`,
  borda direita `border.default`) com o logo (`logo/logo-horizontal.svg`, no escuro `logo/logo-horizontal-on-dark.svg`) no topo.
  O AppHeader continua no topo da área de conteúdo (sem o símbolo, que já está no trilho).
- **Modo foco** (jogo em andamento, sala de chat aberta no mobile, onboarding, auth, admin): sem BottomNav. Detalhes em navegacao.md.
- Fundo da página: `color.bg.canvas`; cards: `card.bg`, `card.border`, `radius.card`, `card.shadow` (`shadow.pixel-sm`), `card.padding`.
- Temas: claro, escuro e "Sistema" (segue `prefers-color-scheme`); atributo `data-theme` no `<html>` quando o aluno escolhe.

## 5. Padrão global de estados

Toda tela especifica os seus estados; quando não disser nada diferente, vale este padrão.

| Estado | Quando | Padrão visual | Microcopy base | Comportamento |
|---|---|---|---|---|
| **Vazio** | Lista/consulta sem itens | `EmptyState`: mascote (pose indicada na tela, `size.art-md`), título `typography.h3`, texto `typography.body` `color.fg.muted`, 1 `Button` primário com o próximo passo | Título diz o que falta; texto diz o que fazer; botão com verbo de resultado | Nunca tela em branco; nunca só "Nada aqui" |
| **Carregando** | Busca inicial | `Skeleton` com a forma do conteúdo final (`skeleton.base`/`skeleton.highlight`); sem spinner de página inteira | Após 8 s sem resposta, abaixo do skeleton: "Está demorando mais que o normal…" | Ações em andamento: `Button` em estado loading (rótulo mantido + indicador, `aria-busy="true"`) |
| **Erro** | Falha de rede/servidor na busca | `ErrorState` (mascote `sad-encouraging`), título "Não deu para carregar", texto curto, `Button` "Tentar de novo" (glifo `refresh`) | "Não deu para carregar. Verifique sua conexão e tente de novo." | Erro parcial (um card): `InlineAlert` dentro do card com "Tentar de novo"; o resto da tela continua |
| **Sucesso** | Ação concluída | `Toast` (`toast.bg`/`toast.fg`, glifo `check`) ou mudança visível no próprio elemento | Diz o que aconteceu: "Meta atualizada." | `aria-live="polite"`; some em `duration.toast-visible`; pausa com foco/hover; toasts com ação não somem sozinhos |
| **Offline** | `navigator.onLine === false` ou falha de rede repetida | Faixa fixa abaixo do AppHeader: `InlineAlert` warning com glifo `wifi-off` | "Você está sem internet. Algumas coisas podem não funcionar." | Navegação sem cache leva à página offline (pwa.md); jogos em andamento seguem (lógica local) e o envio espera a rede |
| **Sessão expirada** | 401 do servidor | Redireciona para `/entrar?voltar=<rota>` + Toast | "Sua sessão expirou. Entre de novo para continuar." | Se havia resultado de jogo não enviado, ele é guardado (`sessionStorage`) e reenviado após o login |
| **Sem permissão** | Aluno abre rota admin, ou recurso de outra turma | Rotas `/admin/**`: o servidor responde **404** (não revela que existe). Recurso de app sem acesso: `ErrorState` com mascote `thinking` | "Você não tem acesso a esta página." + "Ir para o Início" | Nunca mostra dados parciais |
| **Conta suspensa** | `profiles.suspended_until` no futuro [a confirmar: dados] | Só o chat é afetado: composer desativado com motivo e prazo (chat.md) | "Seu chat está suspenso até {data}, {hora}. Motivo: {motivo}." | Estudo, jogos e ranking continuam |
| **Conta banida** | Banimento ativo [a confirmar: dados] | Página inteira `/conta-bloqueada`, sem BottomNav, mascote `sad-encouraging` | Título "Sua conta foi bloqueada"; texto "Motivo: {motivo}. Se você acha que foi um engano, escreva para {e-mail de contato} [PH]."; botão "Sair" | Qualquer rota do `(app)` redireciona para cá |
| **404** | Rota inexistente | Página com mascote `surprised`, título `typography.h1` | "Página não encontrada" / "O link pode estar errado ou a página mudou de lugar." / "Ir para o Início" (logado) ou "Ir para a página inicial" (deslogado) | `<title>`: "Página não encontrada · BitEnglish" |
| **Erro inesperado** | Exceção não tratada (error boundary) | `ErrorState` de página inteira | "Algo deu errado do nosso lado." / "Tentar de novo" / "Ir para o Início" | Registra o erro no console do servidor; nunca mostra stack |

## 6. Regras globais de acessibilidade (WCAG 2.2 AA — RNF-09)

| # | Regra | Como aplicar |
|---|---|---|
| A1 | **Foco visível** | Todo elemento focável mostra anel com `focus-ring.width`, `focus-ring.offset`, `focus-ring.color` em `:focus-visible`. Nunca `outline: none` sem substituto. Contraste do anel ≥ 3:1 contra o fundo (garantido pela 01.1). Foco não pode ficar escondido sob AppHeader/BottomNav (`scroll-padding-top/bottom` com `size.header` e `size.bottom-nav`) — WCAG 2.4.11. |
| A2 | **Alvos de toque** | Todo alvo interativo ≥ `size.touch-target` (44 × 44) — inclusive células de jogo, teclas de letra, ícones do header, fechar de Dialog/Sheet, linhas de lista. Ícone menor que o alvo: a área de toque cresce com padding. Espaço entre alvos adjacentes ≥ `space.1`; única exceção: grades de jogo e teclados de letras (células ≥ 44 garantidas), que podem usar intervalo de 2 px, conforme as "Medidas de grade (justificadas)" de cada jogo. Onde uma grade não cabe com 44, **a grade é redimensionada** (menos colunas/itens), nunca a célula. Botões principais usam `button.height` (≥ `size.touch-target-comfortable`). |
| A3 | **Ordem de leitura e de foco** | Ordem do DOM = ordem visual (topo→baixo, esquerda→direita). Sem `tabindex` positivo. Primeiro foco de cada página: link "Pular para o conteúdo" (SkipLink), depois AppHeader, `main`, BottomNav. |
| A4 | **Landmarks e headings** | `header` (AppHeader), `nav aria-label="Principal"` (BottomNav/trilho), `main id="conteudo"`, `footer` (landing). Um `h1` por página (título da tela; no Início, a saudação). Cards usam `h2`; itens internos `h3`. |
| A5 | **Anúncios** | Uma região `aria-live="polite"` global para Toasts e uma `aria-live="assertive"` só para erros bloqueantes. Jogos têm região `aria-live="polite"` própria para acerto/erro/vida/combo (ver jogos/README.md). Mudança de rota: foco vai para o `h1` da nova página e o título do documento muda. |
| A6 | **Movimento** | `prefers-reduced-motion: reduce` **ou** o ajuste do app "Reduzir animações" (Perfil › Configurações) ⇒ Lottie mostram só o último quadro (ou ícone estático), sem tremidas, sem confete, transições trocadas por corte ou fade ≤ `duration.fast`. O loop do fogo da sequência fica parado. |
| A7 | **Cor nunca sozinha** | Acerto/erro, selecionado, bloqueado, "você", estados de etapa: sempre cor + ícone/glifo + texto (ou `aria-label`). Ex.: célula certa = `game-tile.correct` + glifo `check` + anúncio. |
| A8 | **Temporizadores ajustáveis (2.2.1)** | Só o Quiz relâmpago tem cronômetro. Ajuste "Mais tempo nos jogos com cronômetro": Padrão / Tempo em dobro / Sem cronômetro. Pausa sempre disponível (Esc ou botão). Toasts informativos pausam com foco/hover. Sessão de login não expira durante uma partida sem aviso. |
| A9 | **Formulários** | Rótulo visível em todo campo (placeholder não é rótulo). Erro abaixo do campo com glifo `warning`, ligado por `aria-describedby`, `aria-invalid="true"`; no envio com erro, foco vai para o primeiro campo inválido e um resumo é anunciado. `autocomplete` correto (`email`, `current-password`, `new-password`, `one-time-code`). |
| A10 | **Texto** | Corpo mínimo `typography.body` (≥ 16 para não dar zoom no iOS em campos). Suporta zoom de 200 % e espaçamento de texto (1.4.12) sem cortar. Pixelify Sans só em títulos curtos e números; texto corrido sempre Nunito. |
| A11 | **Imagens** | Ícones decorativos `alt=""`/`aria-hidden="true"`. Mascote: decorativo, a fala vai no texto do balão. Emojis de palavra (Twemoji) com `alt` = significado em PT. |
| A12 | **Idioma** | `<html lang="pt-BR">`; palavras e frases em inglês envoltas em `lang="en"` (para o leitor de tela ler a palavra no idioma certo). |
| A13 | **Arrastar opcional (2.5.7)** | Todo arrastar tem alternativa por toques simples (seleção em duas etapas, tocar para mover). |
| A14 | **Diálogos** | Dialog/Sheet prendem o foco, fecham com Esc e com botão `close` de 44, devolvem o foco ao gatilho. Título ligado por `aria-labelledby`. |
| A15 | **Ajuda consistente e autenticação (3.2.6, 3.3.8)** | Campos de senha permitem colar e gerenciador de senhas; sem desafio cognitivo no login. |

## 7. Rotas sugeridas

Rotas em PT-BR; grupos conforme PLANO §9. O frontend fecha em `docs/frontend/rotas.md`.

| Grupo | Rota | Tela | Spec |
|---|---|---|---|
| `(marketing)` | `/` | Landing | landing.md |
| `(marketing)` | `/termos`, `/privacidade` | Leitura | landing.md |
| `(auth)` | `/entrar` | Entrar | auth.md |
| `(auth)` | `/entrar/verificacao` | Desafio MFA (admin) | auth.md |
| `(auth)` | `/cadastrar` | Cadastrar | auth.md |
| `(auth)` | `/verificar-email` | Verifique seu e-mail | auth.md |
| `(auth)` | `/recuperar-senha`, `/redefinir-senha` | Recuperar / redefinir | auth.md |
| `(auth)` | `/auth/callback` | Retorno dos links de e-mail (sem UI própria; mostra Skeleton) | auth.md |
| `(app)` | `/onboarding` | Onboarding (passo na query `?passo=1..6`) | onboarding.md |
| `(app)` | `/inicio` | Início | inicio.md |
| `(app)` | `/estudar` | Trilha | estudar.md |
| `(app)` | `/estudar/etapa/[etapaId]` | Etapa | estudar.md |
| `(app)` | `/estudar/etapa/[etapaId]/jogar/[slug]` | Jogo da etapa | jogos/*.md |
| `(app)` | `/estudar/etapa/[etapaId]/resultado` | Resultado da etapa | estudar.md |
| `(app)` | `/revisao`, `/revisao/jogar` | Revisão espaçada | estudar.md |
| `(app)` | `/jogos`, `/jogos/[slug]` | Hub e escolha de etapa (jogo livre) | jogos/README.md |
| `(app)` | `/jogos/[slug]/jogar?etapa=[etapaId]` | Jogo livre | jogos/*.md |
| `(app)` | `/ranking` | Ranking (query `?aba=pessoas|turmas&periodo=semana|mes|temporada&modo=soma|media`) | ranking-turmas.md |
| `(app)` | `/turma`, `/turma/entrar?codigo=` | Minha turma, entrar com código | ranking-turmas.md |
| `(app)` | `/chat`, `/chat/geral`, `/chat/turma`, `/chat/dm/[conversaId]` | Chat | chat.md |
| `(app)` | `/u/[perfilId]` | Perfil público | perfil-configuracoes.md |
| `(app)` | `/perfil`, `/perfil/conquistas`, `/perfil/configuracoes`, `/perfil/configuracoes/excluir-conta`, `/perfil/configuracoes/seguranca` | Perfil e configurações | perfil-configuracoes.md |
| `(app)` | `/tutor` | Tutor "Em breve" | tutor.md |
| `(app)` | `/conta-bloqueada` | Conta banida | este README §5 |
| `admin` | `/admin`, `/admin/pessoas[/id]`, `/admin/turmas[/id]`, `/admin/conteudo[/...]`, `/admin/moderacao[/id]`, `/admin/configuracoes`, `/admin/auditoria` | Área admin | admin/*.md |
| — | `/offline` | Página offline (servida pelo service worker) | pwa.md |
| — | `/t/[codigo]` | Deep link de convite de turma → `/turma/entrar?codigo=` | navegacao.md |

## 8. Microcopy — princípios

- PT-BR, tratamento "você", frases curtas, verbo no início dos botões ("Começar grátis", "Entrar na turma", "Tentar de novo").
- Encorajador sem infantilizar: nada de diminutivos ("lição-zinha"), nada de "Oops!". Erro nunca culpa o aluno: "Não deu para salvar",
  não "Você errou o formulário".
- Erro diz o que aconteceu **e** como resolver. Vazio diz o próximo passo.
- Conteúdo de estudo (palavras, frases, pistas) e o aviso "English only" em inglês, marcados com `lang="en"`.
- Números: separador de milhar com ponto (8.420 XP), datas "12/11", horas "18:00", relativos "há 5 min", "ontem".
- Nomes das conquistas em PT-BR na tela; códigos em inglês só no código.
- Sem emoji na interface (emoji é conteúdo de palavra). Ícones vêm de `public/brand/icons/**`.

## 9. Requisitos para outras áreas

### 9.1 Para o lead-dados (`docs/dados/*`)

**a) Restrições de conteúdo por jogo** — tabela completa em [jogos/README.md › Restrições de conteúdo](jogos/README.md#restricoes-de-conteudo-por-jogo)
(itens por partida, tamanho de palavra, emoji, frase, distratores, pista, mínimo para o jogo ser sorteável). Pedido: o validador
(O1-DA-02) e o sorteio dos 3 jogos da etapa usam essa tabela para decidir **compatibilidade**.

**b) Campos que as telas precisam** (nomes provisórios, a confirmar em `docs/dados/modelo.md`):
Nota de nome: nesta spec a classe gramatical aparece como `word_class` — é um **apelido de leitura**. O campo real é a coluna enum de
classe gramatical de `public.words` (migração `supabase/migrations/20261029120200_content.sql`); use o nome do tipo gerado em
`supabase/types/database.ts`. Emblemas: `emblem_symbol` ∈ `crown flame lightning mountain planet rocket stars wave` e `emblem_color` ∈
`full gray navy` (= nomes dos arquivos em `public/brand/emblems/`; ver `docs/design/icones.md` §7). Jogos: mapa slug × `game_types.code` em
[jogos/README.md](jogos/README.md).


| Tela | Fonte | Campos |
|---|---|---|
| Início | `get_home_summary()` | `display_name`, `avatar_key`, `streak.current`, `streak.freezes`, `streak.played_today`, `continue: {level_number, level_label, stage_number, stage_id, games_done (0–3)}`, `daily_goal: {minutes_done, goal_minutes}`, `reviews_due_count`, `class: {id, name, emblem_symbol, emblem_color, week_position, week_xp} \| null`, `chat_unread_count`, `is_first_access` |
| Estudar | consulta da trilha | por nível: `id, number, label (ex. "A1"), title`; por etapa: `id, number, state (locked\|available\|in_progress\|completed), games_done, words_count` |
| Etapa | consulta da etapa (1 requisição — RNF-03) | `stage {id, number, level}`, 10 palavras com `en, pt, word_class, emoji (código Twemoji) \| null, example_en, example_pt, distractors_en[3], crossword_clue`, `sentences[5] {en, pt}`, `games: [{slug, done}]` (3 sorteados, fixos para a etapa até concluí-la), `crossword_layout` (pré-gerado) |
| Revisão | `due_reviews(limit)` | lista de palavras com os mesmos campos da etapa + `box` |
| Jogo | `start_game_session(stage_id, game_type)` | `session_id`, `server_started_at` |
| Ranking | `get_ranking(scope, period, mode)` | linhas `{position, id, display_name \| class_name, avatar_key \| emblem, xp, members_count (turmas), is_me \| is_my_class}`, `period: {starts_at, ends_at}`, `my_row` (se fora da página) |
| Turma | `join_class_by_code(code)` | `class {id, name, emblem_symbol, emblem_color, members_count}` ou código de erro |
| Chat | `chat_rooms`, `messages` | `room {id, type, title, unread_count, last_message_at}`, `message {id, author {id, display_name, avatar_key, removed}, body, created_at, deleted_at, deleted_by_role}` |
| Perfil | `profiles` + agregados | `level`, `xp_total`, `streak.current/longest`, `words_learned` (Leitner ≥ 3), `stages_completed`, `achievements[] {code, unlocked_at}` |

**c) Payload de recompensas de `complete_game_session`** (o cliente só exibe; nunca calcula):

```json
{
  "status": "ok",
  "failed": false,
  "xp_gained": 23,
  "xp_breakdown": [{"kind": "completion", "xp": 10}, {"kind": "correct", "xp": 8}, {"kind": "perfect", "xp": 5}],
  "xp_total": 4210,
  "daily_cap_reached": false,
  "level": {"current": 3, "level_up": false},
  "streak": {"current": 12, "extended_today": true, "freeze_used": false, "freezes_left": 1},
  "daily_goal": {"minutes_done": 10, "goal_minutes": 10, "reached_now": true},
  "achievements_new": ["perfect-round"],
  "stage": {"games_done": 3, "completed_now": true, "next_stage_id": "…", "level_completed_now": false},
  "perfect": true
}
```
Os números acima são exemplo [PH]. `xp_breakdown` permite a tela explicar o XP sem calcular nada. Pedidos: (1) a RPC deve ser
**idempotente por `session_id`** (o cliente reenvia após falha de rede sem duplicar XP); (2) aceitar `hints_used` e
`word_results[] {word_id, correct, near_miss}`; (3) `gamificacao.md` define se dica e combo mexem no XP e se `near_miss` conta para Leitner.

**d) Códigos de erro estáveis** que o frontend traduz (texto em chat.md, ranking-turmas.md, auth.md):

| Código | Origem | Mensagem na tela |
|---|---|---|
| `chat_filtered` | trigger de `messages` | "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo." |
| `chat_rate_minute` | trigger | "Você enviou muitas mensagens em pouco tempo. Espere um minuto e tente de novo." |
| `chat_rate_day` | trigger | "Você chegou ao limite de mensagens de hoje. Volte amanhã." |
| `chat_too_long` | trigger | "A mensagem passou de 500 caracteres. Encurte e tente de novo." |
| `chat_suspended` | trigger (com `until`, `reason`) | "Seu chat está suspenso até {data}, {hora}. Motivo: {motivo}." |
| `chat_banned` | trigger | redireciona para `/conta-bloqueada` |
| `chat_blocked` | trigger (DM) | "Não é possível enviar mensagens para esta pessoa." |
| `chat_not_member` | RLS | "Você não participa desta sala." |
| `class_code_invalid` | `join_class_by_code` | "Não encontramos uma turma com esse código. Confira as letras e os números." |
| `class_code_rate_limited` | idem (10/hora) | "Muitas tentativas. Tente de novo daqui a uma hora." |
| `class_already_member` | idem (com nome da turma) | "Você já está na {turma}. Cada aluno fica em uma turma; só o admin pode mudar você de turma." |
| `class_full` | idem (reservado; o PLANO não define limite) | "Essa turma está cheia. Fale com quem passou o código." |
| `name_filtered` | atualização de perfil | "Esse nome não é permitido. Escolha outro." |
| `game_session_invalid` | `complete_game_session` | "Não deu para validar esta partida. Jogue de novo para ganhar XP." |
| `content_report_duplicate` | `content_reports` | "Você já reportou esta palavra. Obrigado!" |

**e) Outros:** suspensão afeta só o chat e banimento bloqueia o app inteiro (proposta desta spec — confirmar no modelo);
`reports` com `reason` (enum listado em chat.md) e `details` opcional; `content_reports` com `word_id`, `game_type`, `reason` (enum em
jogos/README.md) e texto opcional; `settings` com flags lidas pelo app (`ai_tutor_enabled`, `ai_generation_available`).

### 9.2 Para o lead-seguranca (`docs/seguranca/threat-model.md`)
- **Reautenticação na exclusão de conta:** a tela pede a senha atual e a confirmação digitada `EXCLUIR`; o servidor deve validar a senha
  (reautenticação real, não só sessão válida) antes de chamar `delete_my_account`, com limite de tentativas. Fluxo em perfil-configuracoes.md.
- **Links não clicáveis no chat:** mensagens renderizadas como texto puro (React, sem `dangerouslySetInnerHTML`), sem autolink, sem
  pré-visualização de URL; URL aparece igual ao resto do texto. Copiar texto continua possível. Filtro de golpe/links é do banco.
- **Sem enumeração de e-mail** em entrar, cadastrar e recuperar senha (mensagens neutras em auth.md).
- **`/admin` responde 404 para aluno** (não 403), checado no servidor; MFA TOTP do admin (Should) com tela de desafio.
- **Perfil público** mostra só nome de exibição, avatar, nível, emblema da turma e conquistas — nunca e-mail.
- **Auditoria** sem dados pessoais desnecessários (admin/auditoria.md).

### 9.3 Para o lead-frontend (eventos de foco e anúncios)

| Evento | Foco vai para | Anúncio (`aria-live`) |
|---|---|---|
| Troca de rota | `h1` da página (`tabindex="-1"`) | título do documento muda |
| Abrir Dialog/Sheet | primeiro elemento interativo (ou o título, se for só leitura) | — (o papel `dialog` já anuncia) |
| Fechar Dialog/Sheet | elemento que abriu | — |
| Envio de formulário com erro | primeiro campo inválido | polite: "Corrija {n} campo(s) para continuar." |
| Toast | não move o foco | polite: texto do toast |
| Erro bloqueante (sem rede no envio do jogo) | botão "Tentar de novo" | assertive: mensagem do erro |
| Jogo: acerto/erro/vida/combo | não move o foco | polite: ver tabela em jogos/README.md |
| Jogo: fim de partida | título do ResultPanel | polite: resumo (acertos, XP) |
| Celebração (conquista, nível) | botão "Continuar" do Dialog | polite: título da celebração |
| Nova mensagem no chat (sala aberta) | não move | polite, agrupado: "{n} novas mensagens" (no máximo 1 anúncio a cada 5 s) |
| Carregar mensagens antigas | permanece na primeira mensagem que estava visível | polite: "{n} mensagens anteriores carregadas" |
| Reconectando/reconectado ao chat | não move | polite: "Reconectando ao chat…" / "Chat conectado." |
| Nova versão disponível | não move | polite: texto do toast |
