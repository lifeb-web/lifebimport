// Mineração sob pedido na Hoje (10/12/2026): botão no cartão e na ficha, progresso, "Contatos achados", usar número, é contador, 404, dois SDRs, 1366 e 1920.
// Chrome headless (playwright-core), servidor simulado. Rodar: PAGINA=/caminho/hoje/felipe/index.html node tests/hoje_minerar.playwright.mjs   (PW_DIR e CHROME opcionais; PRINTS = pasta dos prints)
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const PAGINA = process.env.PAGINA || new URL("../hoje/felipe/index.html", import.meta.url).pathname;
const PW_DIR = process.env.PW_DIR || os.homedir() + "/.npm/_npx/e41f203b7505f1fb";
const PRINTS = process.env.PRINTS || "/tmp/hoje_minerar_prints"; fs.mkdirSync(PRINTS, { recursive: true });
const shellDir = path.join(os.homedir(), "Library/Caches/ms-playwright");
const achaChrome = () => { try { const d = fs.readdirSync(shellDir).filter((x) => x.startsWith("chromium_headless_shell")).sort().pop(); return d ? path.join(shellDir, d, "chrome-headless-shell-mac-arm64", "chrome-headless-shell") : ""; } catch (e) { return ""; } };
const CHROME = process.env.CHROME || achaChrome();
if (!fs.existsSync(CHROME)) { console.log("=== MINERAR (página): chromium não encontrado, teste pulado ==="); process.exit(0); }
const { chromium } = createRequire(PW_DIR + "/")("playwright-core");
let ok = 0, falhas = 0; const t = (n, c, x = "") => { if (c) ok++; else { falhas++; console.log("  FALHOU:", n, typeof x === "string" ? x : JSON.stringify(x).slice(0, 400)); } };
const html = fs.readFileSync(PAGINA, "utf8"); let htmlServ = html; const BASE = process.env.PAGINA_BASE || ""; // PAGINA_BASE: a página de antes do Minerar (commit c262b10), para provar que o cartão é idêntico
const itens = (n, base) => Array.from({ length: n }, (_, i) => ({ dealId: base + i, funil: "outbound", empresa: "Farma Alfa " + (base + i), link: "https://beta.agendor.com.br/funnels/916712?dealId=" + (base + i), feito: false, estado: "nao_iniciado", ultimoPasso: null, dia: 1 }));
const dados = { ok: true, dia: "2026-11-10", cota: 24, usadosHoje: 4, fila: 20, totalDia: 3, feitasDia: 0, truncado: false, liberadosHoje: [], atrasadas: { total: 0, itens: [] }, blocos: [{ id: "aberturas", titulo: "Aberturas novas", dica: "", total: 3, feitas: 0, pct: 0, itens: itens(3, 1001), progresso: true }], controle: { ligada: true, auto: 0, extras: 24, efetiva: 24, teto: null, semTeto: true, salaTeto: null, usados: 4, vagas: 20, pendentes: 0, janelaAberta: true, janelaMsg: "", cadenciaLive: true, atrasoAviso: 20 }, historico: [], filaFunis: { outbound: 20, inbound: 0 } };
const lead = { dealId: 1001, funil: "outbound", funilNome: "SDR · Outbound", etapa: "D1 · Abertura", status: "andamento", titulo: "Farma Alfa 1001", link: "https://beta.agendor.com.br/funnels/916712?dealId=1001", origemDeal: { id: 1, nome: "Outbound" }, empresa: { id: 500, nome: "Farma Alfa", razaoSocial: "", cnpj: "", segmento: "Drogaria", campos: {}, cnpjsLojas: {}, endereco: {} }, pessoas: [{ id: 700, nome: "Marcos", cargo: "Comprador", principal: true, telefones: [{ e164: "+5562999991111", bonito: "(62) 99999-1111", whatsapp: true }] }], tarefas: [], notas: [], faltando: { empresa: [], negocio: [] }, faltandoChaves: [], completo: true, acoes: { campos: true, perdido: true, ganho: true, representante: false, tarefas: true, reabrir: false, nota: true } };
const J = (o, st = 200) => ({ status: st, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, contentType: "application/json", body: JSON.stringify(o) });
const JM = (o, st = 200) => J({ modo: mn.modo, ...o }, st);
const mn = { modo: "live", descAtraso: 0, descResp: null, rotaExiste: true, posts: [], gets: 0, atrasoPost: 0, postResp: null, getResp: null, usarResp: null, contResp: null, usarPosts: [], contPosts: [] };
const RES_PRONTO = { ok: true, estado: "pronto", completo: true, em: Date.now(), contatos: [
  { fone: "556233481722", tipo: "whatsapp", de: "loja", fontes: ["Google Maps", "fachada (foto)"], confianca: "alta" },
  { fone: "556233111234", tipo: "fixo", de: "sócio Carlos", fontes: ["Receita"], confianca: "media" },
  { fone: "5562988880000", tipo: "celular", de: "escritório", fontes: ["Instagram"], confianca: "baixa" }], socios: ["Carlos Lima"], jaTinhamos: ["5562999991111"], descartados: [{ fone: "556232220000", motivo: "número de contador" }], procurouEm: ["Receita", "Google Maps", "Fotos da fachada"], falhas: [] };
async function servidor(ctx) {
  await ctx.route("https://projetojlbv.com.br/**", (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: htmlServ.replace('src="/logo-lifeb.png"', 'src="data:,"') }));
  await ctx.route("https://gs-agendor-worker.robert131196.workers.dev/**", async (r) => {
    const rq = r.request(); const u = new URL(rq.url()); const p = u.pathname.replace(/^\/sdr-hoje/, ""); const m = rq.method();
    if (m === "OPTIONS") return r.fulfill(J({}, 204));
    if (p === "/status") return r.fulfill(J({ ok: true, modo: "on", agora: Date.now() }));
    if (p === "/dados") return r.fulfill(J({ ...dados }));
    if (p === "/lead/1001" && m === "GET") return r.fulfill(J({ ok: true, lead, opcoes: {}, motivosPerda: [], responsaveis: [] }));
    if (p.startsWith("/minerar")) {
      if (!mn.rotaExiste) return r.fulfill(J({ ok: false, erro: "rota_desconhecida" }, 404));
      const b = rq.postData() ? JSON.parse(rq.postData()) : {};
      if (p === "/minerar" && m === "POST") { mn.posts.push(b); if (mn.atrasoPost) await new Promise((x) => setTimeout(x, mn.atrasoPost)); const pr = mn.postResp; return r.fulfill(typeof pr === "function" ? pr() : JM(pr || { ok: true, estado: "fila", em: Date.now() })); }
      if (p === "/minerar" && m === "GET" && u.searchParams.get("dealId") === "0") { mn.desc = (mn.desc || 0) + 1; if (mn.descAtraso) await new Promise((x) => setTimeout(x, mn.descAtraso)); const dr = mn.descResp; return r.fulfill(typeof dr === "function" ? dr() : JM(dr || { ok: true, estado: "nenhum" })); }
      if (p === "/minerar" && m === "GET") { mn.gets++; const g = mn.getResp; return r.fulfill(typeof g === "function" ? await g() : JM(g || { ok: true, estado: "nenhum" })); }
      if (p === "/minerar/usar") { mn.usarPosts.push(b); const x = mn.usarResp; return r.fulfill(typeof x === "function" ? await x() : JM(x || { ok: true })); }
      if (p === "/minerar/contador/desfazer") { mn.desfPosts.push(b); const x = mn.desfResp; return r.fulfill(typeof x === "function" ? x() : JM(x || { ok: true })); }
      if (p === "/minerar/contador") { mn.contPosts.push(b); const x = mn.contResp; return r.fulfill(typeof x === "function" ? x() : JM(x || { ok: true })); }
    }
    if (p === "/aguardando") return r.fulfill(J({ ok: true, total: 0, itens: [], responsaveis: [] }));
    if (p === "/erro") return r.fulfill(J({ ok: true }));
    return r.fulfill(J({ ok: false, erro: "rota_desconhecida", p }, 404));
  });
}
const browser = await chromium.launch({ executablePath: CHROME });
async function abrir({ slug = "felipe", w = 1366, h = 768, abrirFicha = true, cad = 150, forca = '', modo = 'live', rota = true, descAtraso = 0 } = {}) {
  Object.assign(mn, { modo: modo, descAtraso: descAtraso, descResp: null, desc: 0, rotaExiste: rota, posts: [], gets: 0, atrasoPost: 0, postResp: null, getResp: null, usarResp: null, contResp: null, desfResp: null, usarPosts: [], contPosts: [], desfPosts: [] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await servidor(ctx);
  const chave = slug === "felipe" ? "sh_tok" : "sh_" + slug.replace(/-/g, "") + "_tok";
  await ctx.addInitScript((k) => { try { localStorage.setItem(k, "token-do-felipe-0123456789"); } catch (e) {} }, chave);
  await ctx.addInitScript((f) => { window.__minForca = f; }, forca);
  const pg = await ctx.newPage(); const erros = [], cons = []; pg.on("pageerror", (e) => erros.push(String(e && e.message || e))); pg.on("console", (c) => { if (c.type() === "error" && !/Failed to load resource/.test(c.text())) cons.push(c.text()); }); pg.on("dialog", (d) => { erros.push("dialog:" + d.message()); d.accept(); });
  await pg.goto("https://projetojlbv.com.br/hoje/" + slug + "/"); await pg.waitForSelector("#blocos .col", { timeout: 8000 });
  await pg.evaluate((c) => { if (__shTeste.MIN) __shTeste.MIN.cadMs = c; }, cad);
  if (abrirFicha) { await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas", { timeout: 8000 }); await pg.waitForFunction(() => __shTeste.MIN.live || __shTeste.MIN.off, null, { timeout: 4000 }).catch(() => {}); await pg.waitForTimeout(150); }
  return { ctx, pg, erros, cons };
}
const espera = async (pg, sel, re, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const tx = await pg.locator(sel).first().innerText().catch(() => ""); if (re.test(tx)) return true; await new Promise((x) => setTimeout(x, 40)); } return false; };
const rele = (pg) => pg.evaluate(() => { const d = __shTeste.MIN.d[1001]; if (d) { d.lido = false; d.lendo = false; } __shTeste.abrirLead(1001, null, null); });
const pausa = (ms) => new Promise((x) => setTimeout(x, ms));
const bloco = (pg) => pg.locator("#minBloco");

// 1) botão nos dois SDRs, no cartão e na ficha
for (const slug of ["felipe", "paulo"]) {
  const { ctx, pg, erros, cons } = await abrir({ slug });
  t(`M1 ${slug}: botão Minerar na ficha`, await pg.locator("#minBloco button[data-min=pedir]").count() === 1);
  t(`M2 ${slug}: o cartão da lista NÃO tem botão (Minerar só na ficha)`, await pg.locator(".item[data-deal='1001'] button[data-min=pedir]").count() === 0 && await pg.locator("#blocos [data-min=pedir]").count() === 0);
  t(`M3 ${slug}: nenhum erro de JavaScript`, erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}
// 2) clique dispara 1 POST (duplo clique não duplica); mostra "Minerando…" na hora; ao vivo: etapas, resultado sozinho
{
  const { ctx, pg, erros } = await abrir(); mn.atrasoPost = 700; mn.getResp = { ok: true, estado: "fila", em: Date.now(), posicao: 2 };
  const b = pg.locator("#minBloco button[data-min=pedir]"); await b.dblclick({ delay: 10 }).catch(() => {});
  t("M4 'Minerando… a Bia te responde no WhatsApp em 1 a 3 minutos' aparece na hora (antes do servidor)", await espera(pg, "#minBloco", /Minerando… a Bia te responde no WhatsApp em 1 a 3 minutos/, 400));
  t("M5 o botão some enquanto minera", await pg.locator("#minBloco button[data-min=pedir]").count() === 0);
  await pausa(1200); t("M6 duplo clique = UM POST", mn.posts.length === 1 && mn.posts[0].dealId === 1001, mn.posts);
  t("M7 cartão da lista continua sem nada do Minerar enquanto minera", !/Minera/.test(await pg.locator(".item[data-deal='1001']").innerText()));
  t("M8 'Na fila, posição 2' quando o servidor manda posicao", /Na fila, posição 2/.test(await bloco(pg).innerText()));
  t("M9 barra de progresso e as 10 etapas do servidor na tela", await pg.locator("#minBloco .minetapas li").count() === 10 && /Conferindo o que já temos/.test(await bloco(pg).innerText()) && await pg.locator("#minBloco [role=progressbar]").count() === 1);
  await pg.screenshot({ path: PRINTS + "/01_fila_1366.png" });
  const g0 = mn.gets; mn.getResp = { ok: true, estado: "rodando", em: Date.now(), etapa: "maps", etapasFeitas: ["conferindo", "receita"] };
  await espera(pg, "#minBloco .minetapas li.atual", /Google Maps/, 3000);
  const cls = await pg.locator("#minBloco .minetapas li").evaluateAll((l) => l.map((x) => x.className));
  t("M10 etapas acendem: feita, feita, atual, espera, espera", JSON.stringify(cls) === JSON.stringify(["feita", "feita", "atual", "espera", "espera", "espera", "espera", "espera", "espera", "espera"]), cls);
  mn.getResp = { ok: true, estado: "rodando", em: Date.now(), etapa: "socios", etapasFeitas: ["conferindo", "receita", "maps", "fotos", "guias", "web", "instagram", "facebook"] };
  await espera(pg, "#minBloco .minetapas li.atual", /Outras empresas dos sócios/, 3000);
  const cls2 = await pg.locator("#minBloco .minetapas li").evaluateAll((l) => l.map((x) => x.className));
  t("M10b etapas novas do servidor (guias, web, instagram, facebook, socios) acendem na ordem", JSON.stringify(cls2) === JSON.stringify(["feita", "feita", "feita", "feita", "feita", "feita", "feita", "feita", "atual", "espera"]), cls2);
  mn.getResp = { ok: true, estado: "rodando", em: Date.now(), etapa: "maps", etapasFeitas: ["conferindo", "receita"] };
  t("M11 consulta a cada ~10 s (aqui 150 ms): vários GET", mn.gets > g0, [mn.gets, g0]);
  await pg.screenshot({ path: PRINTS + "/02_rodando_maps_1366.png" });
  mn.getResp = RES_PRONTO;
  t("M12 resultado aparece sozinho na ficha (Contatos achados)", await espera(pg, "#minBloco", /\(62\) 3348-1722/, 3000));
  const tx = await bloco(pg).innerText();
  t("M13 formata (62) 3348-1722 e (62) 3311-1234", /\(62\) 3348-1722/.test(tx) && /\(62\) 3311-1234/.test(tx), tx);
  t("M14 selos alta/média/baixa", await pg.locator("#minBloco .minsel.alta").count() === 1 && await pg.locator("#minBloco .minsel.media").count() === 1 && await pg.locator("#minBloco .minsel.baixa").count() === 1 && /confiança média/.test(tx));
  t("M15 de quem é e fontes", /de: loja/.test(tx) && /achei em: Google Maps, fachada \(foto\)/.test(tx) && /de: sócio Carlos/.test(tx), tx);
  t("M16 link wa.me só no WhatsApp", await pg.locator("#minBloco a.minwa").count() === 1 && (await pg.locator("#minBloco a.minwa").getAttribute("href")) === "https://wa.me/556233481722");
  t("M17 sócios, já tinha, descartados, procurei em", /Sócio: Carlos Lima/.test(tx) && /Você já tinha: \(62\) 99999-1111/.test(tx) && /Números descartados \(1\)/.test(tx) && /procurei em: Receita, Google Maps, Fotos da fachada/.test(tx), tx);
  t("M18 a ficha mostra 'Minerado em dd/mm' e o cartão segue limpo", /Minerado em \d\d\/\d\d/.test(await bloco(pg).innerText()) && !/Minera/.test(await pg.locator(".item[data-deal='1001']").innerText()));
  t("M19 sem travessão nem 'Ana' no bloco", !/[—–]/.test(tx) && !/\bAna\b/.test(tx));
  await pg.screenshot({ path: PRINTS + "/03_pronto_1366.png" });
  t("M20 nenhum erro", erros.length === 0, erros); await ctx.close();
}
// 3) barra por tempo quando o servidor não manda etapa
{
  const { ctx, pg } = await abrir(); mn.getResp = { ok: true, estado: "rodando", em: Date.now() };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(1500);
  const v = Number(await pg.locator("#minBloco [role=progressbar]").getAttribute("aria-valuenow")); t("M21 sem etapa do servidor: barra estimada entre 0 e 90%", v >= 1 && v <= 90, v);
  mn.getResp = RES_PRONTO; await espera(pg, "#minBloco", /Contatos achados[\s\S]*\(62\) 3348/, 3000); t("M22 estado final: resultado no lugar da barra", await pg.locator("#minBloco [role=progressbar]").count() === 0);
  await ctx.close();
}
// 4) estados nada_novo, erro, desligado
{
  const { ctx, pg } = await abrir(); mn.getResp = { ok: true, estado: "nada_novo", completo: true, em: Date.now() - 2 * 86400000, procurouEm: ["Receita", "Google Maps"], falhas: [] };
  await rele(pg); await pg.waitForTimeout(600);
  const tx = await bloco(pg).innerText(); t("M23 nada_novo: texto pedido", /Nada novo além do que você já tem · minerado em \d\d\/\d\d · procurei em: Receita, Google Maps/.test(tx), tx);
  t("M24 já minerado: não oferece pedir de novo (30 dias)", await pg.locator("#minBloco button[data-min=pedir]").count() === 0 && /Minerado em \d\d\/\d\d/.test(await bloco(pg).innerText()));
  await pg.screenshot({ path: PRINTS + "/04_nada_novo_1366.png" }); await ctx.close();
}
{
  const { ctx, pg } = await abrir(); mn.getResp = { ok: true, estado: "erro", em: Date.UTC(2026, 11, 9, 15), falhas: [{ fonte: "Google Maps", erro: "tempo esgotado" }, { fonte: "Receita", erro: "indisponível" }], procurouEm: ["Receita"] };
  await rele(pg); await pg.waitForTimeout(600);
  const tx = await bloco(pg).innerText(); t("M25 erro: diz qual fonte falhou", /Não consegui terminar a mineração/.test(tx) && /Não consegui consultar: Google Maps demorou demais, Receita não respondeu\./.test(tx), tx);
  t("M26 erro: permite minerar de novo", /Minerar de novo/.test(tx)); await pg.screenshot({ path: PRINTS + "/05_erro_1366.png" }); await ctx.close();
}
{
  const { ctx, pg, erros, cons } = await abrir(); mn.getResp = { ok: true, estado: "desligado" };
  await rele(pg); await pg.waitForTimeout(600);
  t("M27 desligado: esconde o botão e o bloco da ficha", await pg.locator("[data-min=pedir]").count() === 0 && await pg.locator("#minBloco").count() === 0);
  t("M28 desligado sem erro", erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}
// 5) rota ainda não existe: 404 esconde tudo, sem erro
{
  const { ctx, pg, erros, cons } = await abrir(); mn.rotaExiste = false;
  t("M29 antes: botão na ficha", await pg.locator("#minBloco button[data-min=pedir]").count() === 1);
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pg.waitForTimeout(500);
  t("M30 404 no POST: bloco e botão somem", await pg.locator("[data-min=pedir]").count() === 0 && await pg.locator("#minBloco").count() === 0);
  await rele(pg); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForTimeout(300);
  t("M31 ficha sem o bloco", await pg.locator("#minBloco").count() === 0);
  t("M32 404 sem erro de JavaScript nem console.error da página", erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}
{ // 404 já na leitura ao abrir a ficha
  const { ctx, pg, erros, cons } = await abrir({ abrirFicha: false }); mn.rotaExiste = false;
  await rele(pg); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForTimeout(500);
  t("M33 404 na leitura: some (ficha e cartão), sem erro", await pg.locator("[data-min=pedir]").count() === 0 && await pg.locator("#minBloco").count() === 0 && erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}
// 6) usar número: confirmação na página, sucesso, falha, 429, sem reverter por leitura atrasada
{
  const { ctx, pg, erros } = await abrir(); mn.getResp = RES_PRONTO; await rele(pg); await espera(pg, "#minBloco", /3348-1722/, 3000);
  const usar = pg.locator("#minBloco .mincont").first().locator("button[data-min=usar]"); await usar.click();
  t("M34 confirmação dentro da página (sem confirm/alert)", /Gravar \(62\) 3348-1722 neste lead no sistema\?/.test(await bloco(pg).innerText()) && mn.usarPosts.length === 0 && !erros.some((e) => /^dialog/.test(e)));
  await pg.locator("#minBloco button[data-min=cancelar]").click(); t("M35 cancelar não envia nada", mn.usarPosts.length === 0 && await pg.locator("#minBloco button[data-min=gravar]").count() === 0);
  // falha
  mn.usarResp = () => J({ ok: false, erro: "agendor_falhou", mensagem: "Não consegui gravar o telefone no Agendor." }, 502); await usar.click(); await pg.locator("#minBloco button[data-min=gravar]").click(); await pg.waitForTimeout(400);
  let tx = await bloco(pg).innerText(); t("M36 falha com mensagem do servidor: mostra o texto dele e NÃO diz 'gravado'", /Não consegui gravar o telefone no sistema\./.test(tx) && !/Gravado no sistema/.test(tx) && !/Nada foi alterado/.test(tx), tx);
  // 429
  mn.usarResp = () => J({ ok: false, erro: "limite" }, 429); await pg.locator("#minBloco .mincont").first().getByRole("button", { name: "Tentar de novo" }).click(); await pg.waitForTimeout(400);
  tx = await bloco(pg).innerText(); t("M37 429: 'sistema ocupado', pode tentar de novo", /O sistema está ocupado agora\. Nada foi gravado/.test(tx) && !/Gravado no sistema/.test(tx), tx);
  // sucesso lento, com duplo clique em Gravar; "Gravando…" na hora
  mn.usarPosts.length = 0; mn.usarResp = async () => { await pausa(500); return J({ ok: true }); }; await pg.locator("#minBloco .mincont").first().getByRole("button", { name: "Tentar de novo" }).dblclick({ delay: 10 }).catch(() => {});
  t("M38 'Gravando no sistema…' na hora", await espera(pg, "#minBloco", /Gravando no sistema…/, 300));
  t("M39 'Gravado no sistema' só quando o servidor responde ok", await espera(pg, "#minBloco", /Gravado no sistema/, 3000) && mn.usarPosts.length === 1 && mn.usarPosts[0].fone === "556233481722" && mn.usarPosts[0].dealId === 1001, mn.usarPosts);
  // leitura atrasada (servidor devolve 'fila' velho) não desfaz
  mn.getResp = { ok: true, estado: "fila", em: Date.now() - 600000 }; await pg.evaluate(() => { __shTeste.MIN.d[1001].lido = false; __shTeste.abrirLead(1001, null, null); }); await pg.waitForTimeout(700);
  tx = await bloco(pg).innerText(); t("M40 leitura atrasada não reverte 'Gravado' nem volta para 'Minerando'", /Gravado no sistema/.test(tx) && !/Minerando/.test(tx), tx);
  await pg.screenshot({ path: PRINTS + "/06_gravado_1366.png" }); t("M41 sem erro de JavaScript", erros.length === 0, erros); await ctx.close();
}
// 7) é contador
{
  const { ctx, pg, erros } = await abrir(); mn.getResp = RES_PRONTO; await rele(pg); await espera(pg, "#minBloco", /3348-1722/, 3000);
  mn.contResp = () => J({ ok: false }, 500); await pg.locator("#minBloco .mincont").nth(1).locator("button[data-min=contador]").click(); await pg.waitForTimeout(300);
  t("M42 contador com falha: número continua e avisa", /Não consegui marcar agora/.test(await bloco(pg).innerText()) && /3311-1234/.test(await bloco(pg).innerText()));
  mn.contResp = null; await pg.locator("#minBloco .mincont").nth(1).locator("button[data-min=contador]").click(); await pg.waitForTimeout(400);
  const tx = await bloco(pg).innerText(); t("M43 é contador: POST {fone} e o número sai da lista (vai para descartados)", mn.contPosts.length === 2 && mn.contPosts[1].fone === "556233111234" && mn.contPosts[1].dealId === 1001 && await pg.locator("#minBloco .mincont").count() === 2 && /Números descartados \(2\)/.test(tx), [mn.contPosts, tx]);
  t("M44 sem erro", erros.length === 0, erros); await ctx.close();
}
// 8) parar de consultar ao sair da ficha; POST com erro mostra aviso e libera o botão
{
  const { ctx, pg } = await abrir(); mn.getResp = { ok: true, estado: "rodando", em: Date.now(), etapa: "receita", etapasFeitas: ["conferindo"] };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pg.waitForTimeout(600); const g = mn.gets; t("M45 consultando enquanto a ficha está aberta", g >= 2, g);
  await pg.evaluate(() => { document.getElementById("painelLead").classList.add("hide"); }); await pg.waitForTimeout(700); const g1 = mn.gets; await pg.waitForTimeout(700);
  t("M46 saiu da ficha: para de consultar", mn.gets <= g1 + 1, [g1, mn.gets]); await ctx.close();
}
{
  const { ctx, pg } = await abrir(); mn.postResp = () => J({ ok: false, erro: "x" }, 500); await pg.locator("#minBloco button[data-min=pedir]").click(); await pg.waitForTimeout(500);
  t("M47 POST falhou: avisa e o botão volta", /Não consegui pedir a mineração agora/.test(await bloco(pg).innerText()) && await pg.locator("#minBloco button[data-min=pedir]").count() === 1); await ctx.close();
}
// 9) larguras de computador, sem rolagem lateral e sem sobreposição
for (const [w, h] of [[1366, 768], [1920, 1080]]) {
  const { ctx, pg } = await abrir({ w, h, slug: w === 1920 ? "paulo" : "felipe" }); mn.getResp = RES_PRONTO; await rele(pg); await espera(pg, "#minBloco", /3348-1722/, 3000);
  const aud = await pg.evaluate(() => { const p = []; const b = document.getElementById("minBloco"); if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 2) p.push("rolagem horizontal"); const br = b.getBoundingClientRect(); for (const e of b.querySelectorAll("*")) { const r = e.getBoundingClientRect(); if (r.width && r.right > br.right + 2) p.push("sai do bloco: " + e.className + " " + Math.round(r.right - br.right)); } return p; });
  t(`M48 ${w}px: bloco sem estouro`, aud.length === 0, aud); await bloco(pg).scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${PRINTS}/07_ficha_${w}.png` });
  await pg.evaluate(() => { document.getElementById("painelLead").classList.add("hide"); }); await pg.screenshot({ path: `${PRINTS}/08_lista_${w}.png` }); await ctx.close();
}

// 10) ISOLAMENTO e respostas tortas (exigência do dono #5443): nada do Minerar afeta o resto da Hoje; nunca gira para sempre; nunca some em silêncio
const hojeSegueOk = async (pg, nome, erros, cons) => {
  const lista = await pg.locator("#blocos .item").count(); t(`${nome}: a lista de leads continua na tela`, lista >= 3, lista);
  await pg.evaluate(() => { document.getElementById("painelLead").classList.add("hide"); });
  await pg.locator(".item[data-deal='1002'] button.abrir").click(); await pg.waitForSelector("#painelLead:not(.hide)", { timeout: 4000 }).catch(() => {});
  t(`${nome}: outras ações (abrir outro lead) continuam funcionando`, await pg.locator("#painelLead:not(.hide)").count() === 1);
  await pg.evaluate(() => { document.getElementById("painelLead").classList.add("hide"); });
  t(`${nome}: zero erro de JavaScript e zero erro no console`, erros.length === 0 && cons.length === 0, [erros, cons]);
};
const corpos = { html: () => ({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<html><body>Bad gateway</body></html>" }), truncado: () => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true,"estado":"pronto","contatos":[{"fone":"5562' }), vazio: () => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "" }), nulo: () => J(null), erro500: () => J({ ok: false }, 500), estranho: () => J({ ok: true, estado: "pronto", contatos: "texto", socios: 7, falhas: [null, 3], descartados: [{}], procurouEm: "x", em: "ontem" }) };
for (const [nome, resp] of Object.entries(corpos)) {
  const { ctx, pg, erros, cons } = await abrir({ abrirFicha: false });
  mn.getResp = resp; mn.postResp = resp; mn.usarResp = resp; mn.contResp = resp;
  await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForTimeout(500);
  t(`R-${nome}: ficha abre e as tarefas aparecem`, await pg.locator("#painelLead .secao-tarefas").count() === 1);
  const b = pg.locator("#minBloco button[data-min=pedir]"); if (await b.count()) { await b.click(); await pg.waitForTimeout(500); const tx = await bloco(pg).innerText().catch(() => ""); t(`R-${nome}: pedido com resposta torta mostra frase clara e Tentar de novo (nada de silêncio)`, nome === "estranho" ? true : /Não consegui pedir a mineração agora/.test(tx) && /Tentar de novo/.test(tx), tx); }
  await hojeSegueOk(pg, `R-${nome}`, erros, cons); await ctx.close();
}
{ // resposta 'pronto' esquisita nunca quebra o bloco
  const { ctx, pg, erros, cons } = await abrir({ abrirFicha: false }); mn.getResp = corpos.estranho; await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForTimeout(500);
  const tx = await pg.locator("#painelLead").innerText(); t("R-estranho: ficha segue inteira (sem bloco quebrado)", /Pessoas e telefones/.test(tx) && !/undefined|NaN|\[object/.test(tx), tx.slice(0, 300)); await hojeSegueOk(pg, "R-estranho2", erros, cons); await ctx.close();
}
{ // timeout: não fica girando para sempre
  const { ctx, pg, erros, cons } = await abrir(); await pg.evaluate(() => { __shTeste.MIN.tmo = 700; }); mn.atrasoPost = 5000;
  await pg.locator("#minBloco button[data-min=pedir]").click(); t("R-timeout: mostra 'Minerando…' na hora", await espera(pg, "#minBloco", /Minerando…/, 300));
  const ok1 = await espera(pg, "#minBloco", /Não consegui pedir a mineração agora/, 3500); t("R-timeout: dentro do teto aparece a mensagem de falha com Tentar de novo", ok1 && /Tentar de novo/.test(await bloco(pg).innerText()));
  t("R-timeout: a página não acusa 'sistema lento' por causa da mineração", await pg.locator("#fx_rede, #fx_estado").count() === 0 || !/lento|instável/i.test(await pg.locator("#faixas").innerText()), await pg.locator("#faixas").innerText());
  await pg.screenshot({ path: PRINTS + "/09_timeout_tentar_de_novo.png" }); await hojeSegueOk(pg, "R-timeout", erros, cons); await ctx.close();
}
{ // exceções injetadas dentro do Minerar
  const { ctx, pg, erros, cons } = await abrir({ abrirFicha: false }); mn.getResp = RES_PRONTO;
  await pg.evaluate(() => { __shTeste.MIN.forca = "minBloco,minCartao"; });
  await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForTimeout(500);
  { const tt = await pg.locator("#painelLead").innerText(); t("X1 exceção no bloco: ficha abre inteira, com frase clara no lugar do bloco", /Não consegui mostrar a mineração agora/.test(tt) && await pg.locator("#painelLead .secao-tarefas").count() === 1, tt.slice(0, 500)); }
  await pg.evaluate(() => { __shTeste.MIN.forca = "minSecao,minAplica,minLer,minInjeta"; });
  await pg.evaluate(() => { __shTeste.carregarLead && 0; __shTeste.abrirLead(1001, null, null); }); await pg.waitForTimeout(400);
  t("X2 exceção na seção da ficha: ficha continua", await pg.locator("#painelLead .secao-tarefas").count() === 1);
  await pg.evaluate(() => { __shTeste.MIN.forca = "minPedir,minUsar,minContador,minAtualizaTela,minDesenhaProg"; });
  await hojeSegueOk(pg, "X", erros, cons); await ctx.close();
}
{ // exceção na descoberta do modo ao abrir a ficha
  const { ctx, pg, erros, cons } = await abrir({ forca: "minDescobre,minMostraTudo" });
  t("X3 exceção na descoberta: ficha abre inteira, sem bloco, lista intacta, sem erro", await pg.locator("#painelLead .secao-tarefas").count() === 1 && await pg.locator("#minBloco").count() === 0 && await pg.locator("#blocos .item").count() >= 3);
  await hojeSegueOk(pg, "X3", erros, cons); await ctx.close();
}
// 11) gravar: número aparece na ficha na hora e resiste a leitura atrasada do lead; falha tem Tentar de novo
{
  const { ctx, pg, erros, cons } = await abrir(); mn.getResp = RES_PRONTO; await rele(pg); await espera(pg, "#minBloco", /3348-1722/, 3000);
  t("G0 antes de gravar o número NÃO está em 'Pessoas e telefones'", !/3348-1722/.test(await pg.locator("#painelLead .pessoa").first().textContent()));
  mn.usarResp = () => J({ ok: false, mensagem: "Não consegui gravar agora." }, 500); await pg.locator("#minBloco .mincont").first().locator("button[data-min=usar]").click(); await pg.locator("#minBloco button[data-min=gravar]").click(); await pg.waitForTimeout(400);
  t("G1 falha: frase clara e botão 'Tentar de novo'; número não aparece na ficha", /Não consegui gravar agora\./.test(await bloco(pg).innerText()) && await pg.locator("#minBloco .mincont").first().getByRole("button", { name: "Tentar de novo" }).count() === 1 && !/3348-1722/.test(await pg.locator("#painelLead .pessoa").first().textContent()));
  mn.usarResp = null; await pg.locator("#minBloco .mincont").first().getByRole("button", { name: "Tentar de novo" }).click(); await pg.waitForTimeout(500);
  t("G2 Tentar de novo com ok do servidor: 'Gravado no sistema'", /Gravado no sistema/.test(await bloco(pg).innerText()));
  t("G3 o número aparece NA FICHA (Pessoas e telefones) na hora", /3348-1722/.test(await pg.locator("#painelLead .pessoa").first().textContent()), await pg.locator("#painelLead .pessoa").first().textContent());
  await pg.evaluate(() => { const d = __shTeste.MIN.d[1001]; d.lido = false; __shTeste.abrirLead(1001, null, null); }); await pg.waitForTimeout(500);
  t("G4 releitura do lead (sem o número ainda) não remove o número da ficha", /3348-1722/.test(await pg.locator("#painelLead .pessoa").first().textContent()));
  await pg.screenshot({ path: PRINTS + "/10_numero_na_ficha.png" }); t("G5 sem erros", erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}

// 12) AUDITORIA (10/12): modo só 'live' aparece; descoberta com UMA chamada; usar/contador/completo/sombra conforme o contrato novo do servidor
const FONE1 = "556233481722"; const lerFicha = (pg) => pg.locator("#painelLead .pessoa").first().textContent();
{
  Object.assign(mn, { modo: "live" });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }); await servidor(ctx); await ctx.addInitScript(() => { try { localStorage.setItem("sh_tok", "token-do-felipe-0123456789"); } catch (e) {} });
  Object.assign(mn, { descAtraso: 800, descResp: null, desc: 0, rotaExiste: true, getResp: null, postResp: null });
  const pg = await ctx.newPage(); const erros = []; pg.on("pageerror", (e) => erros.push(String(e.message)));
  await pg.goto("https://projetojlbv.com.br/hoje/felipe/"); await pg.waitForSelector("#blocos .item", { timeout: 8000 });
  t("S1 antes de saber o modo, nenhum botão Minerar (nada pisca)", await pg.locator("[data-min=pedir]").count() === 0);
  await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForTimeout(150);
  t("S1b ficha aberta antes de saber o modo: sem botão e sem bloco", await pg.locator("[data-min=pedir]").count() === 0 && await pg.locator("#minBloco").count() === 0);
  await pg.waitForSelector("#minBloco [data-min=pedir]", { timeout: 4000 }); t("S2 modo live: o botão aparece na ficha sozinho, sem recarregar", await pg.locator("#minBloco [data-min=pedir]").count() === 1 && await pg.locator("#blocos [data-min=pedir]").count() === 0);
  await pg.waitForTimeout(400); t("S3 UMA só chamada leve de descoberta", mn.desc === 1, mn.desc); t("S3b sem erro", erros.length === 0, erros); await ctx.close(); mn.descAtraso = 0;
}
for (const modo of ["sombra", "off"]) {
  const { ctx, pg, erros, cons } = await abrir({ modo, abrirFicha: false }); await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForTimeout(400);
  t(`S4 modo ${modo}: esconde botão e bloco (cartão e ficha)`, await pg.locator("[data-min=pedir]").count() === 0 && await pg.locator("#minBloco").count() === 0 );
  t(`S5 modo ${modo}: nenhuma chamada além da descoberta, e lembra por 10 min`, mn.posts.length === 0 && mn.gets === 0 && mn.desc === 1 && await pg.evaluate(() => !!localStorage.getItem("sh_min_off")), [mn.posts, mn.gets, mn.desc]);
  if (modo === "sombra") await pg.screenshot({ path: PRINTS + "/11_sombra_escondido.png" });
  await pg.reload(); await pg.waitForSelector("#blocos .item"); await rele(pg); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForTimeout(400); t(`S6 modo ${modo}: depois de recarregar, sem nova chamada (lembrou)`, mn.desc === 1 && await pg.locator("[data-min=pedir]").count() === 0, mn.desc);
  t(`S7 modo ${modo}: zero erro`, erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}
{ // 404 na descoberta
  const { ctx, pg, erros, cons } = await abrir({ rota: false }); t("S8 rota inexistente: tudo escondido, sem erro", await pg.locator("[data-min=pedir]").count() === 0 && await pg.locator("#minBloco").count() === 0 && erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}
{ // sombra aparece só depois (resposta do pedido) -> some
  const { ctx, pg, erros } = await abrir(); mn.postResp = { ok: true, estado: "fila", em: Date.now(), emTeste: true, modo: "sombra" }; await pg.locator("#minBloco button[data-min=pedir]").click(); await pg.waitForTimeout(500);
  t("S9 se o servidor responde em sombra a um pedido, a tela esconde tudo", await pg.locator("[data-min=pedir]").count() === 0 && await pg.locator("#minBloco").count() === 0 && erros.length === 0, erros); await ctx.close();
}
// I1 usar: mensagens do servidor, pendente, agendado, não confirmou
const abrirPronto = async (extra = {}) => { const r = await abrir(); mn.getResp = { ...RES_PRONTO, ...extra }; await rele(r.pg); await espera(r.pg, "#minBloco", /3348-1722/, 3000); return r; };
const gravar = async (pg) => { await pg.locator("#minBloco .mincont").first().locator("button[data-min=usar]").click(); await pg.locator("#minBloco button[data-min=gravar]").click(); };
const temTentar = (pg) => pg.locator("#minBloco .mincont").first().getByRole("button", { name: "Tentar de novo" }).count();
{
  const { ctx, pg, erros, cons } = await abrirPronto(); mn.usarResp = () => J({ ok: true, agendado: true, mensagem: "Vou conferir sozinha em instantes." }, 202); await gravar(pg); await pg.waitForTimeout(400);
  let tx = await bloco(pg).innerText(); t("U1 agendado: 'Vou conferir sozinha', sem botão de repetir e sem 'Gravado'", /Vou conferir sozinha em instantes/.test(tx) && await temTentar(pg) === 0 && !/Gravado no sistema/.test(tx), tx);
  const g0 = mn.gets; await pg.waitForTimeout(600); t("U1b passa a consultar o servidor sozinha", mn.gets > g0, [g0, mn.gets]);
  mn.getResp = { ...RES_PRONTO, usado: { fone: FONE1, campo: "celular", em: Date.now() } }; t("U1c ao servidor confirmar (usado) vira 'Gravado no sistema'", await espera(pg, "#minBloco", /Gravado no sistema/, 3000));
  t("U1d e o número está na ficha", /3348-1722/.test(await lerFicha(pg))); await pg.screenshot({ path: PRINTS + "/12_usado_gravado.png" }); t("U1e sem erro", erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}
{
  const { ctx, pg } = await abrirPronto(); mn.usarResp = () => J({ ok: false }, 502); await gravar(pg); await pg.waitForTimeout(400);
  let tx = await bloco(pg).innerText(); t("U2 502 sem mensagem: 'Não tive confirmação. Vou conferir sozinha; atualizo aqui.' sem repetir e sem 'Nada foi alterado'", /Não tive confirmação\. Vou conferir sozinha; atualizo aqui\./.test(tx) && await temTentar(pg) === 0 && !/Nada foi alterado/.test(tx), tx); await ctx.close();
}
{
  const { ctx, pg } = await abrirPronto(); mn.usarResp = () => J({ ok: false, erro: "nao_confirmou" }, 409); await gravar(pg); await pg.waitForTimeout(400);
  t("U3 nao_confirmou: vai conferir sozinha, sem botão de repetir", /Vou conferir sozinha/.test(await bloco(pg).innerText()) && await temTentar(pg) === 0); await ctx.close();
}
{
  const { ctx, pg } = await abrirPronto(); await pg.evaluate(() => { __shTeste.MIN.tmo = 500; }); mn.usarResp = async () => { await pausa(2500); return J({ ok: true }); }; await gravar(pg);
  t("U4 timeout da página: 'Não tive confirmação' (não fica girando, não diz que falhou)", await espera(pg, "#minBloco", /Não tive confirmação\. Vou conferir sozinha/, 2500)); await ctx.close();
}
{
  const { ctx, pg } = await abrirPronto(); mn.usarResp = () => J({ ok: false, erro: "numero_de_contador" }, 409); await gravar(pg); await pg.waitForTimeout(400);
  t("U5 número de contador: texto claro e sem repetir", /Esse número foi marcado como contador/.test(await bloco(pg).innerText()) && await temTentar(pg) === 0); await ctx.close();
}
{
  const { ctx, pg } = await abrirPronto(); mn.usarResp = () => J({ ok: false, erro: "em_teste", mensagem: "Em teste: ainda não grava no Agendor." }, 409); await gravar(pg); await pg.waitForTimeout(400);
  t("U6 em_teste: mostra a mensagem do servidor, sem repetir", /Em teste: ainda não grava no sistema\./.test(await bloco(pg).innerText()) && await temTentar(pg) === 0); await ctx.close();
}
{ // carrega já com usado / usarPendente / usarErro
  let c = await abrirPronto({ usado: { fone: FONE1, campo: "celular", em: Date.now() } });
  const linha = c.pg.locator("#minBloco .mincont").first(); t("L1 usado ao carregar: 'Gravado no sistema ✓' e sem botão Usar na linha", /Gravado no sistema ✓/.test(await linha.innerText()) && await linha.locator("button[data-min=usar]").count() === 0 && /3348-1722/.test(await lerFicha(c.pg)));
  await c.ctx.close();
  c = await abrirPronto({ usarPendente: true }); const g0 = mn.gets; t("L2 usarPendente: 'Gravando… conferindo'", /Gravando… conferindo/.test(await bloco(c.pg).innerText())); await c.pg.waitForTimeout(700); t("L2b continua consultando", mn.gets > g0, [g0, mn.gets]); await c.pg.screenshot({ path: PRINTS + "/13_usar_pendente.png" }); await c.ctx.close();
  c = await abrirPronto({ usarErro: "O sistema recusou o telefone." }); t("L3 usarErro: texto + Tentar de novo", /O sistema recusou o telefone\./.test(await bloco(c.pg).innerText()) && await c.pg.locator("#minBloco").getByRole("button", { name: "Tentar de novo" }).count() === 1); await c.ctx.close();
}
// I2 contador com dealId e desfazer
{
  const { ctx, pg, erros } = await abrirPronto(); await pg.locator("#minBloco .mincont").nth(1).locator("button[data-min=contador]").click(); await pg.waitForTimeout(400);
  let tx = await bloco(pg).innerText(); t("C1 contador: POST {fone, dealId} e 'Marcado como contador · Desfazer'", mn.contPosts.length === 1 && mn.contPosts[0].dealId === 1001 && mn.contPosts[0].fone === "556233111234" && /Marcado como contador: \(62\) 3311-1234/.test(tx) && await pg.locator("#minBloco button[data-min=desfazer]").count() === 1, [mn.contPosts, tx]);
  await pg.screenshot({ path: PRINTS + "/14_contador_desfazer.png" });
  mn.desfResp = () => J({ ok: false, mensagem: "Não deu para desfazer agora." }, 500); await pg.locator("#minBloco button[data-min=desfazer]").click(); await pg.waitForTimeout(400); t("C2 desfazer com falha mostra o texto e o contador continua marcado", /Não deu para desfazer agora\./.test(await bloco(pg).innerText()) && await pg.locator("#minBloco .mincont").count() === 2);
  mn.desfResp = null; await pg.locator("#minBloco button[data-min=desfazer]").click(); await pg.waitForTimeout(400);
  t("C3 desfazer: POST {fone, dealId} e o número volta à lista", mn.desfPosts.length === 2 && mn.desfPosts[1].dealId === 1001 && mn.desfPosts[1].fone === "556233111234" && await pg.locator("#minBloco .mincont").count() === 3 && !/Marcado como contador/.test(await bloco(pg).innerText()));
  mn.contResp = () => J({ ok: false, erro: "em_teste", mensagem: "Em teste: nada é gravado." }, 409); await pg.locator("#minBloco .mincont").nth(1).locator("button[data-min=contador]").click(); await pg.waitForTimeout(400); t("C4 contador em teste (409): mostra a mensagem do servidor", /Em teste: nada é gravado\./.test(await bloco(pg).innerText()));
  t("C5 sem erro", erros.length === 0, erros); await ctx.close();
}
// I4 completo / forcar
{
  let c = await abrirPronto({ completo: false }); t("K1 completo:false: não trava; mostra 'Minerar de novo'", await c.pg.locator("#minBloco button[data-min=pedir]").count() === 1 && /Minerar de novo/.test(await bloco(c.pg).innerText()));
  await c.pg.locator("#minBloco button[data-min=pedir]").click(); await c.pg.waitForTimeout(300); t("K2 o pedido de novo envia forcar:true", mn.posts.length === 1 && mn.posts[0].forcar === true, mn.posts); await c.ctx.close();
  c = await abrirPronto({ completo: true }); t("K3 completo:true: trava (sem botão, 'Minerado em dd/mm')", await c.pg.locator("#minBloco button[data-min=pedir]").count() === 0); await c.ctx.close();
  c = await abrir(); await c.pg.locator("#minBloco button[data-min=pedir]").click(); await c.pg.waitForTimeout(200); t("K4 primeira mineração: sem forcar", mn.posts[0].forcar === undefined, mn.posts); await c.ctx.close();
  { // depois de recarregar, a ficha usa o que ficou no aparelho enquanto o servidor ainda não respondeu: só trava se foi completo
    for (const [comp, esp] of [[true, 0], [false, 1]]) { c = await abrirPronto({ completo: comp }); await c.pg.reload(); await c.pg.waitForSelector("#blocos .item"); mn.getResp = async () => { await pausa(1500); return JM({ ...RES_PRONTO, completo: comp }); }; await rele(c.pg); await c.pg.waitForSelector("#minBloco"); await c.pg.waitForTimeout(300); const n = await c.pg.locator("#minBloco [data-min=pedir]").count(); t(`K5 ficha após recarregar, antes da resposta (completo=${comp}): ${esp ? "oferece de novo" : "trava"}`, n === esp, n); await c.ctx.close(); }
  }
}
// I5 contatos aparecem enquanto ainda confere
{
  const { ctx, pg } = await abrir(); mn.getResp = { ...RES_PRONTO, estado: "rodando", etapa: "web", etapasFeitas: ["conferindo", "receita", "maps", "fotos", "guias"] }; await rele(pg); await pg.waitForTimeout(500);
  const tx = await bloco(pg).innerText(); t("P1 rodando com contatos: mostra os contatos + 'Ainda conferindo uma fonte…'", /3348-1722/.test(tx) && /Ainda conferindo uma fonte…/.test(tx) && /Minerando…/.test(tx), tx); await ctx.close();
}
// avisoErro e fontes em linguagem humana
{
  const { ctx, pg } = await abrirPronto({ avisoErro: "whatsapp 131049", falhas: [{ fonte: "Receita", erro: "login_required" }, { fonte: "Instagram", erro: "bloqueado_429" }, { fonte: "Maps", erro: "so_busca_web" }, { fonte: "Web", erro: "TypeError: x is undefined" }, { fonte: "Guias", erro: "fetch timeout" }] });
  const tx = await bloco(pg).innerText(); t("F1 avisoErro discreto, sem texto técnico", /Não consegui te avisar no WhatsApp; o resultado está aqui\./.test(tx) && !/131049/.test(tx));
  t("F2 falhas em texto humano", /Receita pediu login/.test(tx) && /Instagram bloqueou a consulta/.test(tx) && /Google Maps não abriu/.test(tx) && /Web não respondeu/.test(tx) && /Guias demorou demais/.test(tx) && !/so_busca_web|TypeError|bloqueado_429|login_required/.test(tx), tx); await ctx.close();
}

// 13) CARTÃO LIMPO (decisão #5461): o Minerar vive só na ficha; o cartão da lista não tem nada dele em nenhum estado
{
  const estados = [["nenhum", { ok: true, estado: "nenhum" }], ["fila", { ok: true, estado: "fila", em: Date.now(), posicao: 1 }], ["rodando", { ok: true, estado: "rodando", em: Date.now(), etapa: "maps", etapasFeitas: ["conferindo", "receita"] }], ["pronto", RES_PRONTO], ["nada_novo", { ok: true, estado: "nada_novo", completo: true, em: Date.now() }], ["erro", { ok: true, estado: "erro", em: Date.now(), falhas: [{ fonte: "Receita", erro: "timeout" }] }]];
  const cards = (pg) => pg.evaluate(() => [...document.querySelectorAll("#blocos .item")].filter((c) => c.getAttribute("data-deal") !== "1001").map((c) => c.outerHTML));
  const limpo = (pg) => pg.evaluate(() => { const b = document.getElementById("blocos"); return !/minera|minslot|mincartao|data-min/i.test(b.innerHTML); });
  let refBase = null;
  if (BASE) { htmlServ = fs.readFileSync(BASE, "utf8"); const c = await abrir({ abrirFicha: false }); refBase = await cards(c.pg); await c.ctx.close(); htmlServ = html; }
  const { ctx, pg, erros, cons } = await abrir(); let ok1 = true, ok2 = true, ok3 = true; const refNova = await cards(pg);
  if (refBase) t("N0 os cartões são IDÊNTICOS aos da página de antes do Minerar", JSON.stringify(refBase) === JSON.stringify(refNova), [refBase.length, refNova.length]);
  for (const [nome, resp] of estados) { mn.getResp = resp; await rele(pg); await pg.waitForTimeout(450); ok1 = ok1 && await limpo(pg); ok2 = ok2 && JSON.stringify(await cards(pg)) === JSON.stringify(refNova); ok3 = ok3 && !/Minera/.test(await pg.locator(".item[data-deal='1001']").innerText()); if (!ok1 || !ok2 || !ok3) console.log("  cartão sujo no estado", nome); }
  t("N1 cartões sem nenhum traço do Minerar em todos os estados (nenhum, fila, rodando, pronto, nada_novo, erro)", ok1 && ok2 && ok3, [ok1, ok2, ok3]);
  mn.postResp = null; mn.getResp = null; await pg.evaluate(() => { document.getElementById("painelLead").classList.add("hide"); }); t("N2 ficha fechada: lista segue sem Minerar", await limpo(pg));
  await ctx.close();
  for (const modo of ["sombra", "off"]) { const c = await abrir({ modo }); t(`N3 modo ${modo}: cartões limpos`, await limpo(c.pg) && c.erros.length === 0, c.erros); await c.ctx.close(); }
  const c = await abrir({ rota: false }); t("N4 rota inexistente: cartões limpos", await limpo(c.pg)); await c.ctx.close();
}
// 14) prints finais da ficha (pronto, rodando, usado, contador, nada novo) em 1366
{
  const sh = async (nome, resp, acao) => { const { ctx, pg } = await abrir(); mn.getResp = resp; await rele(pg); await espera(pg, "#minBloco", /Contatos achados/, 3000); await pg.waitForTimeout(500); if (acao) await acao(pg); await pg.locator("#minBloco").scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${PRINTS}/ficha_${nome}.png` }); await ctx.close(); };
  await sh("pronto", RES_PRONTO);
  await sh("rodando", { ok: true, estado: "rodando", em: Date.now(), etapa: "web", etapasFeitas: ["conferindo", "receita", "maps", "fotos", "guias"], contatos: RES_PRONTO.contatos.slice(0, 1) });
  await sh("usado", { ...RES_PRONTO, usado: { fone: FONE1, campo: "celular", em: Date.now() } });
  await sh("contador", RES_PRONTO, async (pg) => { await pg.locator("#minBloco .mincont").nth(1).locator("button[data-min=contador]").click(); await pg.waitForTimeout(400); });
  await sh("nada_novo", { ok: true, estado: "nada_novo", completo: true, em: Date.now() - 2 * 86400000, procurouEm: ["Receita", "Google Maps", "Guias e listas"] });
  await sh("erro", { ok: true, estado: "erro", em: Date.now(), falhas: [{ fonte: "Receita", erro: "login_required" }, { fonte: "Maps", erro: "so_busca_web" }] });
}
await browser.close(); console.log(`\n=== HOJE MINERAR: ${ok} passou / ${falhas} falhou. Prints em ${PRINTS} ===`); process.exit(falhas ? 1 : 0);
