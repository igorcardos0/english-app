// Configuração SVGO dos assets de marca (public/brand/**, exceto avatars/).
// Versão confirmada com `npm view svgo version`: 4.1.0.
// Uso (uma pasta por vez, para nunca tocar em public/brand/avatars/):
//   pnpm dlx svgo@4.1.0 --config design/svgo.config.mjs -r -f public/brand/icons
//
// Objetivo: limpar sem alterar um único pixel.
//
// Plugins ativos (preset-default do SVGO 4, com exceções abaixo):
//   removeDoctype, removeXMLProcInst, removeComments (inclui o comentário "Generator" dos logos vetorizados),
//   removeMetadata, removeEditorsNSData, cleanupAttrs, mergeStyles, inlineStyles, minifyStyles,
//   cleanupIds (remove id não referenciado), removeUselessDefs, cleanupNumericValues (precisão 3: não afeta
//   coordenadas inteiras de pixel), removeUnknownsAndDefaults, removeNonInheritableGroupAttrs,
//   removeUselessStrokeAndFill, cleanupEnableBackground, removeHiddenElems, removeEmptyText,
//   convertEllipseToCircle, moveElemsAttrsToGroup, moveGroupAttrsToElems, collapseGroups,
//   convertTransform, removeEmptyAttrs (atributos vazios), removeEmptyContainers, mergePaths,
//   removeUnusedNS, sortAttrs, sortDefsChildren, removeDesc.
//   + removeTitle: o rótulo acessível vem do componente, nunca do arquivo.
//   + removeScripts: defesa extra (nenhum asset deve ter <script>).
//   + multipass.
//
// Desligados de propósito:
//   convertPathData  -> preserva a forma "Mx yhWvHh-Wz" dos retângulos de pixel (sem curvas, sem arredondar).
//   convertShapeToPath -> não converte <rect> em <path>.
//   convertColors    -> mantém as cores exatas (#RRGGBB e currentColor) como foram desenhadas.
//   removeViewBox / removeDimensions -> não estão ativos: viewBox "0 0 L A" e width/height da grade ficam.
//   O atributo shape-rendering="crispEdges" não é valor padrão, então removeUnknownsAndDefaults o preserva.
//
// Plugin próprio (definido abaixo, sem dependências):
//   bakeTranslate -> nos logos vetorizados (traçados pelo VTracer) cada <path> vem com transform="translate(x y)".
//   Como o convertPathData está desligado, o SVGO não aplicaria esse transform. Este plugin soma o deslocamento
//   às coordenadas absolutas (M, L, C, S, Q, T, H, V, Z) e remove o atributo, sem arredondar nada.
//   Paths com comandos relativos ou outros tipos de transform ficam intactos (o check-brand acusa).

const decimals = (s) => (String(s).split('.')[1] ?? '').replace(/e.*/i, '').length;
const add = (a, b) => Number((Number(a) + b).toFixed(Math.max(decimals(a), decimals(b))));

function bakeTranslatePath(d, tx, ty) {
  const parts = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi);
  if (!parts || parts.some((p) => /^[a-y]$/.test(p))) return null; // comando relativo: não mexe
  let cmd = '', idx = 0; const out = [];
  for (const p of parts) {
    if (/^[a-zA-Z]$/.test(p)) { cmd = p; idx = 0; out.push(p); continue; }
    if (!/^[MLCSQTHV]$/.test(cmd)) return null;
    let v;
    if (cmd === 'H') v = add(p, tx);
    else if (cmd === 'V') v = add(p, ty);
    else v = add(p, idx % 2 === 0 ? tx : ty);
    idx++;
    out.push(String(v));
  }
  return out.join(' ').replace(/ ?([a-zA-Z]) ?/g, '$1');
}

const bakeTranslate = {
  name: 'bakeTranslate',
  fn: () => ({
    element: {
      enter(node) {
        if (node.name !== 'path' || !node.attributes.transform || !node.attributes.d) return;
        const m = node.attributes.transform.trim().match(/^translate\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?\s*\)$/);
        if (!m) return;
        const baked = bakeTranslatePath(node.attributes.d, Number(m[1]), Number(m[2] ?? 0));
        if (baked === null) return;
        node.attributes.d = baked;
        delete node.attributes.transform;
      },
    },
  }),
};

const config = {
  multipass: true,
  js2svg: { pretty: false },
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          convertPathData: false,
          convertShapeToPath: false,
          convertColors: false,
        },
      },
    },
    'removeTitle',
    'removeScripts',
    bakeTranslate,
  ],
};

export default config;
