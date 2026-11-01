# Landing, Termos e Privacidade (RF-01, RF-23)

Grupo `(marketing)`, estático (SSG — ADR-005). Meta de performance: LCP mobile < 2,0 s (RNF-01) e Lighthouse ≥ 95 em Performance.
Consequências para o design: o hero não usa imagem raster grande; é composto de SVGs pequenos (mascote + recortes de UI montados em
HTML/CSS); nenhum Lottie na landing; fontes com `font-display: swap`.

---

## Tela: Landing

**Objetivo:** convencer o adulto iniciante a criar a conta gratuita. **Ação principal:** "Começar grátis" → `/cadastrar`.
**Rota:** `/`. Usuário já logado que abre `/`: vê a landing com o botão do header trocado por "Ir para o app" (→ `/inicio`).

### Fluxo

```mermaid
flowchart LR
  A[Visitante abre /] --> B{Clicou em}
  B -- "Começar grátis (hero, seção turmas ou CTA final)" --> C[/cadastrar/]
  B -- "Entrar (header)" --> D[/entrar/]
  B -- "Como funciona (header)" --> E[rola até #como-funciona]
  B -- "Termos / Privacidade (rodapé)" --> F[/termos · /privacidade/]
  B -- "Tenho um código de turma" --> G[/cadastrar?foco=codigo/]
  A -- "já logado" --> H[header mostra Ir para o app → /inicio]
```

### Layout

Ordem das seções (funil: entender → confiar → agir):
1. Header · 2. Hero · 3. Como funciona (3 passos) · 4. Vitrine dos 12 jogos · 5. Turmas e ranking · 6. FAQ · 7. CTA final · 8. Rodapé.

**Mobile (360–639)**

```
┌──────────────────────────────────────┐
│ [logo-horizontal] Como funciona [Entrar] │ header sticky, size.header, color.bg.canvas
│                                      │ "Como funciona" = link ghost; < 400 de largura vira
│                                      │ só [Entrar] (o link desce para abaixo do CTA do hero)
├──────────────────────────────────────┤
│ H1 typography.display                │ "Inglês de verdade, um bit por dia."
│ Inglês de verdade,                   │
│ um bit por dia.                      │
│ texto typography.body-lg fg.muted    │ subtítulo
│ [ Começar grátis  > ] button.primary full
│ Já tem conta? Entrar   (link fg.link)│
│ ┌──────────────────────────────┐     │ COMPOSIÇÃO DO HERO (ver abaixo)
│ │  [card Continuar]   (Bit)    │     │ recortes de UI reais + mascote
│ │  [anel meta] [🔥 12]          │     │
│ └──────────────────────────────┘     │ space.section abaixo
├──────────────────────────────────────┤
│ #como-funciona  H2 "Como funciona"   │
│ ① [ícone] Escolha sua meta           │ 3 Cards empilhados, número em typography.number-lg
│ ② [ícone] Jogue 3 mini-jogos         │ ícones: features/vocabulary, icons/games/game-memory,
│ ③ [ícone] Revise e suba no ranking   │ features/review
├──────────────────────────────────────┤
│ H2 "12 jogos para não esquecer"      │ grade 3 colunas de GameCard compacto (ícone size.icon-xl
│ [mem][caça][forca]                   │ + nome typography.body-sm), 4 linhas
│ [emb][pares][quiz]                   │ não interativos (só vitrine)
│ [frase][img][cruz]                   │
│ [ordem][v/f][digite]                 │
├──────────────────────────────────────┤
│ H2 "Estude com sua turma"            │ Podium em miniatura (3 Emblem + alturas) + texto
│ [pódio 2-1-3 com emblemas]           │ + 3 bullets com glifo check
│ ✓ Entre com o código da turma        │
│ ✓ Ranking por semana, mês e temporada│
│ ✓ Chat em inglês com moderação       │
│ [Tenho um código de turma] secondary │
├──────────────────────────────────────┤
│ H2 "Perguntas frequentes"            │ Accordion, 6 itens
│ ▸ É grátis mesmo?                    │
│ ▸ ...                                │
├──────────────────────────────────────┤
│ CTA final  color.bg.brand  fg.on-brand│ Card largo, Bit trophy (size.art-md) sobre
│ "Comece hoje. Leva 5 minutos."       │ mascot-plate.bg no escuro
│ [ Começar grátis ] button.secondary  │ (secondary sobre fundo brand para contraste)
├──────────────────────────────────────┤
│ footer: logo-mono · Termos · Privacidade · © 2026 BitEnglish · Créditos (Twemoji CC BY 4.0) │
└──────────────────────────────────────┘
```

**Composição do hero (substitui a imagem antiga):** bloco `position: relative` com
- um **recorte do card "Continuar: Nível 2 · Etapa 5"** (StageCard real em escala 0,9, `shadow.pixel-md`), levemente rotacionado −2° (rotação estática, sem animação);
- um **ProgressRing "7/10 min"** e um **StreakCounter "12"** sobrepostos no canto inferior;
- o **Bit `mascot/svg/bit-happy.svg`** em `size.art-lg` à direita, sobre `mascot-plate.bg` no tema escuro;
- 3 motivos pixel decorativos (`logo/motifs/motif-xp-coin.svg`, `motif-star.svg`, `motif-heart.svg`) em 2× da grade nativa de cada motivo (`docs/design/icones.md` §2).
Todos os recortes são componentes reais com dados [PH] fixos, `aria-hidden="true"` e `inert` (não focáveis). O conjunto tem `role="img"`
e `aria-label="Prévia do app: card de continuar a etapa, meta do dia e sequência de 12 dias, com o mascote Bit."`.
Nenhum elemento do hero carrega depois do texto: o `h1` é o LCP.

**Desktop (≥ `lg`, 2 colunas, `size.container-landing`)**

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ [logo-horizontal]                         Como funciona   Jogos   FAQ   [Entrar] │ header
├───────────────────────────────────────────────────────────────────────────────┤
│  COLUNA 1 (6/12)                           │  COLUNA 2 (6/12)                     │
│  Inglês de verdade,                        │   ┌────────────────────────┐        │
│  um bit por dia.        typography.display │   │ [card Continuar]  (Bit) │        │
│  subtítulo body-lg                         │   │ [anel] [🔥12] [motivos] │        │
│  [Começar grátis]  [Entrar] (secondary)    │   └────────────────────────┘        │
│  Grátis · sem cartão · leva 5 min por dia  │                                     │
├───────────────────────────────────────────────────────────────────────────────┤
│ Como funciona: 3 Cards em linha (3 colunas)                                     │
├───────────────────────────────────────────────────────────────────────────────┤
│ 12 jogos: grade 6 × 2                                                           │
├───────────────────────────────────────────────────────────────────────────────┤
│ Turmas: 2 colunas — texto + bullets à esquerda | Podium à direita               │
├───────────────────────────────────────────────────────────────────────────────┤
│ FAQ: coluna central size.container-reading                                      │
├───────────────────────────────────────────────────────────────────────────────┤
│ CTA final: 2 colunas — texto + botão | Bit trophy                               │
├───────────────────────────────────────────────────────────────────────────────┤
│ Rodapé em linha                                                                 │
└───────────────────────────────────────────────────────────────────────────────┘
```
- `md` (768–1023): hero em 1 coluna com a composição ao lado do texto só a partir de `lg`; jogos em grade 4 × 3; passos em 3 colunas.
- Espaço entre seções `space.section`; títulos de seção `typography.h2`.

### Componentes
Button (primary, secondary, ghost), Card, StageCard (recorte), ProgressRing (recorte), StreakCounter (recorte), GameCard (variante vitrine,
não interativa), Podium (miniatura, não interativa), Emblem, Accordion **[novo]**, MascotBubble (só o Bit, sem balão no hero), SkipLink.

### Microcopy

| Elemento | Texto |
|---|---|
| `<title>` | BitEnglish · Inglês de verdade, um bit por dia |
| meta description | Aprenda vocabulário de inglês jogando 5 minutos por dia. 12 mini-jogos, sequência, ranking e turmas. Grátis. |
| Header | "Como funciona" · "Jogos" (≥ lg) · "FAQ" (≥ lg) · "Entrar" · logado: "Ir para o app" |
| H1 | Inglês de verdade, um bit por dia. |
| Subtítulo | Aprenda vocabulário jogando mini-jogos rápidos. Poucos minutos por dia, todo dia, e você vê a diferença. |
| CTA hero | Começar grátis |
| Abaixo do CTA | Já tem conta? **Entrar** |
| Selos (desktop) | Grátis · Sem cartão · 5 minutos por dia |
| H2 passos | Como funciona |
| Passo 1 | **Escolha sua meta** — 5, 10 ou 15 minutos por dia. Você decide o ritmo. |
| Passo 2 | **Jogue 3 mini-jogos** — Cada etapa tem 10 palavras novas, praticadas em jogos diferentes. |
| Passo 3 | **Revise e suba no ranking** — O app traz de volta as palavras na hora certa para você não esquecer. |
| H2 jogos | 12 jogos para não esquecer |
| Intro jogos | Memória, caça-palavras, forca, palavras cruzadas e mais. Cada etapa sorteia 3. |
| Nomes dos jogos | Jogo da memória · Caça-palavras · Forca · Palavra embaralhada · Ligar pares · Quiz relâmpago · Complete a frase · Imagem → palavra · Palavras cruzadas · Ordene a frase · Verdadeiro ou falso · Digite a tradução |
| H2 turmas | Estude com sua turma |
| Texto turmas | Recebeu um código? Entre na turma e acompanhe quem está mandando bem na semana. |
| Bullets | Entre com o código da turma · Ranking por semana, mês e temporada · Chat em inglês com moderação |
| Botão turmas | Tenho um código de turma |
| H2 FAQ | Perguntas frequentes |
| FAQ 1 | **É grátis mesmo?** — Sim. Você cria a conta e usa tudo sem pagar nada. |
| FAQ 2 | **Para quem é o BitEnglish?** — Para adultos que estão começando ou já sabem o básico e querem ampliar o vocabulário. |
| FAQ 3 | **Quanto tempo preciso por dia?** — Você escolhe: 5, 10 ou 15 minutos. O importante é a constância. |
| FAQ 4 | **Preciso baixar alguma coisa?** — Não. O BitEnglish funciona no navegador do celular e você pode instalar na tela inicial, como um app. |
| FAQ 5 | **Funciona sem internet?** — Não. Você precisa estar conectado para jogar e salvar seu progresso. |
| FAQ 6 | **O que é uma turma?** — Um grupo de alunos com um código de convite. Quem está na turma aparece no ranking da turma e tem uma sala de chat própria. |
| CTA final | **Comece hoje. Leva 5 minutos.** · botão "Começar grátis" |
| Rodapé | Termos de uso · Política de privacidade · Imagens de emoji: Twemoji (CC BY 4.0) · © 2026 BitEnglish |

### Interação
- **Toque:** CTAs navegam; "Como funciona" rola suavemente até `#como-funciona` (movimento reduzido: salto direto) e move o foco para o `h2`.
  No Accordion vários itens podem ficar abertos ao mesmo tempo (menos surpresa).
- **Teclado:** Tab segue a ordem visual; SkipLink primeiro; Accordion com Enter/Espaço; nenhum elemento do hero é focável.
- **Header:** fica sticky; ao rolar ganha borda `color.border.default`. Em < 400 de largura o link "Como funciona" sai do header e aparece abaixo do CTA do hero como "Como funciona ↓".

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Não se aplica (conteúdo estático). Se a vitrine de jogos não carregar um ícone, o GameCard mostra só o nome. |
| **Carregando** | HTML estático já vem completo; fontes com `swap`. Sem Skeleton. |
| **Erro** | Página estática servida pelo CDN; sem internet → página offline do service worker só se o PWA já estiver instalado; senão, erro do navegador. Ícone que falha: `alt` com o nome. |
| **Sucesso** | Clique em "Começar grátis" leva ao cadastro; não há outro sucesso nesta tela. |
| Logado | Botão do header "Ir para o app"; CTAs do hero e final viram "Continuar estudando" → `/inicio`. |

### Acessibilidade
- Landmarks: `header`, `nav aria-label="Seções"` (links do header), `main`, `footer`. Um `h1` (hero); seções com `h2`.
- Hero: composição `role="img"` com rótulo descritivo; recortes `inert`.
- Contraste: CTA final usa `button.secondary.*` sobre `color.bg.brand` (verificar AA na 01.1); texto do CTA final `color.fg.on-brand`.
- Vitrine de jogos: lista (`ul`) com nome de cada jogo em texto; ícones `alt=""`.
- `lang="en"` em nenhuma parte (tudo PT), exceto se exemplos de palavras aparecerem nos recortes ("apple").

### Dados
Nenhum dado dinâmico além de "está logado?" (cookie de sessão lido no servidor sem quebrar o SSG — o frontend decide entre
SSG + troca do botão no cliente ou ISR; [a confirmar: frontend]).

---

## Tela: Termos de uso e Política de privacidade (layout de leitura)

**Objetivo:** leitura confortável do texto-base jurídico (o texto final é do usuário — PLANO §19). **Rotas:** `/termos`, `/privacidade`.

### Fluxo
Entrada pelo rodapé da landing, pelo aceite no cadastro (sempre em **Sheet** de leitura, para não perder o formulário) e por
Perfil › Configurações › Sobre.
Saída: "Voltar" (histórico) ou logo → `/`.

### Layout

```
┌──────────────────────────────────────┐
│ [←] [logo]                           │ header simples
├──────────────────────────────────────┤
│ H1 Termos de uso   typography.h1     │ coluna size.container-reading, centralizada
│ Atualizado em 29/10/2026 [PH]        │ typography.caption fg.muted
│ ┌ Nesta página ───────────────┐      │ sumário: lista de links para os h2 (âncoras)
│ │ 1. Quem somos               │      │ Card color.bg.surface-sunken
│ │ 2. ...                      │      │
│ └─────────────────────────────┘      │
│ H2 1. Quem somos                     │ typography.h2; parágrafos typography.body-lg,
│ texto...                             │ linha ~70 caracteres; listas com space.2
│ ...                                  │
│ [↑ Voltar ao topo]  link             │
├──────────────────────────────────────┤
│ rodapé igual à landing               │
└──────────────────────────────────────┘
```
Desktop: mesma coluna central; sumário fica fixo à esquerda (sticky) a partir de `xl`.

### Componentes
AppHeader (variante simples), Card (sumário), Button ghost "Voltar ao topo", Sheet (quando aberto a partir do cadastro).

### Microcopy
- Títulos: "Termos de uso", "Política de privacidade". Linha de data: "Atualizado em {data}".
- Sumário: "Nesta página". Rodapé: "Voltar ao topo".
- Privacidade deve cobrir (texto-base do time, validação do usuário): dados coletados (e-mail, nome de exibição, avatar, progresso, mensagens do
  chat, denúncias, assinatura de lembrete), base legal, retenção (chat 180 dias), exclusão da conta e anonimização ("usuário removido"),
  créditos Twemoji. **[PH: texto jurídico final]**.

### Interação
Links do sumário rolam até a seção e movem o foco para o `h2`. Teclado: ordem natural. No Sheet: rolagem interna, `close` e Esc.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Não se aplica (texto estático). |
| **Carregando** | Estático; no Sheet, Skeleton de parágrafos enquanto o texto carrega. |
| **Erro** | No Sheet, se falhar: ErrorState compacto "Não deu para abrir o texto." + "Abrir em nova página". |
| **Sucesso** | Texto exibido; âncoras funcionam com link direto (`/privacidade#retencao`). |

### Acessibilidade
`main` com `article`; um `h1`; `h2` numerados; sumário `nav aria-label="Nesta página"`; zoom 200 % sem rolagem horizontal; links
sublinhados (`color.fg.link`).

### Dados
Texto em MDX/Markdown no repositório (frontend). Data de atualização no próprio arquivo.
