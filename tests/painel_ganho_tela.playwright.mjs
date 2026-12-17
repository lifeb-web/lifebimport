// Teste da TELA de Ganho do Painel do Rep (17/12): pergunta apos relato de venda, valor com virgula,
// erros 400/502 deixam o card, XSS. Rede toda simulada (nenhuma chamada real). Uso:
//   PLAYWRIGHT_CORE=$HOME/.npm/_npx/257a462f87570f9c/node_modules/playwright-core/index.mjs node tests/painel_ganho_tela.playwright.mjs
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || "playwright-core");
import path from "node:path";
import { fileURLToPath } from "node:url";
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pagina = "file://" + raiz + "/rep/dash/felipe/index.html";
const exe = process.env.HOME + "/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const XSS = '<script>window.__xss=1</script><img src=x onerror="window.__xss=2">';
let ok = 0, falha = 0;
const t = (nome, cond, extra) => { if (cond) { ok++; console.log("  ok  -", nome); } else { falha++; console.log("  FALHOU -", nome, extra !== undefined ? JSON.stringify(extra) : ""); } };
const b = await chromium.launch({ executablePath: exe, headless: true });

async function nova(cenario) {
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  const reqs = [];
  p.on("pageerror", (e) => reqs.push({ pageerror: e.message }));
  p.on("dialog", async (d) => { reqs.push({ dialog: d.message() }); await d.dismiss(); });
  await p.route(/googletagmanager|facebook\.|google-analytics|fonts\.|onesignal/, (r) => r.abort());
  await p.route(/workers\.dev/, async (r) => {
    const q = r.request(); const u = new URL(q.url());
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    let body = q.postData() ? JSON.parse(q.postData()) : null;
    if (u.pathname === "/leads") {
      return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ ok: true, leads: [{ dealId: 777, empresa: "Loja Teste", titulo: "Loja Teste", bucket: "contato", obsRep: cenario.obsRep || "", tarefaAberta: { id: 55, texto: "Ligar", tipo: "Ligação", dueDate: "2026-12-17T10:00:00" }, valorPotencial: 0 }] }) });
    }
    if (u.pathname === "/task/finish" || u.pathname === "/status") {
      reqs.push({ path: u.pathname, body });
      const h = u.pathname === "/status" ? cenario.status : cenario.finish;
      return r.fulfill({ status: h.status, headers: cors, contentType: "application/json", body: JSON.stringify(h.json) });
    }
    return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: "{}" });
  });
  await p.goto(pagina);
  await p.waitForSelector('.lead-card[data-row="777"]', { timeout: 8000 });
  return { p, ctx, reqs };
}
const concluir = async (p) => { await p.evaluate(() => { finishTask(777, 55, "Cliente fechou o pedido de 3 caixas"); }); await p.waitForTimeout(100); await p.evaluate(() => _flushJanelasPendentes()); await p.waitForTimeout(800); };
const finishOk = (extra) => ({ status: 200, json: { ok: true, dealId: 777, taskId: 55, pending: true, ...extra } });
const PERG = "Quer marcar essa venda como GANHO? Informe o valor:";

console.log("1) a pergunta aparece (com valor sugerido)");
{
  const { p, ctx, reqs } = await nova({ finish: finishOk({ vendaDetectada: true, perguntaGanho: PERG, valorSugerido: 3340.51 }), status: { status: 200, json: { ok: true } } });
  await concluir(p);
  const painel = p.locator("#ganho-pergunta");
  t("painel visivel", await painel.isVisible());
  t("texto da pergunta", (await p.locator("#ganho-pergunta .gp-pergunta").textContent()) === PERG);
  t("valor sugerido preenchido 3.340,51", (await p.inputValue("#gp-valor")) === "3.340,51", await p.inputValue("#gp-valor"));
  t("botoes Marcar ganho / Agora não", (await p.locator("#gp-sim").textContent()) === "Marcar ganho" && (await p.locator("#gp-nao").textContent()) === "Agora não");
  t("nenhum confirm()/alert nativo", !reqs.some((r) => r.dialog));
  t("nada foi enviado a /status sozinho", !reqs.some((r) => r.path === "/status"));

  console.log("2) Agora não só fecha");
  await p.click("#gp-nao");
  t("painel sumiu", (await p.locator("#ganho-pergunta").count()) === 0);
  t("card continua", (await p.locator('.lead-card[data-row="777"]').count()) === 1);
  t("sem chamada a /status", !reqs.some((r) => r.path === "/status"));
  await ctx.close();
}

console.log("3) valor com virgula vira numero certo e card sai so com ok:true");
{
  const { p, ctx, reqs } = await nova({ finish: finishOk({ vendaDetectada: true, perguntaGanho: PERG, valorSugerido: null }), status: { status: 200, json: { ok: true, dealId: 777, statusPainel: "Fechado", valor: 3340.51 } } });
  await concluir(p);
  t("sem sugestao: campo vazio", (await p.inputValue("#gp-valor")) === "");
  await p.click("#gp-valor"); await p.keyboard.type("3.340,51");
  await p.click("#gp-sim");
  await p.waitForTimeout(1800);
  const st = reqs.find((r) => r.path === "/status");
  t("POST /status acao ganho", st && st.body.acao === "ganho" && st.body.dealId === 777, st);
  t("valor enviado = 3340.51 (numero)", st && st.body.valor === 3340.51 && typeof st.body.valor === "number", st && st.body.valor);
  t("painel fechou", (await p.locator("#ganho-pergunta").count()) === 0);
  t("card saiu da lista", (await p.locator('.lead-card[data-row="777"]').count()) === 0);
  await ctx.close();
}

console.log("4) erro 400 / 502: card fica e motivo aparece em portugues");
for (const [nome, st] of [["400 requerValor", { status: 400, json: { ok: false, erro: "Informe o valor da venda (maior que zero) para marcar como Ganho.", requerValor: true } }], ["502 Agendor recusou", { status: 502, json: { ok: false, erro: "Agendor nao confirmou o ganho na releitura — nada foi dado como certo" } }]]) {
  const { p, ctx } = await nova({ finish: finishOk({ vendaDetectada: true, perguntaGanho: PERG, valorSugerido: 100 }), status: st });
  await concluir(p);
  await p.click("#gp-sim");
  await p.waitForSelector("#gp-erro", { state: "visible", timeout: 6000 }).catch(() => {});
  const txt = await p.locator("#gp-erro").textContent().catch(() => "");
  t(nome + ": erro na tela = texto do servidor", txt === st.json.erro, txt);
  t(nome + ": painel continua aberto", (await p.locator("#ganho-pergunta").count()) === 1);
  t(nome + ": card continua na lista", (await p.locator('.lead-card[data-row="777"]').count()) === 1);
  t(nome + ": botao volta a funcionar", !(await p.locator("#gp-sim").isDisabled()));
  await ctx.close();
}

console.log("5) XSS: nada do servidor/usuario vira HTML");
{
  const { p, ctx, reqs } = await nova({ obsRep: XSS, finish: finishOk({ vendaDetectada: true, perguntaGanho: XSS, valorSugerido: 50 }), status: { status: 400, json: { ok: false, erro: XSS, requerValor: true } } });
  await concluir(p);
  await p.click("#gp-sim");
  await p.waitForTimeout(1500);
  t("pergunta = texto literal", (await p.locator("#ganho-pergunta .gp-pergunta").textContent()) === XSS);
  t("erro = texto literal", (await p.locator("#gp-erro").textContent()) === XSS);
  t("sem <script>/<img> dentro do painel", (await p.locator("#ganho-pergunta script, #ganho-pergunta img").count()) === 0);
  t("window.__xss nao definido", (await p.evaluate(() => window.__xss)) === undefined);
  t("sem erro de pagina", !reqs.some((r) => r.pageerror));
  await ctx.close();
}

console.log("6) botao Ganho normal: servidor pede valor (requerValor) -> campo de valor reabre, card fica");
{
  const { p, ctx } = await nova({ finish: finishOk({}), status: { status: 400, json: { ok: false, erro: "Informe o valor da venda (maior que zero) para marcar como Ganho.", requerValor: true } } });
  await p.evaluate(() => openGanhoPrompt(777));
  await p.fill("#sp-valor-777", "150000"); // digita centavos: vira 1.500,00
  t("campo formata 1.500,00", (await p.inputValue("#sp-valor-777")) === "1.500,00", await p.inputValue("#sp-valor-777"));
  await p.evaluate(() => submitStatusPrompt(777));
  await p.waitForTimeout(100);
  await p.evaluate(() => _flushJanelasPendentes());
  await p.waitForTimeout(1200);
  const visivel = await p.locator("#sp-777.visible").count();
  const rotulo = await p.locator("#sp-label-777").textContent();
  t("campo de valor reaberto", visivel === 1);
  t("motivo em portugues no rotulo", rotulo.includes("Informe o valor da venda"), rotulo);
  t("card continua", (await p.locator('.lead-card[data-row="777"]').count()) === 1);
  await ctx.close();
}

console.log("7) botao Ganho normal: 502 mostra erro, card fica e nao entra em modo concluido");
{
  const { p, ctx } = await nova({ finish: finishOk({}), status: { status: 502, json: { ok: false, erro: "falha ao gravar o valor no Agendor — nada foi marcado como ganho" } } });
  await p.evaluate(() => openGanhoPrompt(777));
  await p.fill("#sp-valor-777", "200000");
  await p.evaluate(() => submitStatusPrompt(777));
  await p.waitForTimeout(100);
  await p.evaluate(() => _flushJanelasPendentes());
  await p.waitForTimeout(1200);
  const toast = await p.locator("#toast").textContent();
  t("toast com motivo", toast.includes("nada foi marcado como ganho"), toast);
  t("card fica", (await p.locator('.lead-card[data-row="777"]').count()) === 1);
  t("nao entrou em 'concluding'", (await p.locator('.lead-card[data-row="777"].concluding').count()) === 0);
  await ctx.close();
}

await b.close();
console.log(`\nRESULTADO: ${ok} ok, ${falha} falhas`);
process.exit(falha ? 1 : 0);
