# SMTP próprio no Supabase — como ligar depois do MVP

| Versão | Data | Autor | Tarefa |
|---|---|---|---|
| 1.0 | 2026-11-01 | lead-infra | O0-IN-02 |

> **Escopo.** Registra a decisão **D-A2** (confirmação de e-mail desligada no MVP), o que isso significa na prática e o
> passo a passo para o dono ligar um SMTP próprio depois (Gmail com senha de app **ou** Resend com domínio) e voltar a
> exigir a confirmação. O time **não cria contas nem manipula credenciais** (PLANO §18, D-A10): tudo que está na seção 4
> é feito pelo usuário, no painel do Supabase.
>
> Complementa [`vercel-supabase.md`](./vercel-supabase.md) §5 (comparação de provedores e limites do plano gratuito).
> Fontes consultadas em 2026-11-01 (seção 8). Onde a página oficial não traz o valor, aparece **"não confirmado"**.

---

## 1. Decisão D-A2 e o que muda

**D-A2** (`docs/techlead/decisoes-autonomas.md`): *confirmação de e-mail desligada no MVP; recuperação de senha pelo
e-mail embutido do Supabase até haver SMTP próprio; este documento explica como ligar Gmail/Resend depois.*

**Por quê.** O SMTP embutido do Supabase só entrega a endereços de **membros da equipe do projeto** (os demais recebem
*"Email address not authorized"*), envia **2 e-mails por hora** e *"não é para produção"*, sem SLA
([auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp)). SMTP próprio exige uma conta do usuário (e, no Resend,
um domínio pago). Como o time não cria contas, o MVP gratuito lança sem ele.

| Fluxo | Com D-A2, sem SMTP próprio | Depois do SMTP próprio |
|---|---|---|
| Cadastro (e-mail + senha) | Funciona. A conta já nasce utilizável, sem e-mail de confirmação | Passa a exigir o clique no link (se a confirmação for religada, seção 5) |
| Login | Funciona | Igual |
| **Recuperação de senha** | **Só chega a quem é membro da equipe do projeto Supabase** (o dono). **Para alunos reais não chega** (seção 6) | Funciona para todos, até o limite de e-mails/h |
| Troca de e-mail | Não oferecida no MVP (RF-13 não a lista) | — |
| Limite de e-mails do Auth | 2/h (embutido) | Começa em 30/h e é configurável |

**Ambiente local não é afetado.** O Supabase local entrega todos os e-mails no **Mailpit**, em
`http://127.0.0.1:55324`, sem SMTP externo.

> **Onde a decisão vive.** Local: `supabase/config.toml` › `[auth.email] enable_confirmations = false` (lead-dados, já
> alinhado a D-A2). Nuvem: a opção fica no painel de cada projeto (seção 3), não em arquivo. O threat model (SR-IN-02,
> SR-IN-04, T-AUT-01) exige confirmação ligada e SMTP próprio: o gate de segurança (O4-SE-02) deve registrar D-A2 como
> **risco aceito** até a seção 5 ser executada.

## 2. Riscos de manter a confirmação desligada (e mitigações do MVP)

| Risco | Efeito | Mitigação já prevista | O que fazer a mais |
|---|---|---|---|
| Cadastro com e-mail de **outra pessoa** | O e-mail da conta não prova posse. Alguém pode registrar `vitima@exemplo.com` antes da vítima ("pré-sequestro"); a vítima não consegue se cadastrar | Cadastro 18+ com aceite dos Termos (D-A9); limites nativos do Auth por IP (30 cadastros/entradas por 5 min) | Responder pedidos de "e-mail já cadastrado" pelo admin (pessoas › excluir/mover). Ligar a confirmação assim que houver SMTP (seção 5) |
| **Bots** criando contas para spam no chat | Assédio e golpe, ranking poluído | Rate limit do chat e de DM por conta, filtro, denúncia e banimento (RF-12, RF-18); CAPTCHA preparado e **desligado** por env (D-A4) | Monitorar a tela de Pessoas por cadastros em rajada; ligar o Turnstile (D-A4) se houver abuso |
| E-mail não verificado usado para algo confiável | Notificação ou recuperação enviada a quem não é o dono | O app não envia e-mail por conta própria (só o Auth) | **Não usar o e-mail da conta para nada que dependa de confiança** (cobrança, avisos de moderação) enquanto a confirmação estiver desligada |
| Admin | Tomada da conta de admin | MFA TOTP obrigatório no admin (D-A3), senha forte, auditoria | — |

## 3. Desligar "Confirm email" no projeto na nuvem (estado do MVP)

No painel de cada projeto (`bitenglish-prod` e `bitenglish-staging`): **Authentication › Providers › Email › Confirm
email = desligado**. Em projetos hospedados ele vem ligado por padrão
([passwords](https://supabase.com/docs/guides/auth/passwords)). Mantenha senha mínima 8 (D-A8). O nome exato dos menus
muda com as versões do painel; a doc do Supabase não traz o caminho clique a clique, então procure a opção pelo nome.

## 4. Ligar o SMTP próprio

Escolha **um** provedor. Em ambos, as credenciais ficam **só no painel do Supabase** (Authentication › SMTP): nunca em
`.env`, na Vercel, no repositório ou em GitHub Secrets (SR-IN-60).

### 4.1 Comparação

| | **Gmail com senha de app** | **Resend com domínio** |
|---|---|---|
| Custo | R$ 0 | R$ 0 no plano gratuito, **mas exige domínio próprio** (custo anual do domínio) |
| Pré-requisito | Conta Google com **verificação em duas etapas** ligada | Domínio verificado no Resend com registros DNS (SPF/DKIM) |
| Limite diário | Conta Workspace: **2.000 mensagens/dia** (doc do Google). Conta pessoal: **não confirmado** nas páginas consultadas | Free: **3.000 e-mails/mês e 100/dia** (confirmado em 2026-10-29, ver `vercel-supabase.md` §5) |
| Remetente (`From`) | O próprio endereço Gmail da conta (ou um alias verificado em "Enviar e-mail como"; alias inválido gera *bounce*) | Qualquer endereço do domínio verificado, ex.: `nao-responder@seudominio.com.br` |
| Entrega | Boa quando o `From` é o da própria conta (o Gmail assina o e-mail). Sem controle de reputação do domínio | Melhor e controlável: SPF/DKIM do seu domínio, painel de entregas |
| Riscos | Usa uma caixa de e-mail real; envio automatizado pode levar o Google a restringir a conta. A senha de app é revogada se a **senha da conta Google mudar** (a recuperação de senha deixaria de funcionar sem aviso) | Depende de manter o domínio e o DNS |
| Quando usar | Ponte rápida para o lançamento, sem domínio | Quando houver domínio (PLANO §19, decisão da Onda 5); é a recomendação de longo prazo |

**Recomendação.** Para destravar a recuperação de senha agora: **conta Gmail dedicada ao BitEnglish** (não a pessoal do
dono), com verificação em duas etapas. Migrar para Resend quando o domínio existir.

### 4.2 Gmail com senha de app

1. Crie (ou escolha) a conta Gmail dedicada e ligue a **verificação em duas etapas**. Senha de app **não está disponível**
   se a verificação em duas etapas usa só chaves de segurança, se a conta é de trabalho/escola ou se o **Programa de Proteção
   Avançada** está ativo ([Google](https://support.google.com/accounts/answer/185833)).
2. Abra `https://myaccount.google.com/apppasswords`, crie uma senha de app (nome sugerido: `bitenglish-supabase`) e
   copie o código de **16 dígitos**. Ele aparece uma vez. O Google lembra que senhas de app *"não são recomendadas"*
   quando o app suporta "Entrar com o Google"; aqui o Supabase só fala SMTP, então é o caminho disponível.
3. No Supabase (cada projeto): **Authentication › SMTP Settings › Enable custom SMTP** e preencha:

   | Campo | Valor |
   |---|---|
   | Host | `smtp.gmail.com` |
   | Porta | `465` (SSL) ou `587` (TLS/STARTTLS) |
   | Usuário | o endereço Gmail completo |
   | Senha | a senha de app de 16 dígitos (sem espaços) |
   | E-mail do remetente | o mesmo endereço Gmail |
   | Nome do remetente | `BitEnglish` |

4. Continue na seção 4.4.

### 4.3 Resend com domínio

1. Crie a conta em resend.com e **adicione e verifique um domínio** (*Domains*). O Resend mostra os registros DNS
   (SPF e DKIM) para publicar no provedor do domínio. Aguarde o status **Verified**. O Resend **não aceita** domínio público
   como `gmail.com` ([domains](https://resend.com/docs/dashboard/domains/introduction)).
2. Crie uma **chave de API** (*API Keys*). Prefira a de escopo mínimo de envio, se o painel oferecer.
3. No Supabase (cada projeto): **Authentication › SMTP Settings › Enable custom SMTP**:

   | Campo | Valor |
   |---|---|
   | Host | `smtp.resend.com` |
   | Porta | `465` ou `2465` (SSL/TLS implícito) · `587`, `2587` ou `25` (STARTTLS) |
   | Usuário | `resend` |
   | Senha | a chave de API do Resend |
   | E-mail do remetente | endereço do domínio verificado, ex.: `nao-responder@seudominio.com.br` |
   | Nome do remetente | `BitEnglish` |

   (host, portas, usuário e senha conforme [Resend SMTP](https://resend.com/docs/send-with-smtp))
4. Confirme o DNS: `nslookup -type=TXT seudominio.com.br` deve listar o SPF do Resend, e o status do domínio no Resend
   deve continuar *Verified* (SR-IN-04).
5. Continue na seção 4.4.

### 4.4 Depois de salvar (qualquer provedor)

1. **Authentication › Rate Limits:** ajuste "e-mails por hora". Com SMTP próprio o limite começa em **30/h** e é
   configurável ([auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp)). Respeite o teto do provedor (100/dia no
   Resend Free). Mantenha o intervalo mínimo de 60 s entre e-mails por usuário (SR-IN-02).
2. **Teste de ponta a ponta com um endereço externo** (que **não** seja da equipe do Supabase): peça a recuperação de senha
   no app (staging primeiro). Confira que o e-mail chega, que não cai em spam, que o link volta para o domínio certo
   (**Site URL** e **Redirect URLs** exatas, `vercel-supabase.md` §2.1 item 7) e que a redefinição funciona.
3. Os modelos de e-mail do fluxo PKCE (`/auth/confirm?token_hash=...`) são texto do frontend (`vercel-supabase.md` §2.1 item 7).
4. Anote no runbook (O5-IN-02): provedor, data, quem tem acesso e como **rotacionar** a credencial. Gmail: gerar nova
   senha de app, atualizar no Supabase e revogar a antiga. Resend: criar nova chave, atualizar e apagar a antiga.
   Mudou a senha da conta Google? Todas as senhas de app foram revogadas: gere outra.

> Alternativa à interface: o Supabase aceita a configuração pela Management API (`PATCH /v1/projects/{ref}/config/auth`
> com `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass`, `smtp_admin_email`, `smtp_sender_name`). Isso exige um token de
> acesso pessoal; o MVP não mantém token de plataforma (SR-IN-60). Prefira o painel.

## 5. Voltar a exigir a confirmação de e-mail (roteiro de reversão de D-A2)

Só execute com o SMTP da seção 4 **já testado** em staging. Ordem:

1. **Frontend pronto.** O app precisa tratar o cadastro "pendente de confirmação" (sem sessão até o clique): tela "Confira
   seu e-mail", reenvio, e a rota `/auth/confirm` do fluxo PKCE (RF-02). Se o MVP foi construído assumindo conta já
   logada após o cadastro, isso é trabalho do lead-frontend e deve ser feito **antes** de ligar a opção.
2. **Staging:** Authentication › Providers › Email › **Confirm email = ligado**. Rode o E2E de cadastro e recuperação.
3. **Produção:** o mesmo. Confira também `secure_password_change` ligado, dupla confirmação na troca de e-mail e senha
   mínima 8 (SR-IN-02).
4. **Local:** `supabase/config.toml` › `[auth.email] enable_confirmations = true` (lead-dados) para o ambiente local acompanhar.
5. **Contas criadas enquanto a confirmação estava desligada.** O e-mail delas nunca foi verificado. Ao religar a opção,
   ela vale para os **novos** cadastros; **não presuma** que as contas antigas serão reverificadas. Veja a coluna de
   confirmação em Authentication › Users e decida: aceitar o risco (conta já em uso) ou pedir uma nova verificação.
6. Atualize `docs/infra/runbook.md`, este documento (versão e data) e marque D-A2 como encerrada em
   `docs/techlead/decisoes-autonomas.md` (o techlead faz).

## 6. Recuperação de senha enquanto não há SMTP próprio

O formulário "Esqueci a senha" chama o Auth, que tenta enviar pelo SMTP embutido. Para quem não é da equipe do projeto o
Auth recusa com *"Email address not authorized"*: **o aluno não recebe nada**. Providências:

- **Frontend/design (recomendação ao techlead).** Não esconder a falha: mostrar uma mensagem honesta e sem enumeração de
  contas, como "A recuperação de senha por e-mail ainda não está disponível. Fale com o administrador." Quando o SMTP
  estiver ligado, trocar o texto. Isso evita o aluno esperar um e-mail que nunca vem.
- **Recuperação assistida pelo dono.** O dono pode definir uma senha nova para a conta pela Admin API do Supabase
  (`supabase.auth.admin.updateUserById(id, { password })`), com a secret key **em um script local**, nunca em código do
  app nem em chat. Combinar a senha provisória por um canal que o dono já usa com o aluno (por exemplo, a turma) e pedir
  que o aluno a troque no primeiro acesso. Valide a identidade antes (o e-mail da conta não está confirmado).
- **Último recurso.** Criar uma nova conta (perde o progresso). O admin pode excluir a conta antiga (RF-15).

## 7. Checklist do dono (resumo)

- [ ] (MVP) Confirm email **desligado** em prod e staging.
- [ ] (Depois) Provedor escolhido; conta Gmail dedicada com verificação em duas etapas **ou** domínio verificado no Resend.
- [ ] SMTP preenchido no Supabase (staging e prod); limite de e-mails/h ajustado.
- [ ] Teste com endereço externo: recuperação de senha entregue, sem spam, link correto.
- [ ] Frontend com tela de confirmação pronta → Confirm email **ligado** (seção 5).
- [ ] Runbook com provedor, rotação e responsável.

## 8. Fontes (consultadas em 2026-11-01, salvo indicação)

- Supabase, SMTP personalizado e limites do SMTP embutido: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase, confirmação de e-mail e senhas: https://supabase.com/docs/guides/auth/passwords
- Resend, envio por SMTP: https://resend.com/docs/send-with-smtp · domínios: https://resend.com/docs/dashboard/domains/introduction
  · preços e limite gratuito (3.000/mês, 100/dia; consultados em 2026-10-29): https://resend.com/pricing
- Google, senhas de app: https://support.google.com/accounts/answer/185833
- Google Workspace, SMTP do Gmail (`smtp.gmail.com`, 465 SSL / 587 TLS, senha de app, 2.000 mensagens/dia):
  https://knowledge.workspace.google.com/admin/gmail/send-email-from-a-printer-scanner-or-app
- Google, "Enviar e-mail como" (alias inválido gera *bounce*): https://support.google.com/mail/answer/22370
- Limite diário de uma conta Gmail **pessoal** no `smtp.gmail.com`: **não confirmado** (nenhuma das páginas consultadas o traz).
