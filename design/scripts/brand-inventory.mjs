#!/usr/bin/env node
// Gera public/brand/README.md: inventário de todos os assets de public/brand/** (Node puro, sem dependências).
// Determinístico: mesma árvore -> mesmo arquivo (ordem alfabética, sem datas).
//
// Uso: node design/scripts/brand-inventory.mjs
// Rode de novo sempre que public/brand mudar (inclusive quando a frente 01.1 entregar avatars/).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BRAND = path.join(ROOT, 'public', 'brand');
const OUT = path.join(BRAND, 'README.md');

// ---------- mapa de usos ----------
const GAME_NAMES = {
  memory: 'Jogo da memória', 'word-search': 'Caça-palavras', hangman: 'Forca', 'word-scramble': 'Palavra embaralhada',
  'match-pairs': 'Ligar pares', 'quick-quiz': 'Quiz relâmpago', 'fill-blank': 'Complete a frase', 'picture-word': 'Imagem → palavra',
  crossword: 'Palavras cruzadas', 'sentence-order': 'Ordene a frase', 'true-false': 'Verdadeiro ou falso', 'type-translation': 'Digite a tradução',
};
const NAV = { home: 'Início', study: 'Estudar', games: 'Jogos', ranking: 'Ranking', profile: 'Perfil' };
const GAMIFICATION = {
  'heart-full': 'Vida disponível (LivesBar)', 'heart-empty': 'Vida perdida (LivesBar)', 'xp-coin': 'XP (XPCounter, recompensas)',
  'streak-flame': 'Sequência de dias (StreakCounter)', 'streak-freeze': 'Protetor de sequência', star: 'Estrela / desempenho da rodada',
  trophy: 'Troféu / ranking', 'medal-gold': 'Pódio — 1º lugar', 'medal-silver': 'Pódio — 2º lugar', 'medal-bronze': 'Pódio — 3º lugar',
  lock: 'Etapa ou item bloqueado', timer: 'Tempo da rodada', 'level-badge': 'Nível do aluno', lightning: 'Combo / rapidez (ComboMeter)',
};
const ACTIONS = {
  bell: 'Lembretes e notificações', check: 'Confirmar / acerto', logout: 'Sair da conta', pause: 'Pausar jogo', play: 'Jogar / continuar',
  settings: 'Configurações', share: 'Compartilhar resultado', 'x-mark': 'Fechar / erro',
};
const FEATURES = { vocabulary: 'Vocabulário', review: 'Revisão espaçada', 'ai-tutor': 'Tutor de IA (Em breve)', chat: 'Chat entre alunos' };
const UI = {
  'arrow-left': 'voltar', 'arrow-right': 'avançar', 'chevron-left': 'anterior', 'chevron-right': 'próximo / abrir item',
  'chevron-down': 'expandir / select', close: 'fechar', plus: 'adicionar', check: 'confirmar / selecionado', search: 'buscar',
  copy: 'copiar (código da turma)', 'more-vertical': 'mais opções', send: 'enviar mensagem', flag: 'denunciar', block: 'bloquear usuário',
  trash: 'excluir', edit: 'editar', eye: 'mostrar senha', 'eye-off': 'ocultar senha', lightbulb: 'dica', shuffle: 'embaralhar',
  skip: 'pular', undo: 'desfazer', refresh: 'tentar de novo', info: 'informação', warning: 'aviso', mail: 'e-mail', lock: 'senha / bloqueado',
  user: 'perfil', users: 'turma / participantes', shield: 'moderação / admin', 'clipboard-list': 'relatórios / auditoria', book: 'conteúdo / lições',
  sliders: 'filtros / ajustes', download: 'baixar / exportar', 'share-ios': 'compartilhar (iOS, instalar PWA)',
  'add-to-home': 'adicionar à tela de início', 'wifi-off': 'sem internet', hash: 'sala / canal', message: 'mensagens', timer: 'tempo',
};
const EMBLEM_SYMBOLS = { crown: 'coroa', flame: 'chama', lightning: 'raio', mountain: 'montanha', planet: 'planeta', rocket: 'foguete', stars: 'estrelas', wave: 'onda' };
const EMBLEM_COLORS = { full: 'colorido (moldura dourada)', gray: 'cinza (indisponível / não selecionado)', navy: 'navy (placa escura, símbolo claro)' };
const ACHIEVEMENTS = {
  'first-lesson': 'primeira lição', 'streak-7-days': '7 dias seguidos', 'streak-30-days': '30 dias seguidos', 'words-100': '100 palavras',
  'words-500': '500 palavras', 'perfect-round': 'rodada perfeita', 'class-champion': 'campeão da turma', 'early-bird': 'estudo cedo',
  'night-owl-mode': 'estudo à noite', 'fast-talker': '50 mensagens enviadas no chat',
};
const POSES = {
  front: 'frente', 'three-quarter': 'três quartos', side: 'perfil', back: 'costas', happy: 'feliz', excited: 'empolgado',
  'correct-answer': 'acerto', 'wrong-answer-glitch': 'erro (glitch)', 'sad-encouraging': 'triste, encorajando', thinking: 'pensando',
  surprised: 'surpreso', sleeping: 'dormindo', 'streak-on-fire': 'sequência em chamas', trophy: 'com troféu',
};
const LOTTIE = {
  'correct-answer': 'Acerto, par encontrado', 'glitch-error': 'Erro, vida perdida', 'xp-coin-fly': 'XP indo para o contador',
  'level-up': 'Subiu de nível', 'bit-confetti': 'Rodada perfeita, conquista, etapa concluída', 'heart-break': 'Perdeu a última vida',
  'card-flip': 'Carta virando (jogo da memória)', 'streak-fire-loop': 'Contador de sequência (loop)',
};
const FIXED = {
  'logo/logo-horizontal.svg': 'Logo horizontal sobre fundo claro (cabeçalho, landing)',
  'logo/logo-horizontal-on-dark.svg': 'Logo horizontal sobre Night Navy (tema escuro)',
  'logo/logo-stacked.svg': 'Logo empilhado (entrada, telas centradas)',
  'logo/logo-mono-navy.svg': 'Logo monocromático Night Navy',
  'logo/logo-mono-white.svg': 'Logo monocromático branco (sobre cor forte ou foto)',
  'logo/symbol.svg': 'Símbolo B (espaços quadrados, avatar da marca)',
  'logo/symbol-white.svg': 'Símbolo B branco (sobre violeta ou navy)',
  'logo/app-icon.svg': 'Ícone do app, fundo violeta (fonte dos PNG)',
  'logo/app-icon-dark.svg': 'Ícone do app, fundo Night Navy',
  'logo/favicon.svg': 'Favicon vetorial',
  'pwa/favicon.ico': 'Favicon legado',
  'pwa/favicon-32.png': 'Favicon PNG',
  'pwa/apple-touch-icon.png': 'Ícone iOS (Adicionar à Tela de Início)',
  'pwa/icon-192.png': 'Manifest, purpose "any"',
  'pwa/icon-512.png': 'Manifest, purpose "any"',
  'pwa/icon-maskable-512.png': 'Manifest, purpose "maskable" (símbolo dentro da zona segura de 40 %)',
  'pwa/app-icon-1024.png': 'Ícone mestre 1024 (compartilhamento, lojas)',
  'pwa/app-icon-dark-1024.png': 'Ícone mestre 1024, fundo Night Navy',
};

function useOf(p) {
  if (FIXED[p]) return FIXED[p];
  if (p.startsWith('avatars/')) return 'Avatar de perfil — ver avatars.json';
  const dark = p.endsWith('-on-dark.svg');
  const base = path.basename(p).replace(/(-on-dark)?\.(svg|webp|json)$/, '');
  const suffix = dark ? ' — tema escuro' : '';
  let m;
  if ((m = p.match(/^logo\/motifs\/motif-(.+)\.svg$/))) return `Motivo pixel decorativo: ${m[1].replaceAll('-', ' ')}`;
  if ((m = base.match(/^(home|study|games|ranking|profile)-(active|inactive)$/)) && p.startsWith('icons/nav/'))
    return `BottomNav: ${NAV[m[1]]} (${m[2] === 'active' ? 'ativa' : 'inativa'})${suffix}`;
  if ((m = base.match(/^game-(.+)$/)) && GAME_NAMES[m[1]]) return `GameCard: ${GAME_NAMES[m[1]]}${suffix}`;
  if (p.startsWith('icons/gamification/') && GAMIFICATION[base]) return `${GAMIFICATION[base]}${suffix}`;
  if (p.startsWith('icons/actions/') && ACTIONS[base]) return `Ação: ${ACTIONS[base]}${suffix}`;
  if (p.startsWith('icons/features/') && FEATURES[base]) return `Recurso: ${FEATURES[base]}${suffix}`;
  if (p.startsWith('icons/ui/') && UI[base]) return `Glifo (currentColor): ${UI[base]}`;
  if ((m = base.match(/^(.+)-(full|gray|navy)$/)) && p.startsWith('emblems/')) return `Emblema de turma: ${EMBLEM_SYMBOLS[m[1]]} — ${EMBLEM_COLORS[m[2]]}`;
  if ((m = base.match(/^(.+)-(locked|unlocked)$/)) && p.startsWith('achievements/'))
    return `Conquista ${m[1]} (${ACHIEVEMENTS[m[1]]}) — ${m[2] === 'locked' ? 'bloqueada' : 'desbloqueada'}`;
  if ((m = base.match(/^bit-(.+)$/)) && p.startsWith('mascot/')) return `Mascote Bit: ${POSES[m[1]]}${p.endsWith('.webp') ? ' (WebP, image-rendering: pixelated)' : ''}`;
  if (p.startsWith('lottie/') && LOTTIE[base]) return `LottieEffect: ${LOTTIE[base]}`;
  return '—';
}

// ---------- dimensões nativas ----------
function dims(file, buf) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.svg') {
    const s = buf.toString('utf8');
    const vb = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    const w = s.match(/<svg\b[^>]*\swidth="([\d.]+)"/)?.[1], h = s.match(/<svg\b[^>]*\sheight="([\d.]+)"/)?.[1];
    if (!vb) return '?';
    const grid = `${vb[1]}×${vb[2]}`;
    return w && h && (w !== vb[1] || h !== vb[2]) ? `viewBox ${grid}, exibe ${w}×${h}` : grid;
  }
  if (ext === '.png') return `${buf.readUInt32BE(16)}×${buf.readUInt32BE(20)}`;
  if (ext === '.ico') {
    const n = buf.readUInt16LE(4);
    return Array.from({ length: n }, (_, i) => `${buf[6 + 16 * i] || 256}×${buf[7 + 16 * i] || 256}`).join(', ');
  }
  if (ext === '.webp') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return `${buf.readUInt16LE(26) & 0x3fff}×${buf.readUInt16LE(28) & 0x3fff}`;
    if (chunk === 'VP8L') {
      const b = buf.subarray(21, 25);
      return `${1 + (((b[1] & 0x3f) << 8) | b[0])}×${1 + (((b[3] & 0xf) << 10) | (b[2] << 2) | ((b[1] & 0xc0) >> 6))}`;
    }
    if (chunk === 'VP8X') return `${1 + buf.readUIntLE(24, 3)}×${1 + buf.readUIntLE(27, 3)}`;
    return '?';
  }
  if (ext === '.json') {
    try {
      const j = JSON.parse(buf.toString('utf8'));
      if ('layers' in j && 'w' in j) return `${j.w}×${j.h} (grade ${j.w / 4}×${j.h / 4}, ${j.op - j.ip} quadros, ${j.fr} fps)`;
    } catch { /* não é Lottie */ }
    return '—';
  }
  return '—';
}

// ---------- varredura ----------
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    return e.isDirectory() ? walk(f) : [f];
  });
}
const files = walk(BRAND)
  .map((f) => path.relative(BRAND, f).split(path.sep).join('/'))
  .filter((p) => p !== 'README.md')
  .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

const groups = new Map();
for (const p of files) {
  const dir = path.posix.dirname(p);
  if (!groups.has(dir)) groups.set(dir, []);
  const buf = fs.readFileSync(path.join(BRAND, p));
  groups.get(dir).push({ p, use: useOf(p), dims: dims(p, buf), bytes: buf.length });
}
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); // sem Intl: mesmo resultado em qualquer máquina
const kib = (n) => `${(n / 1024).toFixed(1).replace('.', ',')} KiB`;

let md = `# public/brand — inventário de assets

Gerado por \`node design/scripts/brand-inventory.mjs\`. Não edite à mão: rode o script de novo.
Regras de uso dos ícones (grades, tamanhos, tema escuro, acessibilidade): \`docs/design/icones.md\`.
URL pública = caminho sem \`public/\` (ex.: \`/brand/icons/games/game-hangman.svg\`).
Coluna "Grade / dimensões": SVG = viewBox nativo (exiba em múltiplos inteiros); PNG/WebP/ICO = pixels; Lottie = composição.

`;
let total = 0, totalBytes = 0;
const summary = [];
for (const [dir, rows] of groups) {
  const bytes = rows.reduce((s, r) => s + r.bytes, 0);
  total += rows.length; totalBytes += bytes;
  summary.push(`| \`${dir}/\` | ${rows.length} | ${fmt(bytes)} (${kib(bytes)}) |`);
  md += `## \`${dir}/\`\n\n| Caminho público | Uso | Grade / dimensões | Bytes |\n|---|---|---|---:|\n`;
  for (const r of rows) md += `| \`/brand/${r.p}\` | ${r.use} | ${r.dims} | ${fmt(r.bytes)} |\n`;
  md += `\n${rows.length} arquivos · ${fmt(bytes)} bytes\n\n`;
}
md += `## Totais\n\n| Pasta | Arquivos | Bytes |\n|---|---:|---:|\n${summary.join('\n')}\n| **Total** | **${total}** | **${fmt(totalBytes)} (${kib(totalBytes)})** |\n`;

const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
if (prev === md) console.log(`brand-inventory: sem mudanças (${total} arquivos)`);
else { fs.writeFileSync(OUT, md); console.log(`brand-inventory: README.md gravado (${total} arquivos, ${fmt(totalBytes)} bytes)`); }
