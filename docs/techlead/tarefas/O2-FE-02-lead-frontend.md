# Tarefa O2-FE-02 — Estudar, 12 jogos, revisão e gamificação
Para: lead-frontend | De: techlead | Onda: 2 | Tipo: IMPLEMENTACAO

## Contexto
BitEnglish (PWA, Next.js 16 + Supabase local rodando). A casca do app (O1-FE-01) está pronta: auth, layout, BottomNav, DAL,
`@/lib/zod`, tratamento de `ACCOUNT_BANNED`, CSP com nonce. O banco tem 600 palavras em 60 etapas e as RPCs de jogo
(`start_game_session`, `complete_game_session`, `get_stage_content` com `suggested_games`/`compatible_games`/`crossword`,
`get_study_path`, `due_reviews`, `get_home_summary`). Plano: `docs/techlead/PLANO.md` RF-04 a RF-09 e RF-25; regras em
`docs/dados/gamificacao.md`; erros em `docs/dados/erros.md`; specs em `docs/design/ux/` (inclusive `jogos/*.md` com o mapa slug → `game_types.code`;
lembre: `word-scramble` ↔ `scramble`). Modo enxuto (D-A1): app funcionando e testes unitários da lógica; E2E pesado fica na Onda 4.

## Entregáveis
- Motor comum de jogo (`src/games/engine`): carregar etapa, sessão (`start_game_session`), vidas (5), combo, cronômetro, tempo ativo,
  fim de partida, `complete_game_session` com `word_results`, tela de recompensa com Lottie (`public/brand/lottie`, só `lottie_light`, carregado sob demanda; `prefers-reduced-motion` → último quadro).
- Os 12 jogos, cada um com lógica pura testável em `src/games/<slug>/logic.ts` e UI por toque e teclado: memória, caça-palavras,
  forca, palavra embaralhada, ligar pares, quiz relâmpago, complete a frase, imagem → palavra, palavras cruzadas (usar o layout pré-gerado
  `crossword`), ordene a frase, verdadeiro ou falso, digite a tradução.
- Estudar: trilha de níveis/etapas (`get_study_path`), tela da etapa com os 3 `suggested_games` em sequência e resultado da etapa
  (XP, sequência, nível, conquistas novas).
- Revisão espaçada (`due_reviews`) jogada em quiz relâmpago ou ligar pares (respeitar `review_min_items`).
- Hub Jogos: jogo livre por etapa desbloqueada.
- Início completo (RF-04) com dados reais de `get_home_summary` (o card de turma e o atalho do chat podem mostrar estado vazio até a Onda 3).
- Conquistas no Perfil (grade com estados bloqueado/desbloqueado, assets `public/brand/achievements`).
- Reportar erro de conteúdo dentro do jogo (RF-25; RPC de `content_reports` — ver docs/dados).
- Imagens de palavras: decida a pasta dos SVG Twemoji (ex.: `public/emoji/` só com os emoji usados pelo pacote, baixados do repositório oficial jdecked/twemoji, licença CC BY 4.0) e mostre o crédito CC BY 4.0 (página Sobre/Termos ou rodapé). Liste os arquivos no relatório. Se o download não for possível, use o emoji nativo do sistema como fallback e registre.

## Critérios de aceite
- [ ] Cada um dos 12 jogos jogável do início ao fim (toque e teclado) com conteúdo real de pelo menos 3 etapas diferentes.
- [ ] Cobertura ≥ 80 % em `src/games/**/logic.ts` (Vitest); geradores determinísticos com seed.
- [ ] Concluir uma etapa local atualiza XP, sequência e progresso conforme `gamificacao.md` (teste de integração contra o Supabase local ou E2E curto em `tests/e2e/study.spec.ts`).
- [ ] `pnpm verify` exit 0; CSP sem violações no console nos jogos (build de produção).
- [ ] Nenhum commit.

## Escopo de arquivos
Pode: `src/**` (exceto `src/styles/tokens.css`), `public/emoji/**`, `tests/e2e/study.spec.ts`, `docs/frontend/**`, `package.json` (só acrescentar dependências).
Não pode: `supabase/**`, `content/**`, `design/**`, `public/brand/**`, `.github/**`, outros docs.

## Fora de escopo
Ranking, turmas, chat, admin funcional, push, tutor (Onda 3).

## Entrega
Relatório em `docs/techlead/relatorios/O2-FE-02-lead-frontend.md`; resumo ≤ 40 linhas.
