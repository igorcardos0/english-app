# Tarefa O0-DS-01 — Tokens, assets de marca e especificação UX/UI
Para: lead-design | De: techlead | Onda: 0 | Tipo: ESPECIFICACAO

## Contexto
BitEnglish é um PWA mobile-first e gratuito para adultos brasileiros (iniciante → intermediário) aprenderem **vocabulário** de inglês
jogando mini-jogos em pixel art. Estilo: pixel art nítida para logo, ícones, mascote e efeitos sobre UI moderna limpa
(cards arredondados 16 px, espaçamento generoso, cores chapadas, sombra pixel sólida 2 px para baixo/direita).
Raiz do projeto: `X:\projects\english-app`. Plano: `docs/techlead/PLANO.md` (ler §3, §4, §5 e §19).
**Mudanças de escopo do usuário que os mockups antigos ainda não refletem:**
- todo recurso de **voz/áudio foi removido** (Teacher Mode, ditado, listening, pronúncia, alto-falante, microfone);
- **não há Premium/trial** (o app é gratuito);
- "Estudar" virou uma trilha de níveis → etapas, cada etapa jogada em 3 mini-jogos;
- entrou um **chat entre alunos** (sala geral, sala da turma, mensagens privadas);
- o tutor de IA aparece como **"Em breve"**;
- a "tela admin" é a área de administração do dono, dentro do mesmo app, acessada por Perfil → Configurações → Admin.

Nesta onda rodam em paralelo o lead-infra (scaffold do app e `package.json`), o lead-dados e o lead-seguranca.

## Objetivo
Entregar ao frontend tudo para construir o app fiel à marca: tokens, assets organizados e a especificação de cada tela e jogo com todos os estados.

## Entregáveis
1. **Tokens** `design/tokens/tokens.json` no formato W3C DTCG, com camadas primitive → semantic → component:
   - paleta exata:
     - Night Navy `#14122B`, Bit Violet `#6C4CFF`, Byte Teal `#14B8A6`, Level Green `#2BD67B`;
     - Glitch Coral `#FF5A6E`, XP Gold `#FFC233`, Cloud White `#F6F4FF`, Pixel Gray `#8C88A8`;
   - temas claro (padrão, fundo Cloud White) e escuro (fundo Night Navy);
   - tipografia: Pixelify Sans para títulos, números e placares; Nunito para texto;
   - raio 16, sombra pixel, espaçamentos, z-index, durações de animação.

   Script de build `design/tokens/build.mjs` em **Node puro, sem dependências**, gerando `src/styles/tokens.css` com variáveis CSS e um bloco `@theme` compatível com Tailwind CSS v4.
2. **Assets** em `public/brand/**`, copiados e organizados a partir de `C:\Users\igord\Desktop\icons-app-english` (leia a árvore antes):
   - logos e símbolo SVG;
   - ícones de navegação, gamificação e jogos/ações;
   - 24 emblemas de turma em SVG;
   - 10 conquistas × 2 estados em SVG;
   - mascote (WebP das poses + SVG);
   - Lottie (`sprites-animacao/lottie/*.json`);
   - ícones PWA (PNG/ICO).

   **Não** levar nada de voz: os ícones teacher-mode, dictation, listening, pronunciation, speaker, microphone, rewind-5s e speed-1x, nem a tela de Teacher Mode. Otimize SVG com `pnpm dlx svgo` (não edite `package.json`).

   Inclua `public/brand/README.md` com o inventário (caminho, uso, tamanho).
3. **Novos assets em pixel art (SVG, mesma família visual dos ícones existentes):**
   - ícone para cada jogo que ainda não tem: caça-palavras, forca, palavra embaralhada, quiz relâmpago, complete a frase, palavras cruzadas, ordene a frase, verdadeiro ou falso, digite a tradução (memória, ligar pares e imagem → palavra já existem);
   - ícone de chat;
   - **12 avatares** pixel (32×32) diversos, sem fotos.
4. **Especificação UX/UI** em `docs/design/ux/`. Cada tela com fluxo, layout mobile (e adaptação desktop para a landing e o admin), componentes, microcopy PT-BR e estados (vazio, carregando, erro, sucesso). Telas:
   - landing (sem Premium e sem voz);
   - entrar, cadastrar, recuperar senha e onboarding;
   - Início;
   - Estudar (trilha), tela da etapa e resultado da etapa (XP, sequência, conquista);
   - revisão;
   - hub Jogos;
   - **cada um dos 12 jogos**: regras, layout, interação por toque e teclado, feedback de acerto/erro, vidas, combo, pontuação e uso dos Lottie;
   - ranking (pessoas/turmas, semana/mês/temporada, soma/média);
   - entrar em turma por código;
   - chat: lista de salas, sala, DM, denunciar, bloquear, aviso "English only", mensagem bloqueada pelo filtro;
   - tutor "Em breve";
   - perfil, conquistas e configurações (incluindo excluir conta);
   - admin: Pessoas, Turmas, Conteúdo, Moderação, Configurações, Auditoria;
   - página offline (mascote dizendo que precisa de internet);
   - prompts de instalar o PWA e de ativar o lembrete.

   Inclua `docs/design/ux/componentes.md` (catálogo de componentes e variantes) e `docs/design/brand-guide.md` (uso de logo, cores, tipografia, pixel art, movimento, `prefers-reduced-motion`).
5. **Navegação:** defina e justifique onde ficam Chat e Tutor (a barra inferior tem 5 itens: Início, Estudar, Jogos, Ranking, Perfil).

## Critérios de aceite (verificáveis)
- [ ] `node design/tokens/build.mjs` gera `src/styles/tokens.css` sem erro e com todas as cores/tipos/raios/sombras.
- [ ] Tabela de contraste no brand guide: texto ≥ 4,5:1 e componentes ≥ 3:1 nas combinações usadas (temas claro e escuro).
- [ ] Nenhum elemento de voz/microfone/Teacher Mode e nenhuma menção a Premium/trial nos assets e na spec (busca textual registrada no relatório).
- [ ] Todos os SVG otimizados com SVGO e válidos (sem perder `shape-rendering="crispEdges"` dos pixel art).
- [ ] A spec cobre as 12 telas de jogo e as 6 seções do admin, cada uma com estados.
- [ ] Alvos de toque ≥ 44×44 px especificados.

## Escopo de arquivos
- Pode criar/alterar: `design/**`, `src/styles/tokens.css`, `public/brand/**`, `docs/design/**`.
- Não pode alterar: `package.json`, lockfile, `src/**` (exceto `src/styles/tokens.css`), `supabase/**`, `docs/dados/**`, `docs/seguranca/**`, `docs/infra/**`, `docs/techlead/**`, e **nada** em `C:\Users\igord\Desktop\icons-app-english` (só leitura).

## Entradas (contratos e referências)
- `docs/techlead/PLANO.md` — RF-01 a RF-25 e premissas de gamificação (§19).
- `C:\Users\igord\Desktop\icons-app-english\` — mockups em `telas/**/*.webp`, `splash/`, `landing/`, `logo/webp/guia-de-marca.webp`; ícones e SVG em `icones/*/svg`, `emblemas-turma/svg`, `conquistas/svg`, `logo/svg`, `mascote/{svg,webp}`, `sprites-animacao/lottie`.

## Restrições
- WCAG 2.2 AA; `prefers-reduced-motion` respeitado.
- Pixel art com bordas duras e paleta limitada.
- Textos de produto em PT-BR; conteúdo de estudo em inglês.

## Fora de escopo
- Implementar telas em código, configurar Tailwind ou fontes no app (é do frontend), mudar regras de gamificação (é do lead-dados).

## Entrega
Escreva o relatório completo em `docs/techlead/relatorios/O0-DS-01-lead-design.md` e retorne o resumo no formato do protocolo (≤ 40 linhas).
