// TESTE da aba SUCESSO no telão (15/12/2026, Robert: "6 vendas" com 5 linhas visíveis, blocos de baixo escondidos atrás do rodapé, rótulos cortados).
// Uso: servir a raiz do repo (python3 -m http.server 8841 --bind 127.0.0.1) e rodar:
//   DASH_BASE=http://127.0.0.1:8841/dash/geral/ node t_cs_telao.mjs [W H] [pesado]
// Sem DASH_FIXTURES: usa o fixture sintético cs_fixture.mjs (nenhum dado real). "pesado" = muitas linhas/motivos (prova que a rolagem alcança TUDO).
// Confere, para cada página do telão: contagem do cabeçalho == linhas alcançáveis (visíveis ou após rolar pelo LB_SCROLL), nada abaixo do rodapé,
// nenhum texto com reticências/corte, fonte mínima, KPIs sempre na tela, cartão expandido (⤢) com a lista inteira, e que o motor de rolagem de fato chega ao fim.
import { chromium } from 'playwright-core';
import { EXE, BASE } from './telao_lib.mjs';
import { fixtureCs } from './cs_fixture.mjs';
const W = +(process.argv[2] || 1600), H = +(process.argv[3] || 810), PESADO = process.argv[4] === 'pesado';
const FX = fixtureCs(PESADO ? { viaRep: 41, q: 63, vd: 38, perd: 29 } : {});
const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
let falhas = 0, ok = 0; const t = (c, m) => { if (c) ok++; else { falhas++; console.log('  FALHOU [' + W + 'x' + H + (PESADO ? ' pesado' : '') + ']: ' + m); } };
const b = await chromium.launch({ executablePath: EXE });
const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); p.errs = [];
p.on('pageerror', e => p.errs.push('PAGEERROR ' + e.message.slice(0, 160)));
await p.route(/dash-geral-bridge.*\/rest\/v1\/dash_geral_deals/, r => r.fulfill({ status: 200, headers: { ...cors, 'content-range': '0-' + (FX.deals.length - 1) + '/' + FX.deals.length }, contentType: 'application/json', body: JSON.stringify(FX.deals) }));
await p.route(/dash-geral-bridge.*\/api\/table/, r => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ rows: FX.deals }) }));
await p.route(/dash-geral-bridge.*\/rest\/v1\/(?!dash_geral_deals)/, r => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '[]' }));
await p.route(/gs-agendor-worker|ga4-dash-cache|bia-dash-sync/, r => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{}' }));
await p.goto(BASE + 'telao/index.html?rot=0', { waitUntil: 'commit' }); await p.waitForTimeout(6500);
const f = p.frames().find(x => x !== p.mainFrame()) || p;
await f.evaluate(() => document.querySelector('.ochip[data-v="cs"]').click()); await p.waitForTimeout(1500);
t(await f.evaluate(() => window.__pg.count()) === 2, 'a aba SUCESSO deve ter 2 paginas');

// medição de uma página: devolve tudo que o teste precisa
const MEDE = () => {
  const root = document.getElementById('cs-root'), ft = document.querySelector('footer').getBoundingClientRect(), out = { cards: [], ks: 0, fonte: 99, corte: [], ell: [], rootB: root.getBoundingClientRect().bottom, footTop: ft.top, hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  const vis = e => e.offsetParent !== null;
  out.ks = [...root.querySelectorAll('.cs-k')].filter(vis).length;
  root.querySelectorAll('*').forEach(e => {
    if (!vis(e)) return; const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    if ([...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim())) out.fonte = Math.min(out.fonte, parseFloat(cs.fontSize));
    if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.ell.push(e.className + ' ' + e.textContent.trim().slice(0, 30));
    if (/hidden|clip/.test(cs.overflowX) && !e.classList.contains('cs-sc') && e.scrollWidth > e.clientWidth + 1) out.corte.push('H ' + e.className + ' ' + e.textContent.trim().slice(0, 30));
    if (/hidden|clip/.test(cs.overflowY) && !e.classList.contains('cs-sc') && e.scrollHeight > e.clientHeight + 1) out.corte.push('V ' + e.className + ' ' + e.textContent.trim().slice(0, 30));
    if (e.classList.contains('cs-sc') && e.getBoundingClientRect().bottom > ft.top + 0.5) out.corte.push('lista sob o rodape ' + e.id);
    if (e.classList.contains('cs-sc') && e.scrollWidth > e.clientWidth + 1) out.corte.push('H-sc ' + e.id);
    if (r.width > 0 && r.bottom > ft.top + 0.5 && !e.closest('.cs-sc') && e.closest('.cs-card,.cs-k,.cs-head,.cs-aviso')) out.corte.push('sob o rodape: ' + e.className + ' ' + e.textContent.trim().slice(0, 25));
  });
  root.querySelectorAll('.cs-card').forEach(c => {
    if (!vis(c)) return; const r = c.getBoundingClientRect(), tit = c.querySelector('.cs-ct').textContent.trim(), cs = c.querySelector('.cs-cs'), sc = c.querySelector('.cs-sc');
    const o = { tit, sub: cs ? cs.textContent.trim() : '', bottom: r.bottom, h: r.height, id: sc ? sc.id : null, rows: 0, soma: 0, alcancaveis: 0, plan: null, max: 0, ch: 0 };
    if (sc) {
      const linhas = [...(sc.children.length === 1 && sc.children[0].tagName === 'TABLE' ? sc.children[0].tBodies[0].rows : sc.children)];
      o.rows = linhas.length; linhas.forEach(l => { const n = l.querySelector('.n'); if (n) o.soma += +n.textContent; });
      o.max = sc.scrollHeight - sc.clientHeight; o.ch = sc.clientHeight; o.plan = window.LB_SCROLL._plan(sc.id);
      const th = sc.querySelector('thead'), hd = th ? th.getBoundingClientRect().height : 0, seen = new Set();
      const pos = [0].concat(o.plan || [], [o.max]).filter((v, i, a) => v >= 0 && a.indexOf(v) === i);
      const ant = sc.scrollTop;
      pos.forEach(pp => { sc.scrollTop = pp; const cr = sc.getBoundingClientRect(); linhas.forEach((l, i) => { const lr = l.getBoundingClientRect(); if (lr.top >= cr.top + hd - 1.5 && lr.bottom <= cr.bottom + 1.5) seen.add(i); }); });
      sc.scrollTop = ant; o.alcancaveis = seen.size;
    }
    out.cards.push(o);
  });
  return out;
};
const nums = s => (s.match(/\d+/) || [0])[0];
const esperado = FX.esperado;
for (const pg of [1, 2]) {
  await f.evaluate(k => window.__pg.set(k, true), pg); await p.waitForTimeout(900);
  const m = await f.evaluate(MEDE);
  t(m.ks === 4, `p${pg}: 4 KPIs sempre na tela (achou ${m.ks})`);
  t(m.rootB <= m.footTop + 0.5, `p${pg}: area da aba (${Math.round(m.rootB)}) passa do rodape (${Math.round(m.footTop)})`);
  t(m.fonte >= 9.99, `p${pg}: fonte ${m.fonte}px menor que 10`);
  t(m.hscroll <= 0, `p${pg}: rolagem horizontal ${m.hscroll}`);
  t(!m.ell.length, `p${pg}: reticencias: ${m.ell.join(' | ')}`);
  t(!m.corte.length, `p${pg}: corte/sobreposicao: ${m.corte.slice(0, 4).join(' | ')}`);
  m.cards.forEach(c => {
    t(c.bottom <= m.footTop + 0.5, `p${pg} "${c.tit}": termina em ${Math.round(c.bottom)} abaixo do rodape ${Math.round(m.footTop)}`);
    t(c.h >= 60, `p${pg} "${c.tit}": cartao achatado (${Math.round(c.h)}px)`);
    if (c.id) t(c.alcancaveis === c.rows, `p${pg} "${c.tit}": ${c.alcancaveis} de ${c.rows} linhas alcancaveis (plano ${JSON.stringify(c.plan)}, max ${c.max})`);
    const n = +nums(c.sub);
    if (/representantes/i.test(c.tit)) { t(n === esperado.viaRep && c.rows === n, `"${c.tit}": cabecalho ${n}, linhas ${c.rows}, esperado ${esperado.viaRep}`); }
    else if (/Qualificados e vendas/i.test(c.tit)) { t(n === esperado.qualificados + esperado.vd && c.rows === n, `"${c.tit}": cabecalho ${n}, linhas ${c.rows}, esperado ${esperado.qualificados + esperado.vd}`); }
    else if (/Perdidos/i.test(c.tit)) { t(n === esperado.perdidos && c.soma === n, `"${c.tit}": cabecalho ${n}, soma das barras ${c.soma}, esperado ${esperado.perdidos}`); }
    else if (/cadência/i.test(c.tit)) { t(n === esperado.cadencia && c.soma === n, `"${c.tit}": cabecalho ${n}, soma das barras ${c.soma}, esperado ${esperado.cadencia}`); }
  });
  const titulos = m.cards.map(c => c.tit).join('|');
  if (pg === 1) t(/Perdidos/.test(titulos) && /cadência/i.test(titulos) && /representantes/.test(titulos) && /Indisponível/.test(titulos), 'p1 sem todos os cartoes: ' + titulos);
  if (pg === 2) t(/Qualificados e vendas/.test(titulos), 'p2 sem o cartao de qualificados: ' + titulos);
}

// cartão expandido (⤢): toda lista completa, sem reticências, sem rolagem horizontal
for (const pg of [1, 2]) {
  await f.evaluate(k => window.__pg.set(k, true), pg); await p.waitForTimeout(700);
  const n = await f.evaluate(() => [...document.querySelectorAll('#cs-root .cs-card')].filter(c => c.offsetParent !== null).length);
  for (let i = 0; i < n; i++) {
    const info = await f.evaluate(i => { const c = [...document.querySelectorAll('#cs-root .cs-card')].filter(c => c.offsetParent !== null)[i]; const bt = c.querySelector('.xp-btn'); if (!bt) return null; const tit = c.querySelector('.cs-ct').textContent.trim(), cs = c.querySelector('.cs-cs'); bt.click(); return { tit, sub: cs ? cs.textContent.trim() : '' }; }, i);
    if (!info) { t(false, `p${pg} cartao ${i}: sem botao ⤢`); continue; }
    await p.waitForTimeout(500);
    const x = await f.evaluate(() => { const ov = document.getElementById('expandOverlay'), body = document.getElementById('expandModalBody'); if (!ov.classList.contains('show')) return { aberto: false };
      const linhas = body.querySelectorAll('tbody tr,.cs-bar'); let ell = 0, fonte = 99; body.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e); if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) ell++; if ([...e.childNodes].some(q => q.nodeType === 3 && q.textContent.trim())) fonte = Math.min(fonte, parseFloat(cs.fontSize)); });
      const bars = [...body.querySelectorAll('.cs-bar .l')].filter(l => l.scrollHeight > l.clientHeight + 1 || l.scrollWidth > l.clientWidth + 1).length;
      const r = { aberto: true, linhas: linhas.length, ell, bars, fonte, hscroll: body.scrollWidth - body.clientWidth, soma: [...body.querySelectorAll('.cs-bar .n')].reduce((s, e) => s + (+e.textContent || 0), 0) };
      document.getElementById('expandModalClose').click(); return r; });
    t(x.aberto, `⤢ "${info.tit}" nao abriu`); if (!x.aberto) continue;
    const n0 = +nums(info.sub);
    if (/representantes|Qualificados e vendas/.test(info.tit)) t(x.linhas === n0, `⤢ "${info.tit}": ${x.linhas} linhas no painel, cabecalho ${n0}`);
    if (/Perdidos|cadência/i.test(info.tit)) t(x.soma === n0, `⤢ "${info.tit}": soma ${x.soma}, cabecalho ${n0}`);
    t(x.ell === 0 && x.bars === 0, `⤢ "${info.tit}": texto cortado no painel (${x.ell} reticencias, ${x.bars} rotulos)`);
    t(x.hscroll <= 2, `⤢ "${info.tit}": rolagem horizontal ${x.hscroll}`);
    t(x.fonte >= 9.99, `⤢ "${info.tit}": fonte ${x.fonte}`);
    await p.waitForTimeout(250);
  }
}

// o motor de rolagem de fato chega ao fim de cada lista longa (tempo acelerado) e a posição sobrevive à renovação dos dados
await f.evaluate(() => window.LB_SCROLL._scale(0.04)); await f.evaluate(() => window.__pg.set(2, true));
const longas = await f.evaluate(() => [...document.querySelectorAll('#cs-root .cs-sc')].filter(e => e.offsetParent !== null && e.scrollHeight > e.clientHeight + 2).map(e => e.id));
if (PESADO) t(longas.length >= 1, 'pesado: esperava lista que precisa rolar na pagina 2');
for (const id of longas) {
  let chegou = false, passos = 0, ultimo = -1;
  for (let k = 0; k < 120 && !chegou; k++) { await p.waitForTimeout(150); const s = await f.evaluate(id => { const e = document.getElementById(id); return [e.scrollTop, e.scrollHeight - e.clientHeight]; }, id); if (s[0] !== ultimo) { passos++; ultimo = s[0]; } if (s[0] >= s[1] - 2) chegou = true; }
  t(chegou, `rolagem de #${id} nao chegou ao fim (passos ${passos})`);
}
if (longas.length) {   // renovação com dados iguais não pode voltar ao topo nem trocar o elemento
  const id = longas[0]; await f.evaluate(() => window.LB_SCROLL._scale(1));
  await f.evaluate(id => { window.__el0 = document.getElementById(id); const e = window.__el0; e.scrollTop = Math.min(e.scrollHeight - e.clientHeight, 120); window.__top0 = e.scrollTop; }, id);
  await f.evaluate(() => CS.render()); await p.waitForTimeout(300);
  const mesmo = await f.evaluate(id => ({ igual: document.getElementById(id) === window.__el0, top: document.getElementById(id).scrollTop, top0: window.__top0 }), id);
  t(mesmo.igual && Math.abs(mesmo.top - mesmo.top0) < 2, `renovacao identica mexeu na lista (igual=${mesmo.igual}, ${mesmo.top0} -> ${mesmo.top})`);
}
t(!p.errs.length, 'erros de pagina: ' + p.errs.join(' | '));
await b.close();
console.log(`${W}x${H}${PESADO ? ' pesado' : ''}: ${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
