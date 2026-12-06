// Prints da GAVETA (Chromium headless, um por vez). Uso: CS_SENHA=<senha> node tools/cs/tests/shot_gaveta.mjs <saida_dir> [url]
// Sem CS_SENHA le a senha do Keychain `cs-detalhe-chave`. Entra com a senha, abre a secao de rotas, clica na linha F5 da lista e na celula F1xR1 da matriz,
// e salva: 390 e 1280 px, claro e escuro. Confere que a gaveta abre com lojas e que nenhum erro de console aparece.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const req = createRequire((process.env.PW_DIR || '/Users/robertmarques/.npm/_npx/e41f203b7505f1fb/node_modules') + '/x.js');
const { chromium } = req('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const out = process.argv[2] || '/tmp/cs_prints_gaveta'; fs.mkdirSync(out, { recursive: true });
const URL_ = process.argv[3] || ('file://' + ROOT + '/dash/cs/index.html');
const EXE = process.env.CHROMIUM_EXE || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell';
let senha = process.env.CS_SENHA || ''; if (!senha) { try { senha = execFileSync('security', ['find-generic-password', '-s', 'cs-detalhe-chave', '-w'], { encoding: 'utf8' }).trim(); } catch (e) { senha = ''; } }
if (!senha) { console.error('sem senha'); process.exit(2); }
let falhas = 0; const falha = (m) => { console.log('FALHOU:', m); falhas++; };
const browser = await chromium.launch({ executablePath: EXE, headless: true });
for (const [w, nome] of [[390, 'celular'], [1280, 'desktop']]) for (const tema of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: tema, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL_); await page.waitForSelector('#cs-mx td');
  if (tema === 'dark') await page.click('#cs-tema');
  await page.fill('#cs-chave', senha); await page.click('#cs-entrar-bt'); await page.waitForSelector('#cs-sair:not([hidden])', { timeout: 15000 });
  const chip = await page.textContent('#cs-chip-lojas'); if (!/Lojas visíveis/.test(chip)) falha(`${nome}/${tema}: nao destravou (${chip})`);
  await page.locator('#cs-rotas').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${out}/rotas_${nome}_${tema}.png` });
  await page.click('#cs-linhas tr[data-k="F5"]'); await page.waitForSelector('#cs-gaveta[open] #cs-gv-lista li');
  const n = await page.locator('#cs-gv-lista li[data-id]').count(); if (n < 1) falha(`${nome}/${tema}: gaveta F5 vazia`);
  await page.screenshot({ path: `${out}/gaveta_F5_${nome}_${tema}.png` });
  await page.keyboard.press('Escape'); await page.waitForSelector('#cs-gaveta[hidden]', { state: 'attached' });
  await page.click('#cs-mx td[data-f="1"][data-r="1"]'); await page.waitForSelector('#cs-gaveta[open]');
  await page.screenshot({ path: `${out}/gaveta_F1R1_${nome}_${tema}.png` });
  await page.keyboard.press('Escape');
  const semRolagem = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1); if (!semRolagem) falha(`${nome}/${tema}: rolagem horizontal`);
  if (errs.length) falha(`${nome}/${tema}: erros ${errs.slice(0, 3).join(' | ')}`);
  console.log(`${nome}/${tema}: gaveta F5 com ${n} lojas; prints salvos`);
  await ctx.close();
}
await browser.close();
console.log(falhas ? `shot_gaveta: ${falhas} falha(s)` : 'shot_gaveta: tudo ok'); process.exit(falhas ? 1 : 0);
