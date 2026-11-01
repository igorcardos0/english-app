# Sistema de ícones — BitEnglish

Dono: lead-design (frente O0-DS-01.2). Assets em `public/brand/**`; inventário completo, com uso, grade e bytes de cada
arquivo, em [`public/brand/README.md`](../../public/brand/README.md). Folha de prova renderizada em
[`docs/design/previews/icons/`](previews/icons/) (`index.html` + um PNG por conjunto).

URL pública = caminho sem `public/` (ex.: `/brand/icons/games/game-hangman.svg`).

## 1. Princípios

- **Pixel art nítida**: todo SVG pixel é feito só de retângulos inteiros, com `shape-rendering="crispEdges"`.
  Exiba **sempre em múltiplos inteiros da grade** (1×, 2×, 3×…). Escala quebrada (ex.: grade 64 exibida a 48 px)
  deforma os pixels — só é tolerada em miniaturas sem função (ver §3).
- **Família visual única**: contorno Night Navy de 1–2 px, realce Cloud White, preenchimentos das 8 cores da marca
  e tons derivados já presentes nos ícones originais. Nada de traço vetorial liso misturado com pixel.
- **Dois tipos de ícone, que não se misturam no mesmo componente**:
  - **Ilustrados** (multicoloridos): navegação, jogos, gamificação, ações, recursos, emblemas, conquistas, mascote.
    Dão personalidade; aparecem em cards, HUD, barra inferior, recompensas.
  - **Glifos de UI** (`icons/ui/`, uma cor em `currentColor`): controles e affordances de interface (voltar, fechar,
    buscar, copiar, enviar, menu…). Herdam a cor do texto e funcionam em qualquer tema sem variante.

## 2. Conjuntos, grades e tamanhos de exibição

| Conjunto | Pasta | Grade (viewBox) | Exibir em | Observações |
|---|---|---|---|---|
| Navegação inferior | `icons/nav/` | 32×32 | **32**, 64 | `-active` (violeta) e `-inactive` (cinza) para as 5 abas |
| Ações | `icons/actions/` | 32×32 | **32**, 64 | botões de ação ilustrados (sino, play, pausa, compartilhar…) |
| Gamificação | `icons/gamification/` | 40×40 | **40**, 80 | desenho ocupa ~16–25 px da grade: a 40 px o coração tem ~22 px |
| Jogos | `icons/games/` | 64×64 | **64**, 128 | `game-<slug>.svg`, 12 jogos (§4) |
| Recursos | `icons/features/` | 64×64 | **64**, 128 | vocabulário, revisão, tutor de IA (Em breve), chat |
| Glifos de UI | `icons/ui/` | 24×24 (unidade de 2 px = grade 12×12) | **24**, 48 | `currentColor`, traço de 1 unidade (2 px a 24 px) |
| Emblemas de turma | `emblems/` | 32×32 | 32, **64**, 96 | 8 símbolos × `full`/`gray`/`navy` (§7) |
| Conquistas | `achievements/` | 32×32 | 32, **64**, 96 | `<código>-locked` / `<código>-unlocked` |
| Mascote Bit (SVG) | `mascot/svg/` | 32×32 a 41×41 (grade própria por pose) | 2×, 3×, 4× da grade | 14 poses |
| Mascote Bit (WebP) | `mascot/webp/` | 194–280 px (raster com mais detalhe) | tamanho nativo ou ½ | ver §6 |
| Motivos do logo | `logo/motifs/` | 24–28 | 1×, 2×, 3× | decoração (não usar como ícone de ação) |
| Logo | `logo/` | vetorial (sem grade) | qualquer tamanho | os 5 `logo-*` são vetorizados; `symbol`, `app-icon` e `favicon` são pixel |

As grades de nav, ações, gamificação, jogos e recursos foram unificadas por `design/scripts/normalize-grid.mjs`:
cada desenho foi **centralizado deslocando os retângulos por inteiros**, sem reamostrar (nenhum pixel mudou de cor
ou de tamanho; conferido pixel a pixel contra a pasta-fonte).

Tokens de tamanho (decisão do lead, em `design/tokens/tokens.json`): glifo 24 = `size.icon-sm`, glifo 2× 48 = `size.icon-glyph-lg`;
nav e ações 32 = `size.icon-md`; gamificação 40 = `size.icon-lg`; jogos e recursos 64 = `size.icon-xl`. Para 2×, use o dobro do token.
Glifo nunca é exibido em `icon-md/lg/xl` (24 não divide 32, 40 nem 64).

## 3. Quando usar cada tipo

- **Botão só com ícone** (`IconButton`): glifo de UI a 24 px dentro de alvo de toque ≥ 44 px (`size.touch-target`).
- **Barra inferior** (`BottomNav`): `icons/nav/<aba>-active|inactive.svg` a 32 px, sempre com o rótulo de texto embaixo.
- **Cards de jogo** (`GameCard`): `icons/games/game-<slug>.svg` a 64 px (128 px em destaque). Em listas muito densas,
  48 px é aceitável para reconhecimento (os 12 foram conferidos lado a lado a 48 px e em escala de cinza), mas
  prefira 64 px.
- **HUD do jogo** (`GameHUD`, `LivesBar`, `XPCounter`, `StreakCounter`, `ComboMeter`): `icons/gamification/` a 40 px.
- **Ações ilustradas** (`icons/actions/`): em telas de resultado, pausa e lembretes, onde o ícone é protagonista.
  Em barras de ferramenta e formulários use o glifo equivalente de `icons/ui/` (ex.: `ui/close` em vez de `actions/x-mark`).
- **Recursos** (`icons/features/`): cards de entrada das áreas (Vocabulário, Revisão, Chat, Tutor de IA "Em breve").
  `features/chat.svg` (balão "HI!" + dois alunos) e `features/ai-tutor.svg` (dois balões + brilho) são deliberadamente
  diferentes; não troque um pelo outro.
- **Nunca** use ícone ilustrado e glifo lado a lado com a mesma função na mesma tela.

## 4. Os 12 ícones de jogo

| Slug | Nome no app | Arquivo | Leitura do desenho |
|---|---|---|---|
| `memory` | Jogo da memória | `game-memory.svg` | duas cartas: verso "?" e frente com maçã |
| `word-search` | Caça-palavras | `game-word-search.svg` | grade de letras com a palavra "CAT" destacada em violeta + lupa |
| `hangman` | Forca | `game-hangman.svg` | lacunas `_ A _` e coração (vidas) — sem forca nem figura humana |
| `word-scramble` | Palavra embaralhada | `game-word-scramble.svg` | blocos dourados T-A-C com setas de troca |
| `match-pairs` | Ligar pares | `game-match-pairs.svg` | dois cartões ligados por pontilhado |
| `quick-quiz` | Quiz relâmpago | `game-quick-quiz.svg` | cronômetro com "?" + raio |
| `fill-blank` | Complete a frase | `game-fill-blank.svg` | linhas de texto com lacuna dourada e cursor |
| `picture-word` | Imagem → palavra | `game-picture-word.svg` | moldura com paisagem |
| `crossword` | Palavras cruzadas | `game-crossword.svg` | grade cruzada com "BYTES" e célula de cruzamento em teal |
| `sentence-order` | Ordene a frase | `game-sentence-order.svg` | três blocos de palavra numerados 1-2-3 |
| `true-false` | Verdadeiro ou falso | `game-true-false.svg` | cartão dividido: ✓ à esquerda, ✗ à direita (formas distintas, não depende de cor) |
| `type-translation` | Digite a tradução | `game-type-translation.svg` | PT → EN e campo de texto com cursor |

## 5. Tema escuro: variantes `-on-dark`

- Todo ícone multicolorido de `icons/{nav,games,gamification,actions,features}/` tem `<nome>-on-dark.svg`,
  gerado por `design/scripts/make-on-dark.mjs`: o contorno escuro externo (até 2 px da borda do desenho) passa de
  Night Navy para **`#B9B3E6`** (lavanda clara); detalhes escuros internos continuam escuros.
- Contraste do contorno on-dark (WCAG 2.x): **9,25:1** contra Night Navy `#14122B` e **8,37:1** contra a superfície
  escura `#1E1B3A` (mínimo exigido para gráficos: 3:1).
- Ajuste manual registrado no script: `heart-empty` (contorno cinza-escuro também vira `#B9B3E6`).
  `streak-flame` e `streak-freeze` não têm contorno navy; a variante existe para manter a regra simples e é igual ao original.
- **Regra de troca**: o componente escolhe o arquivo pelo tema efetivo do app (preferência do sistema **ou** escolha do
  usuário), não só por `prefers-color-scheme`:

  ```tsx
  const src = `/brand/icons/games/game-${slug}${theme === 'dark' ? '-on-dark' : ''}.svg`;
  ```

  Evite `<picture><source media="(prefers-color-scheme: dark)">` quando o app permitir trocar o tema manualmente.
- **Sem variante** (usar placa clara no tema escuro, `mascot-plate.bg` / equivalente): mascote, emblemas e conquistas.
  Logos: use `logo-horizontal-on-dark.svg`, `logo-mono-white.svg` ou `symbol-white.svg` sobre fundo escuro
  (**não existe `logo-stacked` para fundo escuro**; o "English" dele é navy).
- Glifos de UI não têm variante: herdam `currentColor` (`fg.default`, `fg.muted` etc. já mudam com o tema).

## 6. Acessibilidade

- **Decorativo** (o texto ao lado já diz tudo — card com título, aba com rótulo): `alt=""` no `<img>` ou
  `aria-hidden="true"` no `<svg>` inline.
- **Com função** (botão só com ícone): o rótulo vai no botão — `aria-label="Fechar"` — e o ícone fica `aria-hidden`.
  Os SVG não têm `<title>` de propósito; o nome acessível vem sempre do componente.
- **Ícone nunca sozinho como portador de significado**: estado (bloqueado/desbloqueado, ativo/inativo, certo/errado)
  também é dito por texto, forma ou posição. `true-false` usa ✓ e ✗ (formas) além de verde e coral; conquistas
  bloqueadas têm cadeado além do cinza.
- Contraste de ícones com função: glifos em `fg.default`/`fg.muted` herdam o contraste do texto; ícones ilustrados
  sobre `bg.surface` claro têm contorno Night Navy (16,77:1 sobre Cloud White) e, no escuro, o contorno `#B9B3E6`.
- Animações (Lottie): respeite `prefers-reduced-motion: reduce` e o ajuste "Reduzir animações" do app — mostre o
  último quadro ou um ícone estático (ver §9).

## 7. Emblemas de turma (`EmblemPicker`)

Cada emblema existe em 3 cores. Todos têm a mesma moldura (escudo com base), grade 32×32.
As 3 cores são **escolhas da turma** (PLANO RF-11/RF-16: 8 símbolos × 3 cores = 24 emblemas), não estados de interface:
a turma usa sempre a combinação escolhida, em todas as telas. Seleção, foco e indisponibilidade no `EmblemPicker` são
mostrados pelo componente (anel, check, texto), **nunca** trocando a arte para `gray`.

| Variação (`emblem_color`) | Descrição (para o seletor e para leitores de tela) | Rótulo PT-BR |
|---|---|---|
| `full` | colorido: moldura dourada, fundo na cor do símbolo, símbolo com contorno navy | Colorido |
| `gray` | tons de cinza (Pixel Gray e Cloud White) | Cinza |
| `navy` | placa Night Navy com símbolo claro | Marinho |

**Chaves de dados:** `classes.emblem_symbol` ∈ `crown`, `flame`, `lightning`, `mountain`, `planet`, `rocket`, `stars`, `wave`;
`classes.emblem_color` ∈ `full`, `gray`, `navy`. O arquivo é `emblems/<emblem_symbol>-<emblem_color>.svg`.

| Símbolo | Arquivos | `full` (fundo · símbolo) | Rótulo PT-BR sugerido |
|---|---|---|---|
| `crown` | `crown-{full,gray,navy}.svg` | dourado · coroa contornada em navy | Coroa |
| `flame` | `flame-{full,gray,navy}.svg` | coral · chama dourada e branca | Chama |
| `lightning` | `lightning-{full,gray,navy}.svg` | violeta · raio dourado | Raio |
| `mountain` | `mountain-{full,gray,navy}.svg` | Cloud White · montanha com pico dourado | Montanha |
| `planet` | `planet-{full,gray,navy}.svg` | verde · planeta dourado com anel | Planeta |
| `rocket` | `rocket-{full,gray,navy}.svg` | teal · foguete branco com chama dourada | Foguete |
| `stars` | `stars-{full,gray,navy}.svg` | Pixel Gray · estrelas douradas e brancas | Estrelas |
| `wave` | `wave-{full,gray,navy}.svg` | Night Navy · onda branca | Onda |

No seletor, mostre os 8 símbolos em `full` a 64 px com o rótulo de texto; o selecionado ganha anel de foco/seleção do
componente (não dependa só da cor). No tema escuro, coloque o emblema sobre placa clara (a moldura navy some no fundo navy).

## 8. Como consumir no Next.js

**Ícones ilustrados (multicoloridos)** — arquivo estático em `/brand/...`:

```tsx
// <img> simples (recomendado para SVG pixel)
<img src="/brand/icons/games/game-hangman.svg" width={64} height={64} alt="" className="pixelated" />

// next/image: SVG não deve passar pelo otimizador
import Image from 'next/image';
<Image src="/brand/icons/nav/home-active.svg" width={32} height={32} alt="" unoptimized />
```

```css
.pixelated { image-rendering: pixelated; } /* obrigatório para WebP do mascote; inofensivo nos SVG crispEdges */
```

Sempre informe `width`/`height` iguais a um múltiplo inteiro da grade (evita CLS e pixels deformados).

**Glifos de UI (`currentColor`)** — duas opções:

1. SVG inline (o frontend decide se importa como componente): o `fill="currentColor"` herda `color` do pai.
2. `mask-image` com `background-color: currentColor` (sem JS, cacheável):

```css
.glyph {
  display: inline-block; width: 24px; height: 24px;
  background-color: currentColor;
  -webkit-mask: var(--glyph) center / 100% 100% no-repeat;
          mask: var(--glyph) center / 100% 100% no-repeat;
}
```

```tsx
<span className="glyph" style={{ '--glyph': 'url(/brand/icons/ui/close.svg)' } as React.CSSProperties} aria-hidden="true" />
```

`<img src=".../ui/close.svg">` **não** herda a cor (fica preto): não use para glifos.

**Mascote WebP**: `mascot/webp/*.webp` é um raster com mais detalhe que o SVG, em tamanhos que não são múltiplos
inteiros da grade do SVG (194–280 px). Exiba no tamanho nativo ou na metade, com `image-rendering: pixelated`; para
tamanhos pequenos ou escalas inteiras use `mascot/svg/`.

**PWA**: manifest usa `pwa/icon-192.png` e `pwa/icon-512.png` (`purpose: "any"`) e `pwa/icon-maskable-512.png`
(`purpose: "maskable"`, símbolo conferido dentro da zona segura de 40 %); `pwa/apple-touch-icon.png` (180),
`pwa/favicon.ico` + `pwa/favicon-32.png` + `logo/favicon.svg`.

## 9. Efeitos Lottie (`lottie/`)

| Arquivo | Grade · quadros | Loop | Exibir em | Uso |
|---|---|---|---|---|
| `correct-answer.json` | 64×64 · 8 | não | 64 / 128 / 192 | acerto, par encontrado |
| `glitch-error.json` | 64×64 · 6 | não | 64 / 128 / 192 | erro, vida perdida |
| `xp-coin-fly.json` | 64×64 · 8 | não | 64 / 128 / 192 | XP indo para o contador |
| `level-up.json` | 96×96 · 12 | não | 96 / 192 | subiu de nível |
| `bit-confetti.json` | 64×64 · 10 | não | 64 / 128 / 192 | rodada perfeita, conquista, etapa concluída |
| `heart-break.json` | 64×64 · 6 | não | 64 / 128 / 192 | perdeu a última vida |
| `card-flip.json` | 64×96 · 6 | não | 64×96 / 128×192 | carta virando (memória) |
| `streak-fire-loop.json` | 64×64 · 6 | sim | 64 / 128 | contador de sequência |

12 fps; composição = grade × 4 (`w`/`h` do JSON). Movimento reduzido: mostre o último quadro
(`anim.goToAndStop(anim.totalFrames - 1, true)`) — **exceto `bit-confetti`, cujo último quadro é vazio**: use um ícone
estático (`gamification/star.svg` ou `trophy.svg`). `streak-fire-loop` fica parado no último quadro.
`card-flip` e `correct-answer` usam contorno navy: no tema escuro, prefira exibi-los sobre superfície clara.
O `level-up` contém o mascote: no tema escuro, sobre placa clara.

## 10. Scripts (Node 24, sem dependências; SVGO via `pnpm dlx`)

Ordem completa do pipeline, a partir da raiz do repositório:

```bash
node design/scripts/import-brand.mjs            # copia/renomeia da pasta-fonte para public/brand (não toca em avatars/)
node design/scripts/draw-icons.mjs              # desenha os 9 jogos novos, features/chat e os 40 glifos
node design/scripts/normalize-grid.mjs          # centraliza nav/ações/gamificação/jogos/recursos nas grades (idempotente)
for d in logo icons emblems achievements mascot/svg; do
  pnpm dlx svgo@4.1.0 --config design/svgo.config.mjs -r -f public/brand/$d
done
node design/scripts/make-on-dark.mjs            # gera as variantes -on-dark (confere o contraste ≥ 3:1)
pnpm dlx svgo@4.1.0 --config design/svgo.config.mjs -r -f public/brand/icons
node design/scripts/check-brand.mjs             # validação completa (sai com 1 se falhar)
node design/scripts/brand-inventory.mjs         # reescreve public/brand/README.md (determinístico)
```

- `normalize-grid.mjs --check` só confere (código 1 se algum ícone estiver fora da grade).
- O SVGO nunca roda em `public/brand` inteiro, para não tocar em `avatars/` (frente 01.1).
- `design/svgo.config.mjs` documenta no topo os plugins ativos e desligados; o plugin próprio `bakeTranslate` aplica o
  `translate()` dos logos vetorizados nas coordenadas, para que nenhum SVG tenha `transform`.
- `check-brand.mjs` guarda a expressão de termos vetados do contrato em base64 (`FORBIDDEN_B64`), para o próprio
  script não conter os termos; o comentário no arquivo mostra como decodificar.

### Adicionar ou alterar um ícone

1. Desenhe em `design/scripts/draw-icons.mjs` (paleta `C`, contorno automático de 2 px por `sticker`, ou mapa ASCII
   12×12 para glifos) — ou entregue um SVG só com retângulos inteiros na pasta do conjunto.
2. Rode `normalize-grid`, SVGO, `make-on-dark` (se for multicolorido), SVGO de novo, `check-brand` e `brand-inventory`.
3. Atualize a folha de prova (`docs/design/previews/icons/`) e confira em claro e escuro, 1× e 2×.
