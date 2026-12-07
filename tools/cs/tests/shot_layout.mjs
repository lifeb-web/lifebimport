// Prints de LAYOUT (Chromium headless, um por vez): 1280/1440/1920 (e 390), claro/escuro, sem e com senha, pagina inteira + metricas de defeito.
// Uso: node shot_layout.mjs <saida_dir> [larguras=1280,1440,1920] ; senha: CS_SENHA ou Keychain cs-detalhe-chave. Metricas: sobreposicao entre irmaos, scroll horizontal, cards de altura desigual na mesma linha, texto cortado.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const req = createRequire((process.env.PW_DIR || '/Users/robertmarques/.npm/_npx/e41f203b7505f1fb/node_modules') + '/x.js');
const { chromium } = req('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const out = process.argv[2] || '/tmp/cs_layout'; fs.mkdirSync(out, { recursive: true });
const larguras = (process.argv[3] || '1280,1440,1920').split(',').map(Number);
let senha = process.env.CS_SENHA || ''; if (!senha) senha = execFileSync('security', ['find-generic-password', '-s', 'cs-detalhe-chave', '-w'], { encoding: 'utf8' }).trim();
const EXE = process.env.CHROMIUM_EXE || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const url = 'file://' + ROOT + '/dash/cs/index.html';
for (const w of larguras) for (const tema of ['light', 'dark']) for (const com of [false, true]) {
  const b = await chromium.launch({ executablePath: EXE, args: ['--disable-gpu'] });
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); await p.goto(url); await p.waitForTimeout(400);
  if (tema === 'dark') await p.click('#cs-tema');
  if (com) { await p.evaluate(s => window.CS.destravar(s), senha); await p.waitForTimeout(800); }
  const m = await p.evaluate(() => {
    const r = e => e.getBoundingClientRect(); const rel = { sobrepoe: [], cortado: [], desigual: [] };
    const sec = [...document.querySelectorAll('main > section, #cs-topo > section, #cs-filtros, #cs-main > *')];
    for (let i = 0; i < sec.length; i++) for (let j = i + 1; j < sec.length; j++) { const a = r(sec[i]), c = r(sec[j]); const ix = Math.min(a.right, c.right) - Math.max(a.left, c.left), iy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top); if (ix > 2 && iy > 2) rel.sobrepoe.push((sec[i].id || sec[i].className) + ' x ' + (sec[j].id || sec[j].className)); }
    document.querySelectorAll('.card *').forEach(e => { if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible' && !e.closest('.scroll,.lista-cid')) rel.cortado.push((e.id || e.className || e.tagName) + ':' + e.textContent.trim().slice(0, 20)); });
    document.querySelectorAll('.rotas,.ondas,.duas,.duas-col,.kpis,.fl-grid,.quads,.lado').forEach(g => { const k = [...g.children].map(x => Math.round(r(x).height)); const tops = [...g.children].map(x => Math.round(r(x).top)); const linha = {}; [...g.children].forEach((x, i) => { (linha[tops[i]] = linha[tops[i]] || []).push(k[i]); }); for (const t in linha) if (linha[t].length > 1 && Math.max(...linha[t]) - Math.min(...linha[t]) > 4) rel.desigual.push((g.id || g.className) + ' ' + linha[t].join('/')); });
    const rolagem = []; document.querySelectorAll('body *').forEach(e => { const cs = getComputedStyle(e); if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1 && e.id !== 'cs-tipbox') rolagem.push((e.id || e.className || e.tagName) + ' ' + e.scrollWidth + '>' + e.clientWidth); });
    return { rolagem, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight, ...rel };
  });
  const nome = `${out}/cs_${w}_${tema}_${com ? 'senha' : 'semsenha'}.png`; await p.screenshot({ path: nome, fullPage: true });
  if (m.sw > m.cw || m.rolagem.length || m.sobrepoe.length) process.exitCode = 1;
  console.log(path.basename(nome), JSON.stringify({ scroll: `${m.sw}/${m.cw}`, rolagemInterna: m.rolagem.slice(0, 5), altura: m.h, sobrepoe: m.sobrepoe.slice(0, 4), cortado: m.cortado.slice(0, 4), desigual: m.desigual.slice(0, 5) }));
  await b.close();
}
