# ADR-007 — Conteúdo gerado por IA e tutor Claude atrás de flag

- Status: Proposto · Data: 2026-10-29 · Decisor: usuário (IA com autonomia, Claude "Em breve") / techlead (custo zero)

## Contexto
O usuário quer que a IA crie todo o conteúdo sem revisão humana, que o tutor de IA use o Claude mas apareça como "Em breve",
e que o custo inicial seja zero. A API do Claude é paga por uso.

## Decisão
1. O pacote inicial (~600 palavras, frases, distratores e pistas) é gerado por IA **durante o desenvolvimento** (O1-DA-02),
   versionado em `content/` e carregado via seed. Custo de execução zero.
2. Validação automática no lugar da revisão humana: schema, duplicidade, progressão de nível, aptidão por jogo,
   lista de palavrões e checagem de coerência EN↔PT por segunda passada. Alunos podem reportar erro; o admin despublica.
3. Integração Claude (SDK oficial da Anthropic) pronta em rotas de servidor: tutor de chat em texto e "Gerar com IA" no admin.
   Ambas desligadas por `AI_TUTOR_ENABLED=false` / ausência de `ANTHROPIC_API_KEY`; a interface mostra "Em breve".
   Ao ativar: modelo Haiku da família atual para custo baixo, limite diário por aluno, filtro de conteúdo e estimativa de custo antes.

## Consequências
- (+) Conteúdo disponível desde o primeiro dia sem custo recorrente.
- (−) Conteúdo novo depende de nova rodada de geração (pelo time ou, no futuro, pelo admin com a chave ativa).

## Alternativas consideradas
- Gerar em produção sob demanda: custo recorrente incompatível com o orçamento zero.
