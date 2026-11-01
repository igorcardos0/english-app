STATUS: APROVADO_COM_RESSALVAS
Tarefa: O0-SE-01 | Lead: lead-seguranca | Tipo: ESPECIFICACAO | Data: 2026-10-29
GATE: não se aplica (especificação; o gate é a O4-SE-02, que checa cada SR deste documento)

# Relatório — Threat model STRIDE e requisitos de segurança/LGPD

## Entregáveis
| Arquivo | Conteúdo |
|---|---|
| `docs/seguranca/threat-model.md` (v1.1, 1.637 linhas) | DFD Mermaid com 5 fronteiras e 18 fluxos; 16 ativos; atores e superfícies; matriz de risco; STRIDE de 12 áreas; 160 requisitos; rastreabilidade dos critérios obrigatórios; cabeçalhos/CSP com código pronto (§8); job de CI de segurança (§9); 21 decisões para o usuário (§10) |
| `docs/seguranca/lgpd.md` (v1.0) | Mapa de dados (27 linhas, inclui IP/UA do Auth, logs Vercel/Supabase, push, backups), retenção, operadores e transferência internacional, exclusão de conta (`sequenceDiagram` + efeito por tabela), art. 18, tópicos de Termos e Política, incidentes (Res. CD/ANPD 15/2024), teste de legítimo interesse, 9 pontos jurídicos |
| `docs/seguranca/evidencias/2026-10-29/**` | `seguranca-auth-dados/` (consistência, fontes), `seguranca-infra-supplychain/` (PoC de cabeçalhos, actionlint, zizmor, lottie, SHAs, digests, gitleaks, semgrep, OSV), `lead-seguranca/` (consistência consolidada, diagramas renderizados, reexecuções) |

## Delegações
| Sub | Frente | Resultado |
|---|---|---|
| seguranca-auth-dados | O0-SE-01.1: threat model (auth, RLS/IDOR, XP, chat, admin, convite, push/cron, IA, LGPD), requisitos SR-DA-01..61, SR-FE-01..33, SR-IN-01..12, `lgpd.md` | CONCLUIDO_COM_RESSALVAS → aprovado após revisão; sem retrabalho |
| seguranca-infra-supplychain | O0-SE-01.2: cabeçalhos/CSP (PoC em Next 16.4.3), CI de segurança, supply chain, Vercel/GitHub/Supabase em nuvem; SR-FE-50..69, SR-IN-30..62 | CONCLUIDO_COM_RESSALVAS → aprovado com 4 correções do lead |
| seguranca-codigo | — | Não acionado: não há código para SAST, e as configs de scanner (`.gitleaks.toml`, `.semgrep/`) ficam fora do escopo de arquivos desta tarefa |

Briefings: `docs/techlead/tarefas/O0-SE-01.1-seguranca-auth-dados.md` e `O0-SE-01.2-seguranca-infra-supplychain.md`. As faixas de ID foram reservadas por sub para permitir escrita paralela, com consolidação por marcadores.

## Números finais
- **Ameaças: 139.** Por área: AUT 15, RLS 16, XP 9, CHAT 15, ADM 11, INV 5, PUSH 9, IA 6, HDR 18, SC 10, PLT 14, LGPD 11.
- **Risco inerente:** Crítico 25, Alto 48, Médio 37, Baixo 29.
- **Risco residual** (com os Must implementados): Médio 17, Baixo 122, **nenhum Alto/Crítico**.
- **Requisitos: 160.**
  - SR-DA: 61 (54 Must, 7 Should) → lead-dados.
  - SR-FE: 53 (47 Must, 6 Should) → lead-frontend.
  - SR-IN: 46 (39 Must, 7 Should) → lead-infra.
- **Critérios obrigatórios do techlead, rastreados em §7.4:**
  1. RLS em 100 % das tabelas: SR-DA-01/02/03/54, SR-IN-43.
  2. Chave secreta nunca no cliente: SR-FE-01/02/03, SR-IN-41/49.
  3. Cron com segredo: SR-FE-19, SR-IN-12.
  4. DM entre bloqueados impossível: SR-DA-35/34/29.
  5. Admin checado no banco e no servidor: SR-DA-16/17, SR-FE-06/07/08.
  6. LGPD com retenção do PLANO §12 (chat 180 d, sessões de jogo 90 d): SR-DA-49/50/58, SR-FE-18.

## Revisão
- Checklist universal (PROTOCOLO §7): 9/9 aplicáveis.
  - Escopo: nenhum arquivo fora de `docs/seguranca/**` e dos relatórios; nenhuma config de scanner criada na raiz.
  - Evidências sem segredo: varredura de padrões = 0; saída do gitleaks redigida.
- Checklist da área: 14/15. O item "achados com severidade" não se aplica a especificação. Pontos cobertos:
  - OWASP/API Top 10 e ASVS por requisito; BOLA com aluno A × B (pgTAP); gitleaks em árvore e histórico.
  - Cabeçalhos; cookies e CSRF; rate limits; validação; logs sem dado pessoal; LGPD.
  - Dependências e SBOM (SBOM acrescentado pelo lead); CI endurecido; exposição de plataforma.
- **Falhas encontradas e corrigidas pelo lead:**
  - **SR-IN-53:** contradizia o desenho do chat (ADR-006, Postgres Changes) ao exigir que o cliente "só use canais `private: true`". Foi reescrito: "Allow public access" desligado, chat funcionando nessa configuração e E2E em staging como prova.
  - **Matcher do `src/proxy.ts` (§8.7):** não excluía `/api/cron/`, mas o SR-FE-19 exige isso (a Vercel não segue redirect). Matcher ajustado e testado com `unstable_doesMiddlewareMatch` do next 16.4.3: cron = false; `/inicio`, `/admin/*`, `/api/push/*` = true.
  - **T-SC-09:** o dono estava como lead-dados, mas o job é do lead-infra. Corrigido para "lead-infra (job) · lead-dados (gate pgTAP SR-DA-54)".
  - **Nota de plataforma do pg_graphql:** dizia "não confirmado", em contradição com a premissa P-11, que tem fonte (changelog). Alinhada à P-11.
  - **Lacuna de SBOM no checklist da área:** criado o SR-IN-63 (Should). `pnpm sbom` nativo do pnpm 12.11 validado com o lockfile do projeto: CycloneDX 1.7, 93 componentes de produção.

## Correções feitas pelo lead
- `docs/seguranca/threat-model.md`:
  - Consolidação dos 6 blocos do anexo nas seções 6.9, 6.10, 7.2, 7.3, 8 e 9, por script com asserções. Títulos de 8/9 promovidos a `###` e linha em branco após os títulos.
  - Referências provisórias "SR-FE-50+"/"SR-IN-30+" (11 ocorrências) trocadas pelos IDs concretos, com rastreabilidade nos dois sentidos: T-AUT-04, T-AUT-15, T-CHAT-01, T-RLS-01, T-RLS-13, T-SC-09 ↔ SR-FE-50/51, SR-IN-41/43, SR-DA-54.
  - Correções da revisão listadas acima.
  - §0 com versão 1.1 e changelog; §1 sem o "fora de escopo" do anexo; F-17 sem referência ao anexo.
  - §10 com D-19 (visibilidade do repositório), D-20 (`'unsafe-inline'` nas páginas estáticas e em `style-src`) e D-21 (staging como 2º projeto Free), e a lista completa dos 17 riscos residuais Médio.
- `docs/seguranca/anexo-plataforma-cabecalhos-ci.md`: **removido** depois da consolidação, para não haver duas fontes. O conteúdo está em `threat-model.md`. O YAML do §9.2 continua idêntico byte a byte à evidência validada.

## Evidências finais
- **Checagem de consistência própria** (`evidencias/2026-10-29/lead-seguranca/check.py.txt`):
  - Resultado: 0 erros, 0 avisos de rastreabilidade inversa.
  - O que confere: colunas, faixas de ID, donos ∈ {lead-dados, lead-frontend, lead-infra}, "Como verificar" preenchido, referências nos dois sentidos, títulos exigidos, termos proibidos e padrões de segredo.
  - Teste negativo numa cópia mutada → exit 1, detectando "T-XP-01 sem requisito" e "a definir".
- **Mermaid:** `minlag/mermaid-cli@sha256:99c983b3…` (11.4.2) renderizou o DFD e o `sequenceDiagram` de exclusão com exit 0. SVGs em `evidencias/2026-10-29/lead-seguranca/`.
- **Reexecuções do lead:**
  - Workflow `security.yml` + `dependabot.yml` proposto: actionlint 1.7.12 com exit 0; zizmor 1.31.1 `--offline --persona=auditor` sem achados.
  - Env sentinela do job `client-bundle` contra o `src/lib/env.ts` real: ENV OK.
  - `pnpm audit signatures` sem `node_modules`, com o lockfile do projeto: 571 pacotes verificados.
  - `pnpm audit --prod --audit-level high`: sem vulnerabilidades.
- **Validado pelos subs e conferido nas evidências:**
  - PoC Next 16.4.3: nonce em 11/11 scripts; CSP + `set-cookie` do refresh na mesma resposta; XSS bloqueado em Chromium e WebKit; `eval` bloqueado; Permissions-Policy sem aviso.
  - `lottie_light` com 0 `eval`; a build padrão tem `eval`.
  - Gate SQL do banco detecta as 4 classes de problema (Postgres 17).

## Contratos publicados/alterados
- `docs/seguranca/threat-model.md` (novo, v1.1) — contrato de segurança para lead-dados, lead-frontend, lead-infra, lead-qa e para o gate O4-SE-02.
- `docs/seguranca/lgpd.md` (novo, v1.0) — fonte única do mapa de dados e da retenção. O `docs/dados/modelo.md` deve repetir essa classificação (SR-DA-58).

## Pendências, riscos e dependências de outras áreas

**Decisões do usuário (§10; nenhuma bloqueia a Onda 1):**
- **D-02 — MFA do admin.** O plano diz Should; a recomendação é Must. Se ficar Should, a cláusula AAL2 do SR-DA-16 e o SR-FE-08 viram condicionais.
- **D-01 — CAPTCHA Turnstile.** Amplia o escopo; recomendado como Must antes de abrir o cadastro.
- **D-07 — SMTP próprio.** O SMTP embutido só entrega para a equipe: **bloqueia o lançamento**. O provedor gratuito mais simples pede domínio, o que tem custo e conflita com o orçamento de R$ 0.
- **Jurídico:**
  - D-09: ECA Digital, Lei 15.211/2025.
  - D-10: Marco Civil, art. 15.
  - D-11: pequeno porte e encarregado.
  - D-12: transferência internacional.
- **Outras:**
  - D-03: senha mínima.
  - D-04/D-05: dados de contato e DM no chat.
  - D-08: prazos de retenção propostos.
  - D-13..D-18.
  - D-19: visibilidade do repositório.
  - D-20: risco Baixo, decisão do techlead.
  - D-21: staging.

**lead-dados (O0-DA-01 em andamento — alinhar já, sem esperar o gate):**
- Divergências encontradas pelo sub nas migrations atuais:
  - `is_admin()` sem AAL2, sem sessão ativa e sem checagem de ban (SR-DA-16);
  - `timezone` editável pelo aluno (SR-DA-11);
  - `delete_my_account()` sem reautenticação (SR-DA-50);
  - `graphql_public` exposto (SR-DA-53);
  - `EXECUTE` padrão para `anon`/`PUBLIC` não revogado (SR-DA-02/03/04).
- Criar o gate pgTAP `000_security_gate` (SR-DA-54; SQL pronto em §9.5).
- Criar os campos de aceite e 18+ no trigger de cadastro (SR-DA-59).
- Criar as funções e tabelas propostas: `claim_daily_reminder`, `consume_ai_quota`, `admin_list_xp_anomalies`, `private.deleted_accounts`.
- Corrigir a divergência de porta da API local: 55321 no `config.toml` × 54321 no `env.md`/`ci.yml` (alinhar com o lead-infra).

**lead-infra:**
- Incorporar o `security.yml` (§9.2), as configurações de supply chain do pnpm (§9.6) e o Dependabot com `cooldown` (§9.7). O zizmor achou 2 problemas médios `dependabot-cooldown` no arquivo atual.
- Acrescentar a variável `CSP_MODE` em `env.md`, `.env.example` e `env.ts`.
- Alinhar a porta da API local (ver lead-dados).

**lead-frontend (Onda 1):**
- Usar o código pronto de §8.7: `src/lib/security/headers.ts`, `next.config.ts`, `src/proxy.ts`.
- Implementar o DAL `requireUser`/`requireAdmin`.
- Criar a fixture E2E de CSP (SR-FE-65).
- Importar só `lottie-web/build/player/lottie_light`.

**lead-design:** animações Lottie novas passam pelo checador de §8.5 (sem expressões, texto, fontes nem imagens externas).

**techlead:** autorizar o lead-seguranca a criar o `.gitleaks.toml` na raiz. É config de scanner do lead-seguranca (PROTOCOLO §12), a proposta está em §9.4, e o caminho ficou fora do escopo desta tarefa. Sem ele, o job `secrets` roda com as regras padrão do gitleaks.

**Não executado / não confirmado:**
- Job `db-security` de ponta a ponta: depende das migrations finais.
- Turnstile real e Realtime por `wss` real: ficam para o E2E da Onda 1/4.
- Se "Allow public access" desligado exige canal privado também para o Postgres Changes: o E2E de SR-IN-53 decide.
- Não confirmados na documentação: hosts FCM/WNS, `ban_duration` para desbanir, pg_cron no Free, restrições de rede e SSL enforcement no Free, rulesets em repositório público no Free.
