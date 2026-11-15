# Status — BitEnglish (PWA)

Plano: `docs/techlead/PLANO.md` v1.2 — aprovado em 2026-10-29; **execução autônoma desde 2026-11-01** (decisões em `decisoes-autonomas.md`).

| ID | Lead | Onda | Status | Relatório |
|---|---|---|---|---|
| O0-IN-01 | lead-infra | 0 | Aprovado com ressalvas | relatorios/O0-IN-01-lead-infra.md |
| O0-DS-01 | lead-design | 0 | Aprovado com ressalvas | relatorios/O0-DS-01-lead-design.md |
| O0-DA-01 | lead-dados | 0 | Aprovado com ressalvas | relatorios/O0-DA-01-lead-dados.md |
| O0-SE-01 | lead-seguranca | 0 | Aprovado com ressalvas (decisões jurídicas para o usuário) | relatorios/O0-SE-01-lead-seguranca.md |
| O0-DS-02 | lead-design | 0 | Aprovado (lint 0 warnings; mapa slug→code; `scramble` mantido) | relatorios/O0-DS-02-lead-design.md |
| O0-IN-02 | lead-infra | 0 | Aprovado com ressalvas (exceção OSV vence 2026-11-30; D-A2 risco aceito) | relatorios/O0-IN-02-lead-infra.md |
| O0-DA-02 | lead-dados | 0 | Aprovado (1249 testes pgTAP) | relatorios/O0-DA-02-lead-dados.md |
| O1-FE-01 | lead-frontend | 1 | Aprovado com ressalvas (verify ok, E2E shell 8/8, Lighthouse landing 100) | relatorios/O1-FE-01-lead-frontend.md |
| O1-DA-02 | lead-dados | 1 | Aprovado com ressalvas (600 palavras, 1388 testes pgTAP) | relatorios/O1-DA-02-lead-dados.md |
| O1-IN-03 | lead-infra | 1 | Aprovado (content:* no CI, e2e-db.yml manual) | relatorios/O1-IN-03-lead-infra.md |
| — | techlead | 1 | Verificação na raiz: `pnpm verify` 0, pgTAP 1388 PASS. Commit local `5fad1a8` | — |
| O2-FE-02 | lead-frontend | 2 | Aprovado com ressalvas (749 testes, 12 jogos × 3 etapas ok, axe 0, Lighthouse cruzadas 100) | relatorios/O2-FE-02-lead-frontend.md |
| — | techlead | 2 | Verificação: verify 0 (749), pgTAP 1388. Commit `94b2770` | — |
| O3-FE-03 | lead-frontend | 3 | Aprovado com ressalvas (955 testes, E2E social 11, chat 165–533 ms, axe 0) | relatorios/O3-FE-03-lead-frontend.md |
| — | techlead | 3 | Verificação: verify 0 (955), pgTAP 1388 (após reset; teste #42 frágil → O3-DA-03). Commit `6402099` | — |
| O3-DA-03 | lead-dados | 3 | Aprovado com ressalvas (1601 pgTAP, 2× sem reset; service_role mínimo privilégio) | relatorios/O3-DA-03-lead-dados.md |
| O3-FE-04 | lead-frontend | 3 | Aprovado com ressalvas (8/8; 14 testes do QA a reescrever) | relatorios/O3-FE-04-lead-frontend.md |
| O4-QA-01 | lead-qa | 4 | Em andamento | — |
| O4-SE-02 | lead-seguranca | 4 | Pendente | — |
| O5-IN-02 | lead-infra | 5 | Pendente (sem contas: preparar, não aplicar) | — |
| O5-QA-02 | lead-qa | 5 | Pendente | — |
