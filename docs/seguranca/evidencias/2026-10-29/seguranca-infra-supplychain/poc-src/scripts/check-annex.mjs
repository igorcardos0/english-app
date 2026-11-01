// Checagem de consistência do anexo (marcadores, IDs, faixas, referências cruzadas, donos, matriz de risco).
import { readFileSync } from 'node:fs';
const t = readFileSync(process.argv[2], 'utf8').replace(/\r/g, '');
const lines = t.split('\n');
const errs = [];
const order = ['6.9', '6.10', '7.2', '7.3', '8', '9'];
const pos = {};
for (const k of order) {
  for (const kind of ['BEGIN', 'END']) {
    const m = `<!-- ${kind}:${k} -->`;
    const idx = lines.map((l, i) => (l === m ? i : -1)).filter((i) => i >= 0);
    const occ = t.split(m).length - 1;
    if (idx.length !== 1 || occ !== 1) errs.push(`${m}: ${idx.length} linhas sozinhas / ${occ} ocorrências`);
    pos[`${kind}:${k}`] = idx[0];
  }
  if (!(pos[`BEGIN:${k}`] < pos[`END:${k}`])) errs.push(`ordem BEGIN/END ${k}`);
}
for (let i = 1; i < order.length; i++) if (!(pos[`END:${order[i - 1]}`] < pos[`BEGIN:${order[i]}`])) errs.push(`ordem dos blocos ${order[i - 1]} -> ${order[i]}`);
const block = (k) => lines.slice(pos[`BEGIN:${k}`] + 1, pos[`END:${k}`]);
// fora dos marcadores: só título + 1 parágrafo
const outside = lines.filter((l, i) => !order.some((k) => i >= pos[`BEGIN:${k}`] && i <= pos[`END:${k}`])).filter((l) => l.trim());
if (outside.length > 2) errs.push(`fora dos marcadores há ${outside.length} linhas não vazias (esperado: título + 1 parágrafo)`);
// títulos dentro dos blocos >= ####
for (const k of order) { let fence = false; for (const l of block(k)) { if (/^```/.test(l)) fence = !fence; else if (!fence && /^#{1,3} /.test(l)) errs.push(`título < #### no bloco ${k}: ${l}`); } }
const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<![\\])\|/).map((c) => c.trim());
// 7.2 e 7.3: só linhas de tabela SR
const srRows = {};
for (const k of ['7.2', '7.3']) for (const l of block(k)) {
  if (!l.trim()) continue;
  if (!/^\| SR-(FE|IN)-\d\d \|/.test(l)) { errs.push(`linha não-SR no bloco ${k}: ${l.slice(0, 60)}`); continue; }
  const c = cells(l);
  if (c.length !== 8) errs.push(`${c[0]}: ${c.length} colunas (esperado 8)`);
  if (srRows[c[0]]) errs.push(`SR duplicado ${c[0]}`);
  srRows[c[0]] = c;
  const n = Number(c[0].slice(6));
  if (k === '7.2' && !(c[0].startsWith('SR-FE-') && n >= 50 && n <= 69)) errs.push(`faixa ${c[0]}`);
  if (k === '7.3' && !(c[0].startsWith('SR-IN-') && n >= 30 && n <= 69)) errs.push(`faixa ${c[0]}`);
  if (!['Must', 'Should'].includes(c[2])) errs.push(`${c[0]} prioridade ${c[2]}`);
  if (!['lead-dados', 'lead-frontend', 'lead-infra'].includes(c[3])) errs.push(`${c[0]} dono ${c[3]}`);
  if (!/^[0-5]$/.test(c[4])) errs.push(`${c[0]} onda ${c[4]}`);
  if (!/T-(HDR|SC|PLT)-\d\d/.test(c[5])) errs.push(`${c[0]} sem ameaça`);
  if (c[6].length < 25) errs.push(`${c[0]} como verificar curto`);
}
// ameaças
const matrix = { Baixa: { Baixo: 'Baixo', Médio: 'Baixo', Alto: 'Médio', Crítico: 'Alto' }, Média: { Baixo: 'Baixo', Médio: 'Médio', Alto: 'Alto', Crítico: 'Crítico' }, Alta: { Baixo: 'Médio', Médio: 'Alto', Alto: 'Crítico', Crítico: 'Crítico' } };
const threats = {};
for (const k of ['6.9', '6.10']) for (const l of block(k)) {
  if (!/^\| T-/.test(l)) continue;
  const c = cells(l);
  if (c.length !== 11) errs.push(`${c[0]}: ${c.length} colunas (esperado 11)`);
  if (threats[c[0]]) errs.push(`ameaça duplicada ${c[0]}`);
  threats[c[0]] = c;
  if (k === '6.9' && !/^T-HDR-\d\d$/.test(c[0])) errs.push(`prefixo ${c[0]} em 6.9`);
  if (k === '6.10' && !/^T-(SC|PLT)-\d\d$/.test(c[0])) errs.push(`prefixo ${c[0]} em 6.10`);
  if (!['lead-dados', 'lead-frontend', 'lead-infra'].includes(c[9])) errs.push(`${c[0]} dono ${c[9]}`);
  const exp = matrix[c[4]]?.[c[5]];
  if (exp !== c[6]) errs.push(`${c[0]} risco ${c[4]}×${c[5]} = ${exp}, escrito ${c[6]}`);
  if (!['Baixo', 'Médio', 'Alto', 'Crítico'].includes(c[10])) errs.push(`${c[0]} residual ${c[10]}`);
  const reqs = c[8].match(/SR-(FE|IN|DA)-\d\d/g) ?? [];
  if (!reqs.length) errs.push(`${c[0]} sem requisito`);
  for (const r of reqs) if (!srRows[r]) errs.push(`${c[0]} cita ${r} inexistente no anexo`);
  if (!c[7] || c[7].length < 20) errs.push(`${c[0]} sem mitigação`);
}
// todo SR citado por >=1 ameaça (coluna Requisitos) e as ameaças listadas no SR existem
for (const [id, c] of Object.entries(srRows)) {
  const citing = Object.values(threats).filter((tc) => (tc[8].match(/SR-(FE|IN)-\d\d/g) ?? []).includes(id)).map((tc) => tc[0]);
  if (!citing.length) errs.push(`${id} não é citado por nenhuma ameaça`);
  for (const tid of c[5].match(/T-(HDR|SC|PLT)-\d\d/g) ?? []) {
    if (!threats[tid]) errs.push(`${id} cita ameaça inexistente ${tid}`);
    else if (!(threats[tid][8].match(/SR-(FE|IN)-\d\d/g) ?? []).includes(id)) errs.push(`${id} cita ${tid}, mas ${tid} não cita ${id}`);
  }
}
if (/\b(TBD|TODO)\b/.test(t) || /a definir/i.test(t)) errs.push('contém TBD/TODO/a definir');
if (!/camera=\(\), microphone=\(\), geolocation=\(\)/.test(t)) errs.push('Permissions-Policy sem câmera/microfone/geolocalização');
if (/\*\.supabase\.co/.test(t.replace(/`connect-src https:\/\/\*\.supabase\.co`/g, '').replace(/curinga `\*\.supabase\.co`/g, ''))) console.log('aviso: menção a *.supabase.co (verificar se é só como contraexemplo)');
console.log(`ameaças: ${Object.keys(threats).length} (T-HDR ${Object.keys(threats).filter((k) => k.startsWith('T-HDR')).length}, T-SC ${Object.keys(threats).filter((k) => k.startsWith('T-SC')).length}, T-PLT ${Object.keys(threats).filter((k) => k.startsWith('T-PLT')).length})`);
console.log(`requisitos: ${Object.keys(srRows).length} (SR-FE ${Object.keys(srRows).filter((k) => k.startsWith('SR-FE')).length}, SR-IN ${Object.keys(srRows).filter((k) => k.startsWith('SR-IN')).length}); Must=${Object.values(srRows).filter((c) => c[2] === 'Must').length} Should=${Object.values(srRows).filter((c) => c[2] === 'Should').length}`);
console.log(errs.length ? `ERROS (${errs.length}):\n- ${errs.join('\n- ')}` : 'OK: nenhum erro de consistência');
process.exit(errs.length ? 1 : 0);
