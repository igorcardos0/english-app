# Relatório O2-FE-02 — Estudar, 12 jogos, revisão e gamificação

STATUS: **APROVADO_COM_RESSALVAS**
Tarefa: O2-FE-02 | Lead: lead-frontend | Data: 2026-11-01 | Nenhum commit.

Ressalvas: só pendências BAIXA/dependências de outras áreas (lista na §7). Todos os critérios de aceite foram verificados com evidência.

## 1. Delegações

As 3 frentes rodaram **em paralelo**. A base comum foi um contrato escrito pelo lead (`docs/techlead/tarefas/O2-FE-02-contrato-motor.md`) com:

- o texto exato de `types.ts`;
- os donos de cada arquivo;
- as props dos componentes compartilhados;
- um "Passo 1" obrigatório por frente (placeholders dos jogos e primitivas antes de tudo).

Resultado: zero colisões de arquivo.

| Sub | Frente | Briefing | Resultado |
|---|---|---|---|
| frontend-ui | Motor comum, rotas de jogo, Estudar (trilha, etapa e resultado), Revisão, jogos Memória e Ligar pares | `tarefas/O2-FE-02.1-frontend-ui.md` | CONCLUIDO_COM_RESSALVAS → aprovado após correções do lead |
| frontend-performance-seo | `LottieEffect` sob demanda, Twemoji local, 5 jogos (caça-palavras, forca, embaralhada, cruzadas, digite a tradução), hub Jogos, E2E `study.spec.ts`, `rotas.md` | `tarefas/O2-FE-02.2-frontend-performance-seo.md` | CONCLUIDO_COM_RESSALVAS (apontou CLS e Zod de outras frentes) → corrigido pelo lead |
| frontend-cro-analytics | 5 jogos (quiz, verdadeiro/falso, complete a frase, imagem → palavra, ordene a frase), Início, Perfil e conquistas, reportar erro, preferência de cronômetro | `tarefas/O2-FE-02.3-frontend-cro-analytics.md` | CONCLUIDO_COM_RESSALVAS → aprovado após correções do lead |

Relatórios das subs:

- `relatorios/O2-FE-02.1-frontend-ui.md`
- `relatorios/O2-FE-02.2-frontend-performance-seo.md` (telas em `O2-FE-02.2-telas/`)
- `relatorios/O2-FE-02.3-frontend-cro-analytics.md` (telas em `O2-FE-02.3-telas/`)

## 2. Entregáveis do briefing → onde estão

| Entregável | Implementação |
|---|---|
| Motor comum | **Lógica e estado:** `src/games/engine/`. O reducer puro `logic.ts` cuida de vidas, combo, itens marcados, payload válido para o banco (D-A6), espera do tempo mínimo antes do envio, linhas do XP e fila de celebrações. `game-player.tsx` faz HUD, Intro, pausa (Esc, `?`, aba oculta, voltar do sistema), ResultPanel e celebrações.<br>**Envio:** fila de pendentes no `localStorage`, reenvio em 2/5/10 s e ao voltar a rede, e `PendingResultsFlusher` no `(app)/layout.tsx`.<br>**Servidor:** `src/lib/study/` (leituras com Zod; ações de início e fim de sessão). |
| 12 jogos | `src/games/<slug>/{logic.ts,logic.test.ts,board.tsx,board.test.tsx,index.ts}`, com registro e um chunk por jogo (`src/games/registry.ts`). As cruzadas usam o layout `crossword` pré-gerado. |
| Estudar | `/estudar` (trilha), `/estudar/etapa/[etapaId]` (os 3 `suggested_games` com estados todo/próximo/concluído), `/estudar/etapa/[etapaId]/jogar/[slug]` e `/estudar/etapa/[etapaId]/resultado` (XP, sequência, meta, nível e conquistas novas em Dialogs). |
| Revisão espaçada | `/revisao` (Quiz ou Ligar pares; Ligar pares só com ≥ 4 palavras, respeitando `review_min_items`) e `/revisao/jogar` (`mode = review`, `stageId` nulo). |
| Hub Jogos | `/jogos` (12 GameCards, `unavailable` quando não há etapa compatível), `/jogos/[slug]` (escolha da etapa lembrada no aparelho) e `/jogos/[slug]/jogar?etapa=` (`mode = free`). |
| Início completo | `/inicio` com `get_home_summary`: saudação, **sequência** (StreakCounter, acrescentado pelo lead), alerta de risco e de protetor, Continuar, meta do dia, revisões. Turma e chat aparecem vazios ("Em breve") até a Onda 3, sem link quebrado. |
| Conquistas no Perfil | `/perfil` (StatCards e prévia das conquistas) e `/perfil/conquistas` (grade das 10, bloqueada/desbloqueada com as artes `public/brand/achievements`, detalhe em Dialog e marca "Nova"). |
| Reportar erro (RF-25) | `src/components/games/report-content-sheet.tsx` + `src/lib/games/report-actions.ts`, via RPC `report_content`. Abre pela pausa e pela lista "Palavras para reforçar". Os motivos foram mapeados para o enum do banco. |
| Twemoji local | `public/emoji/` com 340 SVG do repositório oficial jdecked/twemoji, tag v17.0.3, e `LICENSE.txt` (CC BY 4.0). Componente `EmojiImage` com fallback para o emoji nativo. Um teste quebra o CI se faltar SVG para algum emoji do pacote. O crédito já estava visível no rodapé da landing e em Perfil › Configurações › Créditos. Lista dos arquivos em `docs/frontend/twemoji.md`. |
| Lottie | `LottieEffect`: player `lottie_light` por `import()` só no 1º efeito, sem `eval`. Com `prefers-reduced-motion` ou "Reduzir animações", segue o mapa do design (último quadro, ícone estático ou nada). |

## 3. Revisão — checklist da área e universal

**15/17 ok.** As 2 falhas foram corrigidas pelo lead (§4).

| Item | Resultado |
|---|---|
| lint, typecheck, test, build | ok — `pnpm verify` com exit 0 (rodado pelo lead 4 vezes, a última depois de todas as correções) |
| Testes da lógica nova | ok — 77 arquivos e 749 testes; cobertura ≥ 89,5 % de branches em todos os `logic.ts` (§5) |
| `"use client"` só onde precisa; nenhum segredo no cliente | ok — páginas são Server Components; leituras "server-only"; Server Actions com `requireUser` + Zod |
| Renderização documentada | ok — `docs/frontend/rotas.md` v1.1 (9 rotas novas, `public/emoji`, `/brand/lottie`, §6.2 com bundle e Lighthouse) |
| Metas de performance | **falhou → corrigido**: CLS 0,202 nas cruzadas e +88,7 KB de Zod nas rotas de jogo |
| Imagens, fontes, sem CLS | ok depois da correção (CLS 0 nas 12 telas medidas) |
| Tokens | ok — só tokens; nenhuma cor solta encontrada |
| axe serious/critical | **falhou → corrigido**: 24 ocorrências de `label-content-name-mismatch` (WCAG 2.5.3) em GameCard, StageGameCard, grade de conquistas e células das cruzadas |
| Teclado e foco | ok — testes de tabuleiro jogam a partida inteira só com teclado e só com toque nos 12 jogos; o lead jogou o Quiz inteiro por teclado no build de produção |
| Formulários com validação no cliente e no servidor | ok — report: Sheet com limite de 300 caracteres e Zod na Server Action |
| Tracking antes de consentimento | n/a — nenhum script de terceiros |
| 404 e erros | ok — ErrorState/EmptyState em todas as telas novas; slug inválido → `notFound()` |
| CSP | ok — nenhuma violação nos 36 carregamentos de jogo do build de produção nem no E2E |
| Escopo | ok — `git status`: só `src/**`, `public/emoji/**`, `tests/e2e/study.spec.ts`, `docs/frontend/**`, `docs/techlead/**` e `package.json`/lockfile (+2 pacotes) |
| Contratos de dados | ok — payload segue `gamificacao.md` §3.3 e D-A6 (`wrong` = vidas perdidas; `word_results` só `{word_id, correct}`); os nomes do design foram mapeados para os do banco |
| Integração entre frentes | ok — os 12 jogos rodam no motor da .1; report e conquistas da .3 e Lottie/Emoji da .2 estão em uso pela .1 |
| Qualidade de código | ok depois de deduplicar `livesText` (4 cópias → 1) |

## 4. Correções feitas pelo lead (CORRECAO)

1. **Zod no bundle das rotas de jogo (+88,7 KB gzip)**
   - Causa: o Sheet de report (cliente) importava constantes de `report-schema.ts`, que traz o Zod.
   - Correção: criei `src/lib/games/report-reasons.ts`, puro e sem Zod, para o Sheet. `report-schema.ts` ficou só com o schema e reexporta as constantes.
   - Resultado: `/jogos/[slug]/jogar` caiu de 302,3 para **218,2 KB** gzip, sem Zod no cliente. A regra ficou registrada em `rotas.md`.
2. **CLS 0,202 nas cruzadas**
   - Causa: em `game-player.tsx` a Intro ficava centralizada e o tabuleiro trocava esqueleto → tabuleiro depois da sessão.
   - Correção: a Intro agora fica ancorada no topo e o tabuleiro monta já com a rodada (inativo até "Começar").
   - Resultado no Lighthouse mobile das cruzadas: **CLS 0, Perf 99–100**, A11y 100, BP 100.
3. **WCAG 2.5.3 (axe serious), 24 nós**
   - `game-card.tsx` e `stage-games.tsx`: o nome acessível passou a vir do texto visível.
   - `achievements-grid.tsx`: nome = título + estado visível; critério em `aria-describedby` fora do botão.
   - `crossword/board.tsx`: número da pista em CSS `::before`; o nome traz "início da N".
   - Testes ajustados (`games-hub.test.tsx`, `achievements-grid.test.tsx`).
4. **RF-04 sem sequência no Início**
   - Criei `src/components/home/streak-counter.tsx` (+ teste): chama + número, ponto de aviso quando ainda não jogou hoje e rótulo acessível.
   - Ele aparece ao lado da saudação em `inicio/page.tsx`.
5. **Layout espremido**
   - Início ≥ lg: troquei a grade 2/3 + 1/3 dentro dos 600 px por 1 coluna com os cards de resumo em 2 (navegacao.md §9).
   - Card de revisões: o título quebrava "pendent-es" a 360 px; o chevron foi para a linha do ícone.
   - `stat-card.tsx`: o layout foi empilhado, porque "+46 XP" e "0/10 min hoje" quebravam letra a letra a 360 px.
   - Resultado da etapa: a meta mostra "7/10" + "min hoje · meta do dia" ou o glifo check quando batida.
6. **Duplicação:** `livesText` ficou só em `src/games/engine/logic.ts` (com saturação em 0). Cruzadas, forca e `round-helpers` passaram a reusar.

## 5. Evidências finais (rodadas pelo lead)

| Comando ou verificação | Resultado |
|---|---|
| `pnpm verify` (format:check, lint, typecheck, test, build) | **exit 0**; 77 arquivos e 749 testes |
| `vitest --coverage --coverage.include="src/games/**/logic.ts"` | Linhas 99,7 % e branches 95,5 % no total. Menores branches por arquivo: cruzadas 89,5, complete a frase 90, memória 94,7, embaralhada 94,5. Quiz, verdadeiro/falso e imagem → palavra: 100/100 |
| `playwright test study.spec.ts shell.spec.ts` (build de produção, Supabase local) | **12 passed**, Chromium e WebKit mobile |
| study.spec Parte 1 (API) | XP pela fórmula do §4; sequência 1 com `extended` só na 1ª partida; etapa 1→2→3 com `just_completed`; `first-lesson`; `next_stage_id`; partida `wrong=5` → `failed`, 0 XP, sequência inalterada |
| Smoke do lead: 12 jogos × 3 etapas (`l1-s01`, `l3-s06`, `l5-s12`), build de produção | 36/36: Intro → "Começar" → tabuleiro interativo; 0 erro de console, 0 violação de CSP, sem scroll horizontal |
| Partida completa do Quiz pela UI (teclado), produção | "Partida perfeita! +25 XP"; banco: `completed 10/10 wrong=0 xp=25`; sem `TOO_FAST` (o motor esperou o tempo mínimo) |
| axe-core 4.14 (serious/critical), produção 360 px | **0** nas 11 telas novas e nos 12 tabuleiros depois de "Começar" |
| CLS (PerformanceObserver) | 0 em Início, Estudar, Etapa, Jogos, Perfil, Conquistas e 6 jogos |
| Lighthouse mobile (3 execuções) | Cruzadas: Perf 99–100, A11y 100, BP 100, LCP 0,9 s, CLS 0. Caça-palavras: Perf 99, A11y 100, BP 100, CLS 0 |
| JS de primeira carga (gzip) | `/inicio` 202,9 KB · `/estudar` 202,1 KB · `/jogos/[slug]/jogar` 218,2 KB · `/perfil/conquistas` 204,5 KB |
| Chunks | 1 chunk por jogo (3,5–6,8 KB gzip), baixado só ao começar; `lottie_light` (45 KB) fora do HTML inicial |

## 6. Contratos publicados ou alterados

- `docs/frontend/rotas.md` v1.1 — rotas novas, `public/emoji/**`, `/brand/lottie/**`, §6.2 com bundle e Lighthouse (números depois das correções do lead).
- `docs/frontend/twemoji.md` — fonte, tag, licença, crédito, como atualizar, lista dos 340 arquivos.
- `docs/techlead/tarefas/O2-FE-02-contrato-motor.md` — contrato motor × jogos, que é a referência para jogos novos.
- `package.json`: `lottie-web@5.13.0` (dependência) e `@vitest/coverage-v8@5.0.5` (dev).
  - **Para o lead-infra:** um script `test:coverage` seria útil.
  - **Para o lead-qa:** a cobertura roda com `pnpm exec vitest run --coverage --coverage.include="src/games/**/logic.ts"`.

## 7. Pendências, riscos e dependências de outras áreas

| # | Severidade | Item | Dono sugerido |
|---|---|---|---|
| 1 | BAIXA | No 1º carregamento de `/estudar/etapa/[id]`, o `h1` do AppHeader mostra "Etapa" até hidratar, depois "Nível N · Etapa M". Resolver exige o header receber o título do servidor | lead-frontend (Onda 3) |
| 2 | BAIXA | Toast "Um protetor salvou sua sequência ontem." não implementado: `get_home_summary` não informa protetor usado | lead-dados (campo) → frontend |
| 3 | BAIXA | Ligar pares com 7–9 itens aptos faz uma 2ª rodada fora de 4–5. Hoje as 60 etapas têm 10 aptos, então não acontece | frontend |
| 4 | BAIXA | O gerador do caça-palavras embute 53 termos de `profanity_terms` (3–7 letras); se a tabela mudar, a lista é atualizada à mão | frontend/dados |
| 5 | BAIXA | Ícone `features/vocabulary` (grade 64) aparece a 40 px no StatCard do Perfil, escala não inteira | lead-design |
| 6 | INFO | O app autenticado tem ≈ 200 KB gzip de JS de base (React 19 + Next + casca); não há orçamento no PADROES §7 para o app. Sugiro definir o orçamento e pôr `/jogos` e um jogo no Lighthouse CI (`lighthouserc` é config da raiz) | techlead / lead-infra |
| 7 | INFO | Fluxo da etapa com 3 jogos 100 % pela UI: verificado pela .1 (resultado e conquista), pela .3 (etapa concluída no navegador) e pelo lead (Quiz completo em produção). O E2E automatizado conclui a etapa pela API e confere a UI depois. Um E2E jogando os 3 jogos pela UI fica para a Onda 4 (QA) | lead-qa |
| 8 | INFO | Desvios aceitos (detalhe nos relatórios das subs): aviso do quiz "Faltam 3 segundos." (spec do jogo vence a genérica); caça-palavras sem arrastar (a spec deixa opcional); "Pista confusa" → `other` + prefixo em `details`; o link da meta vai para `#cfg-estudo` | — |
| 9 | INFO | Limite do servidor: 30 partidas por hora por aluno. Testes manuais repetidos precisam de alunos novos (o E2E já cria um por execução) | QA |

Nenhum achado CRÍTICA, ALTA ou MÉDIA aberto. Nenhum commit.
