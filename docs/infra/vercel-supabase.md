# Vercel (Hobby) + Supabase (Free) — guia de criação e limites vigentes

| Versão | Data | Autor | Tarefa |
|---|---|---|---|
| 1.0 | 2026-10-29 | infra-iac-cloud (lead-infra) | O0-IN-01.2 |
| 1.1 | 2026-11-01 | lead-infra | O0-IN-02: decisão D-A2 (confirmação de e-mail desligada no MVP) refletida nas seções de Auth/SMTP; linha `CSP_MODE` na tabela de variáveis. Guia de SMTP: [`smtp.md`](./smtp.md) |

> **Escopo.** Como criar os projetos gratuitos (sem executar nada), quais limites vigentes afetam o BitEnglish, quanto da
> cota a carga do plano consome no mês 12, quando fazer upgrade e o que o usuário precisa fornecer na Onda 5.
> Decisão de base: [ADR-002](../techlead/adr/ADR-002-hospedagem-vercel-supabase.md). Catálogo de variáveis:
> [`docs/infra/env.md`](./env.md) (escrito em paralelo; é a fonte da verdade dos nomes e formatos).
>
> **Regra das fontes.** Todo número abaixo vem de página oficial (vercel.com, supabase.com; para SMTP, o site do próprio
> provedor; para fuso, planalto.gov.br), **consultada em 2026-10-29**. Quando a página não traz o valor, aparece
> **"não confirmado"**. Planos gratuitos mudam sem aviso: reconfirme as linhas críticas antes da Onda 5.

---

## 1. Resumo para decisão

| # | Achado | Efeito | Severidade |
|---|---|---|---|
| 1 | O SMTP embutido do Supabase **só entrega para membros da equipe do projeto** e tem limite de **2 e-mails/hora** | Sem SMTP próprio, **nenhum aluno real recebe confirmação de cadastro nem recuperação de senha**. Pela decisão **D-A2** o MVP lança com a confirmação **desligada**, então o cadastro funciona; fica sem solução a **recuperação de senha por e-mail** ([`smtp.md`](./smtp.md)) | **Limita o lançamento** (recuperação de senha) |
| 2 | O SMTP próprio gratuito mais simples (Resend) **exige domínio próprio verificado**; não aceita gmail.com | Lançar com cadastro por e-mail tende a exigir **domínio pago** (a decisão de domínio já está aberta para a Onda 5) | **Ameaça o custo R$ 0** |
| 3 | Vercel Hobby: ao estourar uma cota, o recurso fica **indisponível até completar 30 dias**; não é possível comprar uso extra | Estouro = app fora do ar por até 30 dias, não uma fatura | Alta |
| 4 | Realtime Free: **2 milhões de mensagens/mês**, e no Postgres Changes **cada mudança conta 1 mensagem por cliente que escuta** | O chat pode usar de 23 % a 135 % da cota conforme quantas pessoas escutam cada sala | Atenção |
| 5 | Vercel Hobby: **4 h de Active CPU/mês** | Uso estimado de 40 % a 85 %, conforme o CPU por requisição e o middleware | Atenção |
| 6 | Supabase Free **não tem backup** e **pausa após 7 dias de baixa atividade** | Backup lógico semanal (O5-IN-02) é obrigatório; o dump também gera egress | Atenção |
| 7 | Vercel Hobby é **só para uso pessoal e não comercial** | Anúncio, cobrança, venda ou pagamento a quem desenvolve exigem o Pro | Gatilho de upgrade |
| 8 | Vercel Hobby **não conecta repositórios de organização do GitHub** | O repositório precisa estar na conta pessoal do usuário | Pré-requisito |
| 9 | Cron no Hobby: **1×/dia**, horário **±59 min**, fuso **UTC**, entrega **sem nova tentativa** | 19h de Brasília = `0 22 * * *` (dispara entre 19:00 e 19:59 BRT); a rota precisa ser idempotente | Cabe |

---

## 2. Criação dos projetos (passo a passo — **não executado**; o usuário faz na Onda 5)

> O time não cria contas nem manipula credenciais (PLANO §18). Os passos abaixo são para o usuário seguir.

### 2.1 Supabase (Free)

1. **Conta e organização.** Criar a conta em supabase.com e uma organização no plano **Free**.
   Limite: **2 projetos gratuitos**, contados em **todas as organizações em que você é Owner ou Administrator**;
   projetos pausados não contam ([billing-on-supabase](https://supabase.com/docs/guides/platform/billing-on-supabase), 2026-10-29).
2. **Projetos.** Recomendação para usar as 2 vagas:
   - `bitenglish-prod`: produção;
   - `bitenglish-staging`: para os deploys de Preview da Vercel e o smoke de carga (O5-QA-02). Ele vai pausar quando
     ficar parado (ver §4.3); basta retomá-lo antes de usar.
   - O desenvolvimento local usa a CLI (`supabase start`, em Docker) e não gasta vaga.
3. **Região.** Escolher **South America (São Paulo), código `sa-east-1`**
   ([regions](https://supabase.com/docs/guides/platform/regions), 2026-10-29). A página não diz se alguma região é
   restrita no Free (**não confirmado**). A lista não indica restrição por plano.
4. **Senha do banco.** Gerar no próprio formulário (ou num gerenciador de senhas) e **guardar só no gerenciador de senhas**.
   Ela só é usada pelo backup lógico (O5-IN-02) e por migrações via CLI. Nunca vai para o repositório nem para a Vercel.
5. **Chaves de API.** Ficam em **Settings › API Keys** (não existe mais uma página separada "Settings › API").
   A chave publishable também aparece no diálogo **Connect**
   ([api-keys](https://supabase.com/docs/guides/api/api-keys), 2026-10-29):
   - `sb_publishable_...` → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (vai para o navegador; protegida por RLS);
   - `sb_secret_...` → `SUPABASE_SECRET_KEY` (só no servidor e só onde for necessário);
   - URL do projeto → `NEXT_PUBLIC_SUPABASE_URL`;
   - as chaves `anon` e `service_role` são legadas e o Supabase vai descontinuá-las **até o fim de 2026**. Não use.
6. **Auth › Providers › Email.**
   - **Confirm email: desligado no MVP (decisão D-A2, `docs/techlead/decisoes-autonomas.md`).** Em projetos hospedados
     ele vem ligado por padrão ([passwords](https://supabase.com/docs/guides/auth/passwords), 2026-10-29), então
     **desligue-o** em produção e em staging. Ligue-o de novo assim que houver SMTP próprio; riscos e passo a passo em
     [`smtp.md`](./smtp.md). (Isso diverge de SR-IN-02/SR-IN-04 do threat model; o gate de segurança deve registrar D-A2
     como risco aceito.)
   - **Senha mínima: 8.** O padrão do Supabase **não está confirmado** na página oficial, que só diz que menos de 8
     caracteres não é recomendado ([password-security](https://supabase.com/docs/guides/auth/password-security), 2026-10-29).
     Configure 8 explicitamente.
   - A proteção contra senhas vazadas **só existe no Pro ou acima** (mesma fonte). No Free ela fica indisponível;
     o lead-seguranca deve saber disso.
7. **Auth › URL Configuration**
   ([redirect-urls](https://supabase.com/docs/guides/auth/redirect-urls), 2026-10-29):
   - **Site URL** = valor de `NEXT_PUBLIC_SITE_URL` em produção (ex.: `https://<projeto>.vercel.app` até haver domínio).
   - **Redirect URLs (prod):** só os caminhos exatos de produção. A doc recomenda URL exata em produção.
     Exemplo: `https://<site>/auth/confirm` e `https://<site>/auth/callback`; os caminhos finais vêm do frontend.
   - **Redirect URLs (staging):** `http://localhost:3000/**` e `https://*-<slug-da-conta>.vercel.app/**`.
     `**` casa qualquer sequência; `*` não atravessa `/`.
   - O fluxo de servidor (PKCE) usa um template com
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}` e uma rota
     `/auth/confirm` no app ([passwords](https://supabase.com/docs/guides/auth/passwords), 2026-10-29). O texto do template é do frontend.
8. **Auth › SMTP Settings.** Com D-A2, **não bloqueia o cadastro**, mas é **obrigatório antes de ligar a confirmação
   de e-mail e para a recuperação de senha chegar a alunos reais** (ver §5 e [`smtp.md`](./smtp.md)). Depois de configurar,
   ajuste **Auth › Rate Limits › e-mails/hora**. Com SMTP próprio, o limite começa em 30/h e pode ser alterado
   ([auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp), 2026-10-29).

### 2.2 Vercel (Hobby)

1. **Repositório.** O Hobby **não conecta repositórios de organizações do GitHub**: *"Vercel does not support connecting a
   project on your Hobby team to Git repositories owned by Git organizations"*
   ([limits](https://vercel.com/docs/limits#connecting-a-project-to-a-git-repository), 2026-10-29).
   O repositório tem de ficar na **conta pessoal** do usuário, e ele precisa ser o **Owner**
   ([vercel-for-github](https://vercel.com/docs/git/vercel-for-github), 2026-10-29).
2. **Importar.** Fazer *Add New › Project* e importar o repositório. O framework preset é **Next.js**, e o
   `vercel.json` da raiz já fixa `"framework": "nextjs"`. Os comandos de build e instalação seguem a detecção do pnpm
   pelo lockfile; confira no primeiro deploy.
3. **Região das funções: São Paulo, código `gru1`** (AWS `sa-east-1`, a mesma região do Supabase)
   ([regions](https://vercel.com/docs/regions), 2026-10-29).
   - O padrão de todo projeto novo é `iad1` (Washington). **É preciso mudar.**
   - O Hobby **pode escolher uma única região qualquer**: *"Hobby plans can select any single region"*
     ([vercel.json › regions](https://vercel.com/docs/project-configuration/vercel-json#regions), 2026-10-29).
     A tabela de limites mostra Hobby = *Single region*, Pro = 5 regiões
     ([region](https://vercel.com/docs/functions/configuring-functions/region), 2026-10-29).
   - Configuração: o `vercel.json` traz `"regions": ["gru1"]`, que **sobrescreve** a configuração do painel.
     Por coerência, ajuste também **Settings › Functions › Function Regions** para São Paulo.
   - Arquivos estáticos continuam no CDN global. O Routing Middleware roda em todas as regiões (no Hobby, em menos regiões).
4. **Variáveis de ambiente** (Settings › Environment Variables). Nomes, formatos e quais são públicas estão em
   [`docs/infra/env.md`](./env.md). Regras da plataforma
   ([environment-variables](https://vercel.com/docs/environment-variables), 2026-10-29):
   - cada variável é marcada para **Production**, **Preview** e/ou **Development**;
   - cada uma é do tipo **Config** (legível) ou **Secret** (somente escrita depois de salva);
   - mudanças **só valem para novos deploys**, então é preciso redeployar. Isso vale em dobro para `NEXT_PUBLIC_*`,
     que entram no bundle no build;
   - limite de **64 KB** somando todas as variáveis de um deploy (Node.js).

   | Variável | Production | Preview | Tipo sugerido |
   |---|---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | projeto prod | projeto staging | Config |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | prod | staging | Config |
   | `SUPABASE_SECRET_KEY` | prod | staging | **Secret** |
   | `NEXT_PUBLIC_SITE_URL` | URL de produção | ver nota¹ | Config |
   | `CRON_SECRET` | aleatório, **≥ 32 caracteres** (exigido por `src/lib/env.ts`; a Vercel recomenda ≥ 16) | não precisa² | **Secret** |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | par de prod | par separado | Config / **Secret** / Config |
   | `AI_TUTOR_ENABLED` | `false` | `false` | Config |
   | `ANTHROPIC_API_KEY` | vazio no MVP | vazio | **Secret** |
   | `CSP_MODE` | `enforce` (ou ausente) | `report-only` até o gate da Onda 4, depois `enforce` | Config |

   ¹ No Preview a URL muda a cada deploy. A doc do Supabase sugere cair para `NEXT_PUBLIC_VERCEL_URL` quando
   `NEXT_PUBLIC_SITE_URL` não estiver definida ([redirect-urls](https://supabase.com/docs/guides/auth/redirect-urls)).
   **Decisão atual (`docs/infra/env.md`):** `NEXT_PUBLIC_SITE_URL` é obrigatória em todos os ambientes (a validação
   não faz fallback). No Preview, use a URL **estável do branch** (`https://<projeto>-git-<branch>-<conta>.vercel.app`)
   e cadastre-a nas Redirect URLs do projeto de staging. Fallback para `NEXT_PUBLIC_VERCEL_URL` em previews por PR
   fica para a O5-IN-02, se o fluxo de PR exigir.
   ² A Vercel só dispara cron contra o **deploy de produção** ([cron-jobs](https://vercel.com/docs/cron-jobs), 2026-10-29).
5. **Deployment Protection.** No Hobby estão disponíveis a Vercel Authentication (preview e produção), as Deployment
   Protection Exceptions e os Shareable Links ([hobby](https://vercel.com/docs/plans/hobby), 2026-10-29). Se o Preview
   ficar protegido, o k6 da O5-QA-02 vai precisar de um link compartilhável ou de uma exceção. O mecanismo de
   *bypass para automação* no Hobby **não está confirmado**.

---

## 3. Limites vigentes que afetam o BitEnglish

Todas as fontes foram consultadas em **2026-10-29**.

### 3.1 Supabase Free

| Limite | Valor (Free) | Impacto no BitEnglish | Fonte oficial |
|---|---|---|---|
| Tamanho do banco | **500 MB** por projeto. Ao exceder, há restrição de *Fair Use* (respostas **HTTP 402**), calculada pela média diária do período | O plano dimensiona ≤ ~500 MB com retenção de 90/180 dias; ver §4 | [pricing](https://supabase.com/pricing) · [database-size](https://supabase.com/docs/guides/platform/database-size) |
| Disco | **2 GB fixos**, sem autoescala; **somente leitura ao chegar a 95 %**; disco cheio derruba o Postgres até o upgrade | Teto físico. O de 500 MB acima chega antes | [database-size](https://supabase.com/docs/guides/platform/database-size) |
| Egress | **5 GB** não cacheado + **5 GB** cacheado/mês. Conta banco, Auth, Realtime, Storage e Edge Functions. Excesso: aviso por e-mail, período de carência e depois *Fair Use* | API + Realtime + **dump semanal** somam; ver §4 | [pricing](https://supabase.com/pricing) · [egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress) |
| MAU do Auth | **50.000** | 1.000 alunos = 2 % | [pricing](https://supabase.com/pricing) |
| Projetos gratuitos | **2** por pessoa (Owner/Admin), somando organizações; pausados não contam | prod + staging ocupam as duas vagas | [billing-on-supabase](https://supabase.com/docs/guides/platform/billing-on-supabase) |
| **Pausa por inatividade** | Pausa após **baixa atividade de banco em 7 dias**. Aviso por e-mail **~1 semana antes**. Reativar: Dashboard › projeto › **Resume project**. Dados e configuração voltam. **Janela de 1 ano** para restaurar pela plataforma | Prod com alunos diários e cron diário não deve pausar (a doc diz que "algumas requisições por dia" costumam bastar, **sem garantia**). Staging vai pausar | [free-project-pausing](https://supabase.com/docs/guides/platform/free-project-pausing) |
| **Backups** | **Não incluídos** no Free. Backup diário só existe a partir do Pro (7 dias no Pro). **PITR** só como add-on do Pro ou acima: ~US$ 100/mês para 7 dias, e exige compute Small. A doc recomenda que projetos Free exportem os dados com `supabase db dump` e guardem fora do Supabase | Sem dump próprio, **não há como restaurar**. O5-IN-02 cobre isso | [pricing](https://supabase.com/pricing) · [backups](https://supabase.com/docs/guides/platform/backups) |
| Compute | **Nano**: CPU compartilhada, até **0,5 GB** de RAM. A página avisa que o compute do Free pode mudar | Suficiente para a carga (estimativa; confirmar no smoke O5-QA-02) | [compute-and-disk](https://supabase.com/docs/guides/platform/compute-and-disk) |
| Conexões diretas / pooler | **60** conexões diretas · **200** clientes no pooler (Supavisor). A conexão direta é **só IPv6** (IPv4 é add-on do Pro). O pooler compartilhado é **IPv4** nos modos sessão (5432) e transação (6543) | O app fala com o Supabase por HTTPS (supabase-js/PostgREST) e não usa essas conexões. O backup a partir do GitHub Actions deve usar o **pooler em modo sessão** (IPv4) | [compute-and-disk](https://supabase.com/docs/guides/platform/compute-and-disk) · [connecting-to-postgres](https://supabase.com/docs/guides/database/connecting-to-postgres) |
| Realtime: conexões simultâneas | **200** | Pico de 100 simultâneos = 50 % (com 1 WebSocket por aba) | [realtime/limits](https://supabase.com/docs/guides/realtime/limits) · [pricing](https://supabase.com/pricing) |
| Realtime: mensagens/mês | **2 milhões**. Excesso: aviso, carência e depois *Fair Use* | **Limite mais apertado do Supabase**; ver §4 | [pricing](https://supabase.com/pricing) · [realtime-messages](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages) |
| Realtime: contagem | Postgres Changes: **1 mensagem por cliente que escuta a mudança**. Broadcast: 1 pelo envio + 1 por cliente que recebe | Cada mensagem do chat vale N mensagens, sendo N o número de ouvintes da sala | [realtime-messages](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages) |
| Realtime: mensagens/s | **100** | Se contar a entrega a cada ouvinte (**não confirmado**), 1 mensagem/s na sala geral com 100 ouvintes já esgota | [realtime/limits](https://supabase.com/docs/guides/realtime/limits) |
| Realtime: entradas em canal/s · canais por conexão | **100/s** · **100** | Cada cliente usa poucos canais (geral, turma, DM aberta) | [realtime/limits](https://supabase.com/docs/guides/realtime/limits) |
| Realtime: Presence | **20** mensagens de presence/s; 10 chaves por objeto | Evite Presence na sala geral | [realtime/limits](https://supabase.com/docs/guides/realtime/limits) |
| Realtime: tamanho de mensagem | Broadcast **256 KB**; payload do Postgres Changes **1.024 KB** | Chat ≤ 500 caracteres: cabe com folga | [realtime/limits](https://supabase.com/docs/guides/realtime/limits) |
| Realtime: Postgres Changes | Faz **uma checagem de autorização (RLS) por assinante e por evento**, processa em **thread única**, e compute maior quase não ajuda. Para mais de ~3.000 assinantes da mesma mudança, a doc recomenda Broadcast | Muito acima da nossa escala; Postgres Changes atende | [postgres-changes](https://supabase.com/docs/guides/realtime/postgres-changes) |
| **E-mails do Auth (SMTP embutido)** | **2 mensagens/hora** (pode mudar sem aviso). **Só entrega para endereços da equipe do projeto** (*"Supabase Auth will refuse to deliver messages to addresses that are not part of the project's team"*). **Não é para produção**, sem SLA | Impede a **recuperação de senha** de alunos reais (e a confirmação de e-mail, desligada no MVP por D-A2). Ver §5 | [auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp) · [rate-limits](https://supabase.com/docs/guides/auth/rate-limits) |
| E-mails do Auth (SMTP próprio) | Começa em **30/h** e é configurável | ~3 cadastros/dia em média; pico de lançamento: subir o limite | [auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp) |
| Outros limites do Auth (por IP) | signup/signin/recover: **30 por 5 min** (rajada 30); verify: 30 por 5 min; token: 150 por 5 min; OTP: 60 s por usuário | Atenção a turmas que se cadastram juntas atrás do mesmo NAT (escola/empresa): 30 cadastros por 5 min por IP. Configurável | [rate-limits](https://supabase.com/docs/guides/auth/rate-limits) |
| Logs | Retenção de **1 dia** | Investigação de incidente tem janela curta | [pricing](https://supabase.com/pricing) |
| Proteção contra senha vazada | **Só Pro ou acima** | Indisponível no Free | [password-security](https://supabase.com/docs/guides/auth/password-security) |
| Uso comercial | As páginas consultadas **não** trazem restrição de uso comercial no Free (**não confirmado**: os Termos não foram lidos nesta tarefa) | — | [pricing](https://supabase.com/pricing) |

### 3.2 Vercel Hobby

| Limite | Valor (Hobby) | Impacto no BitEnglish | Fonte oficial |
|---|---|---|---|
| **Uso não comercial** | *"Hobby teams are restricted to non-commercial personal use only."* Comercial = deploy usado para **ganho financeiro de qualquer pessoa envolvida em qualquer parte da produção**, inclusive **funcionário ou consultor pago escrevendo o código**. Exemplos: cobrar visitantes, anunciar venda de produto ou serviço, receber para criar ou hospedar o site, site cujo propósito principal são links de afiliado, **anúncios (ex.: AdSense)**. **Pedir doações não é uso comercial** | O BitEnglish gratuito, sem anúncios e sem cobrança, se enquadra. Qualquer monetização (Premium, anúncio, patrocínio pago, desenvolvimento pago por terceiros) **exige o Pro** | [fair-use-guidelines › commercial usage](https://vercel.com/docs/limits/fair-use-guidelines#commercial-usage) · [hobby](https://vercel.com/docs/plans/hobby) · [pricing](https://vercel.com/pricing) |
| Comportamento ao estourar | *"you will have to wait until 30 days have passed before you can use the feature again"*. Também: *"cannot purchase additional usage"* | Estouro = **recurso parado por até 30 dias**, não fatura. Por isso o gatilho de 80 % | [hobby](https://vercel.com/docs/plans/hobby) · [pricing](https://vercel.com/pricing) |
| Invocações de função | **1.000.000/mês** | Ver §4 (30 % a 60 %) | [hobby](https://vercel.com/docs/plans/hobby) · [functions/usage-and-pricing](https://vercel.com/docs/functions/usage-and-pricing) |
| **Active CPU** | **4 h/mês** (CPU efetiva; espera de I/O não conta) | Ver §4 (**40 % a 85 %**) | [functions/usage-and-pricing](https://vercel.com/docs/functions/usage-and-pricing) |
| Provisioned Memory | **360 GB-h/mês** (memória × tempo de vida da instância, inclusive esperando I/O) | Ver §4 (~12 % a 23 %) | [functions/usage-and-pricing](https://vercel.com/docs/functions/usage-and-pricing) |
| Duração máxima da função | **300 s** (padrão e máximo) | Cron de push para ~300 inscrições cabe se enviar em lotes paralelos | [limits](https://vercel.com/docs/limits) · [hobby](https://vercel.com/docs/plans/hobby) |
| Memória/CPU da função | **2 GB / 1 vCPU** (padrão e máximo) | — | [limits](https://vercel.com/docs/limits) |
| Fast Data Transfer (banda do CDN) | **100 GB/mês** | ~18 % (ver §4) | [hobby](https://vercel.com/docs/plans/hobby) · [fair-use-guidelines](https://vercel.com/docs/limits/fair-use-guidelines) |
| Fast Origin Transfer | **10 GB/mês** | Respostas de função (RSC/HTML/JSON): ~1–3 GB | [hobby](https://vercel.com/docs/plans/hobby) |
| Requisições de borda (CDN Requests) | **1.000.000/mês** | Conta **todo** arquivo servido (JS, CSS, fonte, imagem, Lottie). Ver §4 (~40 % a 65 %) | [hobby](https://vercel.com/docs/plans/hobby) · [pricing](https://vercel.com/pricing) |
| Imagens otimizadas | **5.000** transformações/mês · **300.000** leituras de cache · **100.000** escritas de cache | Twemoji em SVG e pixel art não precisam do otimizador (`unoptimized`). Com isso, ~0 %; sem isso, ~600 palavras × tamanhos | [hobby](https://vercel.com/docs/plans/hobby) |
| **Cron Jobs: quantidade** | **100 por projeto** | 1 usado | [cron-jobs/usage-and-pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing) |
| **Cron: frequência mínima** | **1×/dia**. Expressão mais frequente **falha no deploy** (*"Hobby accounts are limited to daily cron jobs…"*) | 1 envio diário: cabe | [cron-jobs/usage-and-pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing) |
| **Cron: precisão** | **Por hora (±59 min)**: `0 1 * * *` dispara entre 1:00 e 1:59 | Ver §6 | [cron-jobs/usage-and-pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing) · [manage-cron-jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs#cron-jobs-accuracy) |
| Cron: fuso e entrega | **UTC sempre**. GET na URL de **produção**, user agent `vercel-cron/1.0`, header `Authorization: Bearer <CRON_SECRET>`. **Sem nova tentativa** em falha; entrega **best effort**, pode **pular** ou **duplicar** execução; **não segue redirect** (3xx encerra o job) | A rota precisa ser idempotente, e o middleware de auth **não pode redirecionar `/api/cron/*`** | [cron-jobs](https://vercel.com/docs/cron-jobs) · [manage-cron-jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs) |
| Deploys por dia | **100/dia**; 100/h de build; 60 por 5 min | Folgado | [limits](https://vercel.com/docs/limits) |
| Builds simultâneos · tempo de build | **1** · **45 min** · máquina de build com 2 vCPU / 8 GB | Pushes seguidos entram em fila | [limits](https://vercel.com/docs/limits) · [hobby](https://vercel.com/docs/plans/hobby) |
| Região das funções | **Uma única região** (qualquer uma) | `gru1` | [region](https://vercel.com/docs/functions/configuring-functions/region#limits) · [vercel.json](https://vercel.com/docs/project-configuration/vercel-json#regions) |
| Repositório Git | **Sem repositórios de organização do GitHub** | Repositório na conta pessoal | [limits](https://vercel.com/docs/limits#connecting-a-project-to-a-git-repository) |
| Logs de runtime | **1 hora** | Erro de madrugada some antes de alguém ver. Observabilidade própria fica com a O5-IN-02 | [limits](https://vercel.com/docs/limits) · [hobby](https://vercel.com/docs/plans/hobby) |
| Firewall | 3 regras personalizadas de WAF; 10 bloqueios de IP; mitigação de DDoS ligada | Suficiente para o MVP | [hobby](https://vercel.com/docs/plans/hobby) |
| Projetos · domínios por projeto | 200 · 50 | — | [hobby](https://vercel.com/docs/plans/hobby) |

---

## 4. Carga do plano × cotas (estimativa para o **mês 12**)

**Carga** (PLANO §11 e briefing): 1.000 alunos; 300 ativos/dia; pico de 100 simultâneos; ~10 mil requisições/dia
(~300 mil/mês); ~3 mil mensagens de chat/dia (~90 mil/mês); 1 cron/dia; banco ≤ ~500 MB.
**Veredito:** **cabe** < 60 % · **atenção** 60–100 % ou faixa que cruza 80 % · **estoura** > 100 % no cenário central.
As premissas de cada linha ficam explícitas para que o painel de uso real as substitua depois do lançamento.

| Cota | Premissas | Uso estimado | Veredito |
|---|---|---|---|
| **Supabase · Realtime mensagens (2 M)** | 90 mil msg/mês × ouvintes médios por mensagem (Postgres Changes conta 1 por ouvinte). DM/turma ≈ 2–5 ouvintes; sala geral à noite ≈ 15–30 | 5 ouvintes: 0,45 M (**23 %**) · 15: 1,35 M (**68 %**) · 30: 2,7 M (**135 %**) | **Atenção / pode estourar** |
| Supabase · Realtime conexões (200) | 1 WebSocket por aba aberta no pico de 100 alunos; abas duplicadas somam | ~100–130 (**50–65 %**) | Cabe / atenção |
| Supabase · Realtime mensagens/s (100) | Se contar a entrega a cada ouvinte (**não confirmado**): 0,5 msg/s na geral × 100 ouvintes | ~50/s (**50 %**) no pico | Atenção |
| **Supabase · Egress (5 GB)** | API: 300 mil req × ~5 KB ≈ 1,5 GB. Realtime: 0,45–1,35 M × ~1 KB ≈ 0,5–1,4 GB. **Dump semanal** de ~300 MB × 4 ≈ 1,2 GB (contar o dump como egress é **não confirmado**; a doc define egress de banco como "dados enviados ao cliente") | **3,2–4,1 GB (64–82 %)** | **Atenção** |
| **Supabase · Banco (500 MB)** | Mensagens: 3 mil/dia × 180 dias × ~300 B com índice ≈ 160 MB. Eventos de jogo: 300 × 10/dia × 90 dias × ~200 B ≈ 55 MB. `daily_stats`: 365 mil × ~100 B ≈ 37 MB. Auth + esquemas do sistema ≈ 30–50 MB. Conteúdo: desprezível. O modelo final é do lead-dados | **~280–350 MB (56–70 %)** | **Atenção** |
| Supabase · MAU (50 mil) | 1.000 alunos | 2 % | Cabe |
| Supabase · e-mails do Auth | ~1.000 cadastros/ano (~3/dia) + recuperações; pico no dia de lançamento | Embutido: **inviável** (só equipe). SMTP próprio: 30/h ajustável; Resend Free 100/dia | **Compromete a recuperação de senha sem SMTP próprio** (D-A2 elimina o e-mail de cadastro) |
| Vercel · Invocações (1 M) | 300 mil req/mês; o middleware de sessão (`@supabase/ssr`) pode dobrar a conta se o matcher não excluir estáticos (se o middleware conta como invocação: **não confirmado**) | 0,3–0,6 M (**30–60 %**) | Cabe / atenção |
| **Vercel · Active CPU (4 h = 14.400 s)** | 0,3–0,6 M invocações × 20 ms de CPU efetiva média (RSC + validação; I/O não conta). O CPU por requisição é **não confirmado**: medir no Preview | **6.000–12.000 s (42–83 %)** | **Atenção** (principal risco da Vercel) |
| Vercel · Provisioned Memory (360 GB-h) | 2 GB × ~0,25 s de vida por requisição; a concorrência do Fluid reduz | ~42–83 GB-h (**12–23 %**) | Cabe |
| Vercel · CDN Requests (1 M) | 300 ativos/dia × (~30 navegações + ~15–40 arquivos; o service worker e o cache do navegador reduzem) + visitantes da landing | ~0,4–0,65 M (**40–65 %**) | Cabe / atenção |
| Vercel · Fast Data Transfer (100 GB) | ~2 MB por sessão com cache frio, ~0,5 MB com cache quente; 300/dia + landing | ~10–20 GB (**10–20 %**) | Cabe |
| Vercel · Imagens (5 mil transformações) | Twemoji em SVG e pixel art com `unoptimized` | ~0–30 % | Cabe |
| Vercel · Cron (1/dia, 300 s) | 1 job; ~300 envios de push em lotes paralelos | — | Cabe |
| Vercel · Deploys (100/dia) | Fluxo normal de PR | < 10 % | Cabe |

**Como reduzir os itens em "atenção" (sem custo):**
- **Realtime.** Assinar o canal **só com a tela do chat aberta e só da sala aberta**, com filtro por `room_id`.
  Cancelar a assinatura ao sair da tela ou com a aba em segundo plano. Não usar Presence na sala geral. Não ligar
  Realtime em tabelas fora do chat. Esse é o maior fator de controle do item mais apertado (dono: frontend/dados).
- **Active CPU e invocações.** Landing estática (já no plano). Conteúdo da etapa em cache por tag (já no plano).
  Chamadas do jogo e do chat **direto do navegador ao Supabase** (supabase-js), sem passar por Route Handler.
  Matcher do middleware excluindo `_next/static`, imagens, fontes, `manifest`, `sw.js` e `/api/cron/*`.
- **Egress e banco.** Retenções do plano (90 dias para eventos, 180 para mensagens) com rotina de limpeza. No dump
  semanal, avaliar excluir tabelas regeneráveis. A decisão é da O5-IN-02, que também mede o tamanho real do dump.

---

## 5. SMTP: o problema e a alternativa gratuita

**Fato (fonte oficial).** O SMTP embutido do Supabase recusa destinatários fora da equipe do projeto (o erro é
*"Email address not authorized"*), envia **2 e-mails/hora** e *"is not meant for production use"*
([auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp), 2026-10-29). Com ele, nenhum aluno confirma o cadastro
nem recupera a senha. **Pela decisão D-A2 o MVP lança sem SMTP próprio e com a confirmação de e-mail desligada**; a
recuperação de senha por e-mail continua dependendo de SMTP próprio. Passo a passo para ligar (Gmail ou Resend), riscos de
manter a confirmação desligada e roteiro de reversão: [`smtp.md`](./smtp.md).

**Alternativa com plano gratuito.** O Supabase lista, sem endossar: Resend, AWS SES, Postmark, Twilio SendGrid, ZeptoMail e Brevo.

| Opção | Limite gratuito | Requisito | Fonte (2026-10-29) | Situação |
|---|---|---|---|---|
| **Resend** (recomendado) | **3.000 e-mails/mês, 100/dia** | **Domínio próprio verificado** (*"You must add and verify at least one domain"*; não aceita domínio público como gmail.com). SMTP `smtp.resend.com`, portas 465/587 (e outras), usuário `resend`, senha = chave de API | [pricing](https://resend.com/pricing) · [domains](https://resend.com/docs/dashboard/domains/introduction) · [smtp](https://resend.com/docs/send-with-smtp) | Confirmado |
| Brevo | 300 e-mails/dia (segundo páginas e busca da própria Brevo) | Se aceita remetente único sem domínio: **não confirmado** | [free-smtp-server](https://www.brevo.com/free-smtp-server/) (a página não renderizou o conteúdo na consulta) | **Não confirmado** |

**Consequência para o custo R$ 0.** O caminho confirmado (Resend Free) exige **domínio próprio**. Registrar um domínio
tem custo anual. O preço do `.com.br` **não foi confirmado** (a página do registro.br não renderizou). Isso se junta à
decisão de domínio já aberta para a Onda 5 (PLANO §19). Opções para o usuário decidir na Onda 5:
1. **Comprar um domínio** (custo anual pequeno, fora do "R$ 0/mês" de infraestrutura) e usar Resend Free. É a recomendação:
   e-mail autenticado (SPF/DKIM) e entrega confiável.
2. **Brevo com remetente único**, se a Brevo permitir sem domínio (não confirmado). Remetente `@gmail.com` enviado por
   terceiros tende a cair em spam por DMARC (risco não quantificado).
3. **Desligar "Confirm email"** para eliminar o e-mail de cadastro. Isso **não resolve a recuperação de senha** e
   enfraquece a verificação de posse do e-mail. Era a opção "não recomendada"; **o techlead a adotou para o MVP em
   D-A2** (reversível por configuração, custo zero) até haver SMTP próprio. Detalhes e mitigações em [`smtp.md`](./smtp.md).

---

## 6. Cron do lembrete (para a Onda 3; **não** entra no `vercel.json` agora)

- **Fuso.** O Brasil não tem horário de verão desde o **Decreto nº 9.772/2019**, art. 1º: "Fica encerrada a hora de verão
  no território nacional" ([planalto.gov.br](https://planalto.gov.br/ccivil_03/_ato2019-2022/2019/decreto/d9772.htm),
  2026-10-29; a página não aponta revogação). Brasília = **UTC−3 o ano todo**.
  Se o governo reinstituir o horário de verão, o horário do cron precisa ser revisto.
- **Horário sugerido.** 19:00 de Brasília = **22:00 UTC**, expressão **`0 22 * * *`**. Com a precisão do Hobby
  (±59 min), o disparo acontece **entre 19:00 e 19:59 de Brasília** (18:00–18:59 em Manaus, UTC−4).
- **Requisitos da rota `/api/cron/streak-reminder`:**
  - comparar `Authorization` com `Bearer ${CRON_SECRET}` e responder 401 se diferente;
  - **idempotência**: registrar a data do último lembrete enviado por aluno (dia de Brasília), para que uma execução
    duplicada não envie de novo e uma execução perdida não deixe o sistema em estado inconsistente;
  - processar em lotes paralelos e terminar bem antes de 300 s;
  - **não pode receber redirect do middleware**: 3xx encerra o job sem log útil;
  - só é chamada no deploy de **produção**.
- **Trecho para a Onda 3** (referência; quem aplica é a O3):
  ```json
  "crons": [{ "path": "/api/cron/streak-reminder", "schedule": "0 22 * * *" }]
  ```
- O cron diário também conta como atividade de banco no projeto de produção (§3.1, pausa).

---

## 7. Gatilhos de upgrade e custo da faixa seguinte

**Gatilhos (ADR-002):** (a) **qualquer monetização** (obrigatório pela política da Vercel), ou (b) **≥ 80 % de qualquer
cota** no painel de uso da Vercel ou do Supabase. Na Vercel isso vale em dobro, porque estourar = recurso parado por até 30 dias.

| Plano | Preço (fonte oficial, 2026-10-29) | O que resolve para o BitEnglish |
|---|---|---|
| **Vercel Pro** | **US$ 20/mês** por assento de desenvolvedor (Viewer gratuito), com **US$ 20 de crédito de uso** incluído. Excedente sob demanda (ex.: invocações a US$ 0,60/milhão; em `gru1`, Active CPU a US$ 0,221/h e memória a US$ 0,0183/GB-h) — [pricing](https://vercel.com/pricing) · [hobby](https://vercel.com/docs/plans/hobby) · [functions/usage-and-pricing](https://vercel.com/docs/functions/usage-and-pricing) · [fair-use-guidelines](https://vercel.com/docs/limits/fair-use-guidelines) | **Uso comercial permitido**; excedente cobrado em vez de pausa de 30 dias; cron com precisão de minuto e até 1×/min; até 5 regiões; função até 800 s; logs de 1 dia; repositório de organização (via Team); 6.000 deploys/dia |
| **Supabase Pro** | **A partir de US$ 25/mês**, com **US$ 10/mês de crédito de compute** (cobre 1 instância Micro, ~US$ 10/mês) — [pricing](https://supabase.com/pricing) · [compute-and-disk](https://supabase.com/docs/guides/platform/compute-and-disk) | **Sem pausa por inatividade**; **backup diário com 7 dias de retenção**; disco de 8 GB com autoescala; 250 GB de egress; 100 mil MAU; Realtime 500 conexões e 5 M mensagens; logs de 7 dias; proteção contra senha vazada; suporte por e-mail; IPv4 add-on disponível. **PITR não está incluído** (~US$ 100/mês para 7 dias, exige compute Small) |
| **Total da faixa seguinte** | **~US$ 45/mês** (1 assento Vercel + 1 projeto Supabase Pro), sem impostos. A conversão para R$ depende do câmbio do dia (não fixada aqui) | Coincide com a ordem de grandeza do PLANO §11 |

---

## 8. Riscos e mitigação (sem depender de serviço pago)

| Risco | Prob. | Impacto | Mitigação gratuita | Dono |
|---|---|---|---|---|
| SMTP embutido não entrega para alunos | **Certa** | Média: recuperação de senha por e-mail não chega a alunos reais (D-A2 já tirou o e-mail de cadastro do caminho) | MVP: confirmação desligada (D-A2) e recuperação assistida pelo dono ([`smtp.md`](./smtp.md) §5). Depois: SMTP próprio (Gmail com senha de app ou Resend + domínio) e confirmação ligada novamente | usuário + lead-infra |
| Estouro de cota na Vercel → recurso parado por até 30 dias | Baixa–média | Alto | Matcher do middleware enxuto; landing estática; chamadas diretas ao Supabase; conferência **semanal** do painel *Usage*; gatilho de 80 % → Pro | lead-infra / frontend |
| Realtime estoura 2 M mensagens | Média | Médio (carência, depois 402) | Assinatura só na sala aberta e só com a tela ativa; sem Presence na sala geral; medir ouvintes médios no smoke | frontend / dados |
| Projeto pausado por inatividade | Baixa (prod) · Alta (staging) | Médio | Prod: uso diário + cron diário (atividade real, **sem ping artificial**). Staging: retomar no painel antes de usar. O e-mail de aviso chega ~1 semana antes | usuário |
| Sem backup gerenciado | Certa | Alto | Dump lógico semanal (`supabase db dump`, recomendado pela própria doc) fora do Supabase, via **pooler em modo sessão (IPv4)**, com restauração testada 1× (O5-IN-02). Considerar o egress do dump | lead-infra |
| Banco passa de 500 MB → Fair Use 402 | Baixa–média | Alto | Retenções de 90/180 dias com limpeza agendada; `daily_stats` para o ranking; monitorar o tamanho no painel | lead-dados |
| Cron impreciso, duplicado ou perdido | Média | Baixo | Horário com folga (19h–19h59); rota idempotente; sem retry esperado; aceitar a perda eventual de um lembrete | frontend (O3) |
| Uso comercial no Hobby | Baixa hoje | Alto (violação da política) | Sem anúncios, cobrança ou afiliados; doações são permitidas. Qualquer monetização dispara o upgrade **antes** de ir ao ar | usuário |
| Repositório em organização do GitHub | Média | Bloqueia o deploy | Manter o repositório na conta pessoal | usuário |
| Limite de Auth de 30 cadastros por 5 min por IP (turma atrás do mesmo NAT) | Baixa | Médio | Ajustar em Auth › Rate Limits no dia de cadastro em massa | usuário / lead-infra |
| Logs curtos (1 h na Vercel, 1 dia no Supabase) | Certa | Médio | Erros relevantes também gravados no próprio banco (tabela de auditoria/erros), decisão da O5-IN-02 | lead-infra |

---

## 9. Pendências para a Onda 5 (o usuário cria e fornece; o time não manipula credenciais)

1. **GitHub:** repositório na **conta pessoal**, com o usuário como Owner.
2. **Supabase:** conta + organização Free; projetos `bitenglish-prod` e `bitenglish-staging` em **`sa-east-1`**;
   senha do banco no gerenciador de senhas.
3. **Supabase Auth (em cada projeto):** Confirm email **desligado** (D-A2; ligar quando houver SMTP próprio); senha
   mínima 8; Site URL; Redirect URLs (§2.1, item 7); templates de e-mail PKCE (texto do frontend).
4. **Domínio e SMTP (pode ficar para depois do lançamento, por D-A2):** decidir o domínio (PLANO §19) ou usar Gmail com
   senha de app. Criar a conta no provedor de SMTP. Publicar SPF/DKIM no DNS (Resend). Preencher Auth › SMTP Settings.
   Ajustar Auth › Rate Limits. Passo a passo em [`smtp.md`](./smtp.md).
5. **Vercel:** conta Hobby; importar o repositório; conferir **Function Region = São Paulo (`gru1`)**; cadastrar as
   variáveis por ambiente conforme `docs/infra/env.md` (§2.2, item 4); decidir a Deployment Protection do Preview para a O5-QA-02.
6. **Segredos gerados pelo usuário:** `CRON_SECRET` (aleatório, 32+ caracteres); pares VAPID de prod e de staging
   (o comando de geração é entregue na O3/O5); `VAPID_SUBJECT` (`mailto:` de contato).
7. **Backup (O5-IN-02):** connection string do **pooler em modo sessão** e senha como segredo do GitHub Actions.
   Destino do dump fora do Supabase.
8. **Promoção do admin** por script (O5-IN-02), depois do primeiro cadastro do usuário.
9. **Rotina:** olhar o painel de uso da Vercel e do Supabase 1×/semana; ≥ 80 % de qualquer cota ou monetização → upgrade (§7).

---

## 10. Fontes consultadas (todas em 2026-10-29)

**Vercel:** [plans/hobby](https://vercel.com/docs/plans/hobby) ·
[limits](https://vercel.com/docs/limits) ·
[fair-use-guidelines](https://vercel.com/docs/limits/fair-use-guidelines) ·
[pricing](https://vercel.com/pricing) ·
[functions/usage-and-pricing](https://vercel.com/docs/functions/usage-and-pricing) ·
[functions/configuring-functions/region](https://vercel.com/docs/functions/configuring-functions/region) ·
[regions](https://vercel.com/docs/regions) ·
[project-configuration/vercel-json](https://vercel.com/docs/project-configuration/vercel-json) ·
[cron-jobs](https://vercel.com/docs/cron-jobs) ·
[cron-jobs/usage-and-pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing) ·
[cron-jobs/manage-cron-jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs) ·
[environment-variables](https://vercel.com/docs/environment-variables) ·
[git/vercel-for-github](https://vercel.com/docs/git/vercel-for-github) ·
schema do `vercel.json`: <https://openapi.vercel.sh/vercel.json>.

**Supabase:** [pricing](https://supabase.com/pricing) ·
[billing-on-supabase](https://supabase.com/docs/guides/platform/billing-on-supabase) ·
[billing-faq](https://supabase.com/docs/guides/platform/billing-faq) ·
[free-project-pausing](https://supabase.com/docs/guides/platform/free-project-pausing) ·
[backups](https://supabase.com/docs/guides/platform/backups) ·
[database-size](https://supabase.com/docs/guides/platform/database-size) ·
[egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress) ·
[realtime-messages](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages) ·
[realtime/limits](https://supabase.com/docs/guides/realtime/limits) ·
[realtime/postgres-changes](https://supabase.com/docs/guides/realtime/postgres-changes) ·
[auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp) ·
[auth/rate-limits](https://supabase.com/docs/guides/auth/rate-limits) ·
[auth/passwords](https://supabase.com/docs/guides/auth/passwords) ·
[auth/password-security](https://supabase.com/docs/guides/auth/password-security) ·
[auth/redirect-urls](https://supabase.com/docs/guides/auth/redirect-urls) ·
[api/api-keys](https://supabase.com/docs/guides/api/api-keys) ·
[platform/regions](https://supabase.com/docs/guides/platform/regions) ·
[compute-and-disk](https://supabase.com/docs/guides/platform/compute-and-disk) ·
[connecting-to-postgres](https://supabase.com/docs/guides/database/connecting-to-postgres).

**SMTP (sites dos provedores):** [resend.com/pricing](https://resend.com/pricing) ·
[resend domains](https://resend.com/docs/dashboard/domains/introduction) ·
[resend smtp](https://resend.com/docs/send-with-smtp) ·
[brevo free-smtp-server](https://www.brevo.com/free-smtp-server/) (não renderizou: valores não confirmados).

**Fuso:** [Decreto nº 9.772/2019 (planalto.gov.br)](https://planalto.gov.br/ccivil_03/_ato2019-2022/2019/decreto/d9772.htm).
