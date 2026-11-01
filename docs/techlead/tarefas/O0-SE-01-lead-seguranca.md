# Tarefa O0-SE-01 — Threat model STRIDE e requisitos de segurança/LGPD
Para: lead-seguranca | De: techlead | Onda: 0 | Tipo: ESPECIFICACAO

## Contexto
BitEnglish é um PWA gratuito para adultos brasileiros aprenderem vocabulário de inglês com mini-jogos (sem voz).
Até 1.000 alunos em 12 meses. Recursos sensíveis do ponto de vista de segurança:

| Recurso | Detalhe |
|---|---|
| Login | e-mail + senha (Supabase Auth) |
| Papéis | aluno e admin (o dono, mesma tela de login; a área `/admin` é liberada pelo papel) |
| Gamificação competitiva | XP, ranking, conquistas |
| Turmas | código de convite |
| Chat entre alunos | sala geral, sala da turma e mensagens privadas, com filtro de palavrões, denúncia, bloqueio, exclusão e banimento pelo admin |
| Push | Web Push diário |
| Tutor de IA | Claude, desligado por flag |
| LGPD básico | termos, privacidade, excluir conta |

Stack: app único Next.js na Vercel + Supabase Free (Postgres com RLS acessado direto pelo cliente, Auth, Realtime). Sem API separada.
Raiz: `X:\projects\english-app`. Plano: `docs/techlead/PLANO.md` (ler §5, §7, §12, §17). ADRs: `docs/techlead/adr/`.
Em paralelo nesta onda: lead-dados (schema/RLS em `supabase/**`), lead-infra (scaffold/CI), lead-design.

## Objetivo
Um threat model STRIDE com requisitos de segurança numerados e verificáveis, que o lead-dados, o lead-frontend e o lead-infra seguirão e que o gate da Onda 4 vai checar.

## Entregáveis
- `docs/seguranca/threat-model.md` com:
  - diagrama de fluxo de dados (Mermaid) com fronteiras de confiança (navegador, Vercel, Supabase, Web Push, Claude);
  - ativos;
  - STRIDE por componente/fluxo: auth e sessão; RLS/IDOR no acesso direto ao PostgREST/Realtime; fraude de XP/ranking; chat (assédio, spam, golpes, links, XSS, enumeração de usuários por DM); área admin e escalonamento de papel; código de convite (força bruta); push (inscrições, endpoint do cron); chave de IA e abuso de custo; cabeçalhos/CSP no Next.js; dependências e CI; LGPD (mapa de dados, base legal, retenção, exclusão, logs);
  - para cada ameaça: risco (prob. × impacto), mitigação e dono (lead-dados / lead-frontend / lead-infra);
  - seção **Requisitos** numerada (`SR-DA-xx`, `SR-FE-xx`, `SR-IN-xx`), cada um com "como verificar" (pgTAP, E2E, scanner, revisão);
  - cabeçalhos recomendados para Next.js (CSP compatível com Supabase, Realtime via WebSocket e lottie-web; HSTS; Referrer-Policy; Permissions-Policy desligando câmera, microfone e geolocalização, pois o app não usa voz);
  - trecho de job de CI recomendado (gitleaks, `pnpm audit`/OSV-Scanner, Semgrep) para o lead-infra incorporar depois.
- `docs/seguranca/lgpd.md`: mapa de dados pessoais (dado, finalidade, base legal, onde fica, retenção, quem acessa), fluxo de exclusão de conta, conteúdo mínimo de Termos e Política de Privacidade (tópicos, não texto jurídico final).

## Critérios de aceite (verificáveis)
- [ ] Toda ameaça tem mitigação e dono; nenhuma fica "a definir".
- [ ] Todo requisito `SR-*` tem método de verificação concreto.
- [ ] Cobre explicitamente: a chave pública do Supabase é exposta por design (RLS obrigatória em 100 % das tabelas); a chave de servidor nunca vai ao cliente; a rota de cron exige segredo; DM entre bloqueados é impossível; o admin é verificado no banco e no servidor.
- [ ] LGPD com mapa de dados e retenção alinhados ao PLANO §12 (chat 180 dias, sessões 90 dias).

## Escopo de arquivos
- Pode criar/alterar: `docs/seguranca/**`.
- Não pode alterar: qualquer outro caminho.

## Entradas (contratos e referências)
- `docs/techlead/PLANO.md`, `docs/techlead/adr/ADR-001` a `ADR-008`.
- `C:/Users/igord/.claude/time-dev/PADROES-TECNICOS.md` §8 (segurança base).

## Restrições
OWASP ASVS L2 e Top 10 (web e API) como referência. Simplicidade e custo zero: prefira controles nativos do Supabase/Next.js/Vercel a serviços pagos.

## Fora de escopo
Implementar código, rodar scanners em código (ainda não há código; o gate é na Onda 4), texto jurídico final.

## Entrega
Escreva o relatório completo em `docs/techlead/relatorios/O0-SE-01-lead-seguranca.md` e retorne o resumo no formato do protocolo (≤ 40 linhas).
