#!/usr/bin/env node
// BitEnglish — contraste WCAG 2.2 de cada par fg/bg usado, nos temas claro e escuro. Sem dependências.
//
//   node design/tokens/contrast.mjs            imprime a tabela Markdown; sai com 1 se algum par reprovar
//   node design/tokens/contrast.mjs --write    também atualiza docs/design/brand-guide.md entre
//                                              <!-- contrast:start --> e <!-- contrast:end -->
//
// Categorias e mínimos:
//   texto        4,5:1  (WCAG 1.4.3, texto normal)
//   texto grande 3:1    (≥ 24px, ou ≥ 18,66px em negrito — 1.4.3)
//   componente   3:1    (bordas de controle, foco, indicadores, preenchimentos de progresso — 1.4.11)
//   inativo      3:1    (regra interna: a WCAG isenta componentes inativos, o BitEnglish pede 3:1 mesmo assim)
// Cores com alfa são compostas sobre o fundo indicado em "sobre" antes do cálculo.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTokens, resolve, colorToHex, TokenError } from './lib/tokens.mjs';
import { contrastRatio, compositeOver } from './lib/color.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolvePath(HERE, '..', '..');
const GUIDE = join(REPO, 'docs', 'design', 'brand-guide.md');

const MIN = { texto: 4.5, 'texto grande': 3, componente: 3, inativo: 3 };

// [primeiro plano, fundo, categoria, { over?: fundo de composição, themes?: ['light'|'dark'], note? }]
const SURFACES = ['color.bg.canvas', 'color.bg.surface', 'color.bg.surface-raised'];
const TEXT_FG = ['default', 'muted', 'brand', 'link', 'success', 'danger', 'warning', 'info'];

function pairs() {
  const P = [];
  const add = (fg, bg, cat, opt = {}) => P.push({ fg, bg, cat, ...opt });

  // 1. Texto de superfície sobre os três fundos principais (+ rebaixado para default/muted)
  for (const f of TEXT_FG) for (const b of SURFACES) add(`color.fg.${f}`, b, 'texto');
  for (const f of ['default', 'muted', 'brand']) add(`color.fg.${f}`, 'color.bg.surface-sunken', 'texto');

  // 2. fg.on-* sobre o bg correspondente (inclui hover/pressed)
  for (const b of ['brand', 'brand-hover', 'brand-pressed']) add('color.fg.on-brand', `color.bg.${b}`, 'texto');
  add('color.fg.on-success', 'color.bg.success', 'texto');
  for (const b of ['danger', 'danger-hover', 'danger-pressed']) add('color.fg.on-danger', `color.bg.${b}`, 'texto');
  add('color.fg.on-warning', 'color.bg.warning', 'texto');
  add('color.fg.on-info', 'color.bg.info', 'texto');
  add('color.fg.on-xp', 'color.bg.xp', 'texto');
  add('color.fg.inverse', 'color.bg.inverse', 'texto');

  // 3. Texto de estado sobre o fundo suave do mesmo estado (alerta inline)
  for (const s of ['success', 'danger', 'warning', 'info']) {
    add(`color.fg.${s}`, `color.bg.${s}-subtle`, 'texto');
    add('color.fg.default', `color.bg.${s}-subtle`, 'texto');
  }
  add('color.fg.brand', 'color.bg.brand-subtle', 'texto');
  add('color.fg.brand', 'color.bg.brand-muted', 'texto');
  add('color.fg.default', 'color.bg.brand-subtle', 'texto');
  add('color.fg.disabled', 'color.bg.disabled', 'inativo');

  // 4. Bordas de controle, foco e estados (componente)
  for (const b of ['color.bg.canvas', 'color.bg.surface', 'color.bg.surface-raised', 'color.bg.surface-sunken']) {
    add('color.border.strong', b, 'componente');
    add('color.border.focus', b, 'componente');
    add('focus-ring.color', b, 'componente');
  }
  for (const s of ['brand', 'success', 'danger']) for (const b of ['color.bg.canvas', 'color.bg.surface']) add(`color.border.${s}`, b, 'componente');

  // 5. Botões
  for (const v of ['primary', 'secondary', 'danger']) {
    for (const st of ['bg', 'bg-hover', 'bg-pressed']) add(`button.${v}.fg`, `button.${v}.${st}`, 'texto');
  }
  add('button.ghost.fg', 'button.ghost.bg', 'texto', { over: 'color.bg.surface' });
  add('button.ghost.fg', 'button.ghost.bg', 'texto', { over: 'color.bg.canvas' });
  add('button.ghost.fg', 'button.ghost.bg-hover', 'texto');
  add('button.ghost.fg', 'button.ghost.bg-pressed', 'texto');
  add('button.secondary.border', 'color.bg.surface', 'componente');
  add('button.secondary.border', 'color.bg.canvas', 'componente');
  add('button.danger.border', 'color.bg.surface', 'componente');
  add('button.primary.bg', 'color.bg.canvas', 'componente', { note: 'limite do CTA primário sobre a página' });

  // 6. Campo de texto
  add('input.fg', 'input.bg', 'texto');
  add('input.placeholder', 'input.bg', 'texto');
  for (const b of ['input.bg', 'color.bg.surface', 'color.bg.canvas']) {
    add('input.border', b, 'componente');
    add('input.border-focus', b, 'componente');
    add('input.border-error', b, 'componente');
  }

  // 7. Abas, chips, selos, navegação inferior
  add('tab.fg', 'tab.bg', 'texto');
  add('tab.fg-selected', 'tab.bg-selected', 'texto');
  add('tab.bg-selected', 'tab.bg', 'componente', { note: 'aba selecionada × não selecionada' });
  add('chip.fg', 'chip.bg', 'texto');
  add('chip.fg-selected', 'chip.bg-selected', 'texto');
  add('chip.border', 'color.bg.surface', 'componente');
  add('chip.bg-selected', 'chip.bg', 'componente', { note: 'chip selecionado × não selecionado' });
  for (const b of ['xp', 'streak', 'new', 'admin', 'coming-soon']) add(`badge.${b}.fg`, `badge.${b}.bg`, 'texto');
  add('bottom-nav.fg', 'bottom-nav.bg', 'texto');
  add('bottom-nav.fg-active', 'bottom-nav.bg', 'texto');
  add('bottom-nav.indicator', 'bottom-nav.bg', 'componente');

  // 8. Jogo
  add('game-tile.back-fg', 'game-tile.back', 'texto');
  add('game-tile.front-fg', 'game-tile.front', 'texto');
  add('game-tile.front-fg', 'game-tile.selected', 'texto');
  add('game-tile.state-fg', 'game-tile.correct', 'texto');
  add('game-tile.state-fg', 'game-tile.wrong', 'texto');
  add('game-tile.disabled-fg', 'game-tile.disabled', 'inativo');
  add('game-tile.border', 'color.bg.canvas', 'componente');
  add('game-tile.border', 'color.bg.surface', 'componente');
  add('color.border.success', 'game-tile.front', 'componente', { note: 'contorno do tile certo (além do ícone)' });
  add('color.border.danger', 'game-tile.front', 'componente', { note: 'contorno do tile errado (além do ícone)' });

  // 9. Progresso
  add('progress.fill', 'progress.track', 'componente');
  add('progress.fill', 'color.bg.surface', 'componente');
  add('progress.fill-success', 'progress.track', 'componente');
  add('progress.fill-success', 'color.bg.surface', 'componente');

  // 10. Chat, toast, sheet
  add('chat-bubble.own-fg', 'chat-bubble.own-bg', 'texto');
  add('chat-bubble.other-fg', 'chat-bubble.other-bg', 'texto');
  add('chat-bubble.system-fg', 'chat-bubble.system-bg', 'texto');
  add('chat-bubble.removed-fg', 'chat-bubble.other-bg', 'texto');
  add('chat-bubble.removed-fg', 'color.bg.canvas', 'texto');
  add('toast.fg', 'toast.bg', 'texto');
  add('color.fg.default', 'sheet.bg', 'texto');

  // 11. Pódio (número em Pixelify ≥ 24px sobre o bloco) e placa do mascote
  for (const p of ['gold', 'silver', 'bronze']) add('color.fg.on-warning', `podium.${p}`, 'texto grande');
  add('mascot-plate.bg', 'color.decor.navy', 'componente', { themes: ['dark'], note: 'placa × corpo quase preto do Bit' });
  add('mascot-plate.bg', 'color.bg.canvas', 'componente', { themes: ['dark'], note: 'placa × fundo Night Navy' });
  return P;
}

function lookup(tokens, p) {
  for (const layer of ['semantic', 'component']) if (tokens.has(`${layer}.${p}`)) return `${layer}.${p}`;
  throw new TokenError(`par de contraste cita token inexistente: ${p}`);
}

function colorOf(tokens, p, mode, over) {
  const path = lookup(tokens, p);
  const { entry, value } = resolve(tokens, path, mode);
  if (entry.type !== 'color') throw new TokenError(`${p} não é cor`);
  const { hex, alpha } = colorToHex(value);
  if (alpha >= 1) return { hex, label: hex };
  if (!over) throw new TokenError(`${p} tem alfa ${alpha}; informe "over" no par`);
  const base = colorOf(tokens, over, mode);
  return { hex: compositeOver(hex, alpha, base.hex), label: `${hex}@${alpha} sobre ${base.hex}` };
}

const fmt = (x) => x.toFixed(2).replace('.', ',');

export function evaluate(tokensFile) {
  const { tokens } = loadTokens(tokensFile);
  const rows = [];
  for (const theme of ['light', 'dark']) {
    const mode = theme === 'dark' ? 'dark' : undefined;
    for (const pr of pairs()) {
      if (pr.themes && !pr.themes.includes(theme)) continue;
      const bg = colorOf(tokens, pr.bg, mode, pr.over);
      const fg = colorOf(tokens, pr.fg, mode, pr.over);
      const ratio = contrastRatio(fg.hex, bg.hex);
      const min = MIN[pr.cat];
      rows.push({ theme, ...pr, fgHex: fg.label, bgHex: bg.label, ratio, min, ok: ratio >= min - 1e-9 });
    }
  }
  return rows;
}

export function markdown(rows) {
  const out = [];
  const fails = rows.filter((r) => !r.ok);
  out.push(
    `Gerado por \`node design/tokens/contrast.mjs --write\` a partir de \`design/tokens/tokens.json\`. ` +
      `${rows.length} pares verificados (${rows.filter((r) => r.theme === 'light').length} no claro, ${rows.filter((r) => r.theme === 'dark').length} no escuro); ` +
      `${fails.length ? `**${fails.length} reprovados**` : 'todos aprovados'}. ` +
      'Mínimos: texto 4,5:1 · texto grande 3:1 · componente/foco 3:1 · inativo 3:1 (regra interna).',
    '',
  );
  for (const theme of ['light', 'dark']) {
    out.push(`**Tema ${theme === 'light' ? 'claro (fundo Cloud White)' : 'escuro (fundo Night Navy)'}**`, '');
    out.push('| Primeiro plano | Fundo | Cores | Razão | Mín. | Categoria | Resultado |', '|---|---|---|---:|---:|---|---|');
    for (const r of rows.filter((x) => x.theme === theme)) {
      const bg = r.over ? `${r.bg} (sobre ${r.over})` : r.bg;
      const note = r.note ? ` — ${r.note}` : '';
      out.push(`| \`${r.fg}\` | \`${bg}\`${note} | ${r.fgHex} / ${r.bgHex} | ${fmt(r.ratio)} | ${fmt(r.min)} | ${r.cat} | ${r.ok ? 'aprovado' : '**REPROVADO**'} |`);
    }
    out.push('');
  }
  return out.join('\n');
}

function main() {
  const write = process.argv.includes('--write');
  const rows = evaluate(join(HERE, 'tokens.json'));
  const md = markdown(rows);
  console.log(md);
  if (write) {
    const guide = readFileSync(GUIDE, 'utf8');
    const re = /(<!-- contrast:start -->)[\s\S]*?(<!-- contrast:end -->)/;
    if (!re.test(guide)) throw new TokenError('marcadores <!-- contrast:start --> / <!-- contrast:end --> não encontrados no brand-guide.md');
    writeFileSync(GUIDE, guide.replace(re, `$1\n${md}\n$2`));
    console.error('Tabela atualizada em docs/design/brand-guide.md');
  }
  const fails = rows.filter((r) => !r.ok);
  if (fails.length) {
    console.error(`\n${fails.length} par(es) reprovado(s):`);
    for (const f of fails) console.error(`  [${f.theme}] ${f.fg} sobre ${f.bg}: ${fmt(f.ratio)} < ${fmt(f.min)} (${f.cat})`);
    process.exit(1);
  }
  console.error(`OK: ${rows.length} pares aprovados.`);
}

try {
  main();
} catch (e) {
  if (e instanceof TokenError) {
    console.error(`Erro: ${e.message}`);
    process.exit(1);
  }
  throw e;
}
