// 16/12/2026 · caso do dono ("3 vendas sem origem identificada" no celular; "tem venda em dobro ou sem origem?").
// Injeta a fixture ANÔNIMA do caso (tests/origem_caso_dono_fixture.mjs: dezembro, 23 vendas, 5 inbound, 7 via Paulo) no _rawDeals e confere, em 320/390/1366/1920 (Dash) e nas TVs (telão):
//  1) mesmas fatias, mesmos números e legenda sem corte no Dash e no telão; 2) soma das fatias = total; 3) cartão "Conferência de origem" (só Dash) diz que fecha e que nenhuma venda está em 2 fatias;
//  4) com vendas SEM origem (null) o aviso "sem origem registrada" aparece igual nos dois e nada corta/sobrepõe/rola na horizontal.
// Rodar: servidor estático na raiz do site (python3 -m http.server 8799) e  node t_origem_caso_dono.mjs  (só com `sysctl -n vm.loadavg` < 8). playwright-core: ver telao_lib.mjs.
process.env.TZ = 'America/Sao_Paulo';
import { chromium } from 'playwright-core';
import { abrir, ir, per, ori, EXE, BASE } from './telao_lib.mjs';
import { fixtura } from '../../../../tests/origem_caso_dono_fixture.mjs';
let falhas = 0; const falha = (m) => { falhas++; console.log('  FALHOU: ' + m); };
const brl = (t) => parseFloat(String(t).replace(/[^\d,]/g, '').replace(',', '.')) || 0;
const eff = (d) => { const sh = d.end_time && /T00:00:00(\.\d+)?(Z|\+00:00)$/.test(d.end_time); if (!sh || !d.won_at) return d.end_time || d.won_at || d.closed_at; return Math.abs((new Date(d.won_at) - new Date(d.end_time)) / 864e5) <= 2 ? d.won_at : d.end_time; };
const rows = (semOrigem) => fixtura().map((d) => { const o = Object.assign({}, d, { closed_at: eff(d) }); return o; }).map((o, i) => { if (semOrigem && (i === 0 || i === 9)) o.origin = null; return o; });
const INJETA = `(args) => { _period = 'custom'; _customFrom = '2026-12-01'; _customTo = '2026-12-16'; _originMode = 'both'; _rawDeals = args.rows; return loadData(false); }`;
const MEDE = `() => {
  const out = { itens: [...document.querySelectorAll('#origem-legend .orig-item')].filter(i => i.offsetParent).map(i => i.querySelector('.orig-i-name').firstChild.textContent.trim()) };
  out.centro = (document.querySelector('#origem-donut .orig-t2') || {}).textContent;
  out.foot = (document.getElementById('origem-foot') || {}).textContent;
  const lg = document.querySelector('#origem-legend'); out.cortado = [...document.querySelectorAll('#origem-legend .orig-i-name, #origem-legend .orig-i-l2, #origem-legend .orig-i-pc')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && /(hidden|clip)/.test(getComputedStyle(e).overflowX) && getComputedStyle(e).textOverflow === 'ellipsis').map(e => e.textContent.trim().slice(0, 20));
  out.legScroll = lg ? lg.scrollHeight - lg.clientHeight : 0; out.hscroll = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  const f = document.getElementById('origem-foot'); out.footCortado = f ? f.scrollWidth - f.clientWidth : 0;
  const c = document.querySelector('#origem-recon .rc-conf'); out.conf = c ? c.textContent : null;
  out.menorFonte = Math.min(...[...document.querySelectorAll('#origem-recon *, #origem-foot *')].filter(e => e.children.length === 0 && e.textContent.trim() && e.offsetParent).map(e => parseFloat(getComputedStyle(e).fontSize)));
  return out; }`;
const ESP = ['Outbound', 'SuperAgos', 'Recuperação', 'Inbound', 'Reposição', 'Reativação', 'Sucesso do Cliente'];
function confere(tag, r, sem, tv) {
  console.log(`  ${tag}:`, JSON.stringify({ itens: r.itens.length, centro: r.centro, foot: (r.foot || '').slice(0, 130), conf: r.conf && r.conf.slice(0, 60) }));
  if (ESP.some((n) => !r.itens.includes(n))) falha(`${tag}: faltam fatias na legenda: ${ESP.filter((n) => !r.itens.includes(n))}`);
  if (r.itens.length !== 7) falha(`${tag}: legenda deveria ter 7 itens (mesmas categorias no Dash, celular e TV), tem ${r.itens.length}`);
  const t = rows(sem).filter((d) => d.status === 'won' && d.funnel_id !== '916713' && /2026-12/.test(eff(d))).reduce((s, d) => s + d.value, 0);
  if (Math.abs(brl(r.centro) - Math.round(t)) > 1) falha(`${tag}: total da rosca ${r.centro} != soma esperada ${Math.round(t)}`);
  if (r.cortado.length) falha(`${tag}: texto cortado na legenda: ${r.cortado}`); if (r.legScroll > 1) falha(`${tag}: legenda rola (${r.legScroll})`);
  if (r.hscroll > 1) falha(`${tag}: rolagem horizontal ${r.hscroll}`); if (r.footCortado > 1 && !tv) falha(`${tag}: rodapé da rosca cortado (${r.footCortado})`);
  if (sem && !/sem origem registrada/.test(r.foot || '')) falha(`${tag}: venda sem origem não foi declarada no rodapé: ${r.foot}`);
  if (!sem && /sem origem registrada/.test(r.foot || '')) falha(`${tag}: aviso de sem origem apareceu sem venda sem origem`);
  if (!tv) {
    if (!r.conf) falha(`${tag}: cartão Conferência sem a linha de conferência`);
    else { if (!/Rosca do período: 23 vendas/.test(r.conf)) falha(`${tag}: conferência não diz 23 vendas: ${r.conf}`); if (!/nenhuma venda aparece em duas fatias/.test(r.conf)) falha(`${tag}: conferência sem 'nenhuma em duas fatias'`); if (sem && !/sem nenhuma origem registrada/.test(r.conf)) falha(`${tag}: conferência não declara a venda sem origem`); }
  }
  if (!tv && r.menorFonte < 12 - 0.01) falha(`${tag}: fonte menor que 12px (${r.menorFonte})`);
}
{ // Dash (celular e PC)
  const b = await chromium.launch({ executablePath: EXE });
  for (const [W, H] of [[320, 640], [390, 844], [1366, 768], [1920, 1080]]) for (const sem of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 800 }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(BASE + 'index.html?nc=' + Date.now(), { waitUntil: 'commit' }); await p.waitForFunction(() => typeof _rawDeals !== 'undefined' && _rawDeals && document.querySelector('#origem-recon .rc-chip'), null, { timeout: 90000 });
    await p.evaluate(eval(INJETA), { rows: rows(sem) }); await p.waitForTimeout(1500);
    await p.evaluate(() => { const e = document.querySelector('.pz-vb[data-pz="orig"]'); if (e) e.click(); }); await p.waitForTimeout(800);
    confere(`dash ${W}x${H}${sem ? ' (com venda sem origem)' : ''}`, await p.evaluate(eval(MEDE)), sem, false);
    if (errs.length) falha(`dash ${W}x${H}: erros de JS ${errs.join(' | ')}`);
    await ctx.close();
  }
  await b.close();
}
for (const [W, H] of [[1920, 1080], [1366, 768], [3840, 2160]]) for (const sem of [false, true]) { // telão
  const { b, p, f } = await abrir(W, H); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await ir(f(), 'vendas'); await f().evaluate(eval(INJETA), { rows: rows(sem) }); await p.waitForTimeout(1500);
  await f().evaluate(() => { const e = document.querySelector('.pz-vb[data-pz="orig"]'); if (e) e.click(); }); await p.waitForTimeout(800);
  confere(`telao ${W}x${H}${sem ? ' (com venda sem origem)' : ''}`, await f().evaluate(eval(MEDE)), sem, true);
  if (errs.length) falha(`telao ${W}x${H}: erros de JS ${errs.join(' | ')}`);
  await b.close();
}
console.log(falhas ? falhas + ' FALHA(S)' : 'OK caso do dono (Dash 320/390/1366/1920 + telao 1080p/768/4K)');
process.exit(falhas ? 1 : 0);
