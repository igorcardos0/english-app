# Relatório O0-DS-01 — Tokens, assets de marca e especificação UX/UI

STATUS: APROVADO_COM_RESSALVAS
Tarefa: O0-DS-01 | Lead: lead-design | Data: 2026-10-29

Ressalvas: nenhuma bloqueia o frontend. São (1) chaves e limites que o lead-dados precisa alinhar ao que o design publicou
(emblemas, código do jogo `scramble`, revisão com menos de 5 palavras) e (2) melhorias de arte em assets antigos da marca,
que fiz questão de não redesenhar fora do escopo.

---

## 1. Delegações

| Sub | Frente | Briefing | Resultado |
|---|---|---|---|
| design-marca-artes | Tokens DTCG, build sem dependências, `tokens.css` + `@theme` Tailwind v4 + camada shadcn/ui, script de contraste, `brand-guide.md`, índice `docs/design/README.md`, 12 avatares + avatar de conta removida | `docs/techlead/tarefas/O0-DS-01.1-design-marca-artes.md` | CONCLUÍDO. Aprovado após 3 correções minhas (tamanhos de ícone, `selectable` dos avatares, finais de linha) |
| design-icones-fontes | Importar e organizar `public/brand/**`, SVGO, normalizar grades, 9 ícones de jogo novos, ícone de chat, 40 glifos de UI, 48 variantes `-on-dark`, PWA, Lottie, validação, inventário, `icones.md` | `docs/techlead/tarefas/O0-DS-01.2-design-icones-fontes.md` | CONCLUÍDO. Aprovado após 2 correções minhas (emblemas e mapa de tamanhos) |
| design-ux-ui | Spec completa em `docs/design/ux/`: 33 arquivos, 54 telas, jogos e seções do admin, catálogo de componentes e decisão de navegação | `docs/techlead/tarefas/O0-DS-01.3-design-ux-ui.md` | CONCLUÍDO_COM_RESSALVAS. Aprovado após 5 correções minhas, todas de alinhamento com o banco e com os tokens |

Os três rodaram em paralelo, com escopos disjuntos. O que eles tinham em comum ficou fixado antes, por mim, em
`docs/techlead/tarefas/O0-DS-01.0-contrato-comum.md`: mapa de assets, nomes de tokens, componentes, glifos, Lottie, slugs dos jogos e termos proibidos.
Nenhuma re-delegação foi necessária.

## 2. Revisão (checklist da área, 15 itens)

| # | Item | Resultado |
|---|---|---|
| 1 | Entregáveis nos caminhos de contrato do PLANO §9 (`design/**`, `src/styles/tokens.css`, `public/brand/**`, `docs/design/**`) | ok |
| 2 | SVG limpos e otimizados: SVGO 4.1.0, `viewBox` começando em `0 0`, sem `transform`, sem lixo de editor, glifos em `currentColor` | ok (`check-brand.mjs`) |
| 3 | Logo legível no tamanho mínimo e em fundo claro, escuro e foto; favicon em 16 e 32 px | **ressalva**: logos importados sem redesenho (os 5 `logo-*` são vetorização automática, legíveis a partir de 120 px). `favicon.ico` só tem a entrada de 32 px |
| 4 | Área de proteção, tamanho mínimo e usos proibidos no `brand-guide.md` | ok |
| 5 | Contraste AA calculado para cada par usado | ok: 272 de 272 pares, tema claro e escuro |
| 6 | Tokens em camadas; build limpo gerando variáveis CSS e Tailwind | ok. O tema React Native não se aplica (o projeto é só PWA) |
| 7 | Nenhum consumidor usa primitive | ok: primitives não viram variável, e a paleta padrão do Tailwind está zerada |
| 8 | Fontes com acentuação PT-BR conferida em render; licença registrada | ok: Pixelify Sans e Nunito, SIL OFL, 67/67 glifos. O subset WOFF2 fica com o `next/font` (Google Fonts) |
| 9 | Ícones consistentes em grade, traço e estilo | ok, com **ressalva**: `game-memory` e `game-picture-word` (antigos) ficam menores que os novos |
| 10 | Estados de UI em cada tela e componente | ok: vazio, carregando, erro e sucesso em todos os 30 arquivos de tela |
| 11 | Responsividade e consistência entre web e app | ok: mobile first; desktop na landing, no admin e regra geral (≥ `lg`, trilho lateral) |
| 12 | Acessibilidade WCAG 2.2 AA especificada | ok: 15 regras globais (A1–A15), toque e teclado nos 12 jogos, cronômetro ajustável, movimento reduzido |
| 13 | Artes nos tamanhos de cada canal; OG 1200×630 | não se aplica (fora do escopo). OG fica como pendência |
| 14 | Nenhum asset com direito incerto | ok: tudo é da marca do usuário ou autoral |
| 15 | Nenhum arquivo alterado fora do escopo | ok: listagem conferida. Pasta-fonte com MD5 idêntico antes e depois (seção 4) |

Checklist universal do PROTOCOLO §7: aderência, escopo, build, padrões, contratos e integração entre frentes conferidos.
As falhas de integração que achei estão corrigidas na seção 3.

## 3. Correções feitas pelo lead

1. **`design/tokens/tokens.json` e `design/tokens/build.mjs` — tamanhos de ícone.**
   - Problema: os tokens tinham `size.icon-sm/md/lg/xl` = 16/24/28/56, mas a 01.2 normalizou as grades para 24 (glifo), 32 (nav e ações),
     40 (gamificação) e 64 (jogos e recursos). Com isso, a spec mandava exibir ícones de grade 32 e 64 em 28 e 56 px, uma escala fracionária
     que deixa os pixels desiguais.
   - Correção: os tokens passaram a 24/32/40/64. Criei `size.icon-glyph-lg` = 48 (glifo em 2×) e `primitive.size.40`,
     incluí o novo token na lista de utilidades do `@theme` e rodei o build de novo.
2. **`docs/design/ux/componentes.md`.**
   - IconButton e Checkbox passam a usar `size.icon-sm`; os corações da LivesBar usam `size.icon-lg`.
   - A tabela "Regras de ícone" diz qual tamanho vale para cada grade.
   - Nova regra de **escala inteira**: os tokens `size.art-*` são uma caixa máxima, e cada arte usa `k = floor(caixa / grade)`.
     As poses do mascote têm grades de 32 a 41.
   - O AvatarPicker mostra só `selectable: true`.
3. **`docs/design/ux/admin/turmas.md` e `docs/design/ux/landing.md`:** glifo de estado vazio em `size.icon-glyph-lg`; motivos do logo em 2× da grade nativa.
4. **`docs/design/icones.md`.**
   - §2: mapa final de tokens por grade.
   - §7: as 3 cores do emblema são **escolha da turma** (PLANO RF-11/RF-16), não estado de interface. A 01.2 tinha descrito `gray`
     como "não selecionado", o que contradizia o EmblemPicker da 01.3.
   - Publiquei as chaves de dados `emblem_symbol` e `emblem_color`.
5. **`docs/design/brand-guide.md`.**
   - Tabela de grade e escala atualizada (dizia "navegação 28×28").
   - Nota sobre `selectable` em `avatars.json`.
   - O arquivo misturava CRLF e LF; normalizei para LF e regenerei a tabela com `contrast.mjs --write`, que é idempotente (SHA estável).
6. **`public/brand/avatars/avatars.json`:** campo `selectable`, que é `false` só em `avatar-removed`. O banco só aceita `avatar-01`…`avatar-12`
   e o seletor mostraria 13 opções. Regenerei `public/brand/README.md`.
7. **`docs/design/ux/perfil-configuracoes.md`:** os nomes das conquistas divergiam do seed `achievements.title_pt` do lead-dados
   (por exemplo, "Primeira etapa" contra "Primeira lição" e "Coruja da noite" contra "Coruja"). A tabela agora reproduz o seed e declara o
   banco como fonte da verdade.
8. **`docs/design/ux/jogos/README.md`:** mapa do slug (kebab, usado em rotas e ícones) para `game_types.code` (snake). A exceção é
   `word-scramble` ↔ `scramble`. Registrei o conflito de `quick_quiz.min_items` = 5 com a revisão quando há menos de 5 palavras vencidas.
9. **`docs/design/ux/README.md`.**
   - `word_class` documentado como apelido da coluna de classe gramatical de `public.words`.
   - Chaves dos emblemas.
   - Exceção explícita de intervalo de 2 px entre alvos em grades de jogo e teclados de letra; as células continuam ≥ 44 px, e isso
     contradizia a regra A2.

## 4. Evidências finais (rodadas por mim depois das correções)

| Comando | Resultado |
|---|---|
| `node design/tokens/build.mjs` | "Gerado src/styles/tokens.css (984 linhas)." |
| `node design/tokens/build.mjs --check` | "está atualizado" (exit 0) |
| `node design/tokens/scales.mjs --check` | "Escalas de tokens.json conferem com o gerador." |
| `node design/tokens/contrast.mjs` | "OK: 272 pares aprovados." (exit 0). `--write` duas vezes dá o mesmo SHA-1 |
| `pnpm dlx @tailwindcss/cli@4.3.3` em pasta de rascunho com `@import "tailwindcss"; @import "./tokens.css";` | Gera `.bg-canvas`, `.bg-primary` (shadcn), `.rounded-card`, `.shadow-pixel-sm`, `.font-display`, `.size-icon-lg` e `.size-icon-glyph-lg`; `bg-red-500` não gera nada (paleta padrão desligada) |
| `node design/scripts/check-brand.mjs` | 243 de 243 arquivos do mapa; 212 SVG, 207 com `crispEdges` e 5 logos vetorizados isentos; "OK: todas as verificações passaram." |
| `node design/scripts/normalize-grid.mjs --check` | "0 fora da grade" |
| `node design/scripts/brand-inventory.mjs` (2×) | "sem mudanças (256 arquivos)" |
| Avatares (13 SVG) | todos com `viewBox="0 0 32 32"` e `crispEdges`, 0 `transform`; `avatars.json` com 13 entradas, 12 selecionáveis |
| Tokens citados na spec × `tokens.css` (script de checagem cruzada) | 148 tokens citados, 0 desconhecidos |
| Cobertura da spec | 30 arquivos de tela com vazio/carregando/erro/sucesso; 13 arquivos de jogo com "Medidas de grade"; admin com desktop e mobile nas 6 seções |
| Pasta-fonte `C:\Users\igord\Desktop\icons-app-english` (MD5 da listagem caminho + tamanho + mtime, sem `.claude/`) | `4319b83440cc9a0adfd42ed4d657ddf6` antes e depois (inalterada) |
| Revisão visual minha das folhas de prova | 12 jogos distinguíveis em 48 px e em escala de cinza; glifos coerentes; avatares diversos; tokens nos dois temas (`docs/design/previews/**`) |

### Busca de termos proibidos (critério de aceite)
```
rg -i -n "premium|\btrial\b|teacher|professor|microfone|microphone|\bmic\b|[áa]udio|\bvoz\b|\bvoice|listening|dictation|ditado|pron[úu]ncia|pronunciation|speaker|alto-falante|speech|\bsom\b|\bsound" design public/brand docs/design src/styles/tokens.css
→ exit 1 (nenhuma ocorrência)
find design public/brand docs/design -type f | rg -i "premium|trial|teacher|professor|micro|audio|voice|listening|dictation|pronunc|speaker|speech|sound|rewind|speed-1x"
→ exit 1 (nenhum nome de arquivo)
```
Ficaram de fora da importação:
- os ícones `teacher-mode`, `dictation`, `listening`, `pronunciation`, `speaker`, `microphone-active`, `microphone-idle`, `rewind-5s` e `speed-1x`;
- a tela `telas/modo-professor/**`;
- a imagem antiga da landing (tem texto de plano pago e cartão de fala);
- os conceitos do mascote (`bit-conceito-*`).

O motivo do logo `motivo-speech-bubble` foi importado como `motif-chat-bubble`.
O único falso positivo conhecido é a coluna de classe gramatical do banco, cujo nome em inglês contém "speech". A spec usa o apelido
`word_class` e explica isso no README §9.1 b.

## 5. Contratos publicados

| Contrato | Caminho | Consumidores |
|---|---|---|
| Tokens (fonte DTCG) | `design/tokens/tokens.json` (+ `build.mjs`, `contrast.mjs`, `scales.mjs`, `README.md`) | frontend |
| CSS gerado | `src/styles/tokens.css`: `--bt-*` claro e escuro (`data-theme` e `prefers-color-scheme`), movimento reduzido (`@media` e `data-motion`), `@theme inline` e camada shadcn/ui | frontend |
| Guia de marca | `docs/design/brand-guide.md` (com a tabela de contraste) + índice `docs/design/README.md` | todos |
| Assets | `public/brand/**`: logo, `pwa/`, `icons/{nav,games,gamification,actions,features,ui}` (+ `-on-dark`), `emblems/` (24), `achievements/` (20), `mascot/{svg,webp}` (14+14), `lottie/` (8), `avatars/` (13 + `avatars.json`); inventário em `public/brand/README.md` | frontend |
| Guia de ícones | `docs/design/icones.md` | frontend |
| Spec UX/UI | `docs/design/ux/`: README, navegação, componentes, 10 grupos de telas, `jogos/` (README + 12), `admin/` (README + 6) | frontend, qa |
| Scripts de verificação | `design/scripts/check-brand.mjs`, `brand-inventory.mjs`, `normalize-grid.mjs`, `make-on-dark.mjs`; config `design/svgo.config.mjs` | infra (CI), design |

**Navegação decidida:**
- O Chat fica num IconButton do AppHeader (com contador de não lidas) em todas as abas, com atalho no Início e botão "Chat da turma".
  No desktop (≥ `lg`) vira o 6º item do trilho lateral.
- O Tutor aparece como card "Em breve" em Estudar e como item fixo "Em breve" na lista de salas do Chat (é o "menu" do RF-21).
- A BottomNav continua com 5 itens. As alternativas descartadas estão em `docs/design/ux/navegacao.md` §3.

## 6. Pendências, riscos e dependências de outras áreas

**lead-dados**
- **Emblemas:** a migration usa chaves provisórias (`bolt`, `star` × `gold`, `teal`, `violet`, com comentário pedindo confirmação do design).
  As chaves confirmadas são:
  - `emblem_symbol` ∈ `crown flame lightning mountain planet rocket stars wave`;
  - `emblem_color` ∈ `full gray navy` (nomes dos arquivos `public/brand/emblems/<symbol>-<color>.svg`).
- **`game_types.code`:** `scramble` quebra a regra "slug com `-` trocado por `_`". Sugiro renomear para `word_scramble`; senão, o frontend mapeia a exceção.
- **Revisão:** o Quiz relâmpago aceita de 1 a 10 palavras vencidas, mas `quick_quiz.min_items` = 5. É preciso decidir entre completar com
  palavras já vistas e baixar o mínimo na revisão.
- `true_false.uses_sentences` = true, mas a spec usa só palavras e traduções.
- Adotar a tabela "Restrições de conteúdo por jogo" (`docs/design/ux/jogos/README.md`) no validador e no sorteio dos 3 jogos.
- Pedidos da spec (README §9.1):
  - significado de `level_up` no payload;
  - `complete_game_session` idempotente, com `lives_lost`, `hints_used` e `max_combo`;
  - registro de partida perdida e de revisão sem `stage_id`;
  - `client_id` nas mensagens do chat;
  - preferências no perfil (tema, reduzir animações, mais tempo nos jogos) e passo do onboarding;
  - enums de motivo de denúncia e regra de desempate do ranking.
- Proposta da spec: suspensão bloqueia só o chat; banimento bloqueia o app (`/conta-bloqueada`).

**lead-seguranca**
- Reautenticação com senha na exclusão de conta.
- Links do chat como texto não clicável.
- DMs visíveis na moderação.
- `aal2` (MFA) no admin.
- Remover a assinatura de push ao sair.

**lead-frontend**
- `next/font` com `variable: "--font-pixelify-sans"` e `"--font-nunito"` (subsets `latin` e `latin-ext`).
- `src/app/globals.css` hoje só tem `@import "tailwindcss";`. Importar `../styles/tokens.css` logo depois.
- `data-theme` e `data-motion` no `<html>` antes da primeira pintura.
- Arte pixel sempre em escala inteira. Trocar para `-on-dark` no tema escuro. Mascote, emblemas e conquistas sobre `mascot-plate.bg` no escuro.
- Mapa slug × `game_types.code`. Twemoji com crédito (CC BY 4.0).

**lead-infra (CI)**
- Adicionar `node design/tokens/build.mjs --check`, `node design/tokens/contrast.mjs` e `node design/scripts/check-brand.mjs`.
- Não editei `package.json`.

**QA**
- Pixelify Sans em 14 px (`number-sm`) em aparelho real.
- Caça-palavras e Cruzadas rolam o tabuleiro em 360×640.
- Testar os atalhos de teclado dos jogos.

**Design (próximas ondas, não bloqueiam)**
- Redesenhar `game-memory` e `game-picture-word`: ficam menores que os novos, e o segundo tem 4 pixels soltos.
- `crown-full` é pouco legível (coroa dourada sobre fundo dourado).
- Os 5 logos horizontais e empilhados são vetorização automática; redesenhar em vetor limpo. Falta `logo-stacked` para fundo escuro.
- `favicon.ico` com várias resoluções (16/32/48).
- Imagem OG 1200×630 para a landing.
- O último quadro de `bit-confetti` é vazio: com movimento reduzido usar ícone estático, como já está na spec.
- O WebP do mascote tem tamanho nativo não inteiro: usar o SVG.

**Processo**
- Os briefings dos subs foram salvos como **arquivos novos** em `docs/techlead/tarefas/O0-DS-01.{0,1,2,3}-*.md`, e os relatórios deles em
  `docs/techlead/relatorios/O0-DS-01.{1,2,3}-*.md`, conforme o PROTOCOLO §5 e §6. Nenhum arquivo existente de `docs/techlead/` foi alterado.
- Registrei as decisões de marca na memória do lead-design, em `C:\Users\igord\Desktop\icons-app-english\.claude\agent-memory\lead-design\`.
  É o diretório de memória configurado; fica fora da árvore de assets e não entra no MD5 de verificação.
