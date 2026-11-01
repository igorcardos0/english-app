# ADR-005 — Renderização e PWA

- Status: Proposto · Data: 2026-10-29 · Decisor: techlead

## Contexto
Landing precisa de SEO e LCP baixo; o app é autenticado, interativo (jogos) e instalável. O usuário quer apenas que o app
abra offline e avise que precisa de internet, mais o push diário.

## Decisão
- Landing, Termos e Privacidade: estáticos (SSG) servidos pelo CDN.
- App autenticado: React Server Components para dados (Início, Estudar, Ranking, Admin) e componentes cliente para os jogos
  e o chat; conteúdo de etapa com cache por tag, revalidado ao publicar.
- PWA: `app/manifest.ts` + service worker próprio (`public/sw.js`) com app shell mínimo, página offline e handlers de push.
  Sem precache de conteúdo nem sincronização offline.
- Animações Lottie com lottie-web carregado sob demanda; `prefers-reduced-motion` mostra o quadro final.

## Consequências
- (+) Service worker pequeno e previsível; sem dependência de plugin de PWA.
- (−) Sem conteúdo offline (decisão do usuário).

## Alternativas consideradas
- Plugin de PWA com Workbox (precache): complexidade sem benefício para o requisito atual.
