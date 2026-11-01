# docs/design — índice

Documentação de design do BitEnglish. Contratos que o código consome (tokens, assets) ficam fora desta pasta e estão listados abaixo.

## Documentos

| Arquivo | Conteúdo | Dono |
|---|---|---|
| [brand-guide.md](brand-guide.md) | Guia de marca: logo, cores (escalas OKLCH, mapeamento claro/escuro, tabela de contraste gerada), tipografia, pixel art, mascote Bit, avatares, movimento, tema escuro, tom de comunicação e integração com o frontend | design-marca-artes |
| [icones.md](icones.md) | Sistema de ícones pixel e inventário de assets de marca | design-icones-fontes |
| [ux/README.md](ux/README.md) | Especificação UX/UI: navegação, componentes, telas, jogos, estados e microcopy | design-ux-ui |

## Contratos

| Contrato | Onde | Como usar |
|---|---|---|
| Tokens de design (W3C DTCG 2025.10, camadas primitive → semantic → component) | `design/tokens/tokens.json` | Fonte única de cor, tipo, espaço, raio, sombra, tamanho, z-index e movimento. A spec cita tokens pelo caminho sem a camada (`color.bg.surface`, `button.primary.bg`). |
| CSS gerado (variáveis `--bt-*`, tema escuro, movimento reduzido, `@theme` do Tailwind v4, camada shadcn/ui) | `src/styles/tokens.css` | `@import "tailwindcss"; @import "../styles/tokens.css";` — não edite; gere com `node design/tokens/build.mjs` (CI: `--check`). |
| Contraste | `design/tokens/contrast.mjs` | `node design/tokens/contrast.mjs` sai com 1 se algum par reprovar; `--write` atualiza a tabela do guia. |
| Assets de marca | `public/brand/` (URL `/brand/…`) | Mapa no contrato comum `docs/techlead/tarefas/O0-DS-01.0-contrato-comum.md` §3 e inventário em `public/brand/README.md`. |
| Avatares | `public/brand/avatars/avatars.json` | `key` = `profiles.avatar_key`; `alt` em PT-BR; `bg` = token `decor.*` da placa. |

## Prévias

| Pasta | Conteúdo |
|---|---|
| `previews/brand/` | Folha de avatares (claro/escuro, 1× e 4×), espécime tipográfico com PT-BR, tokens aplicados nos dois temas. Fontes HTML em `previews/brand/src/`. |
| `previews/icons/` | Prévias dos ícones (frente de ícones). |
| `previews/ux/` | Prévias da spec UX (quando houver). |
