// TESTE · cartão "Mineração" da aba Bia (Dash e telão). Parte 1 roda só a lógica (sem navegador) nos 2 arquivos; parte 2 abre o navegador com
// respostas simuladas (não precisa de fixtures nem de rede) e confere o cartão no Dash (celular 390 e PC 1366) e no telão (TV 1920x1080 e 1366x768).
// uso: node t_minera.mjs           (parte 2 precisa de servidor na raiz do site: python3 -m http.server 8799; DASH_BASE muda o endereço; sem navegador, só roda a parte 1)
//      DASH_SHOTS=<pasta> grava os prints.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url)); let falhas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { falhas++; console.log('  FALHOU: ' + m); } };
const REAL = { ok: true, mes: '2026-12', minutosNavegador: 2, tetoMinutos: 480, incluidoMinutos: 600, chamadasIA: 7, chamadasBrave: 35, tetoBrave: 500, incluidoBrave: 2000, custoBraveUSD: 0, chamadasIABusca: 0, tetoIABusca: 150, tetoIABuscaUSD: 4, custoIABuscaUSD: 0, custoIABusca: 'estimado', custoEstimadoUSD: 0.049, custoIAUsdPorChamada: 0.007, custoIA: 'estimado', conta: 'navegador: só o que passa de 600 min custa US$ 0.09/h. IA: 7 chamadas x US$ 0.007 (ESTIMADO).', mineracoes: 9, achouNovo: 5, nadaNovo: 4, falhas: 7, porSdr: { felipe: 1, paulo: 8 } };
const com = o => ({ ...REAL, ...o });
const sem = (...ks) => { const o = { ...REAL }; ks.forEach(k => delete o[k]); return o; };
const blocos = {};
for (const arq of ['../../index.html', '../index.html']) {
  const nome = arq === '../index.html' ? 'telao' : 'dash';
  const src = fs.readFileSync(path.join(AQUI, arq), 'utf8');
  const a = src.indexOf('// ===== MINERACAO CARD'), b = src.indexOf('// ===== /MINERACAO CARD =====');
  ok(a > 0 && b > a, `${nome}: bloco MINERACAO CARD existe`); if (!(a > 0 && b > a)) continue;
  const bloco = src.slice(a, b); blocos[nome] = bloco;
  // 1) tela: o cartão e o badge existem, e o carregamento dispara pela aba Bia
  ok(src.includes('id="minera-box"') && src.includes('id="minera-badge"'), `${nome}: elementos do cartão no HTML`);
  ok(/_biaLoading = true; _biaErr = null;\n(?:.*\n)?\s*loadMinera_\(\);/.test(src) || src.includes('loadMinera_(); // cartão Mineração'), `${nome}: loadBiaFresh_ chama loadMinera_`);
  // 2) lógica
  const els = { 'minera-box': { innerHTML: '' }, 'minera-badge': { textContent: '' } };
  let resp = { tipo: 'ok', json: REAL }; const warns = [];
  const ctx = { console: { warn: (...a) => warns.push(a.join(' ')), log() {} }, window: {}, document: { getElementById: id => els[id] || null }, escHtml: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    AbortController, setTimeout, clearTimeout, Date, Math, Number, String, JSON, Error, isFinite, Promise,
    fetch: async () => { if (resp.tipo === 'rede') throw new TypeError('Failed to fetch'); if (resp.tipo === 'http') return { ok: false, status: resp.status, json: async () => ({}) }; return { ok: true, status: 200, json: async () => resp.json }; } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(bloco + '\n;this.__x = { mineraModelo_, mineraHtml_, mineraMes_, loadMinera_, mineraToggleInfo_ , get m(){return _minera}, get e(){return _mineraErr} };', ctx);
  const X = ctx.__x, M = j => X.mineraModelo_(j), L = (m, id) => m.linhas.find(l => l.id === id);
  // resposta real
  let m = M(REAL);
  ok(m.mes === 'dezembro/2026', `${nome}: mes pt-BR -> ${m.mes}`);
  ok(m.custo === 0.049 && m.estimado === true, `${nome}: custo e estimado`);
  ok(L(m, 'brave').texto === '35 de 500 (teto) · crédito grátis cobre ~2.000 buscas/mês', `${nome}: busca na web -> ${L(m, 'brave').texto}`);
  ok(L(m, 'nav').texto === '2 min de 480 (teto) · 600 min incluídos', `${nome}: navegador -> ${L(m, 'nav').texto}`);
  ok(L(m, 'ia').texto === '7 chamadas' && L(m, 'ia').pct === null, `${nome}: IA fotos -> ${L(m, 'ia').texto}`);
  ok(L(m, 'iab').texto === '0 de 150 · teto US$ 4', `${nome}: IA busca reserva -> ${L(m, 'iab').texto}`);
  ok(m.linhas.every(l => l.nivel === 'ok' || l.nivel === ''), `${nome}: uso baixo fica roxo`);
  let h = X.mineraHtml_({ dados: REAL, erro: null, info: false });
  ok(h.includes('US$ 0,049') && h.includes('estimado') && h.includes('ⓘ'), `${nome}: html mostra custo, estimado e ⓘ`);
  ok(!h.includes('class="mn-conta"') && X.mineraHtml_({ dados: REAL, erro: null, info: true }).includes('class="mn-conta"'), `${nome}: explicação só abre ao tocar no ⓘ`);
  ok(h.includes('title="navegador:'), `${nome}: ⓘ tem a explicação do campo conta no title`);
  ok(h.includes('9 minerações') && h.includes('7 com alguma fonte fora') && !h.includes('falha'), `${nome}: linha de atividade`);
  // custo mostrado sem "estimado" quando não for estimado
  ok(!X.mineraHtml_({ dados: com({ custoIA: 'medido', custoIABusca: 'medido' }), erro: null }).includes('mn-est'), `${nome}: sem "estimado" quando medido`);
  // 10/12: preço por 1.000 buscas só aparece quando a rota manda o campo; crédito vem de incluidoBrave (hoje 2000, depois 1000)
  ok(!L(M(REAL), 'brave').texto.includes('por 1.000'), `${nome}: sem custoBraveUSDPor1000 não mostra preço por 1.000 buscas`);
  m = M(com({ incluidoBrave: 1000, custoBraveUSDPor1000: 5 })); ok(L(m, 'brave').texto === '35 de 500 (teto) · crédito grátis cobre ~1.000 buscas/mês · US$ 5 por 1.000 buscas', `${nome}: crédito 1.000 + preço -> ${L(m, 'brave').texto}`);
  m = M(com({ incluidoBrave: 1000, custoBraveUSDPor1000: 'x' })); ok(!L(m, 'brave').texto.includes('por 1.000'), `${nome}: preço inválido não aparece`);
  // 80% e 100%
  m = M(com({ chamadasBrave: 400 })); ok(L(m, 'brave').nivel === 'warn' && Math.round(L(m, 'brave').pct) === 80, `${nome}: 80% do teto fica âmbar`);
  m = M(com({ chamadasBrave: 399 })); ok(L(m, 'brave').nivel === 'ok', `${nome}: 79,8% ainda roxo`);
  m = M(com({ chamadasBrave: 500 })); ok(L(m, 'brave').nivel === 'crit', `${nome}: 100% vermelho`);
  m = M(com({ chamadasBrave: 620 })); ok(L(m, 'brave').nivel === 'crit', `${nome}: acima do teto vermelho`);
  h = X.mineraHtml_({ dados: com({ chamadasBrave: 500, minutosNavegador: 400 }), erro: null });
  ok(h.includes('mn-l mn-crit') && h.includes('mn-l mn-warn') && h.includes('no teto') && h.includes('perto do teto') && h.includes('width:100.0%'), `${nome}: html com barra vermelha, âmbar e largura 100%`);
  m = M(com({ minutosNavegador: 480 })); ok(L(m, 'nav').nivel === 'crit', `${nome}: navegador no teto`);
  m = M(com({ chamadasIABusca: 120 })); ok(L(m, 'iab').nivel === 'warn', `${nome}: IA busca 80% das chamadas`);
  m = M(com({ chamadasIABusca: 10, custoIABuscaUSD: 4 })); ok(L(m, 'iab').nivel === 'crit', `${nome}: IA busca no teto em dólar`);
  // campo faltando
  m = M(sem('tetoBrave', 'incluidoBrave')); ok(L(m, 'brave').texto === '35 chamadas' && L(m, 'brave').pct === null, `${nome}: sem teto da busca -> "${L(m, 'brave').texto}" sem barra`);
  m = M(sem('chamadasBrave')); ok(L(m, 'brave').texto.startsWith('—') && L(m, 'brave').nivel === '', `${nome}: sem uso da busca -> traço, nunca zero`);
  m = M(sem('custoEstimadoUSD')); ok(m.custo === null && X.mineraHtml_({ dados: sem('custoEstimadoUSD'), erro: null }).includes('mn-custo">—<'), `${nome}: sem custo -> traço`);
  m = M(sem('conta')); ok(m.conta === '' && !X.mineraHtml_({ dados: sem('conta'), erro: null }).includes('ⓘ'), `${nome}: sem conta -> sem ⓘ`);
  m = M(sem('mes')); ok(m.mes === '' && true, `${nome}: sem mês`);
  m = M(sem('chamadasIA')); ok(L(m, 'ia').texto === '—', `${nome}: sem chamadas de IA -> traço`);
  m = M(sem('mineracoes', 'achouNovo', 'nadaNovo', 'falhas', 'porSdr')); ok(m.ativ === '', `${nome}: sem atividade, sem linha`);
  m = M(com({ chamadasBrave: 'abc', tetoBrave: null, minutosNavegador: -3 })); ok(L(m, 'brave').texto.startsWith('—') && L(m, 'nav').texto.startsWith('—'), `${nome}: lixo vira traço`);
  m = M(com({ mes: '2026-13' })); ok(m.mes === '', `${nome}: mês inválido some`);
  ok(X.mineraMes_('2027-01') === 'janeiro/2027' && X.mineraMes_('2026-03') === 'março/2026', `${nome}: meses pt-BR`);
  // vazio
  ok(M({ ok: true }) === null && M({ ok: true, mes: '2026-12' }) === null && M(null) === null, `${nome}: sem nenhum campo útil = vazio`);
  ok(X.mineraHtml_({ dados: { ok: true }, erro: null }).includes('mn-vazio'), `${nome}: html vazio`);
  // escapa HTML
  ok(!X.mineraHtml_({ dados: com({ conta: '<img src=x onerror=alert(1)>' }), erro: null, info: true }).includes('<img'), `${nome}: conta escapada`);
  // carregando e erro
  ok(X.mineraHtml_({ dados: null, erro: null }).includes('mn-load'), `${nome}: carregando`);
  h = X.mineraHtml_({ dados: null, erro: new Error('x') }); ok(h.includes('mn-erro') && h.includes('Tentar de novo') && h.includes('loadMinera_()'), `${nome}: erro com Tentar de novo`);
  h = X.mineraHtml_({ dados: REAL, erro: new Error('x') }); ok(h.includes('mn-aviso') && h.includes('Tentar de novo') && h.includes('US$ 0,049'), `${nome}: erro com dado anterior mostra os dois`);
  // fluxo completo com rede simulada
  await X.loadMinera_(); ok(els['minera-box'].innerHTML.includes('US$ 0,049') && els['minera-badge'].textContent === 'dezembro/2026', `${nome}: carga ok pinta cartão e badge`);
  resp = { tipo: 'rede' }; await X.loadMinera_();
  ok(warns.some(w => w.includes('minerar-custo')) && ctx.window.__mineraErros.length === 1 && ctx.window.__mineraErros[0].msg.includes('Failed to fetch'), `${nome}: erro de rede registrado (console + __mineraErros)`);
  ok(els['minera-box'].innerHTML.includes('Tentar de novo') && els['minera-box'].innerHTML.includes('US$ 0,049'), `${nome}: erro de rede mantém dado anterior e oferece Tentar de novo`);
  resp = { tipo: 'http', status: 500 }; await X.loadMinera_(); ok(ctx.window.__mineraErros.length === 2 && ctx.window.__mineraErros[1].msg === 'HTTP 500', `${nome}: HTTP 500 registrado`);
  resp = { tipo: 'ok', json: { ok: false } }; await X.loadMinera_(); ok(ctx.window.__mineraErros.length === 3, `${nome}: ok:false vira erro`);
  resp = { tipo: 'ok', json: REAL }; await X.loadMinera_(); ok(!els['minera-box'].innerHTML.includes('mn-aviso'), `${nome}: voltou a funcionar, aviso some`);
  X.mineraToggleInfo_(); ok(els['minera-box'].innerHTML.includes('class="mn-conta"'), `${nome}: ⓘ abre a explicação`);
  console.log(`  ${nome}: lógica conferida`);
}
ok(blocos.dash && blocos.dash === blocos.telao, 'bloco de código idêntico no Dash e no telão');
const css = f => { const s = fs.readFileSync(path.join(AQUI, f), 'utf8'); const a = s.indexOf('/* MINERACAO CARD'), b = s.indexOf('.mn-retry{', a); return s.slice(a, s.indexOf('}', b)); };
ok(css('../../index.html') === css('../index.html') && css('../index.html').length > 500, 'CSS do cartão idêntico no Dash e no telão');

// ---- parte 2: navegador ----
let chromium = null; try { ({ chromium } = await import('playwright-core')); } catch { console.log('  (sem playwright-core: parte do navegador pulada)'); }
const EXE = process.env.CHROME_BIN || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const BASE = process.env.DASH_BASE || 'http://localhost:8799/dash/geral/';
if (chromium && fs.existsSync(EXE)) {
  const cors = { 'access-control-allow-origin': '*' };
  const alvos = [['dash', 'index.html', 390, 844, 'celular 390', true], ['dash', 'index.html', 1366, 768, 'PC 1366', false], ['telao', 'telao/index.html', 1920, 1080, 'TV 1080p', false], ['telao', 'telao/index.html', 1366, 768, 'telao 1366', false]];
  const cenarios = [['real', REAL], ['80', com({ chamadasBrave: 410, minutosNavegador: 100 })], ['100', com({ chamadasBrave: 500, minutosNavegador: 480, chamadasIABusca: 150 })], ['faltando', sem('tetoBrave', 'conta', 'custoEstimadoUSD', 'incluidoMinutos')], ['vazio', { ok: true }], ['rede', 'rede'], ['500', 500]];
  const b = await chromium.launch({ executablePath: EXE });
  for (const [qual, arq, W, H, rot, touch] of alvos) for (const [cn, dado] of cenarios) {
    if (process.env.DASH_ONLY && !rot.includes(process.env.DASH_ONLY)) continue;
    console.log('  ...', rot, cn);
    let ctx; const caso = async () => {
        ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch }); const p = await ctx.newPage(); const pe = []; p.setDefaultTimeout(8000);
    const fr = () => p.frames().find(x => x !== p.mainFrame()) || p; // o telão roda dentro de um iframe de palco
    p.on('pageerror', e => pe.push(e.message));
    await p.route(/minerar-custo/, r => dado === 'rede' ? r.abort() : dado === 500 ? r.fulfill({ status: 500, headers: cors, body: 'erro' }) : r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(dado) }));
    await p.route(/(bia-dash-sync|bia-saude|dash-geral-bridge|ga4-dash-cache|sdr-)/, r => r.abort());
    await p.goto(BASE + arq + '?rot=0' , { waitUntil: 'commit' }); await p.waitForTimeout(3500);
    await fr().evaluate(() => { const bt = document.querySelector('.ochip[data-v="bia"]'); if (bt) bt.click(); }); await p.waitForTimeout(2500);
    if (qual === 'dash') await fr().evaluate(() => { const bt = document.querySelector('[onclick*="agPick_(\'bia\')"]'); if (bt) bt.click(); });
    if (qual === 'telao') await fr().evaluate(() => window.__pg && window.__pg.set(2, true));
    await p.waitForTimeout(1500);
    const r = await fr().evaluate(() => { const bd = document.getElementById('minera-badge'); const bx = document.getElementById('minera-box'); if (!bx) return null; const rc = bx.getBoundingClientRect(), card = bx.closest('#minera-card,#minera-wrap'), cr = card.getBoundingClientRect(); const cs = getComputedStyle(card);
      const kids = [...bx.querySelectorAll('.mn-n,.mn-custo,.mn-msg,.mn-retry')].map(e => ({ t: e.textContent.trim().slice(0, 60), fs: parseFloat(getComputedStyle(e).fontSize), cut: e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' }));
      return { txt: (bd ? bd.innerText + ' ' : '') + bx.innerText, vis: cs.display !== 'none' && cr.width > 0 && cr.height > 0, cw: cr.width, ch: cr.height, right: cr.right, bottom: cr.bottom, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight, kids, boxOver: bx.scrollWidth > bx.clientWidth + 1, retry: !!bx.querySelector('.mn-retry'), bars: [...bx.querySelectorAll('.mn-l')].map(l => l.className + ' ' + (l.querySelector('.mn-bar i') ? l.querySelector('.mn-bar i').style.width : 'sem barra')) }; });
    const id = `${rot}/${cn}`;
    ok(r && r.vis, `${id}: cartão visível`);
    if (!r) { return; }
    ok(pe.length === 0, `${id}: sem erro de JS: ${pe[0] || ''}`);
    ok(r.sw <= r.iw + 1, `${id}: sem rolagem horizontal da página (${r.sw} > ${r.iw})`);
    ok(r.right <= r.iw + 1 && (qual === 'dash' || r.bottom <= r.ih + 1), `${id}: cartão dentro da tela (${Math.round(r.right)}x${Math.round(r.bottom)} em ${r.iw}x${r.ih})`);
    ok(!r.boxOver && r.kids.every(k => !k.cut), `${id}: nada cortado`);
    const esc = qual === 'telao' ? Math.min(W / 1920, H / 1080) / Math.min(1, 1) : 1; // piso de leitura: rótulo >= 9px (palco 1440) ; no celular >= 11px
    if (qual === 'dash') ok(r.kids.every(k => k.fs >= 10.5), `${id}: letras >= 10,5px`);
    if (cn === 'real') ok(r.txt.includes('US$ 0,049') && r.txt.includes('Busca na web: 35 de 500 (teto) · crédito grátis cobre ~2.000 buscas/mês') && r.txt.includes('Navegador: 2 min de 480 (teto) · 600 min incluídos') && r.txt.includes('IA (fotos): 7 chamadas') && r.txt.includes('IA (busca reserva): 0 de 150 · teto US$ 4') && r.txt.includes('estimado'), `${id}: textos da resposta real -> ${r.txt.replace(/\n+/g, ' | ')}`);
    if (cn === '80') ok(r.bars.some(x => x.includes('mn-warn')), `${id}: barra âmbar`);
    if (cn === '100') ok(r.bars.filter(x => x.includes('mn-crit')).length === 3 && r.bars.some(x => x.includes('100%')), `${id}: barras vermelhas no teto -> ${r.bars.join(' ; ')}`);
    if (cn === 'faltando') ok(r.txt.includes('—') && !r.txt.includes('ⓘ'), `${id}: campo faltando com traço e sem ⓘ`);
    if (cn === 'vazio') ok(r.txt.includes('Sem dados de mineração'), `${id}: estado vazio`);
    if (cn === 'rede' || cn === '500') ok(r.retry && r.txt.includes('Tentar de novo'), `${id}: erro com Tentar de novo`);
    if (process.env.DASH_SHOTS && ['real', '100', 'rede'].includes(cn)) { fs.mkdirSync(process.env.DASH_SHOTS, { recursive: true }); const el = await fr().$('#minera-card, #minera-wrap'); if (el) await el.screenshot({ path: path.join(process.env.DASH_SHOTS, `minera_${rot.replace(/ /g, '_')}_${cn}.png`) }); await p.screenshot({ path: path.join(process.env.DASH_SHOTS, `minera_pagina_${rot.replace(/ /g, '_')}_${cn}.png`) }); }
    if (cn === 'rede') { ok((await fr().evaluate(() => (window.__mineraErros || []).length)) >= 1, `${id}: erro registrado em __mineraErros`);
      // Tentar de novo funciona: troca a resposta e clica
      await p.unroute(/minerar-custo/); await p.route(/minerar-custo/, r => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(REAL) }));
      await fr().click('#minera-box .mn-retry'); await p.waitForTimeout(1200);
      ok((await fr().evaluate(() => document.getElementById('minera-box').innerText)).includes('US$ 0,049'), `${id}: Tentar de novo recupera`); }
    if (cn === 'real') { await fr().click('#minera-box .mn-i'); await p.waitForTimeout(300); ok(await fr().evaluate(() => !!document.querySelector('#minera-box .mn-conta')), `${id}: tocar no ⓘ abre a explicação`); }
    await ctx.close();
    }; // vigia: o Playwright às vezes deixa um evaluate de iframe pendurado; se passar de 90 s, fecha o contexto e tenta de novo (1 vez)
    const t0 = total, f0 = falhas;
    for (let tent = 1; tent <= 2; tent++) {
      let to; const dog = new Promise(res => { to = setTimeout(() => res('TEMPO'), 90000); });
      const res = await Promise.race([caso().then(() => 'ok').catch(e => 'ERRO ' + e.message.slice(0, 120)), dog]); clearTimeout(to);
      try { await ctx.close(); } catch {}
      if (res === 'ok') break;
      total = t0; falhas = f0;
      if (tent === 2) ok(false, `${rot}/${cn}: travou ou deu erro nas 2 tentativas (${res})`); else console.log('  (repetindo ' + rot + '/' + cn + ': ' + res + ')');
    }
  }
  await b.close();
} else console.log('  (sem navegador: parte 2 pulada)');
console.log(`\n${total - falhas}/${total} conferências` + (falhas ? ` — ${falhas} FALHA(S)` : '\nMINERA: TODOS OS TESTES PASSARAM')); process.exit(falhas ? 1 : 0);
