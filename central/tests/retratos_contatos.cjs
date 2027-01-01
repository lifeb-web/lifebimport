// Gera os RETRATOS (PNG) da aba Contatos com dados SINTÉTICOS, em 360, 390, 768 e 1280 px.
// Rodar: CENTRAL_URL=http://127.0.0.1:8941/central/ node central/tests/retratos_contatos.cjs <playwright-core> <chromium> <pasta-de-saida>
const { chromium } = require(process.argv[2]); const fs = require("fs"); const B = require("./_base.cjs"); const M = require("./_contatos_mock.cjs");
const OUT = process.argv[4]; fs.mkdirSync(OUT, { recursive: true }); const [C1, C2, C3, C4, C5, C6] = M.FX.cnpjs;
async function abrir(b, opts, w, h = 900) { const ctx = await b.newContext({ viewport: { width: w, height: h }, timezoneId: "UTC", colorScheme: opts.escuro ? "dark" : "light", deviceScaleFactor: 1 }); const m = M.criar(opts); const mock = B.criarMock({ over: async (u, url, req, body) => m.over(u, url, req, body) }); const p = await B.novaPagina(ctx, mock); await B.entrar(p, "#contatos"); await p.waitForTimeout(500); return { p, ctx, m }; }
const abrirLoja = async (p, c) => { await p.click(`#ctLista .ctLoja[data-cnpj='${c}']`); await p.waitForSelector("#ctNome"); await p.waitForTimeout(250); };
const foto = async (p, nome, w) => { await p.evaluate((t) => { document.documentElement.setAttribute("data-theme", t); window.scrollTo(0, 0); }, nome.includes("escuro") ? "dark" : "light"); await p.waitForTimeout(150); const h = await p.evaluate(() => document.documentElement.scrollHeight); await p.setViewportSize({ width: w, height: Math.min(Math.max(h, 700), 6000) }); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/${nome}-${w}.png` }); };
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  for (const w of [360, 390, 768, 1280]) {
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await foto(p, "01-lista", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C2); await foto(p, "02-ficha-inadimplente", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, { variante: "velha" }, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C2); await foto(p, "03-ficha-lista-velha", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C1); await p.click(".ctContato:has-text('Marina') button:has-text('Editar')"); await p.waitForSelector("#ctFormEditar"); await p.fill("#ctEdFone", "62 98888-7777"); await p.check("input[name=antigo][value=errado]"); await p.fill("#ctEdJust", "A loja informou o número novo por telefone"); await foto(p, "04-edicao-com-justificativa", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C1); await p.$eval("#ctHistBtn", (e) => e.click()); await p.waitForSelector(".ctHItem"); await foto(p, "05-historico", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctFalta"); await foto(p, "06-o-que-falta", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await p.fill("#ctBusca", "nada que exista"); await p.waitForSelector("#ctListaVazia"); await foto(p, "07-vazio", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, { falhas: { lojas: true, saude: true, falta: true } }, w); await p.waitForSelector(".ctListaErro"); await foto(p, "08-erro", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, { ligado: false }, w); await p.waitForSelector("#ctOff"); await foto(p, "09-nao-ligado", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C5); await foto(p, "10-ficha-possivel", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C1); await p.click(".ctContato:has-text('Carlos') button:has-text('Número errado')"); await p.waitForSelector(".ctMotivo"); await p.fill(".ctMotivo textarea", "A loja disse que o número é de outra pessoa"); await foto(p, "11-destrutiva-motivo", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C3); await foto(p, "12-loja-sem-contato", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, {}, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C1); await foto(p, "13-ficha-completa", w); await ctx.close(); }
    { const { p, ctx } = await abrir(b, { escuro: true }, w); await p.waitForSelector("#ctLista .ctLoja"); await abrirLoja(p, C2); await foto(p, "14-ficha-inadimplente-escuro", w); await ctx.close(); }
  }
  await b.close(); console.log("retratos em " + OUT);
})().catch((e) => { console.log("ERRO:", e.stack); process.exit(2); });
