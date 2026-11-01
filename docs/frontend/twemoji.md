# Twemoji local (`public/emoji/`)

Versão 1.0 · O2-FE-02.2 (frontend-performance-seo) · 2026-11-01

## Fonte e licença
- **Fonte:** repositório oficial [jdecked/twemoji](https://github.com/jdecked/twemoji), tag **v17.0.3**, pasta `assets/svg/`
  (`https://raw.githubusercontent.com/jdecked/twemoji/v17.0.3/assets/svg/<code>.svg`).
- **Licença dos gráficos:** CC BY 4.0 (<https://creativecommons.org/licenses/by/4.0/>) — "Copyright 2019 Twitter, Inc and other contributors /
  jdecked/twemoji contributors". Os arquivos são os originais, **sem modificações**. Atribuição completa em `public/emoji/LICENSE.txt`.
- **Só o recorte usado:** a união dos `emoji` de `content/levels/*.json` com `select distinct emoji from public.words where emoji is not null`
  (banco local em 2026-11-01): **340 códigos**, todos baixados com HTTP 200 e conferidos (cada arquivo começa com `<svg`, sem `<script>`,
  `on*=`, `javascript:`, `foreignObject` nem referência externa). Nenhum faltou. Total 500.566 bytes (173.149 bytes gzip somados; cada
  arquivo é baixado só quando a palavra aparece, com `loading="lazy"`).

## Onde aparece o crédito (já existia; não duplicado)
- Rodapé da landing: link "Imagens de emoji: Twemoji (CC BY 4.0)" (`src/components/layout/marketing-footer.tsx`).
- Perfil › Configurações › Créditos: "Imagens de emoji: Twemoji, CC BY 4.0." (`src/components/settings/credits-item.tsx`).
- Termos de uso (`src/lib/legal/terms.ts`, seção de propriedade intelectual).

## Uso no código
- `EmojiImage` (`src/components/ui/emoji-image.tsx`, contrato O2-FE-02 §7.5): `<img src="/emoji/<code>.svg">` com largura/altura fixas
  (`sm` 24 · `md` 40 · `lg` 64 · `xl` 128 px — sem CLS), `alt` = rótulo (ou `""` decorativo), código validado por
  `^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$` (nada de caminho vindo de dado); falha de carga → emoji nativo (`String.fromCodePoint`) com `role="img"`.
- `public/emoji/**` é arquivo estático servido pelo Next fora do matcher do proxy (ver `docs/frontend/rotas.md`); CSP `img-src 'self'` basta.
- **CI:** `src/components/ui/emoji-image.test.tsx` lê `content/levels/*.json` do disco e falha se algum código não tiver `public/emoji/<code>.svg`
  (emoji novo sem SVG quebra o `pnpm test`).

## Como atualizar a pasta
Quando o conteúdo ganhar emoji novo (o teste acima acusa), rode num diretório temporário (não deixe script no repositório), com o Supabase local no ar:

```sh
# 1) códigos usados (conteúdo + banco)
node -e "const fs=require('fs');const s=new Set();for(const f of fs.readdirSync('content/levels'))if(f.endsWith('.json'))for(const m of fs.readFileSync('content/levels/'+f,'utf8').matchAll(/\"emoji\"\s*:\s*\"([^\"]+)\"/g))s.add(m[1]);console.log([...s].join('\n'))" > /tmp/codes.txt
docker exec supabase_db_english-app psql -U postgres -At -c "select distinct emoji from public.words where emoji is not null" >> /tmp/codes.txt
sort -u /tmp/codes.txt | grep -E '^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$' > /tmp/codes-ok.txt
# 2) baixa só os que faltam, da MESMA tag, numa pasta vazia; confere HTTP 200 e o começo "<svg"
mkdir -p /tmp/twemoji && while read c; do [ -f "public/emoji/$c.svg" ] && continue;
  s=$(curl -s -o "/tmp/twemoji/$c.svg" -w "%{http_code}" "https://raw.githubusercontent.com/jdecked/twemoji/v17.0.3/assets/svg/$c.svg");
  [ "$s" = 200 ] && head -c 4 "/tmp/twemoji/$c.svg" | grep -q '^<svg' && cp "/tmp/twemoji/$c.svg" public/emoji/ || echo "FALTOU $c ($s)";
done < /tmp/codes-ok.txt
pnpm exec vitest run src/components/ui/emoji-image.test.tsx
```
Trocar de tag exige baixar a pasta inteira de novo e atualizar a tag aqui e no `LICENSE.txt`.

## Arquivos (340)
|   |   |   |   |   |   |
|---|---|---|---|---|---|
| `1f303` | `1f305` | `1f308` | `1f309` | `1f30b` | `1f30d` |
| `1f30e` | `1f319` | `1f320` | `1f327` | `1f328` | `1f32b` |
| `1f32c` | `1f331` | `1f333` | `1f336` | `1f337` | `1f341` |
| `1f345` | `1f347` | `1f34a` | `1f34b` | `1f34e` | `1f350` |
| `1f351` | `1f356` | `1f35a` | `1f35e` | `1f35f` | `1f36f` |
| `1f370` | `1f372` | `1f373` | `1f375` | `1f37f` | `1f381` |
| `1f382` | `1f388` | `1f389` | `1f392` | `1f393` | `1f3a3` |
| `1f3a4` | `1f3a8` | `1f3ac` | `1f3ad` | `1f3ae` | `1f3af` |
| `1f3b3` | `1f3b5` | `1f3b8` | `1f3b9` | `1f3be` | `1f3c3` |
| `1f3c4` | `1f3c5` | `1f3c6` | `1f3ca` | `1f3cb` | `1f3d6` |
| `1f3d8` | `1f3d9` | `1f3db` | `1f3dc` | `1f3dd` | `1f3e0` |
| `1f3e2` | `1f3e5` | `1f3e6` | `1f3e7` | `1f3e8` | `1f3ea` |
| `1f3eb` | `1f3ed` | `1f3f0` | `1f3f7` | `1f3fa` | `1f401` |
| `1f404` | `1f405` | `1f407` | `1f408` | `1f40b` | `1f40d` |
| `1f40e` | `1f412` | `1f415` | `1f416` | `1f41f` | `1f426` |
| `1f43a` | `1f43b` | `1f441` | `1f442` | `1f443` | `1f444` |
| `1f44d` | `1f451` | `1f452` | `1f453` | `1f455` | `1f456` |
| `1f457` | `1f45e` | `1f464` | `1f465` | `1f466` | `1f467` |
| `1f468` | `1f469` | `1f46a` | `1f475` | `1f476` | `1f483` |
| `1f486` | `1f48a` | `1f48b` | `1f48d` | `1f491` | `1f492` |
| `1f4a1` | `1f4a4` | `1f4a6` | `1f4a7` | `1f4aa` | `1f4ac` |
| `1f4ad` | `1f4b0` | `1f4b3` | `1f4b5` | `1f4ba` | `1f4bb` |
| `1f4c1` | `1f4c5` | `1f4c8` | `1f4ce` | `1f4cf` | `1f4d3` |
| `1f4d6` | `1f4de` | `1f4e3` | `1f4e6` | `1f4f0` | `1f4f1` |
| `1f4f7` | `1f4fa` | `1f4fb` | `1f50b` | `1f50c` | `1f50d` |
| `1f511` | `1f512` | `1f517` | `1f525` | `1f52a` | `1f52c` |
| `1f534` | `1f535` | `1f54a` | `1f56f` | `1f570` | `1f58a` |
| `1f58c` | `1f5a5` | `1f5a8` | `1f5bc` | `1f5d1` | `1f5e3` |
| `1f5fa` | `1f600` | `1f602` | `1f60a` | `1f60c` | `1f60e` |
| `1f615` | `1f61f` | `1f620` | `1f628` | `1f62b` | `1f631` |
| `1f632` | `1f634` | `1f637` | `1f680` | `1f686` | `1f687` |
| `1f68c` | `1f691` | `1f693` | `1f695` | `1f697` | `1f69a` |
| `1f6a3` | `1f6a6` | `1f6a8` | `1f6aa` | `1f6b2` | `1f6b6` |
| `1f6bd` | `1f6bf` | `1f6c0` | `1f6c3` | `1f6c4` | `1f6cb` |
| `1f6cd` | `1f6cf` | `1f6d1` | `1f6d2` | `1f6eb` | `1f6ec` |
| `1f7e1` | `1f7e2` | `1f7e3` | `1f7e4` | `1f912` | `1f914` |
| `1f915` | `1f916` | `1f91d` | `1f91e` | `1f92a` | `1f92b` |
| `1f937` | `1f941` | `1f942` | `1f944` | `1f945` | `1f94a` |
| `1f954` | `1f955` | `1f957` | `1f95a` | `1f95b` | `1f963` |
| `1f969` | `1f96a` | `1f973` | `1f975` | `1f976` | `1f981` |
| `1f986` | `1f988` | `1f98a` | `1f992` | `1f9b4` | `1f9b5` |
| `1f9b6` | `1f9b7` | `1f9c0` | `1f9c2` | `1f9c4` | `1f9c5` |
| `1f9c8` | `1f9ca` | `1f9d1-200d-1f33e` | `1f9d1-200d-1f373` | `1f9d1-200d-1f393` | `1f9d1-200d-1f3a4` |
| `1f9d1-200d-1f3a8` | `1f9d1-200d-1f3eb` | `1f9d1-200d-1f4bc` | `1f9d1-200d-1f692` | `1f9d1-200d-2695-fe0f` | `1f9d1-200d-2708-fe0f` |
| `1f9d2` | `1f9d6` | `1f9d7` | `1f9d8` | `1f9e0` | `1f9e3` |
| `1f9e4` | `1f9e5` | `1f9e6` | `1f9e9` | `1f9ea` | `1f9ed` |
| `1f9f2` | `1f9f3` | `1f9f4` | `1f9f6` | `1f9f8` | `1f9f9` |
| `1f9fa` | `1f9fc` | `1f9fd` | `1f9fe` | `1fa70` | `1fa78` |
| `1fa79` | `1fa81` | `1fa91` | `1fa99` | `1fa9e` | `1fa9f` |
| `1faa3` | `1faa5` | `1faae` | `1fac0` | `1fac2` | `1fad6` |
| `1fad9` | `2122` | `2328` | `23f0` | `2600` | `2601` |
| `2602` | `260e` | `2615` | `2639` | `265f` | `267b` |
| `2696` | `269b` | `26a0` | `26a1` | `26aa` | `26ab` |
| `26bd` | `26c4` | `26c8` | `26f0` | `26f2` | `26f3` |
| `26f5` | `26f7` | `26fa` | `2702` | `2708` | `2709` |
| `270b` | `270d` | `270f` | `2753` | `2764` | `27a1` |
| `2b05` | `2b06` | `2b07` | `2b50` |  |  |
