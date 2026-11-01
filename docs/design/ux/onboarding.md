# Onboarding (RF-03)

Primeiro acesso depois de confirmar o e-mail. 6 passos, modo foco (sem BottomNav). Rota `/onboarding?passo=1..6`; o progresso é salvo
a cada passo (se o aluno fechar o app, volta no passo em que parou). Toda rota `(app)` redireciona para cá até o onboarding terminar.

---

## Tela: Onboarding (6 passos)

**Objetivo:** deixar o aluno pronto para a primeira etapa em menos de 1 minuto. **Ação principal de cada passo:** "Continuar".

### Fluxo

```mermaid
flowchart TD
  S1[1. Nome de exibição] --> S2[2. Avatar]
  S2 --> S3[3. Meta diária]
  S3 --> S4{4. Código de turma}
  S4 -- "Entrar na turma (ok)" --> S5
  S4 -- "Pular" --> S5
  S4 -- "código inválido" --> S4
  S5{5. Instalar o app} -- "já instalado / navegador sem suporte" --> S6
  S5 -- "Instalar (Android) ou Ver como (iOS)" --> S6
  S5 -- "Agora não" --> S6
  S6{6. Lembrete diário} -- "iPhone sem app instalado" --> S6i[explica que precisa instalar] --> FIM
  S6 -- "Ativar lembrete → pedido do navegador" --> FIM
  S6 -- "Agora não" --> FIM
  FIM[Tudo pronto!] --> INI[/inicio no estado primeiro acesso/]
```
- **Obrigatórios:** 1 (nome). **Com padrão pré-selecionado:** 2 (avatar sorteado), 3 (meta = `settings.default_daily_goal`, 10 min).
  **Opcionais com "Pular":** 4, 5, 6.
- **Voltar:** passo anterior (o passo 1 não tem voltar). Voltar não desfaz o que já foi salvo.
- **Deep link de turma:** se o cadastro veio com `?codigo=`, o passo 4 abre com o código preenchido e o foco em "Entrar na turma".
- Passo 5 é pulado automaticamente se o app já roda instalado (`display-mode: standalone`) ou se o navegador não oferece instalação nem é iOS Safari.

### Layout

**Estrutura comum de cada passo (mobile)**

```
┌──────────────────────────────────────┐
│ [←]   ▓▓▓▓░░░░░░░░  2 de 6     [Pular]│ topo: IconButton voltar, ProgressBar segmented (6),
│                                      │ texto "2 de 6", Button ghost "Pular" (só passos 4–6)
├──────────────────────────────────────┤
│        (Bit pose do passo)           │ size.art-md; escuro: mascot-plate.bg
│ H1 typography.h1                     │ pergunta do passo
│ apoio typography.body fg.muted       │
│                                      │
│ [conteúdo do passo]                  │
│                                      │
├──────────────────────────────────────┤
│ [ Continuar ] button.primary full    │ rodapé fixo com safe-area-inset-bottom;
└──────────────────────────────────────┘ sobe acima do teclado virtual no passo 1 e 4
```

**Conteúdo por passo**

| Passo | Bit | Conteúdo | Botões |
|---|---|---|---|
| 1 Nome | `front` | TextField "Como quer ser chamado?" (2–20 caracteres), contador "0/20" | Continuar |
| 2 Avatar | `three-quarter` | Prévia grande do avatar escolhido (`size.avatar-lg`) + AvatarPicker 12 opções (4 colunas; ≥ `sm` 6) | Continuar |
| 3 Meta | `happy` | RadioGroup de 3 cards: "5 min · Leve", "10 min · Regular" (padrão), "15 min · Puxado" + nota "Você pode mudar quando quiser." | Continuar |
| 4 Turma | `thinking` | ClassCodeField + Button secondary "Entrar na turma"; ao entrar: Card de sucesso com Emblem e nome da turma | Continuar (habilita "Continuar" só depois de entrar **ou** use "Pular") |
| 5 Instalar | `excited` | Prévia do ícone `logo/app-icon.svg` (escuro `logo/app-icon-dark.svg`) + 3 benefícios; Android: Button "Instalar o app"; iOS: passo a passo com glifos `share-ios` e `add-to-home` (pwa.md) | Instalar o app / Já instalei · Agora não |
| 6 Lembrete | `streak-on-fire` | Explicação do lembrete diário + exemplo de notificação (recorte estático) | Ativar lembrete · Agora não |
| Fim | `trophy` | "Tudo pronto!" + resumo (avatar, nome, meta, turma se houver) | Começar a primeira etapa |

**Desktop (≥ `lg`):** Card central `size.dialog` com o mesmo conteúdo; Bit à esquerda do card em `size.art-lg`; rodapé do card com os botões
(não fixo na janela). AvatarPicker em 6 colunas.

### Componentes
ProgressBar (segmented, 6), IconButton (voltar), Button (primary, secondary, ghost), TextField, AvatarPicker, Avatar, RadioGroup, ClassCodeField,
Emblem, Card, InstallPrompt (variante embutida), PushPrompt (variante embutida), MascotBubble (só o Bit), InlineAlert, Toast.

### Microcopy

| Passo | Elemento | Texto |
|---|---|---|
| Todos | Progresso | "{n} de 6" |
| Todos | Pular / Voltar | "Pular" / `aria-label` "Voltar ao passo anterior" |
| 1 | H1 / apoio | "Como quer ser chamado?" / "É o nome que aparece no ranking e no chat." |
| 1 | Rótulo / placeholder | "Nome de exibição" / "Ex.: Igor" |
| 1 | Erros | vazio: "Digite um nome." · curto: "Use pelo menos 2 caracteres." · longo: "Use no máximo 20 caracteres." · caracteres: "Use letras, números e espaços." · `name_filtered`: "Esse nome não é permitido. Escolha outro." |
| 2 | H1 / apoio | "Escolha seu avatar" / "Você pode trocar depois no Perfil." |
| 3 | H1 / apoio | "Quanto tempo por dia?" / "Conta o tempo jogando. O importante é não parar." |
| 3 | Opções | "5 min" · "Leve" — "10 min" · "Regular" — "15 min" · "Puxado" |
| 3 | Nota | "Você pode mudar quando quiser." |
| 4 | H1 / apoio | "Tem um código de turma?" / "Se alguém passou um código, digite aqui. Se não, é só pular." |
| 4 | Rótulo / ajuda | "Código da turma" / "Exemplo: RAIO-7K2" |
| 4 | Botão | "Entrar na turma" (loading "Entrando…") |
| 4 | Sucesso | "Você entrou na **{turma}**!" |
| 4 | Erros | ver ranking-turmas.md › Entrar em turma (mesmos códigos) |
| 5 | H1 / apoio | "Instale o BitEnglish" / "Fica na tela inicial, abre mais rápido e o lembrete funciona melhor." |
| 5 | Benefícios | "Abre direto, sem procurar no navegador" · "Ocupa pouco espaço" · "No iPhone, é o jeito de receber o lembrete" |
| 5 | Botões | Android: "Instalar o app" · iOS: "Já instalei" · ambos: "Agora não" |
| 5 | Instalado | "App instalado! Você já pode abrir pela tela inicial." |
| 6 | H1 / apoio | "Quer um lembrete por dia?" / "Um aviso no começo da noite se você ainda não jogou. Só isso, nada de spam." |
| 6 | Exemplo de notificação | "BitEnglish · Sua sequência de 3 dias está esperando. Bora jogar 5 minutos?" [PH] |
| 6 | Botões | "Ativar lembrete" · "Agora não" |
| 6 | iPhone sem instalar | "No iPhone, o lembrete só funciona com o app instalado. Instale primeiro e ative depois em Perfil › Configurações." · botão "Entendi" |
| 6 | Negado no navegador | "Tudo bem. Se mudar de ideia, ative em Perfil › Configurações." |
| Fim | H1 / apoio | "Tudo pronto, {nome}!" / "Sua primeira etapa tem 10 palavras e 3 jogos rápidos." |
| Fim | Botão | "Começar a primeira etapa" |

### Interação
- **Toque:** cada passo salva ao tocar "Continuar" (loading no botão). Avatar e meta respondem ao toque na opção (sem confirmação extra).
- **Teclado:** Enter = Continuar (no passo 4, Enter no campo = "Entrar na turma"); setas no AvatarPicker e no RadioGroup; Esc não fecha nada
  (não é Dialog). Foco: ao trocar de passo, vai para o `h1` do passo.
- **Pular** no passo 4 limpa o campo; no 5 e 6 registra que o aluno recusou (para a política de não insistir — pwa.md).
- Transição entre passos: deslize horizontal `duration.base` `easing.standard`; movimento reduzido: corte seco.

### Estados

| Estado | Tratamento |
|---|---|
| **Vazio** | Passo 1 com campo vazio e "Continuar" habilitado (a validação explica o que falta); passo 4 com campo vazio e "Continuar" trocado por "Pular" como ação principal. |
| **Carregando** | Ao abrir: Skeleton do passo atual (enquanto lê o progresso salvo). Ao salvar: botão em loading. Avatares: Skeleton de 12 quadrados. |
| **Erro** | Falha ao salvar: InlineAlert danger acima do botão "Não deu para salvar. Verifique sua conexão e tente de novo." (o valor escolhido é mantido). Erros de validação por campo (tabela). |
| **Sucesso** | Avanço para o próximo passo; passo 4 mostra Card de sucesso com a turma; tela "Tudo pronto". |
| Offline | Faixa global offline; "Continuar" tenta e mostra o erro de conexão. |
| Já concluído | Abrir `/onboarding` depois de concluir → `/inicio`. |

### Acessibilidade
- `main` com `h1` por passo; ProgressBar com `aria-valuetext="Passo 2 de 6"`.
- "Pular" e "Voltar" sempre no mesmo lugar (consistência 3.2.6).
- AvatarPicker com descrições do `avatars.json`; RadioGroup de meta com rótulo completo ("10 minutos por dia, regular").
- Prévia de notificação no passo 6 é decorativa (`aria-hidden`) — o texto de apoio já explica.

### Dados
`profiles.display_name`, `profiles.avatar_key`, `profiles.daily_goal_minutes`, `join_class_by_code(code)`, flag de onboarding concluído e passo atual
[a confirmar: dados — sugestão `profiles.onboarding_step` ou `onboarded_at`], `push_subscriptions` (passo 6), `settings.default_daily_goal`.
