// Chromium headless (UM por vez). Uso: node shot.mjs <saida_dir> [url]   (url padrao: arquivo local dash/cs/index.html)
// Confere: tema CLARO por padrao mesmo com o sistema em escuro; botao de tema; filtros por clique e por hash; sem rolagem horizontal;
// sem letra < 13px; contraste; zero requisicao externa; zero erro. 390 e 1280, claro e escuro.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const req = createRequire((process.env.PW_DIR || '/Users/robertmarques/.npm/_npx/e41f203b7505f1fb/node_modules') + '/x.js');
const { chromium } = req('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const out = process.argv[2] || '/tmp/cs_prints'; fs.mkdirSync(out, { recursive: true });
const URL_ = process.argv[3] || ('file://' + ROOT + '/dash/cs/index.html');
const EXE = process.env.CHROMIUM_EXE || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const errs = []; let falhas = 0; const falha = (m) => { console.log('FALHOU:', m); falhas++; };
const lum = (rgb) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(rgb[0]) + .7152 * f(rgb[1]) + .0722 * f(rgb[2]); };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
for (const [w, h] of [[390, 844], [1280, 900]]) for (const tema of ['light', 'dark']) {
  const b = await chromium.launch({ executablePath: EXE, args: ['--disable-gpu'] });   // UM por vez
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark', deviceScaleFactor: 1 }); // sistema SEMPRE escuro: a pagina tem que abrir CLARA
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const reqs = []; p.on('request', r => reqs.push(r.url()));
  await p.goto(URL_); await p.waitForTimeout(500);
  const t0 = await p.evaluate(() => ({ tema: document.documentElement.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor }));
  if (t0.tema !== 'light' || t0.bg !== 'rgb(255, 255, 255)') falha(`abre claro por padrao (${w}): ${JSON.stringify(t0)}`);
  if (tema === 'dark') { await p.click('#cs-tema'); await p.waitForTimeout(150); }
  const medir = () => p.evaluate(() => {
    const px = e => parseFloat(getComputedStyle(e).fontSize);
    const cor = s => (s.match(/\d+/g) || []).slice(0, 3).map(Number);
    const baixo = []; document.querySelectorAll('body *').forEach(e => { if (e.children.length === 0 && e.textContent.trim() && getComputedStyle(e).display !== 'none' && e.id !== 'cs-tipbox') { const r = e.getBoundingClientRect(); if (!r.width || e.closest('#cs-mx')) return; const fg = cor(getComputedStyle(e).color); let bgEl = e, bg = [255, 255, 255]; while (bgEl) { const c = getComputedStyle(bgEl).backgroundColor; if (/^rgb\(/.test(c) || /^rgba\(.*, (0\.[1-9]|1)\)/.test(c)) { bg = cor(c); break; } bgEl = bgEl.parentElement; } baixo.push({ t: e.textContent.trim().slice(0, 18), fg, bg, px: px(e) }); } });
    return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, miudo: baixo.filter(x => x.px < 13).map(x => x.t).slice(0, 5), nosso: baixo, tema: document.documentElement.getAttribute('data-theme') };
  });
  let m = await medir();
  // contraste do texto (fundo = o primeiro ancestral opaco; celulas da matriz usam color-mix: conferido por t_contraste.py)
  const ruins = m.nosso.filter(x => cr(x.fg, x.bg) < 4.5).slice(0, 5);
  // filtros por clique
  await p.click('button.fc[data-dim=rep][data-val=washington]'); await p.waitForTimeout(150);
  const n1 = await p.textContent('#cs-n-filtro'); const h1 = await p.evaluate(() => location.hash);
  if (!h1.includes('rep=washington')) falha('hash apos clicar no representante: ' + h1);
  await p.click('button.fc[data-dim=uf][data-val=GO]'); await p.waitForTimeout(100);
  await p.fill('#cs-cid-q', 'anap'); await p.waitForTimeout(100);
  await p.click('#cs-cid-lista input[data-val=anapolis]'); await p.waitForTimeout(200);
  const n2 = await p.textContent('#cs-n-filtro'); const h2 = await p.evaluate(() => location.hash);
  if (!/cidade=anapolis/.test(h2) || +n2.replace(/\D/g, '') >= +n1.replace(/\D/g, '')) falha(`filtro combinado nao reduziu: ${n1} -> ${n2} ${h2}`);
  const frase = await p.textContent('#cs-comecar-frase').catch(() => '(sem frase)');
  m = await medir();
  const nome = `${out}/cs_${w}_${tema}.png`; await p.screenshot({ path: nome, fullPage: true });
  await p.click('#cs-limpar'); await p.waitForTimeout(150);
  const hz = await p.evaluate(() => location.hash); if (hz !== '') falha('limpar nao zera o hash: ' + hz);
  // tooltip
  await p.locator('.tip').nth(0).scrollIntoViewIfNeeded(); await p.waitForTimeout(150); await p.click('.tip >> nth=0'); await p.waitForTimeout(100); const tb = await p.evaluate(() => { const e = document.getElementById('cs-tipbox'); const r = e.getBoundingClientRect(); return { vis: getComputedStyle(e).display !== 'none', ok: r.left >= 0 && r.right <= document.documentElement.clientWidth }; });
  if (!tb.vis || !tb.ok) falha('tooltip invisivel ou fora da tela ' + JSON.stringify(tb));
  const ext = reqs.filter(u => !u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith(URL_.split('#')[0]));
  console.log(nome, `tema=${m.tema}`, `scroll ${m.sw}/${m.cw}`, `miudo ${m.miudo.length}`, `contraste_baixo ${ruins.length}`, 'req externas:', ext.length, '| filtro', n1, '->', n2, '|', (frase || '').slice(0, 90));
  if (m.sw > m.cw) falha('SCROLL HORIZONTAL ' + w + ' ' + tema); if (m.miudo.length) falha('LETRA < 13px ' + m.miudo.join()); if (ruins.length) falha('contraste < 4,5: ' + JSON.stringify(ruins)); if (ext.length) falha('requisicao externa ' + ext.join());
  await b.close();
}
console.log('erros de pagina:', errs.length, errs.slice(0, 3)); process.exit(falhas || errs.length ? 1 : 0);
