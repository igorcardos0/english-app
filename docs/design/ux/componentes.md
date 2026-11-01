# Catálogo de componentes

Nomes = contrato comum §6 (mais 4 utilitários listados no fim, marcados **[novo]**). Tokens pelo caminho sem camada.
Base técnica sugerida no PLANO: componentes próprios + primitivas Radix (via shadcn/ui) para Dialog, Sheet, Tabs, Select, Switch,
Checkbox, RadioGroup, Menu e Accordion — o comportamento de teclado abaixo é o dessas primitivas.

**Estados comuns** (valem para todo componente interativo, a menos que a ficha diga outra coisa):

| Estado | Tratamento |
|---|---|
| default | tokens da variante |
| hover (só ponteiro fino) | `*-hover` da variante; nunca única pista de interatividade |
| focus-visible | anel `focus-ring.width` / `focus-ring.offset` / `focus-ring.color` |
| pressed | `*-pressed`; botões com sombra pixel "afundam": `shadow.none` + deslocamento igual à sombra, em `duration.instant` |
| disabled | `color.bg.disabled` / `color.fg.disabled`, sem sombra, `aria-disabled` ou `disabled`; texto explica por que, perto (nunca só cinza) |
| loading | rótulo mantido + indicador pixel à esquerda, `aria-busy="true"`, clique ignorado |
| error | borda `border.danger` + glifo `warning` + texto |
| selected | fundo `*-selected` + glifo `check` ou indicador + `aria-selected`/`aria-checked`/`aria-pressed` |

---

## 1. Ações

### Button
- **Propósito:** ação principal ou secundária de uma tela.
- **Anatomia:** container (`button.radius`) + rótulo `typography.button` + glifo opcional à esquerda/direita (`size.icon-sm`) + sombra pixel.
- **Variantes:** `primary` (1 por tela/área), `secondary`, `ghost`, `danger`. **Tamanhos:** `md` = `button.height` (padrão); `sm` = `button.height-sm`
  (só em tabelas/admin, e a área de toque continua ≥ `size.touch-target`); `full` = largura total no mobile.
- **Tokens:** `button.{variante}.bg`, `.bg-hover`, `.bg-pressed`, `.fg`, `.border`, `.shadow`; `button.height`, `button.height-sm`, `button.radius`; padding horizontal `space.5`.
- **Estados:** todos os comuns (loading incluso).
- **A11y:** `<button>` nativo (ou `<a>` quando navega). Rótulo sempre em texto; se só glifo, use IconButton.
- **Regras:** verbo de resultado ("Começar grátis", não "OK"). Destrutivo sempre `danger` + ConfirmDialog. Nunca 2 `primary` lado a lado.

### IconButton
- **Propósito:** ação compacta com glifo (voltar, fechar, chat, menu, pausa).
- **Anatomia:** área `size.touch-target` × `size.touch-target`; glifo `size.icon-sm` (24, grade do glifo em 1×); Badge opcional no canto superior direito.
- **Variantes:** `ghost` (padrão, header), `secondary` (com fundo `color.bg.surface` e `shadow.pixel-sm`, ex.: voltar do jogo), `danger`.
- **Tokens:** `button.ghost.*` / `button.secondary.*`, `radius.button`.
- **A11y:** `<button aria-label="…">` obrigatório; Badge entra no rótulo ("Chat, 3 mensagens não lidas"). Toggle usa `aria-pressed`.

### Menu **[novo]**
- **Propósito:** ações de contexto (glifo `more-vertical`) — mensagem do chat, linha de tabela admin, cartão de turma.
- **Anatomia:** gatilho IconButton + lista de itens (glifo + rótulo). No mobile (< `md`) abre como **Sheet** inferior; ≥ `md` como popover.
- **Tokens:** `color.bg.surface-raised`, `color.border.default`, `radius.md`, `shadow.pixel-md`, item com altura `size.touch-target-comfortable`; item destrutivo `color.fg.danger`.
- **A11y:** Radix DropdownMenu (`role="menu"`, setas, Enter, Esc, letra inicial). No Sheet: lista de botões.

## 2. Superfícies e dados

### Card
- **Propósito:** agrupar um bloco de conteúdo (todos os cards do Início, Estudar, Perfil).
- **Anatomia:** container `card.bg`, borda `card.border` (`border-width.default`), `card.radius`, `card.shadow`, `card.padding`; título `h2` `typography.h3`; ação opcional (chevron `chevron-right` ou Button).
- **Variantes:** `static`; `interactive` (o card todo é um link — o título é o `<a>` e o resto usa o "pseudo-conteúdo esticado"; hover `color.bg.surface-raised`); `highlight` (borda `color.border.brand`, fundo `color.bg.brand-subtle` — "sua turma", "você").
- **A11y:** card interativo tem **um** alvo (o link); botões internos ficam acima com `z.raised`.

### StatCard
- **Propósito:** número + rótulo (Perfil, admin).
- **Anatomia:** ícone ilustrado (`size.icon-lg`), número `typography.number-lg`, rótulo `typography.caption` `color.fg.muted`.
- **Tokens:** `card.*`. **A11y:** leitura "12, sequência atual" (número e rótulo no mesmo elemento; ícone `aria-hidden`).

### ProgressBar
- **Propósito:** progresso linear (etapa, meta, cronômetro, energia da Forca).
- **Variantes:** `default`; `success` (`progress.fill-success`, completo); `segmented` (N segmentos com `space.1` de intervalo — Forca, progresso 0/3 da etapa); `timer` (esvazia; últimos 30 % em `color.bg.warning` + glifo `timer`).
- **Tamanhos:** altura `space.2` (`sm`), `space.3` (`md`). **Tokens:** `progress.track`, `progress.fill`, `progress.fill-success`, `radius.pill` (no pixel: `radius.sm`).
- **A11y:** `role="progressbar"` com `aria-valuenow/min/max` e `aria-valuetext` ("2 de 3 jogos"). Percentual também em texto visível ao lado quando relevante.

### ProgressRing
- **Propósito:** anel da meta do dia.
- **Anatomia:** anel com `progress.track`/`progress.fill` (completo: `progress.fill-success` + glifo `check`), número central `typography.number-xl` "7" + "/10 min" `typography.body-sm`.
- **Tamanho:** `size.art-md`. **A11y:** `role="img"` com `aria-label="Meta do dia: 7 de 10 minutos"`.

### Skeleton
- **Propósito:** carregando. **Anatomia:** blocos com a forma final, `skeleton.base` com brilho `skeleton.highlight` (desligado com movimento reduzido), `radius.md`.
- **A11y:** contêiner com `aria-busy="true"` e texto oculto "Carregando…"; blocos `aria-hidden`.

### Avatar
- **Propósito:** identidade do aluno. **Fonte:** `public/brand/avatars/avatar-01.svg … avatar-12.svg`; conta excluída: `avatar-removed.svg`.
- **Tamanhos:** `size.avatar-sm` (listas, chat), `size.avatar-md` (ranking, cabeçalho), `size.avatar-lg` (perfil, onboarding).
- **Anatomia:** quadrado com `radius.md`, borda `border-width.pixel` `color.border.default`, `image-rendering: pixelated`.
- **A11y:** decorativo quando o nome está ao lado (`alt=""`); sozinho: `alt="{nome}"`.

### Emblem
- **Propósito:** símbolo da turma. **Fonte:** `public/brand/emblems/{símbolo}-{cor}.svg` (símbolos `crown flame lightning mountain planet rocket stars wave`; cores `full gray navy`).
- **Tamanhos:** mesma escala de `size.avatar-*`; pódio 1º lugar `size.art-sm`. **A11y:** `alt="Emblema da {turma}"` ou decorativo ao lado do nome.

### Badge
- **Propósito:** etiqueta curta ou contador. **Variantes:** `xp` (`badge.xp.*`, "+23 XP"), `streak` (`badge.streak.*`), `new` (`badge.new.*`, contador de não lidas, "Nova"), `admin` (`badge.admin.*`), `brand` ("você", "sua turma": `color.bg.brand` + `color.fg.on-brand`), `status` (Ativo/Suspenso/Banido no admin: `color.bg.{success,warning,danger}-subtle` + `color.fg.{success,warning,danger}` + glifo).
- **Anatomia:** `radius.pill`, `typography.caption` em peso forte, padding `space.1`/`space.2`.
- **A11y:** não interativo. Contador some para leitor de tela se já está no rótulo do pai.

### ComingSoonBadge
- **Propósito:** marcar recurso que ainda não existe (Tutor, "Gerar com IA" sem chave). Texto fixo **"Em breve"**.
- **Tokens:** `badge.coming-soon.bg`, `badge.coming-soon.fg`, `radius.pill`. Glifo opcional `lock`.
- **Regras:** o item marcado continua focável e leva a uma explicação; nunca a um formulário.

### AchievementBadge
- **Propósito:** conquista. **Fonte:** `public/brand/achievements/{código}-{locked,unlocked}.svg`.
- **Estados:** `locked` (arte `-locked`, rótulo `color.fg.muted`, glifo `lock` pequeno), `unlocked` (arte `-unlocked`, data), `new` (recém-desbloqueada: Badge `new` "Nova" até ser vista).
- **Tamanhos:** grade `size.art-sm`; detalhe `size.art-md`. **A11y:** botão que abre o detalhe: "Partida perfeita, desbloqueada em 12/11" / "Bom de papo, bloqueada".

### StreakCounter
- **Propósito:** sequência de dias no header e no Início.
- **Anatomia:** chama (`icons/gamification/streak-flame.svg`; no Início pode usar `lottie/streak-fire-loop.json` em `size.art-sm`, parado com movimento reduzido) + número `typography.number` + fundo `badge.streak.bg`, `radius.pill`.
- **Variantes:** `active` (jogou hoje), `pending` (sequência > 0 e ainda não jogou hoje: chama normal + ponto `color.bg.warning` no canto + texto oculto "ainda não jogou hoje"), `zero` (chama cinza `icons/gamification/streak-flame.svg` com filtro de `color.fg.disabled` e "0"), `freeze` (protetor usado hoje: `icons/gamification/streak-freeze.svg`).
- **A11y:** link `aria-label="Sequência de 12 dias. Você já jogou hoje."`.

### XPCounter
- **Propósito:** XP total ou ganho. **Anatomia:** moeda `icons/gamification/xp-coin.svg` + número `typography.number` + "XP".
- **Comportamento:** ao receber XP, conta do valor antigo ao novo em `duration.slow` com `easing.pixel` (movimento reduzido: troca direta) e recebe o `lottie/xp-coin-fly.json`.
- **A11y:** `aria-live` só no ResultPanel ("Você ganhou 23 XP").

## 3. Navegação

### AppHeader
- Ver navegacao.md §4. Altura `size.header` + safe area; `z.header`; fundo `color.bg.canvas`; borda inferior `color.border.default` quando a página rolou.
- **A11y:** `<header>`; título de sub-rota é o `h1`.

### BottomNav
- Ver navegacao.md §2. Tokens `bottom-nav.{bg,border,fg,fg-active,indicator}`, `size.bottom-nav`, `z.bottom-nav`.
- **A11y:** `<nav aria-label="Principal">` com lista de links; ativo `aria-current="page"`; rótulos sempre visíveis.

### Tabs
- **Propósito:** trocar conteúdo de seções do mesmo objeto (Admin › Turma: Alunos/Progresso/Configurações; Perfil: Estatísticas/Conquistas).
- **Tokens:** `tab.{bg,bg-selected,fg,fg-selected}`, altura `size.touch-target`, indicador inferior `color.border.brand` `border-width.pixel`.
- **A11y:** Radix Tabs (`tablist`/`tab`/`tabpanel`, setas ←/→, Home/End).

### SegmentedControl
- **Propósito:** filtro exclusivo de 2–3 opções com o mesmo conteúdo (Ranking: Pessoas/Turmas; Semana/Mês/Temporada; Soma/Média).
- **Anatomia:** trilho `tab.bg` `radius.pill` + segmentos; selecionado `tab.bg-selected`/`tab.fg-selected` + `shadow.pixel-sm`; glifo opcional (`user`, `users`).
- **A11y:** `role="radiogroup"` com `role="radio"` (setas movem e selecionam). Altura ≥ `size.touch-target`.

### Chip
- **Propósito:** filtro múltiplo ou opção compacta (motivos de denúncia, filtros admin, palavras do Ordene a frase fora do jogo).
- **Tokens:** `chip.{bg,bg-selected,fg,fg-selected}`, `radius.pill`, altura `size.touch-target`. Selecionado com glifo `check`.
- **A11y:** `<button aria-pressed>`.

### ListItem **[novo]**
- **Propósito:** linha de lista de configurações, salas, membros.
- **Anatomia:** ícone/Avatar à esquerda, título `typography.body`, subtítulo `typography.body-sm` `color.fg.muted`, à direita valor/Switch/chevron; altura mínima `size.touch-target-comfortable`; divisor `color.border.default`.
- **A11y:** a linha inteira é um único link ou botão; Switch embutido usa o rótulo da linha.

### SkipLink **[novo]**
- "Pular para o conteúdo" → `#conteudo`; visível só com foco; `z.tooltip`; `button.primary.*`.

### Accordion **[novo]**
- **Propósito:** FAQ da landing, detalhes longos. Radix Accordion (`button` com `aria-expanded`, Enter/Espaço). Glifo `chevron-down` gira 180° em `duration.fast` (sem giro com movimento reduzido).

## 4. Formulários

### TextField
- **Anatomia:** rótulo `typography.label` acima; campo `input.{bg,fg,border,radius,height}`; placeholder `input.placeholder`; ajuda `typography.body-sm` `color.fg.muted`; erro `typography.body-sm` `color.fg.danger` + glifo `warning`; contador opcional à direita.
- **Variantes:** `text`, `email`, `search` (glifo `search` à esquerda + botão limpar `close`), `multiline` (motivo, admin), `number`.
- **Estados:** foco `input.border-focus`; erro `input.border-error`; disabled; read-only (`color.bg.surface-sunken`).
- **A11y:** `<label for>`, `aria-describedby` → ajuda e erro, `aria-invalid`; `autocomplete` adequado; tipo de teclado (`inputmode`).

### PasswordField
- TextField + IconButton mostrar/ocultar (`eye`/`eye-off`, "Mostrar senha"/"Ocultar senha", `aria-pressed`). Ajuda "Mínimo de 8 caracteres." visível no cadastro. `autocomplete="current-password"` ou `"new-password"`. Permite colar.

### ClassCodeField
- **Propósito:** código de turma `XXXX-9X9` (ex.: `RAIO-7K2`).
- **Comportamento:** um único `input` (não 7 caixas), `typography.number`, `autocapitalize="characters"`, `inputmode="text"`, `autocomplete="off"`, `spellcheck="false"`; o hífen é inserido sozinho após 4 caracteres; aceita colar com ou sem hífen, minúsculas e espaços (normaliza); máscara visual `____-___`.
- **Validação local:** 4 letras A–Z + hífen + dígito + letra + dígito. Erro local: "O código tem 4 letras, um hífen e 3 caracteres, como RAIO-7K2."
- **A11y:** rótulo "Código da turma"; ajuda "Exemplo: RAIO-7K2"; o hífen automático não move o cursor para trás.

### Select
- Radix Select (nativo `<select>` no mobile é aceitável). Altura `input.height`, glifo `chevron-down`. Usado em "Mover para…" (admin), motivo de denúncia no desktop.

### Checkbox
- Caixa `size.icon-sm` dentro de alvo `size.touch-target`; marcado `color.bg.brand` + glifo `check` `color.fg.on-brand`; indeterminado (seleção em lote) traço. `role="checkbox"`, Espaço alterna. Rótulo clicável.

### Switch
- Trilho + pino pixel; ligado `color.bg.brand` + texto "Ligado" visível ao lado (cor não sozinha); desligado `color.bg.disabled`. `role="switch"`, `aria-checked`, Espaço/Enter. Área de toque ≥ `size.touch-target`.

### RadioGroup
- Opções em cards (meta diária, aparência, cronômetro) ou lista. Selecionado: borda `color.border.brand` `border-width.pixel` + fundo `color.bg.brand-subtle` + glifo `check`. Setas movem e selecionam.

### AvatarPicker
- **Fonte:** `public/brand/avatars/avatars.json` — mostrar só os itens com `selectable: true` (as 12 opções `avatar-01`…`avatar-12`,
  que são os valores aceitos em `profiles.avatar_key`); `avatar-removed` (`selectable: false`) é só para conta excluída.
- **Layout:** grade de 4 colunas (≥ `sm`: 6) de Avatar `size.avatar-lg` com alvo ≥ `size.touch-target`; selecionado com borda `color.border.brand` + glifo `check` no canto.
- **A11y:** `role="radiogroup"` `aria-label="Escolha seu avatar"`; cada opção `role="radio"` com `aria-label` = descrição do JSON; setas navegam na grade (←/→ e ↑/↓ por linha).

### EmblemPicker
- **Propósito:** admin escolhe símbolo (8) × cor (3).
- **Layout:** dois grupos: "Símbolo" (grade 4 × 2 de Emblem `size.avatar-md`) e "Cor" (3 opções: "Colorido", "Cinza", "Marinho"); prévia grande `size.art-sm` da combinação.
- **A11y:** dois `radiogroup` com rótulos; prévia `aria-live="polite"` "Foguete, colorido".

## 5. Sobreposições e feedback

### Sheet
- Painel inferior no mobile (até 90 % da altura, alça visual, `radius.card` só nos cantos de cima), lateral à direita ≥ `lg` no admin.
- **Tokens:** `sheet.bg`, `sheet.scrim`, `z.modal`; entra com `duration.base` `easing.emphasized` (movimento reduzido: fade `duration.fast`).
- **A11y:** Radix Dialog; título obrigatório; fecha com Esc, toque no scrim e botão `close`; foco preso.

### Dialog
- Modal central, largura máx. `size.dialog`, `card.*`, `z.modal`, scrim `sheet.scrim`. Cabeçalho (título `typography.h3` + `close`), corpo, rodapé com ações (primária à direita no desktop; empilhada com a primária em cima no mobile).
- **Variante celebração:** sem `close` no canto; 1 botão "Continuar"; arte/LottieEffect no topo.

### ConfirmDialog
- Dialog para ação destrutiva ou irreversível. Título é a pergunta ("Sair do jogo?"); corpo diz a consequência; botões "Cancelar" (`secondary`, foco inicial) e ação com verbo (`danger`: "Sair sem salvar").
- **Variante com motivo (admin):** TextField `multiline` "Motivo" obrigatório (mín. 5 caracteres, máx. 300), vai para a auditoria.
- **Variante com confirmação digitada:** TextField que exige a palavra exata (ex.: `EXCLUIR`); botão habilita só com a palavra.

### Toast
- **Anatomia:** glifo (`check` sucesso, `warning` erro, `info`), texto `typography.body-sm`, ação opcional (link-botão), fechar `close`.
- **Tokens:** `toast.bg`, `toast.fg`, `radius.md`, `shadow.pixel-md`, `z.toast`. Posição: acima da BottomNav no mobile (centro), canto inferior direito ≥ `lg`.
- **Tempo:** `duration.toast-visible`; pausa com hover/foco; com ação, não some sozinho. Máximo 1 visível (fila).
- **A11y:** região `aria-live="polite"` (`role="status"`); erros bloqueantes não usam Toast (usam InlineAlert).

### InlineAlert
- **Variantes:** `info`, `success`, `warning`, `danger` → `color.bg.{x}-subtle` + borda `color.border.{x}` (warning/info: `color.border.default`) + glifo (`info`, `check`, `warning`, `warning`) + texto `color.fg.default`; ação opcional.
- **A11y:** estático: sem `role`; surgindo após ação: `role="alert"` (danger) ou `role="status"`.

### EmptyState
- Mascote (pose definida por tela) em `size.art-md`, título `typography.h3`, texto `typography.body` `color.fg.muted`, Button. Centralizado, `space.stack-lg`.

### ErrorState
- Como EmptyState com mascote `sad-encouraging`, título "Não deu para carregar", Button "Tentar de novo" (glifo `refresh`) e, quando fizer sentido, ação secundária "Ir para o Início".

### MascotBubble
- **Propósito:** fala do Bit (feedback de jogo, vazios, dicas).
- **Anatomia:** mascote `mascot/svg/bit-<pose>.svg` (`size.art-sm` no jogo, `size.art-md` em vazios) + balão com borda pixel `border-width.pixel` `color.border.strong`, fundo `color.bg.surface`, `radius.md`, ponta pixel apontando para o Bit; título `typography.title` `color.fg.brand` + texto `typography.body-sm`.
- **Tema escuro:** o Bit **sempre** sobre `mascot-plate.bg` (placa quadrada `radius.md` ou halo circular atrás), nunca direto sobre o fundo escuro.
- **Variantes de layout:** `inline` (Bit à esquerda, balão à direita — padrão), `stacked` (Bit em cima — telas estreitas < 360 de conteúdo).
- **A11y:** imagem do Bit `alt=""`; o texto do balão é texto real. No jogo, o texto também vai para a região `aria-live` do jogo (não duplicar: o balão em si fica `aria-hidden` dentro do jogo).
- **Regras:** frases curtas (≤ 60 caracteres por linha), variadas (sorteio sem repetir a anterior), PT-BR. Poses por situação:

| Situação | Pose |
|---|---|
| Acerto | `correct-answer` |
| Combo ≥ 3 | `excited` |
| Erro | `wrong-answer-glitch` |
| Última vida / derrota | `sad-encouraging` |
| Pensando, dica, carregando longo | `thinking` |
| Boas-vindas, vazio positivo | `happy` |
| Conteúdo insuficiente, 404 | `surprised` |
| Offline | `sleeping` |
| Sequência | `streak-on-fire` |
| Vitória, pódio, conquista | `trophy` |
| Onboarding | `front`, `three-quarter` |

### LottieEffect
- **Propósito:** efeito Lottie de `public/brand/lottie/*.json` com lottie-web sob demanda.
- **Tamanhos:** só múltiplos inteiros da grade: grade 64 → `size.art-sm` / `size.art-md` / `size.art-lg` (1×, 2×, 3×); `level-up` (grade 96) → `size.art-lg` (2×); `card-flip` (grade 64 de largura × 96 de altura) → 1× dentro da carta (jogos/memory.md).
- **Comportamento:** `loop=false` (exceto `streak-fire-loop`), `pointer-events: none`, `aria-hidden="true"`, sobreposto com `z.raised`. Movimento reduzido: mostra o último quadro (ou o ícone estático equivalente) e não toca.
- **Regra:** nunca carrega antes da interação (sem custo no LCP); falha de carregamento = ícone estático, sem erro visível.

## 6. Estudo e jogos

### LevelPath
- **Propósito:** trilha vertical de 5 níveis × 12 etapas (estudar.md).
- **Anatomia:** por nível, cabeçalho (`h2` "Nível 2 · A1" + ProgressBar "5/12 etapas") e coluna em zigue-zague de 12 StageNode ligados por trilha pontilhada pixel (`color.border.default`; trecho concluído `color.bg.success`).
- **A11y:** cada nível é uma `section` com `h2`; etapas numa `ol`.

### StageNode
- **Propósito:** nó de etapa na trilha. **Tamanho:** `size.stage-node` (alvo ≥ `size.touch-target`).
- **Estados:** `locked` (`color.bg.disabled` + `icons/gamification/lock.svg`, texto "Bloqueada"), `available` (`color.bg.brand` + número + `shadow.pixel-brand`; o atual pulsa 2× ao entrar, nunca em loop), `in_progress` (anel ProgressBar segmentado 1/3, 2/3 em volta), `completed` (`color.bg.success` + glifo `check` + `icons/gamification/star.svg` se todas as partidas foram perfeitas — só se o payload trouxer [a confirmar: dados]).
- **A11y:** `<a>` (ou `<button aria-disabled>` bloqueada) com rótulo "Etapa 5, Nível 2, disponível, 1 de 3 jogos".

### StageCard
- **Propósito:** cartão "Continuar: Nível N · Etapa M" (Início) e cabeçalho da etapa.
- **Anatomia:** título `typography.h3`, ProgressBar com percentual em texto, Button primário "Continuar" (glifo `chevron-right`), mascote `happy` `size.art-sm` (decorativo).

### GameCard
- **Propósito:** jogo no hub e na tela da etapa.
- **Anatomia:** ícone `icons/games/game-<slug>.svg` (escuro: `-on-dark`) `size.icon-xl`, nome `typography.title`, descrição de 1 linha `typography.body-sm` `color.fg.muted`; na etapa: estado.
- **Estados (etapa):** `todo` ("Jogar"), `done` (glifo `check` + "Concluído" + `color.bg.success-subtle`), `next` (destacado `highlight`). **Hub:** `default`, `unavailable` (sem etapa compatível desbloqueada: texto "Desbloqueie mais etapas").
- **A11y:** card interativo (um link) com rótulo "Caça-palavras. Encontre as palavras escondidas na grade."

### GameHUD
- Ver jogos/README.md §2. Barra superior: IconButton pausa/voltar + LivesBar + progresso de itens + ComboMeter + cronômetro (quando houver).

### LivesBar
- 5 corações `icons/gamification/heart-full.svg` / `heart-empty.svg`, `size.icon-lg` (grade 40 em 1×), tokens `heart.full` / `heart.empty` para fallback.
- Perder vida: o coração troca para vazio com `lottie/glitch-error.json` (última vida: `lottie/heart-break.json`) sobre ele; movimento reduzido: troca seca.
- **A11y:** `role="img"` `aria-label="Vidas: 4 de 5"`; mudança anunciada pela região do jogo.

### ComboMeter
- Mostra **acertos seguidos** ("Combo ×3") com `icons/gamification/lightning.svg`, `typography.number-sm`, `badge.xp.*`. Aparece a partir de 2 acertos seguidos; some no erro. Efeito sobre XP: conforme `gamificacao.md` (não exibido aqui).
- **A11y:** texto real; mudanças a partir de 3 anunciadas ("Combo de 3").

### GameTile
- **Propósito:** célula/carta/opção de jogo (memória, caça-palavras, cruzadas, ligar pares, opções do quiz).
- **Estados e tokens:** `back` (`game-tile.back` + `game-tile.back-fg`, glifo "?" pixel), `front` (`game-tile.front`/`front-fg`), `selected` (`game-tile.selected` + borda `border-width.pixel` + glifo de seleção), `correct` (`game-tile.correct` + glifo `check`), `wrong` (`game-tile.wrong` + glifo `close`, tremida de `duration.fast` desligada com movimento reduzido), `disabled` (`game-tile.disabled`), focus-visible.
- **Borda:** `game-tile.border` `border-width.pixel`, `radius.sm` (células) / `radius.md` (cartas).
- **Tamanho:** sempre ≥ `size.touch-target` e ≤ `size.game-cell-max` (células); cartas e opções conforme o jogo.

### LetterKey
- **Propósito:** tecla de letra (Forca, Cruzadas, Palavra embaralhada).
- **Anatomia:** letra `typography.number` maiúscula, `game-tile.front`, `radius.sm`, `shadow.pixel-sm`, largura conforme grade do jogo (≥ `size.touch-target`), altura `size.touch-target-comfortable`.
- **Estados:** default, pressed, `used-correct` (`game-tile.correct` + `check`), `used-wrong` (`game-tile.wrong` + `close`), disabled.
- **A11y:** `<button aria-label="Letra K">`; usada: `aria-disabled="true"` + "K, já usada, não está na palavra".

### ResultPanel
- Ver jogos/README.md §5. Painel de fim de partida (vitória/derrota) e de etapa.

## 7. Social

### Podium
- 3 colunas (2º, 1º, 3º), alturas `space.12`, `space.16`, `space.10`; cores `podium.gold`, `podium.silver`, `podium.bronze` + número da posição pixel + medalha `icons/gamification/medal-{gold,silver,bronze}.svg`; acima: Avatar (pessoas) ou Emblem (turmas) e nome + XP `typography.number-sm`.
- **A11y:** é uma lista ordenada (`ol`) visualmente reordenada; leitura "1º lugar, Turma Foguete, 12.380 XP".

### RankingRow
- Posição `typography.number`, medalha (top 3), Avatar/Emblem `size.avatar-md`, nome (+ Badge `brand` "você"/"sua turma"), XP `typography.number-sm` `color.fg.brand`. Altura ≥ `size.touch-target-comfortable`.
- **Variantes:** `default`, `me` (Card `highlight`), `pinned` (linha "você" fixa no rodapé da lista quando fora do top).
- **A11y:** linha é link para o perfil público (pessoas) — turmas não têm página pública no MVP (linha não interativa).

### ChatRoomItem
- Ícone da sala (`hash` geral, Emblem da turma, Avatar na DM, `icons/features/ai-tutor.svg` no Tutor), título, prévia da última mensagem (1 linha, `color.fg.muted`), hora, Badge `new` com não lidas. Variante `disabled` ("Entre numa turma para conversar") e `coming-soon` (ComingSoonBadge).
- **A11y:** link com rótulo "Minha turma, 3 não lidas, última: …".

### ChatBubble
- **Variantes:** `own` (`chat-bubble.own-bg`/`own-fg`, à direita), `other` (`chat-bubble.other-bg`/`other-fg`, à esquerda, Avatar + nome na primeira de um grupo), `system` (`chat-bubble.system-bg`/`system-fg`, centralizada: "Ana entrou na turma"), `removed` ("Mensagem removida pela moderação", itálico, `chat-bubble.removed-fg`, glifo `shield`), `author-removed` (nome "usuário removido" + `avatar-removed.svg`).
- **Estados (own):** `sending` (hora trocada por "Enviando…"), `failed` (borda `color.border.danger` + glifo `warning` + "Não enviada. Toque para tentar de novo."), `sent`.
- **Conteúdo:** texto puro, quebra de linha preservada, **URLs não viram links**; `lang="en"`.
- **A11y:** cada mensagem é um `article` com rótulo "Ana, 14:32"; Menu de ações por botão `more-vertical` visível no foco/hover e por toque longo.

### ChatComposer
- TextField multiline (1–5 linhas, cresce), contador, IconButton enviar (`send`), estados de bloqueio. Detalhe em chat.md.

### EnglishOnlyNotice
- Faixa fixa no topo da sala: glifo `info` + texto em inglês "English only. Practice your English and be kind." + link "Regras" (abre Sheet com as regras em PT). `color.bg.info-subtle`, `color.fg.default`. `lang="en"`. Não pode ser dispensada.

## 8. PWA

### InstallPrompt
- Card/Sheet com `logo/app-icon.svg`, título, benefícios, botões. Android: usa o evento `beforeinstallprompt`. iOS: instruções com glifos `share-ios` e `add-to-home`. Detalhe em pwa.md.

### PushPrompt
- Etapa 1 própria (explicação + "Ativar lembrete" / "Agora não") → só então o pedido do navegador. Detalhe em pwa.md.

## 9. Admin

### AdminShell
- Mobile: lista de seções → página da seção com voltar. ≥ `lg`: trilho lateral `size.side-rail` com as 6 seções + conteúdo até `size.container-admin` + painel de detalhe (Sheet lateral ou coluna). Detalhe em admin/README.md.

### AdminTable
- Tabela com cabeçalho fixo, ordenação, seleção (Checkbox), linha clicável abrindo detalhe, paginação; no mobile vira lista de cards. Detalhe em admin/README.md.

### AdminToolbar
- Busca (TextField `search`), filtros (Chip/Select), contador de resultados, ações em lote (aparecem com seleção).

### AuditLogRow
- Quando (data/hora), Quem (Avatar sm + nome do admin), Ação (rótulo + Badge), Alvo (tipo + nome curto), Motivo (truncado, expande). Detalhe em admin/auditoria.md.

---

## 10. Regras de ícone

| Tipo | Onde fica | Cor | Uso |
|---|---|---|---|
| **Ilustrado** (multicolorido, pixel) | `icons/nav`, `icons/games`, `icons/gamification`, `icons/features`, `icons/actions`, `logo/motifs` | cores próprias; **no tema escuro use `<nome>-on-dark.svg`** quando existir | Identidade: navegação, jogos, gamificação, cards de recurso. Tamanho pela grade do conjunto: nav/ações `size.icon-md` (32), gamificação `size.icon-lg` (40), jogos/recursos `size.icon-xl` (64); 2× = o dobro. |
| **Glifo** (monocromático) | `icons/ui/<glifo>.svg` | `currentColor` (herda `color.fg.*`) | Controles: voltar, fechar, enviar, menu, alertas, campos. `size.icon-sm` (24) ou `size.icon-glyph-lg` (48). Nunca em `icon-md/lg/xl`. |

- Glifo nunca é decorado com cor de marca fixa; ícone ilustrado nunca é recolorido.
- Ícone sozinho como controle = IconButton com `aria-label`. Ícone ao lado de texto = `aria-hidden="true"`.
- `image-rendering: pixelated` em todo SVG/PNG pixel; tamanhos em múltiplos da grade do ícone para não borrar.
- **Escala inteira obrigatória:** toda arte pixel (ícone, mascote, emblema, conquista, avatar, Lottie) é exibida a `grade × k`, com `k` inteiro ≥ 1.
  Os tokens `size.icon-*`, `size.avatar-*` e `size.art-*` são a **caixa**; quando a grade da arte não divide a caixa (ex.: poses do mascote
  com grade 39 ou 41 numa caixa de 128), o componente usa `k = floor(caixa / grade)` e centraliza a arte na caixa. Grades em `docs/design/icones.md` §2.
- Glifos usados nesta spec (todos do contrato §7): `arrow-left arrow-right chevron-left chevron-right chevron-down close plus check search copy more-vertical send flag block trash edit eye eye-off lightbulb shuffle skip undo refresh info warning mail lock user users shield clipboard-list book sliders download share-ios add-to-home wifi-off hash message timer`.

## 11. Regras do mascote

- Fonte: `mascot/svg/bit-<pose>.svg` (preferir SVG; `mascot/webp/` só como fallback raster). 14 poses do contrato §9; tabela de uso na ficha MascotBubble.
- Tamanhos `size.art-sm` (jogo, cards), `size.art-md` (vazios, erros), `size.art-lg` (resultado, onboarding, offline).
- **Tema escuro:** sempre sobre `mascot-plate.bg`. **Nunca** ao lado de texto sem o balão (a fala do Bit é texto real).
- No máximo um Bit por tela visível. Não aparece em formulários de auth (só no topo do cadastro/onboarding) nem no admin.

---

## Tokens solicitados

Tokens que a spec usa e **não estão** no contrato §5. A 01.1 decide o valor final; o lead reconcilia.

| Token | Camada | Finalidade | Valor sugerido |
|---|---|---|---|
| `size.side-rail` | semantic | Largura do trilho lateral ≥ `lg` (app e admin) | 240 |
| `size.container-reading` | semantic | Coluna de leitura de Termos/Privacidade e textos longos | 720 |
| `size.dialog` | semantic | Largura máxima de Dialog/ConfirmDialog | 480 |
| `size.art-sm` | semantic | Mascote no jogo, Lottie 64 × 1, emblema no pódio | 64 |
| `size.art-md` | semantic | Mascote em vazios/erros, Lottie 64 × 2, ProgressRing, detalhe de conquista | 128 |
| `size.art-lg` | semantic | Mascote em resultado/onboarding/offline, Lottie 64 × 3 e 96 × 2 | 192 |
| `size.stage-node` | semantic | Diâmetro do StageNode na trilha | 64 |
| `size.game-cell-max` | semantic | Teto da célula de grade (caça-palavras, cruzadas) em telas largas | 56 |
| `duration.toast-visible` | semantic | Tempo que um Toast informativo fica visível | 6000 ms |

Observação: `size.art-lg` = 192 atende aos dois múltiplos exigidos (64 × 3 e 96 × 2) — um token só para as duas grades.
