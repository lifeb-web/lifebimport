// Prints (um Chromium por vez). Uso: PW=/caminho/node_modules/playwright-core node shot.mjs <saida_dir>
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const req = createRequire((process.env.PW_DIR || '/Users/robertmarques/.npm/_npx/e41f203b7505f1fb/node_modules') + '/x.js');
const { chromium } = req('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const out = process.argv[2] || '/tmp/cs_prints'; fs.mkdirSync(out, { recursive: true });
const EXE = process.env.CHROMIUM_EXE || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const errs = []; let falhas = 0;
for (const [w, h] of [[390, 844], [1280, 900]]) for (const tema of ['light', 'dark']) {
  const b = await chromium.launch({ executablePath: EXE, args: ['--disable-gpu'] });   // UM por vez
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const reqs = []; p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/dash/cs/index.html'); await p.waitForTimeout(400);
  const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    miudo: [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.textContent.trim() && getComputedStyle(e).display !== 'none' && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.textContent.trim().slice(0, 20)).slice(0, 5),
    bg: getComputedStyle(document.body).backgroundColor }));
  const nome = `${out}/cs_${w}_${tema}.png`; await p.screenshot({ path: nome, fullPage: true });
  const ext = reqs.filter(u => !u.startsWith('file://') && !u.startsWith('data:'));
  console.log(nome, JSON.stringify(m), 'req externas:', ext.length);
  if (m.sw > m.cw) { console.log('SCROLL HORIZONTAL'); falhas++; } if (m.miudo.length) { console.log('LETRA < 13px'); falhas++; } if (ext.length) falhas++;
  await b.close();
}
console.log('erros de pagina:', errs.length, errs.slice(0, 3)); process.exit(falhas || errs.length ? 1 : 0);
