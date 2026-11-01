# ADR-004 — Autenticação: Supabase Auth (e-mail + senha) e papéis no perfil

- Status: Proposto · Data: 2026-10-29 · Decisor: usuário (método) / techlead (implementação)

## Contexto
O usuário escolheu login por e-mail e senha. O admin é o próprio dono, entrando pela mesma tela de login; o papel admin libera a área Admin.

## Decisão
Supabase Auth com e-mail + senha, confirmação de e-mail e recuperação de senha; sessão em cookies via `@supabase/ssr`
e middleware do Next.js. Papel em `profiles.role` (`student` | `admin`), alterável só por admin ou por script;
função `is_admin()` (SECURITY DEFINER) usada nas policies e conferida no servidor antes de qualquer rota `/admin`.
MFA TOTP para admin como Should.

## Consequências
- (+) Sem senha guardada pelo app; limitação de tentativas nativa.
- (−) E-mails transacionais do plano gratuito têm limite de envio; configurar SMTP próprio se o volume crescer (registrado no runbook).

## Alternativas consideradas
- Auth.js com banco próprio: mais código e sem integração com RLS.
