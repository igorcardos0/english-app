# Tarefa O1-DA-02 — Pacote de conteúdo gerado por IA
Para: lead-dados | De: techlead | Onda: 1 | Tipo: IMPLEMENTACAO

## Contexto
BitEnglish ensina vocabulário de inglês (adultos BR, A1→B1) com 12 mini-jogos. O usuário decidiu que a IA cria todo o conteúdo
sem revisão humana (ADR-007): o pacote é gerado agora, no desenvolvimento, e entra como seed (custo zero). Contrato do conteúdo:
`content/schema.json` v1.1.0 e `docs/dados/conteudo.md`; aptidão por jogo em `docs/design/ux/jogos/README.md`. Modo enxuto (D-A1).
Em paralelo o lead-frontend trabalha em `src/**`.

## Entregáveis
- `content/levels/*.json`: 5 níveis × 12 etapas × 10 palavras (~600), progressão real de dificuldade (A1 → B1), sem duplicatas,
  cada palavra com EN, PT, classe gramatical, `emoji` (Twemoji) quando houver imagem concreta, exemplo EN + tradução, 3 distratores
  plausíveis, `crossword_clue` em inglês simples; 5 frases por etapa para Ordene/Complete/V ou F. Temas coerentes por etapa
  (ex.: comida, casa, trabalho, viagem, emoções…).
- Layouts pré-gerados de palavras cruzadas por etapa (pendência P7) e compatibilidade etapa × jogo calculada (P8) — no pacote e/ou no servidor, como o contrato definir.
- `content/validate.ts` (ou `.mjs`): schema, duplicidade, progressão, aptidão por jogo (≥ 6 palavras de 3–7 letras por etapa para caça-palavras/cruzadas; ≥ 4 com emoji para Imagem → palavra), lista de palavrões, checagem de coerência EN↔PT (segunda passada sua, revisando cada etapa).
- Importador para o seed (substitui o conteúdo de exemplo) com controle de reimport idempotente.
- Relatório de cobertura por jogo e por nível.

## Critérios de aceite
- [ ] Validador 100 % verde.
- [ ] `pnpm db:reset` carrega o pacote completo; `pnpm db:test` continua PASS.
- [ ] Todas as 60 etapas jogáveis em ≥ 3 jogos compatíveis.
- [ ] Nenhum commit.

## Escopo de arquivos
Pode: `content/**`, `supabase/seed.sql`, `supabase/**` (só o necessário para import/compatibilidade), `docs/dados/conteudo.md`. Não pode: `src/**`, `design/**`, `public/**`, `.github/**`.

## Entrega
Relatório em `docs/techlead/relatorios/O1-DA-02-lead-dados.md`; resumo ≤ 40 linhas.
