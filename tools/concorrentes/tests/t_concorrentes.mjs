// Teste da página /concorrentes/ com senha (11/12/2026).
// Uso: node tools/concorrentes/tests/t_concorrentes.mjs <url-base, ex. http://127.0.0.1:8813/concorrentes/> <senha> [pasta-prints]
// Confere: sem senha não há texto do dossiê no HTML; senha errada avisa e não abre; senha certa abre as 4 abas;
// âncoras levam à aba certa; planilha baixa pelo clique; "lembrar neste aparelho" reabre sozinho; sem rolagem lateral em 390 px.
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium } = require("/Users/robertmarques/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core");
const [URL, SENHA, PRINTS] = process.argv.slice(2); let n = 0, falhas = [];
const ok = (c, m) => { n++; if (!c) falhas.push(m); };
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
for (const [w, h, nome] of [[390, 844, "celular"], [1366, 900, "pc"]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true }); const p = await ctx.newPage();
  await p.goto(URL); const bruto = await p.content();
  ok(!/Deuk Soo|Drogamarys|Resumo executivo|O que fazer<\/h1>/.test(bruto), nome + ": sem senha, nada do dossiê no HTML");
  await p.fill("#s", "senha-errada-123"); await p.click("#b"); await p.waitForFunction(() => /Senha errada/.test(document.getElementById("m").textContent), null, { timeout: 20000 });
  ok(!(await p.$("nav.abas")), nome + ": senha errada não abre");
  { const at = await p.$eval("#s", (i) => ({ type: i.type, ac: i.getAttribute("autocomplete"), name: i.name, form: i.form && i.form.getAttribute("autocomplete") })); ok(at.type === "text" && at.ac === "off" && at.form === "off" && !/pass/i.test(at.name), nome + ": campo de senha não puxa senha salva de outra página (text + bolinhas, autocomplete off) " + JSON.stringify(at)); }
  await p.fill("#s", SENHA); ok(await p.isChecked("#lem"), nome + ": lembrar vem marcado"); await p.click("#b"); await p.waitForSelector("nav.abas", { timeout: 30000 });
  const abas = await p.$$eval("nav.abas a", (x) => x.map((a) => a.textContent)); ok(abas.join("|") === "Visão geral|O que fazer|Make One|Marco Boni|Belliz", nome + ": 5 abas " + abas.join("|"));
  for (const [hash, h1] of [["#belliz", /Belliz/], ["#bz-resumo", /Belliz/], ["#makeone", /Make One/], ["#mb-resumo", /Marco Boni/], ["#estrategia", /O que fazer/]]) {
    await p.evaluate((x) => { location.hash = x; }, hash); await p.waitForTimeout(250);
    const r = await p.evaluate(() => ({ h1: document.querySelector("section.aba.ativa h1")?.textContent || "", sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    ok(h1.test(r.h1), nome + " " + hash + ": aba certa (" + r.h1 + ")"); ok(r.sw <= r.cw + 1, nome + " " + hash + ": sem rolagem lateral " + r.sw + "x" + r.cw);
  }
  if (PRINTS) { await p.evaluate(() => { location.hash = "#belliz"; }); await p.waitForTimeout(300); await p.screenshot({ path: PRINTS + "/conc_" + nome + ".png" }); }
  await p.evaluate(() => { location.hash = "#belliz"; }); await p.waitForTimeout(200);
  const link = await p.$('section.aba.ativa a[href$="catalogo_belliz.csv"]');
  ok(!!link, nome + ": link da planilha da Belliz existe");
  if (link) { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 10000 }), link.click()]); const f = await d.path(); const txt = require("fs").readFileSync(f, "utf8");
    ok(d.suggestedFilename() === "catalogo_belliz.csv" && txt.length > 100000 && !/preco_unitario_rs/.test(txt.split("\n")[0]), nome + ": planilha baixa inteira e sem preço B2B"); }
  await p.goto(URL + "#visao"); await p.waitForTimeout(300);
  ok((await p.$$("#visao .vg-card")).length === 3, nome + ": Visão geral com 3 cartões");
  const t0 = await p.evaluate(() => document.documentElement.getAttribute("data-theme")); await p.click("#btTema");
  const t1 = await p.evaluate(() => document.documentElement.getAttribute("data-theme"));
  ok(t1 && t1 !== t0, nome + ": botão de tema troca (" + t0 + " -> " + t1 + ")"); await p.click("#btTema");
  await p.goto(URL + "#makeone"); await p.waitForTimeout(300);
  ok((await p.$$eval("#makeone .secnav a", (x) => x.length)) >= 10, nome + ": menu de seções da Make One");
  const p2 = await ctx.newPage(); await p2.goto(URL + "#makeone"); await p2.waitForSelector("nav.abas", { timeout: 30000 });
  ok(/Make One/.test(await p2.$eval("section.aba.ativa h1", (e) => e.textContent)), nome + ": lembrar neste aparelho reabre direto na aba pedida");
  await ctx.close();
}
await b.close();
console.log(`t_concorrentes: ${n} verificações; falhas: ${falhas.filter(Boolean).length}`); falhas.filter(Boolean).forEach((f) => console.log(" - " + f));
process.exit(falhas.filter(Boolean).length ? 1 : 0);
