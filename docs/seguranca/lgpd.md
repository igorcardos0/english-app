# LGPD — BitEnglish (PWA)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Versão | 1.0 |
| Data | 2026-10-29 |
| Status | Proposto (Onda 0, O0-SE-01.1). Itens marcados "proposta — decisão do usuário" dependem de aprovação (threat model §10) |
| Autor | seguranca-auth-dados · revisão: lead-seguranca |
| Relação | Requisitos verificáveis em `docs/seguranca/threat-model.md` (SR-DA-49, SR-DA-50, SR-DA-58, SR-DA-59, SR-DA-61, SR-FE-18, SR-FE-22, SR-FE-28..31, SR-IN-07..10). `docs/dados/modelo.md` deve repetir a classificação e a retenção daqui (SR-DA-58) |

**Changelog**
- 1.0 (2026-10-29) — mapa de dados, retenção, operadores, exclusão de conta, direitos do titular, tópicos de Termos/Privacidade, incidentes, teste de legítimo interesse, pontos jurídicos.

> Este documento é especificação técnica, não parecer jurídico. Os pontos de §10 precisam de validação do usuário (ou de assessoria jurídica).

## 1. Papéis e premissas

| Item | Definição |
|---|---|
| Controlador | O dono do BitEnglish (o usuário). Se é pessoa física ou jurídica ainda não está definido (afeta Marco Civil art. 15 e o enquadramento de pequeno porte — §10) |
| Operadores | Supabase, Vercel, provedor SMTP (Onda 5), serviços de Web Push dos navegadores, Cloudflare (se o CAPTCHA for aprovado), Anthropic (só se a IA for ativada) — §4 |
| Titulares | Alunos adultos (18+) e o admin. Sem menores no público-alvo (questionário #3) |
| Dados sensíveis (art. 11) | Nenhum coletado. Mensagens livres podem conter dado sensível digitado pelo aluno; mitigação: aviso no chat, bloqueio de dados de contato (SR-DA-32, Should), retenção de 180 dias |
| Cookies | Só os essenciais da sessão (`sb-<ref>-auth-token`); sem analytics no MVP → sem banner de consentimento (SR-FE-28) |
| Canal do titular | E-mail de contato do controlador publicado na Política (Res. CD/ANPD 2/2022, art. 11 §1º, se pequeno porte) |

## 2. Mapa de dados pessoais

Bases legais (LGPD art. 7º): **I** consentimento · **II** obrigação legal · **V** execução de contrato (Termos de uso) · **IX** legítimo interesse (teste em §9).

| Dado | Titular | Finalidade | Base legal (LGPD art. 7º, inciso) | Onde fica (tabela/serviço/região) | Retenção | Quem acessa | Compartilhado com |
|---|---|---|---|---|---|---|---|
| E-mail | aluno, admin | login, confirmação, recuperação, avisos de segurança | V | `auth.users.email` (Supabase Auth, `sa-east-1`); nunca em tabela de `public` (SR-DA-08) | enquanto a conta existir; apagado na exclusão | o próprio; admin (busca em `admin_list_users`); o controlador pelo painel do Supabase | Supabase; provedor SMTP (envio) |
| Hash da senha | aluno, admin | autenticação | V | `auth.users` (Supabase Auth) | enquanto a conta existir | ninguém (só o serviço de Auth) | Supabase |
| Fator TOTP | admin | segundo fator do admin | V | `auth.mfa_factors` | enquanto o fator existir | ninguém (só o Auth) | Supabase |
| Nome de exibição, `avatar_key` | aluno | identificação no app, ranking, chat | V | `profiles` | enquanto a conta existir | todos os alunos (perfil público mínimo, SR-DA-12); admin | — |
| Meta diária, fuso, papel, `suspended_until` | aluno | funcionamento; autorização; moderação | V (meta, fuso, papel) · IX (suspensão) | `profiles` | enquanto a conta existir | o próprio; admin | — |
| Aceite dos Termos/Privacidade (versão, data) e declaração 18+ | aluno | comprovar aceite e elegibilidade | V · IX | `profiles` (SR-DA-59) | enquanto a conta existir | o próprio; admin | — |
| Turma do aluno | aluno | turma, ranking e chat da turma | V | `class_members` | enquanto for membro / a conta existir | membros da turma (via ranking/chat); admin | — |
| Eventos detalhados de jogo | aluno | cálculo autoritativo de XP, antifraude | V · IX (antifraude) | `game_sessions` | **90 dias** (PLANO §11) | o próprio (agregado); admin (anomalias, SR-DA-28) | — |
| Progresso agregado | aluno | XP, sequência, revisão, conquistas, ranking | V | `daily_stats`, `streaks`, `word_progress`, `user_achievements` | enquanto a conta existir (PLANO §12) | o próprio; XP agregado e conquistas visíveis no ranking; admin | — |
| Mensagens do chat (texto, remetente, sala, horário) | aluno (e terceiros citados no texto) | comunicação entre alunos | V | `messages` (entregues por Supabase Realtime) | **180 dias** (PLANO §12); remetente anonimizado na exclusão da conta | participantes da sala; admin (moderação) | Supabase |
| Participação em DM | aluno | conversa privada | V | `chat_rooms`, `chat_members` | enquanto a conta existir | os 2 participantes; admin | — |
| Bloqueios | aluno | proteção contra assédio | V · IX | `blocks` | enquanto as duas contas existirem | só o bloqueador (SR-DA-38); admin | — |
| Denúncias (com cópia do texto denunciado) | denunciante, denunciado | moderação | IX | `reports` | **proposta — decisão do usuário:** 12 meses após a resolução | só admin (SR-DA-37) | — |
| Bans e suspensões | aluno | moderação, segurança | IX | `bans`, `profiles.suspended_until` | **proposta — decisão do usuário:** enquanto a conta existir; apagados com a conta | admin; o próprio vê o aviso | — |
| Reportes de erro de conteúdo | aluno | qualidade do conteúdo | IX | `content_reports` | **proposta — decisão do usuário:** 12 meses após a resolução | só admin | — |
| Trilha de auditoria (ids de ator e alvo, ação, horário) | admin, aluno alvo | prestação de contas, segurança | IX | `audit_log` (só ids, SR-DA-18) | **proposta — decisão do usuário:** 2 anos | admin (somente leitura) | — |
| Inscrição de push (endpoint, chaves `p256dh`/`auth`) | aluno | lembrete diário | I (consentimento, SR-FE-22) | `push_subscriptions` | até o aluno desativar, o serviço responder 404/410 ou a conta ser excluída | o próprio; servidor (cron) | serviço de push do navegador (Google FCM, Apple, Mozilla, Microsoft): recebe o endpoint e payload cifrado genérico |
| Marcador de lembrete diário | aluno | não enviar duas vezes | IX | tabela/coluna do `claim_daily_reminder` (SR-DA-44) | **proposta — decisão do usuário:** 7 dias | servidor | — |
| Contadores de limite (chat, convites, denúncias, IA) | aluno | antiabuso | IX | schema `private` | **proposta — decisão do usuário:** 7 dias (cota de IA: 30 dias) | servidor | — |
| Tombstone de conta excluída (`user_id`, data) | ex-aluno | reaplicar exclusão após restaurar backup | II · IX | `private.deleted_accounts` (SR-DA-61) | **proposta — decisão do usuário:** 60 dias (vida do backup mais antigo + margem) | servidor; controlador | — |
| IP, user agent, horário de login/refresh/logout | aluno, admin | segurança da conta; investigação de abuso; registro de acesso se o Marco Civil se aplicar | IX · II (se aplicável o art. 15 do Marco Civil, §10) | `auth.audit_log_entries` (opcional, "Write audit logs to the database"); `auth.sessions` | **proposta — decisão do usuário:** 180 dias para `auth.audit_log_entries`; `auth.sessions` enquanto a sessão existir (limpeza gerida pelo Supabase — não confirmado) | controlador (painel/SQL) | Supabase |
| Logs de requisições do app | aluno, admin | operação e depuração | IX | Vercel Runtime Logs (método, caminho, status, user agent, região; o painel filtra também por IP) | 1 hora (Hobby, documentação da Vercel) | controlador | Vercel |
| Logs de API/banco do Supabase | aluno, admin | operação | IX | Supabase Logs | 1 dia (Free); logs de auditoria do Auth na plataforma: 1 hora (página de preços) | controlador | Supabase |
| Backups lógicos semanais (cópia de tudo acima que estiver no Postgres) | todos | continuidade (RNF-07) | IX | destino definido no O5-IN-02, cifrado | **proposta — decisão do usuário:** 35 dias (5 cópias) | controlador; lead-infra | provedor do armazenamento do backup |
| Conteúdo dos e-mails transacionais (link com token) | aluno, admin | confirmação, recuperação, troca de e-mail | V | provedor SMTP | conforme o provedor (não confirmado; registrar ao escolher na Onda 5) | provedor | provedor SMTP |
| Sinais do navegador e IP no CAPTCHA (se D-01 aprovada) | visitante, aluno | antibot no cadastro/login/recuperação | IX | Cloudflare Turnstile | conforme o Cloudflare (não confirmado) | Cloudflare | Cloudflare |
| Texto enviado ao tutor de IA (só se ativado) | aluno | tutoria | V | não armazenado pelo app; enviado à Anthropic sem identificação (SR-FE-25) | no app: nenhum; na Anthropic: conforme a política vigente (não confirmado) | — | Anthropic (EUA) |
| Cookie de sessão `sb-<ref>-auth-token` | aluno, admin | manter a sessão | V | navegador do titular | até o logout ou expiração do refresh token | o próprio navegador | — |

## 3. Retenção

| Categoria | Prazo | Origem | Mecanismo |
|---|---|---|---|
| Mensagens do chat (`messages`) | 180 dias | **PLANO §11/§12** | pg_cron diário (SR-DA-49) |
| Eventos detalhados de jogo (`game_sessions`) | 90 dias | **PLANO §11** | pg_cron diário (SR-DA-49) |
| Perfil e progresso | enquanto a conta existir | **PLANO §12** | exclusão de conta (§5) |
| Assinaturas de push | até revogar, 404/410 ou excluir a conta | **PLANO §12** + ADR-008 | rota de cron + exclusão |
| Auditoria (`audit_log`) | só ids (PLANO §12); prazo: **proposta — 2 anos** | proposta — decisão do usuário | pg_cron (único caminho de DELETE, SR-DA-15). Justificativa: cobre ciclos de moderação e eventuais contestações sem guardar conteúdo |
| Denúncias (`reports`) | **proposta — 12 meses após a resolução** | proposta — decisão do usuário | pg_cron. Justificativa: detectar reincidência de assédio dentro de um ano letivo |
| Reportes de conteúdo (`content_reports`) | **proposta — 12 meses após a resolução** | proposta — decisão do usuário | pg_cron. Justificativa: histórico de qualidade do conteúdo gerado por IA |
| Bans/suspensões | **proposta — enquanto a conta existir** | proposta — decisão do usuário | removidos com a conta. Justificativa: minimização; evasão por recadastro tratada em §10 D-13 do threat model |
| Logs do Auth no banco (`auth.audit_log_entries`) | **proposta — 180 dias** | proposta — decisão do usuário | expurgo agendado após confirmar a permissão no projeto (SR-IN-08). Justificativa: investigar tomada de conta; coincide com os 6 meses do Marco Civil art. 15 se ele se aplicar |
| Contadores antiabuso e marcador de lembrete | **proposta — 7 dias** (cota de IA: 30 dias) | proposta — decisão do usuário | pg_cron. Justificativa: só servem às janelas de limite |
| Tombstones de contas excluídas | **proposta — 60 dias** | proposta — decisão do usuário | pg_cron. Justificativa: maior que a vida do backup mais antigo |
| Backups lógicos semanais | **proposta — 35 dias (5 cópias)** | proposta — decisão do usuário | rotação no destino (SR-IN-09). Justificativa: recuperação de 1 mês com exposição limitada de dados excluídos |
| Contas inativas | **proposta — aviso após 24 meses sem login e exclusão 30 dias depois** | proposta — decisão do usuário | job futuro (exige SMTP próprio). Justificativa: art. 16 (fim do tratamento) |
| Logs da Vercel / Supabase | 1 hora / 1 dia | definidos pelas plataformas (plano gratuito) | nenhum |

## 4. Operadores e transferência internacional

| Operador | Papel | Dados | Local | Transferência internacional | Situação |
|---|---|---|---|---|---|
| Supabase | banco, Auth, Realtime, logs | todos os do §2 em Postgres/Auth | projeto em `sa-east-1` (São Paulo) | dados hospedados no Brasil; acesso de suporte/subprocessadores fora do país **não confirmado** | verificar DPA e lista de subprocessadores |
| Vercel | hospedagem, funções (`gru1`), CDN, logs | requisições (cookies, caminho, user agent, IP) e respostas | funções em São Paulo; CDN global; empresa nos EUA | provável (CDN global e logs) — **mecanismo não confirmado** | verificar DPA |
| Serviços de Web Push (Google FCM, Apple, Mozilla, Microsoft WNS) | entrega da notificação | endpoint (identificador do dispositivo) + payload cifrado (RFC 8291), sem dado pessoal no texto | fora do Brasil | sim | o navegador do titular escolhe o serviço; citar na Política |
| Provedor SMTP (Onda 5; ex.: Resend) | e-mails do Auth | e-mail, link com token | conforme o provedor escolhido na Onda 5 | provável | registrar na escolha (D-07) |
| Cloudflare Turnstile (se D-01) | CAPTCHA | IP e sinais do navegador | global | sim | citar na Política se adotado |
| Anthropic (só se a IA for ativada) | tutor e geração de conteúdo | texto do aluno sem identificação | EUA | sim | ativação exige atualização da Política (D-16) |
| GitHub | repositório e CI | nenhum dado de aluno (só seed com usuários `@bitenglish.test`) | EUA | não se aplica a alunos | — |

Mecanismo de transferência (LGPD art. 33; cláusulas-padrão aprovadas pela Res. CD/ANPD 19/2024): **não confirmado** para nenhum fornecedor — ponto jurídico §10.

## 5. Exclusão de conta

```mermaid
sequenceDiagram
  autonumber
  actor U as Aluno
  participant B as Navegador
  participant S as Server Action (Vercel)
  participant A as Supabase Auth
  participant D as Postgres (RPC)
  U->>B: Configuracoes > Excluir conta (digita EXCLUIR e a senha)
  B->>S: POST com cookie de sessao
  S->>S: requireUser() com getClaims(), limite de 5 tentativas/h
  S->>A: reautenticacao: signInWithPassword(email do token, senha) em cliente sem persistencia
  A-->>S: ok (senha errada: aborta, nada e apagado)
  S->>D: rpc delete_my_account(user_id) com a secret key (EXECUTE so service_role)
  D->>D: apaga ou anonimiza por tabela (tabela abaixo) e grava tombstone
  D-->>S: ok (idempotente)
  S->>A: auth.admin.deleteUser(user_id) com a secret key (hard delete)
  A->>A: remove auth.users e sessoes/refresh tokens vinculados
  A-->>S: ok
  S->>B: apaga cookies sb-* e redireciona para /conta-excluida
  Note over S,D: JWT ja emitido vale ate expirar (ate 1 h), mas sem perfil ativo o banco nega leitura e escrita
  Note over S,A: falha em deleteUser: a RPC ja rodou, o servidor tenta de novo e registra o erro sem dados pessoais
```

Alternativa documentada (implementação atual do lead-dados, migration `20261029120700_functions_social.sql`): `delete_my_account()` apaga a linha de `auth.users` dentro do banco (via `delete_user_cascade`, SECURITY DEFINER) em vez de chamar a Admin API; é aceita desde que cumpra a reautenticação do SR-DA-50 (opção b: claim `amr` de senha com menos de 5 minutos) e os efeitos da tabela abaixo. A exclusão pelo admin (`admin_delete_user`) usa a mesma rotina e é auditada.

Se a Admin API for usada e ficar indisponível, a exclusão em `auth.users` fica pendente e é reexecutada pelo próximo login do mesmo usuário (perfil ausente → a rota detecta e conclui a exclusão) ou manualmente pelo controlador no painel; a RPC já terá removido os dados do app. O Supabase informa que excluir o usuário **não** o desloga (o JWT vale até expirar) e que a exclusão falha se ele for dono de objetos do Storage (o app não usa Storage).

| Tabela / local | Efeito | Motivo |
|---|---|---|
| `profiles` | apagar | dado de conta (PLANO §12) |
| `class_members` | apagar | vínculo pessoal |
| `game_sessions`, `daily_stats`, `word_progress`, `streaks`, `user_achievements` | apagar | progresso pessoal; rankings passados deixam de mostrar o aluno |
| `messages` enviadas | anonimizar: `sender_id = null` ("usuário removido"); texto mantido até completar 180 dias | PLANO §12; preserva a conversa dos demais |
| `chat_members` (DMs) | apagar o vínculo do usuário | o outro participante vê "usuário removido" |
| `blocks` (como bloqueador ou bloqueado) | apagar | perde a finalidade |
| `reports` | anonimizar `reporter_id` e o id do denunciado; manter a denúncia até a retenção | moderação (IX) |
| `content_reports` | anonimizar `reporter_id` | qualidade do conteúdo |
| `bans` | apagar | proposta de §3 |
| `push_subscriptions` | apagar | PLANO §12 |
| `audit_log` | manter (só ids) até a retenção | PLANO §12 (prestação de contas) |
| contadores em `private` | apagar | perdem a finalidade |
| `private.deleted_accounts` | inserir `user_id` + data | reaplicar após restauração (SR-IN-09) |
| `auth.users` (+ sessões, identidades, fatores) | apagar pela Admin API | exclusão efetiva da conta; remoção em cascata no schema `auth` é gerida pelo Supabase (detalhe por tabela não confirmado) |
| `auth.audit_log_entries` | mantém `user_id`/IP até a retenção (proposta 180 dias) | segurança; possível obrigação do Marco Civil (§10) |
| Backups | permanecem até expirar (proposta: 35 dias); restauração reaplica os tombstones | inviável editar dumps; exposição limitada no tempo |
| Logs Vercel / Supabase | expiram em 1 h / 1 dia | definidos pelas plataformas |

Prazo: exclusão self-service imediata; confirmação na tela.

## 6. Direitos do titular (LGPD art. 18)

Prazos: resposta simplificada imediata ou declaração completa em até **15 dias** do pedido (art. 19); **em dobro** para agente de pequeno porte (Res. CD/ANPD 2/2022, art. 14), se o controlador se enquadrar. Pedidos fora do app: e-mail do controlador, com verificação de identidade pela própria conta (pedido enviado do e-mail cadastrado e confirmação por login).

| Direito (art. 18) | Como é atendido no MVP |
|---|---|
| I — confirmação da existência de tratamento | Política de privacidade + e-mail ao controlador |
| II — acesso | Self-service: perfil, progresso, conquistas e mensagens visíveis no app; completo: "Baixar meus dados" (SR-FE-31, Should) ou pedido por e-mail |
| III — correção | Self-service: nome, avatar, meta; e-mail pela troca com dupla confirmação (SR-FE-13) |
| IV — anonimização, bloqueio ou eliminação de desnecessários | Pedido por e-mail; a retenção automática (§3) já elimina o que perde finalidade |
| V — portabilidade | JSON de "Baixar meus dados" (Should) ou pedido por e-mail |
| VI — eliminação dos dados tratados com consentimento | Push: desativar em Configurações (apaga a inscrição, SR-FE-22). Conta inteira: exclusão self-service (§5) |
| VII — entidades com quem há compartilhamento | Política lista os operadores do §4 |
| VIII — possibilidade de não consentir e consequências | Tela de ativação do lembrete explica que, sem consentimento, não há push e o app funciona igual |
| IX — revogação do consentimento | Desativar o lembrete a qualquer momento (tão fácil quanto ativar) |
| Revisão de decisão automatizada (art. 20) | Mensagem recusada pelo filtro automático ou suspensão: contestação pelo canal do controlador; o admin revisa |

## 7. Termos de uso e Política de privacidade — tópicos mínimos

**Termos de uso**
1. Quem oferece o serviço e como contatar.
2. Elegibilidade: só maiores de 18 anos; declaração no cadastro (SR-FE-29).
3. Serviço gratuito, sem garantia de disponibilidade (planos gratuitos de terceiros).
4. Conta: uma por pessoa, responsabilidade pela senha, confirmação de e-mail.
5. Regras do chat: inglês como objetivo, proibido assédio, discurso de ódio, conteúdo sexual, spam, golpes, compartilhar dados de contato ou pessoais; aviso "English only".
6. Moderação: filtro automático, denúncia, bloqueio, exclusão de mensagens, suspensão e banimento; como contestar.
7. Ranking e jogos: XP pode ser ajustado em caso de fraude; ranking público com nome de exibição e avatar.
8. Turmas e códigos de convite: uso pessoal, não divulgar publicamente.
9. Conteúdo gerado por IA: pode conter erros; como reportar.
10. Propriedade intelectual e créditos (Twemoji, CC BY 4.0).
11. Exclusão de conta e encerramento pelo controlador.
12. Alterações dos Termos (versão e data; novo aceite quando relevante) e lei/foro aplicáveis.

**Política de privacidade**
1. Controlador e canal de contato (encarregado ou canal do art. 11 §1º da Res. CD/ANPD 2/2022).
2. Dados coletados (tabela resumida do §2), inclusive os técnicos (IP, user agent, logs).
3. Finalidades e bases legais por finalidade.
4. Público adulto; não coletamos dados de menores intencionalmente.
5. Compartilhamento e operadores (§4) e transferência internacional.
6. Retenção por categoria (§3) e o que acontece na exclusão (§5), inclusive backups.
7. Direitos do titular e como exercê-los, com prazos (§6).
8. Notificações push: consentimento, como desativar.
9. Cookies: só os essenciais de sessão; sem analytics/publicidade.
10. Segurança: medidas gerais (criptografia em trânsito, controle de acesso no banco, MFA do admin) sem detalhes exploráveis.
11. Incidentes: compromisso de comunicação conforme a regulamentação da ANPD.
12. Tutor de IA ("Em breve"): quando ativado, o que é enviado à Anthropic e onde.
13. CAPTCHA (se adotado): Cloudflare Turnstile e dados tratados.
14. Versão, data e histórico de alterações.

## 8. Incidentes de segurança com dados pessoais

| Etapa | O que fazer | Prazo / referência |
|---|---|---|
| Detectar e conter | Revogar/rotacionar segredos (secret key, `CRON_SECRET`, VAPID, chave de IA), encerrar sessões afetadas, desativar a funcionalidade, preservar evidências (sem copiar dados pessoais para fora) | imediato |
| Avaliar | Quais dados, quantos titulares, se há risco ou dano relevante (critérios do Regulamento da Res. CD/ANPD 15/2024) | dentro do prazo abaixo |
| Comunicar à ANPD | Pelo canal indicado pela ANPD (formulário/SEI — confirmar o canal vigente na página da ANPD), quando houver risco ou dano relevante | **3 dias úteis** do conhecimento de que dados pessoais foram afetados (Res. CD/ANPD 15/2024, art. 6º); **em dobro** para agente de pequeno porte (art. 6º §8º) |
| Comunicar aos titulares | E-mail aos afetados (exige SMTP próprio) e aviso no app, em linguagem simples: natureza dos dados, riscos, medidas tomadas e recomendadas, contato | **3 dias úteis** (art. 9º), em dobro para pequeno porte (art. 9º §6º) |
| Complementar | Informações que faltarem na comunicação à ANPD | até 20 dias úteis (art. 6º §3º, em dobro para pequeno porte) |
| Registrar | Todo incidente, comunicado ou não: data, dados, titulares, avaliação de risco, medidas | guardar por **5 anos** (art. 10) |
| Conteúdo mínimo (LGPD art. 48 §1º) | natureza dos dados, titulares envolvidos, medidas técnicas de proteção, riscos, motivos de eventual demora, medidas para reverter ou mitigar | — |

O procedimento operacional vai no `docs/infra/runbook.md` (SR-IN-10).

## 9. Legítimo interesse — teste de balanceamento

| Finalidade | Interesse legítimo | Necessidade (minimização) | Expectativa do titular | Riscos e salvaguardas | Conclusão |
|---|---|---|---|---|---|
| Moderação do chat (filtro, denúncias, bloqueios, suspensões, bans, cópia do texto denunciado) | Ambiente seguro para adultos aprenderem; obrigação de coibir assédio e golpes | Só o necessário: ids, texto denunciado, motivo; denunciante oculto do denunciado | Alta: Termos avisam; usuários de chat esperam moderação | Erro do filtro e exposição a admin; salvaguardas: contestação, auditoria das ações, retenção de 12 meses (proposta) | Equilibrado — usar IX |
| Segurança e antiabuso (IP/UA no Auth, contadores de limite, antifraude de XP, CAPTCHA) | Proteger contas, conter bots e fraudes de ranking | IP/UA só no Auth; contadores sem conteúdo; retenção curta (7 a 180 dias, propostas) | Média-alta: prática comum e citada na Política | Rastreamento indevido; salvaguardas: sem perfilamento, sem uso para marketing, acesso só do controlador | Equilibrado — usar IX |
| Auditoria das ações admin | Prestação de contas e detecção de abuso de privilégio | Só ids, códigos de ação e horário (sem e-mail ou texto) | Alta | Pseudonimização imperfeita (ids); salvaguarda: retenção limitada (proposta 2 anos), append-only | Equilibrado — usar IX |

## 10. Pontos jurídicos a validar pelo usuário

1. Controlador pessoa física ou jurídica e enquadramento como agente de pequeno porte (Res. CD/ANPD 2/2022: art. 3º exclui quem faz tratamento de alto risco; art. 11 dispensa encarregado mas exige canal) — define prazos em dobro e a necessidade de encarregado.
2. Marco Civil art. 15 (guarda de registros de acesso a aplicações por 6 meses): aplica-se a provedor **pessoa jurídica** com fins econômicos; o app é gratuito — confirmar se a obrigação existe e, se sim, a retenção mínima de IP/data/hora (afeta §3).
3. ECA Digital (Lei 15.211/2025, em vigor desde 17/03/2026): avaliar se o app (gamificado, com chat entre desconhecidos) é de "acesso provável" por crianças e adolescentes e quais obrigações decorrem; o público declarado é 18+ com autodeclaração.
4. Suficiência da autodeclaração de maioridade para o modelo de risco do chat.
5. Transferência internacional (Vercel, serviços de push, SMTP, Cloudflare, Anthropic): mecanismo do art. 33 e adoção das cláusulas-padrão da Res. CD/ANPD 19/2024 pelos fornecedores — não confirmado.
6. Prazos de retenção propostos em §3 (denúncias, bans, auditoria, logs do Auth, backups, contas inativas).
7. Base legal do aceite/declaração 18+ e do registro de aceite (V e IX) e se a mudança de versão dos Termos exige novo aceite.
8. Texto final de Termos e Política (o time entrega texto-base; PLANO §19).
9. Comunicação de incidente: canal vigente da ANPD e modelo de comunicação aos titulares.

## 11. Referências

Consultadas em 2026-10-29.
- LGPD (Lei 13.709/2018), arts. 7º, 16, 18, 19, 33, 41, 48: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm
- Marco Civil da Internet (Lei 12.965/2014), arts. 5º VIII e 15: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm
- ECA Digital (Lei 15.211/2025), art. 1º, vigência em 17/03/2026: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm
- Res. CD/ANPD 2/2022 (agentes de pequeno porte), arts. 2º, 3º, 4º, 11, 14: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022
- Res. CD/ANPD 15/2024 (comunicação de incidente), arts. 6º, 9º, 10: https://bibliotecadigital.mj.gov.br/bitstream/1/12879/2/RES_ANPD_2024_15.html
- Res. CD/ANPD 19/2024 (transferência internacional): https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024
- ANPD — comunicação de incidente: https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis
- Supabase — Managing user data (exclusão, JWT após exclusão): https://supabase.com/docs/guides/auth/managing-user-data
- Supabase — `deleteUser`: https://supabase.com/docs/reference/javascript/auth-admin-deleteuser
- Supabase — Auth audit logs: https://supabase.com/docs/guides/auth/audit-logs
- Supabase — Preços (retenção de logs do Free, backups): https://supabase.com/pricing · Backups: https://supabase.com/docs/guides/platform/backups
- Vercel — Runtime logs (retenção Hobby 1 h): https://vercel.com/docs/logs/runtime
