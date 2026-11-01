# Decisões tomadas pelo techlead em nome do usuário

Contexto: em 2026-11-01 o usuário pediu para desenvolver o projeto até o fim de forma autônoma, com o techlead decidindo
o que estivesse pendente e deixando para relatar no final o que exigisse a ação dele. Cada decisão abaixo pode ser revista.

| # | Tema | Decisão | Motivo | Reversível? |
|---|---|---|---|---|
| D-A1 | Modo de execução | Ondas 1–3 em modo **enxuto**: foco em app funcionando, testes unitários e pgTAP do essencial; rigor total concentrado na Onda 4 | Pedido de simplicidade e de terminar o projeto | Sim |
| D-A2 | E-mail de cadastro (SMTP) | **Confirmação de e-mail desligada no MVP**; recuperação de senha pelo e-mail embutido do Supabase até haver SMTP próprio. `docs/infra/smtp.md` explica como ligar Gmail/Resend depois | O SMTP embutido só envia 2 e-mails/h e só para a equipe; SMTP próprio exige conta/domínio do usuário | Sim, por config |
| D-A3 | MFA do admin | **Obrigatório** (TOTP, `aal2` em `is_admin()`); o admin cadastra o app autenticador no primeiro acesso à área Admin | Área admin controla todos os dados e a moderação; custo zero | Sim |
| D-A4 | CAPTCHA (Turnstile) | **Não no MVP**: código preparado e desligado por env; proteção pelos limites nativos do Supabase Auth | Exige conta Cloudflare do usuário | Sim |
| D-A5 | Suspensão x banimento | Suspensão bloqueia **só o chat**; banimento bloqueia o acesso ao app | Punição proporcional; o estudo não é prejudicado por moderação leve | Sim |
| D-A6 | Contagem de erros | `wrong` pode contar vidas perdidas (aceita a proposta do lead-dados) | Coerente com o jogo; validação mantém teto de XP | Sim |
| D-A7 | Retenção do audit_log | 24 meses | Proporcional a trilha administrativa | Sim |
| D-A8 | Senha mínima | 8 caracteres (Supabase Auth), sem checagem de senha vazada (só no plano pago) | Plano original; custo zero | Sim |
| D-A9 | Cadastro 18+ | Mantidos aceite dos Termos + declaração "tenho 18 anos ou mais" | Público adulto; reduz risco de ECA Digital | Sim |
| D-A10 | Commits | **Commits locais** ao fim de cada onda, autorizados pelo usuário ("aceite você mesmo"). **Sem push, sem deploy, sem criação de contas** (exigem contas do usuário) | Autorização explícita para seguir sozinho; contas/credenciais são do usuário | — |
| D-A11 | Repositório GitHub | Privado (quando o usuário criar) | Dados de seed e docs de segurança | Sim |
| D-A12 | Questões jurídicas (Marco Civil art. 15, ECA Digital, transferência internacional) | Não bloqueiam o MVP gratuito; registradas para o usuário avaliar com advogado antes de monetizar | Fora da competência técnica | — |
| D-A13 | Nomes canônicos | Códigos no banco em `snake_case` (`word_search`, `match_pairs`…; exceção mantida: o jogo de palavra embaralhada é `scramble` no banco e `word-scramble` nos assets — tabela em `docs/design/ux/jogos/README.md`); arquivos de asset em `kebab-case`; emblemas `emblem_symbol` ∈ {crown, flame, lightning, mountain, planet, rocket, stars, wave} × `emblem_color` ∈ {full, gray, navy} (iguais aos assets) | Uma fonte de verdade entre design e dados | Sim |
| D-A14 | Níveis de agentes | Leads e trabalho de produto no modelo padrão (mais capaz); verificações, correções pequenas e smoke em modelos mais leves | Pedido do usuário: "multi agentes com diferentes níveis" | — |
