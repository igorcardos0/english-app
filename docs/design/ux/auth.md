# Autenticação (RF-02, ADR-004)

Supabase Auth, e-mail + senha, confirmação de e-mail, recuperação de senha, senha mínima de 8 caracteres, limitação nativa de tentativas.
Grupo `(auth)`, modo foco (sem BottomNav). **Regra transversal: nenhuma mensagem revela se um e-mail está cadastrado.**

## Layout comum das telas de auth

```
┌──────────────────────────────────────┐
│            [logo-horizontal]         │ centralizado, link para "/"; escuro: logo-horizontal-on-dark
├──────────────────────────────────────┤
│ H1 typography.h1                     │ coluna size.container-app (mobile: largura total
│ texto de apoio body fg.muted         │ com space.gutter); ≥ md: Card central size.dialog
│                                      │ com card.padding e card.shadow
│ [TextField / PasswordField]          │ space.stack-md entre campos
│ [InlineAlert de erro geral]          │ aparece acima do botão quando houver
│ [ Botão primário full ]              │ button.primary, button.height
│ link secundário                      │ fg.link, área de toque ≥ size.touch-target
└──────────────────────────────────────┘
```
Desktop (≥ `lg`): mesmo Card central, com o Bit `three-quarter` (`size.art-lg`) à esquerda do card apenas em Cadastrar (decorativo).
Teclado virtual: o botão primário fica logo abaixo do último campo (sem barra fixa no rodapé que suma atrás do teclado).
Erros de campo: abaixo do campo (`color.fg.danger` + glifo `warning`), validação **no envio** e depois a cada alteração do campo já tocado.

---

## Tela: Entrar

**Objetivo:** entrar com e-mail e senha. **Rota:** `/entrar` (aceita `?voltar=/rota-interna`).

### Fluxo

```mermaid
flowchart TD
  A[/entrar/] --> B[Envia e-mail + senha]
  B -->|ok, onboarding pendente| O[/onboarding/]
  B -->|ok, admin com MFA| M[/entrar/verificacao/]
  B -->|ok| V{tem ?voltar}
  V -- sim --> R[rota de volta]
  V -- não --> I[/inicio/]
  B -->|credenciais inválidas| E1[InlineAlert neutro]
  B -->|e-mail não confirmado| E2[InlineAlert + Reenviar e-mail]
  B -->|muitas tentativas| E3[InlineAlert com espera]
  B -->|sem rede| E4[InlineAlert de conexão]
  A --> F[Esqueci minha senha] --> RS[/recuperar-senha/]
  A --> C[Criar conta] --> CA[/cadastrar/]
```

### Layout
Layout comum. Campos: E-mail, Senha (PasswordField). Link "Esqueci minha senha" alinhado à direita, abaixo da senha. Botão "Entrar".
Rodapé: "Ainda não tem conta? Criar conta grátis".

### Componentes
TextField (`email`), PasswordField, Button primary (loading), InlineAlert (danger, warning, info), link.

### Microcopy

| Elemento | Texto |
|---|---|
| `<title>` | Entrar · BitEnglish |
| H1 | Que bom ver você de novo |
| Apoio | Entre para continuar sua sequência. |
| Rótulo / placeholder | E-mail / voce@exemplo.com |
| Rótulo | Senha |
| Link | Esqueci minha senha |
| Botão | Entrar (loading: "Entrando…") |
| Rodapé | Ainda não tem conta? **Criar conta grátis** |
| Erro campo vazio (e-mail) | Digite seu e-mail. |
| Erro formato | Digite um e-mail válido, como voce@exemplo.com. |
| Erro campo vazio (senha) | Digite sua senha. |
| Credenciais inválidas | E-mail ou senha incorretos. Confira e tente de novo. |
| E-mail não confirmado | Você ainda não confirmou seu e-mail. Abra o link que enviamos ou **reenvie o e-mail**. |
| Muitas tentativas | Muitas tentativas seguidas. Espere alguns minutos e tente de novo. |
| Sem rede | Sem conexão com a internet. Verifique sua rede e tente de novo. |
| Sessão expirada (vindo de redirect) | Sua sessão expirou. Entre de novo para continuar. (InlineAlert info no topo) |
| Conta excluída (toast vindo da exclusão) | Sua conta foi excluída. |

### Interação
- **Toque:** "Entrar" envia; enquanto envia, campos `readonly` e botão em loading. Olho mostra/oculta senha.
- **Teclado:** Enter em qualquer campo envia; Tab: e-mail → senha → mostrar senha → esqueci → Entrar → criar conta.
- Após erro de credencial, a senha é apagada e o foco vai para a senha; o e-mail é mantido.
- "reenvie o e-mail" chama o reenvio de confirmação e troca o InlineAlert por "Enviamos um novo link para {e-mail}." (cooldown 60 s no link: "Reenviar em 45 s").

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Formulário em branco; foco inicial no campo E-mail (em desktop; no mobile não abre o teclado sozinho). |
| **Carregando** | Botão "Entrando…" (loading), campos somente leitura. |
| **Erro** | Erros de campo e InlineAlert danger com as mensagens da tabela; foco no primeiro campo inválido ou na senha. |
| **Sucesso** | Redireciona sem tela intermediária (Skeleton da rota destino). |
| Offline | InlineAlert "Sem conexão…"; botão continua habilitado para tentar de novo. |

### Acessibilidade
`h1` único; `form` com `aria-describedby` para o InlineAlert geral; `autocomplete="email"` e `"current-password"`; erro geral anunciado com
`role="alert"`; nada de CAPTCHA ou teste cognitivo (3.3.8); colar permitido.

### Dados
Supabase Auth `signInWithPassword`. Depois: `profiles` (onboarding concluído? papel? MFA). Mensagens neutras para qualquer erro de credencial.

---

## Tela: Cadastrar

**Objetivo:** criar conta com **só e-mail + senha + aceite dos Termos** (nome vem no onboarding). **Rota:** `/cadastrar` (aceita `?codigo=RAIO-7K2`).

### Fluxo

```mermaid
flowchart TD
  A[/cadastrar/] --> B[Envia e-mail + senha + aceite]
  B -->|ok| V[/verificar-email/]
  B -->|e-mail já cadastrado| V
  B -->|senha curta / campo inválido| E1[erros de campo]
  B -->|muitas tentativas / sem rede| E2[InlineAlert]
  A -->|Termos ou Privacidade| S[Sheet de leitura]
  A -->|Já tenho conta| EN[/entrar/]
```
E-mail já cadastrado segue **o mesmo caminho** de sucesso (tela "verifique seu e-mail") — sem enumeração. Quem já tem conta recebe o e-mail
padrão do Supabase para esse caso [a confirmar: dados/segurança].

### Layout
Layout comum + Bit `three-quarter` pequeno (`size.art-sm`) acima do `h1` no mobile. Campos: E-mail, Senha (com ajuda visível "Mínimo de 8
caracteres."), Checkbox de aceite, botão "Criar conta grátis". Se veio com `?codigo=`, InlineAlert info no topo: "Código da turma
RAIO-7K2 guardado. Você entra na turma no fim do cadastro."

### Componentes
TextField, PasswordField (`new-password`), Checkbox, Button primary, InlineAlert, Sheet (Termos/Privacidade), MascotBubble (só o Bit).

### Microcopy

| Elemento | Texto |
|---|---|
| `<title>` | Criar conta · BitEnglish |
| H1 | Crie sua conta grátis |
| Apoio | Leva menos de um minuto. |
| E-mail | E-mail / voce@exemplo.com |
| Senha | Senha · ajuda: "Mínimo de 8 caracteres." |
| Checkbox | Li e aceito os **Termos de uso** e a **Política de privacidade**. |
| Botão | Criar conta grátis (loading: "Criando conta…") |
| Rodapé | Já tem conta? **Entrar** |
| Erro e-mail vazio / formato | Digite seu e-mail. / Digite um e-mail válido, como voce@exemplo.com. |
| Erro senha vazia | Crie uma senha. |
| Erro senha curta | A senha precisa ter pelo menos 8 caracteres. |
| Erro senha fraca (se o Auth recusar por lista de senhas vazadas) | Essa senha é fácil de adivinhar. Escolha outra. |
| Erro aceite | Para criar a conta, aceite os Termos de uso e a Política de privacidade. |
| Muitas tentativas / sem rede | (iguais a Entrar) |

### Interação
- Links dentro do rótulo do Checkbox abrem o Sheet de leitura (não marcam o Checkbox). O Checkbox tem alvo próprio ≥ `size.touch-target`.
- Contador de senha não existe (sem medidor de força: só o mínimo); "Mostrar senha" disponível.
- Teclado: Enter envia; Espaço marca o Checkbox.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Formulário em branco; Checkbox desmarcado (nunca pré-marcado). |
| **Carregando** | "Criando conta…", campos somente leitura. |
| **Erro** | Erros de campo; InlineAlert para limite/rede. Foco no primeiro inválido + anúncio "Corrija 2 campos para continuar." |
| **Sucesso** | → `/verificar-email` com o e-mail digitado. |

### Acessibilidade
Ajuda da senha ligada por `aria-describedby` desde o início; Checkbox com rótulo completo; links do rótulo com texto claro (não "clique aqui").

### Dados
`signUp(email, password, { emailRedirectTo: /auth/callback })`; aceite registrado com data/versão dos termos [a confirmar: dados]; `codigo` guardado
no `localStorage`/query até o onboarding.

---

## Tela: Verifique seu e-mail

**Objetivo:** orientar a abrir o link de confirmação e permitir reenviar. **Rota:** `/verificar-email`.

### Fluxo
Cadastro → esta tela → aluno abre o link no e-mail → `/auth/callback` → `/onboarding`. Alternativas: "Reenviar e-mail"; "Usar outro e-mail"
(volta ao cadastro com o campo vazio); link expirado (callback com erro) → esta tela com InlineAlert "O link expirou. Enviamos um novo?".

### Layout

```
┌──────────────────────────────────────┐
│            [logo]                    │
│        (Bit thinking size.art-md)    │ sobre mascot-plate.bg no escuro
│ H1 Confira seu e-mail                │
│ Enviamos um link para                │
│ voce@exemplo.com  (peso forte)       │
│ Abra o link para ativar sua conta.   │
│ ┌ dica ───────────────────────────┐  │ InlineAlert info, glifo mail
│ │ Não chegou? Veja a caixa de spam.│  │
│ └─────────────────────────────────┘  │
│ [ Reenviar e-mail ] secondary full   │ cooldown 60 s
│ Usar outro e-mail  (link)            │
│ Já confirmou? Entrar (link)          │
└──────────────────────────────────────┘
```

### Componentes
MascotBubble (Bit `thinking`, sem balão), InlineAlert info, Button secondary (com contagem), links.

### Microcopy
H1 "Confira seu e-mail" · "Enviamos um link para **{e-mail}**. Abra o link para ativar sua conta." · dica "Não chegou em alguns minutos? Veja a
caixa de spam ou promoções." · botão "Reenviar e-mail" / em espera "Reenviar em {s} s" · sucesso do reenvio (Toast): "Enviamos um novo link." ·
"Usar outro e-mail" · "Já confirmou? Entrar" · link expirado: "Esse link expirou ou já foi usado. Reenvie o e-mail para receber um novo."

### Interação
Reenviar: loading → Toast de sucesso → cooldown de 60 s com contagem regressiva no rótulo (anunciada só no início e no fim, não a cada segundo).
Teclado: ordem visual.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Sem e-mail na navegação (acesso direto): texto troca para "Enviamos um link para o seu e-mail." e o botão Reenviar pede o e-mail num TextField. |
| **Carregando** | Botão Reenviar em loading. |
| **Erro** | Falha no reenvio: InlineAlert danger "Não deu para reenviar agora. Tente de novo em instantes." Limite do provedor de e-mail: "Muitos envios seguidos. Tente de novo em alguns minutos." |
| **Sucesso** | Toast "Enviamos um novo link." |

### Acessibilidade
E-mail exibido em texto real; contagem regressiva com `aria-live="off"` e anúncio único ao liberar ("Você já pode reenviar o e-mail.").

### Dados
`auth.resend({ type: 'signup', email })`.

---

## Tela: Recuperar senha

**Objetivo:** pedir o link de redefinição. **Rota:** `/recuperar-senha`.

### Fluxo
Entrar → "Esqueci minha senha" → informa e-mail → **sempre** a mesma confirmação neutra → e-mail → `/auth/callback` → `/redefinir-senha`.

### Layout
Layout comum: H1, apoio, campo E-mail (pré-preenchido se veio de Entrar), botão "Enviar link". Após enviar, o formulário é substituído
pela confirmação (mesma página) com glifo `mail` e o link "Voltar para Entrar".

### Componentes
TextField, Button primary, InlineAlert success (confirmação), link.

### Microcopy
H1 "Recuperar senha" · apoio "Digite o e-mail da sua conta. Vamos enviar um link para você criar uma senha nova." · botão "Enviar link" (loading
"Enviando…") · confirmação: "**Pronto!** Se houver uma conta com {e-mail}, você vai receber um link em alguns minutos. Veja também a caixa de
spam." · "Voltar para Entrar" · erros de campo iguais a Entrar · limite: "Muitos pedidos seguidos. Tente de novo em alguns minutos."

### Interação
Enter envia. Na confirmação, o foco vai para o título da confirmação. "Enviar de novo" aparece após 60 s.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Campo vazio ou pré-preenchido. |
| **Carregando** | "Enviando…". |
| **Erro** | Campo inválido; rede; limite (InlineAlert). Nunca "e-mail não encontrado". |
| **Sucesso** | Confirmação neutra (mesmo texto exista ou não a conta). |

### Acessibilidade
Confirmação com `role="status"`; foco no título da confirmação.

### Dados
`auth.resetPasswordForEmail(email, { redirectTo: /auth/callback?next=/redefinir-senha })`.

---

## Tela: Redefinir senha

**Objetivo:** criar a senha nova após o link. **Rota:** `/redefinir-senha` (exige sessão de recuperação válida).

### Fluxo
Callback válido → formulário → sucesso → `/inicio` (já logado) com Toast. Callback inválido/expirado → esta tela mostra o estado de link expirado
com botão "Pedir novo link" → `/recuperar-senha`.

### Layout
Layout comum: H1, "Nova senha" (PasswordField com ajuda "Mínimo de 8 caracteres."), "Repita a nova senha", botão "Salvar nova senha".

### Componentes
PasswordField ×2, Button primary, InlineAlert, ErrorState (link expirado).

### Microcopy
H1 "Crie uma senha nova" · rótulos "Nova senha", "Repita a nova senha" · botão "Salvar nova senha" (loading "Salvando…") · erros: "A senha precisa ter
pelo menos 8 caracteres." / "As senhas não são iguais." / "Essa senha é fácil de adivinhar. Escolha outra." · sucesso (Toast em `/inicio`): "Senha
alterada. Você já está conectado." · link expirado: título "Este link não vale mais" / texto "Links de redefinição valem por pouco tempo e só uma
vez." / botão "Pedir novo link".

### Interação
Enter envia; mostrar/ocultar em cada campo; validação de igualdade só após o 2º campo ser tocado.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Campos vazios, foco no primeiro (desktop). |
| **Carregando** | Verificando o link: Skeleton do formulário; salvando: botão loading. |
| **Erro** | Erros de campo; rede; link expirado (ErrorState com mascote `sad-encouraging`). |
| **Sucesso** | → `/inicio` + Toast. |

### Acessibilidade
`autocomplete="new-password"` nos dois campos; erro de igualdade ligado ao 2º campo.

### Dados
`auth.updateUser({ password })` na sessão de recuperação.

---

## Tela: Sair

**Objetivo:** encerrar a sessão. **Rota:** ação (Perfil › Configurações › "Sair"); não é página.

### Fluxo
"Sair" → ConfirmDialog → encerra sessão → `/entrar` com Toast. Se houver resultado de jogo pendente de envio, o ConfirmDialog avisa.

### Layout
ConfirmDialog padrão (componentes.md).

### Componentes
ListItem (glifo `icons/actions/logout.svg`), ConfirmDialog, Toast.

### Microcopy
Título "Sair da conta?" · corpo "Você pode entrar de novo quando quiser com seu e-mail e senha." · com envio pendente: "Uma partida ainda não foi
salva. Se sair agora, o XP dela será perdido." · botões "Cancelar" / "Sair" · Toast em `/entrar`: "Você saiu da conta."

### Interação
Foco inicial em "Cancelar"; Esc cancela; "Sair" em loading até o servidor confirmar.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Não se aplica. |
| **Carregando** | Botão "Sair" em loading. |
| **Erro** | Falha de rede: a sessão local é apagada mesmo assim e o aluno vai para `/entrar` (sair nunca "falha" para o usuário). |
| **Sucesso** | `/entrar` + Toast; assinatura de push **permanece** ligada à conta [a confirmar: dados — sugestão: remover a assinatura deste aparelho ao sair]. |

### Acessibilidade
ConfirmDialog com `role="alertdialog"`.

### Dados
`auth.signOut()`; remoção da `push_subscriptions` deste aparelho [a confirmar: dados].

---

## Tela: Ativar verificação em duas etapas (MFA TOTP — admin, Should)

**Objetivo:** o admin protege a conta com app autenticador. **Rota:** `/perfil/configuracoes/seguranca` (item só visível para admin).

### Fluxo

```mermaid
flowchart LR
  A[Configurações › Segurança] --> B{MFA ativo?}
  B -- não --> C[Ativar] --> D[QR code + chave] --> E[Digita código de 6 dígitos] -->|ok| F[Ativado]
  E -->|código errado| E
  B -- sim --> G[Desativar] --> H[ConfirmDialog + código atual] --> I[Desativado]
```

### Layout

```
┌──────────────────────────────────────┐
│ [←] Segurança                        │ AppHeader sub-rota
├──────────────────────────────────────┤
│ Card: Verificação em duas etapas     │
│ Status: Desativada  (Badge status)   │
│ texto explicativo                    │
│ [ Ativar ] primary                   │
├─ após "Ativar" ──────────────────────┤
│ 1. Abra seu app autenticador         │ lista numerada
│ 2. Escaneie o código                 │
│   ┌──────────┐                       │ QR code (imagem com alt), fundo claro sempre
│   │  QR      │                       │
│   └──────────┘                       │
│   Não consegue escanear? Chave:      │
│   ABCD EFGH IJKL MNOP [copiar]       │ typography.number, IconButton copy
│ 3. Digite o código de 6 dígitos      │
│ [ _ _ _ _ _ _ ]  TextField           │ inputmode numeric, one-time-code
│ [ Confirmar e ativar ] primary       │
└──────────────────────────────────────┘
```

### Componentes
Card, Badge (status), Button, TextField (`one-time-code`), IconButton `copy`, InlineAlert, ConfirmDialog, Toast.

### Microcopy
Título "Verificação em duas etapas" · status "Ativada"/"Desativada" · texto "Além da senha, peça um código do seu app autenticador para entrar. Recomendado
para a conta de administração." · "Ativar" · passos "Abra seu app autenticador", "Escaneie o código", "Digite o código de 6 dígitos" · "Não consegue
escanear? Use esta chave:" · copiar → Toast "Chave copiada." · botão "Confirmar e ativar" · erro "Código incorreto ou expirado. Confira o app e tente de
novo." · sucesso Toast "Verificação em duas etapas ativada." · desativar: título "Desativar a verificação em duas etapas?" / "Sua conta fica protegida só pela
senha." / campo "Código atual" / botões "Cancelar" / "Desativar".

### Interação
Campo de código aceita colar; **não** envia sozinho ao completar 6 dígitos (o admin confirma com o botão, evita envio acidental). Teclado: Enter confirma.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | MFA desativado: card com "Ativar". |
| **Carregando** | Gerando QR: Skeleton quadrado; confirmando: botão loading. |
| **Erro** | Código errado (erro de campo); falha ao gerar (ErrorState compacto "Tentar de novo"). |
| **Sucesso** | Badge "Ativada", Toast. |

### Acessibilidade
QR `alt="Código QR para o app autenticador. Se não puder escanear, use a chave abaixo."`; chave agrupada de 4 em 4 com `aria-label` soletrado.

### Dados
`auth.mfa.enroll({ factorType: 'totp' })`, `challenge`, `verify`, `unenroll`.

---

## Tela: Desafio da verificação em duas etapas

**Objetivo:** pedir o código TOTP no login do admin com MFA. **Rota:** `/entrar/verificacao`.

### Fluxo
Entrar (senha ok, fator TOTP ativo) → esta tela → código ok → `?voltar` ou `/inicio`. Código errado → erro de campo. "Usar outra conta" → sai e volta para `/entrar`.

### Layout
Layout comum: H1, apoio, TextField de 6 dígitos (`typography.number-lg`, centralizado), botão "Verificar", link "Usar outra conta".

### Componentes
TextField (`one-time-code`, `inputmode="numeric"`), Button primary, InlineAlert, link.

### Microcopy
H1 "Digite o código do autenticador" · apoio "Abra seu app autenticador e digite o código de 6 dígitos do BitEnglish." · botão "Verificar" (loading
"Verificando…") · erro "Código incorreto ou expirado. Confira o app e tente de novo." · limite "Muitas tentativas. Espere alguns minutos." · "Usar outra conta".

### Interação
Enter envia; colar aceito; após erro, o campo é limpo e focado.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Campo vazio, focado. |
| **Carregando** | "Verificando…". |
| **Erro** | Código errado / limite / rede. |
| **Sucesso** | Redireciona. |

### Acessibilidade
`autocomplete="one-time-code"`; sem limite de tempo na tela (o código muda no app, não aqui).

### Dados
`auth.mfa.challenge` + `verify` (nível de garantia `aal2` exigido nas rotas `/admin` — [a confirmar: segurança]).

---

## Retorno dos links de e-mail (`/auth/callback`)
Sem UI própria: mostra Skeleton da tela destino por no máximo o tempo da troca do código; erro → `/verificar-email` (confirmação) ou
`/redefinir-senha` (estado "link expirado").
