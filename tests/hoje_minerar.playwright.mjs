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
    const mL = /^\/lead\/(\d+)$/.exec(p); if (mL && m === "GET") { const id = Number(mL[1]); return r.fulfill(J({ ok: true, lead: id === 1001 ? lead : { ...lead, dealId: id, titulo: "Farma Alfa " + id, pessoas: [{ ...lead.pessoas[0], nome: "Pessoa do lead " + id, telefones: [{ e164: "+55629" + String(70000000 + id), bonito: "(62) 97" + String(id).padStart(3, "0") + "-0000", whatsapp: true }] }] }, opcoes: {}, motivosPerda: [], responsaveis: [] })); }
    if (p.startsWith("/minerar")) {
      if (!mn.rotaExiste) return r.fulfill(J({ ok: false, erro: "rota_desconhecida" }, 404));
      const b = rq.postData() ? JSON.parse(rq.postData()) : {};
      if (p === "/minerar" && m === "POST") { mn.posts.push(b); if (mn.atrasoPost) await new Promise((x) => setTimeout(x, mn.atrasoPost)); const pr = mn.postResp; return r.fulfill(typeof pr === "function" ? pr() : JM(pr || { ok: true, estado: "fila", em: Date.now() })); }
      if (p === "/minerar" && m === "GET" && u.searchParams.get("dealId") === "0") { mn.desc = (mn.desc || 0) + 1; if (mn.descAtraso) await new Promise((x) => setTimeout(x, mn.descAtraso)); const dr = mn.descResp; return r.fulfill(typeof dr === "function" ? dr() : JM(dr || { ok: true, estado: "nenhum" })); }
      if (p === "/minerar" && m === "GET") { mn.gets++; const did = u.searchParams.get("dealId"); const gd = mn.getDeal ? mn.getDeal[did] : undefined; const g = gd !== undefined ? gd : mn.getResp; return r.fulfill(typeof g === "function" ? await g(did) : JM(g || { ok: true, estado: "nenhum" })); }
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
async function abrir({ slug = "felipe", w = 1366, h = 768, abrirFicha = true, cad = 150, forca = '', modo = 'live', rota = true, descAtraso = 0, descResp = null } = {}) {
  Object.assign(mn, { getDeal: {}, modo: modo, descAtraso: descAtraso, descResp: descResp, desc: 0, rotaExiste: rota, posts: [], gets: 0, atrasoPost: 0, postResp: null, getResp: null, usarResp: null, contResp: null, desfResp: null, usarPosts: [], contPosts: [], desfPosts: [] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await servidor(ctx);
  const chave = slug === "felipe" ? "sh_tok" : "sh_" + slug.replace(/-/g, "") + "_tok";
  await ctx.addInitScript((k) => { try { localStorage.setItem(k, "token-do-felipe-0123456789"); } catch (e) {} }, chave);
  await ctx.addInitScript((f) => { window.__minForca = f; window.__minCad = 150; window.__minIndMs = 300; }, forca);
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
  t("M34 confirmação dentro da página (sem confirm/alert)", /Gravar \(62\) 3348-1722 como telefone do contato deste lead\?/.test(await bloco(pg).innerText()) && mn.usarPosts.length === 0 && !erros.some((e) => /^dialog/.test(e)));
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

// 15) PERSISTÊNCIA, MISTURA ENTRE LEADS, LAYOUT e FICHA INTACTA (pedido do dono #5469)
const fecharFicha = async (pg) => { await pg.locator("#painelLead").getByRole("button", { name: "Fechar", exact: true }).first().click(); await pg.waitForSelector("#painelLead.hide", { state: "attached", timeout: 3000 }); };
const abrirFicha = async (pg, id = 1001) => { await pg.evaluate((i) => { if (__shTeste.MIN) __shTeste.MIN.cadMs = 150; __shTeste.abrirLead(i, null, null); }, id); await pg.waitForSelector("#painelLead:not(.hide) .secao-tarefas", { timeout: 6000 }); await pg.waitForFunction(() => document.getElementById("minBloco") && !/Conferindo se este lead/.test(document.getElementById("minBloco").textContent), null, { timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(150); };
const novoAparelho = async (cad = 150) => { const c = await browser.newContext({ viewport: { width: 1366, height: 768 } }); await servidor(c); await c.addInitScript(() => { window.__minCad = 150; try { localStorage.setItem("sh_tok", "token-do-felipe-0123456789"); } catch (e) {} }); const pg = await c.newPage(); const erros = []; pg.on("pageerror", (e) => erros.push(String(e.message))); await pg.goto("https://projetojlbv.com.br/hoje/felipe/"); await pg.waitForSelector("#blocos .col"); await pg.evaluate((x) => { __shTeste.MIN.cadMs = x; }, cad); return { c, pg, erros }; };
const resumo = (pg) => pg.evaluate(() => { const b = document.getElementById("minBloco"); if (!b) return null; const bar = b.querySelector("[role=progressbar]"); return { texto: b.innerText, pedir: b.querySelectorAll("[data-min=pedir]").length, atual: (b.querySelector(".minetapas li.atual") || {}).textContent || "", feitas: b.querySelectorAll(".minetapas li.feita").length, pct: bar ? Number(bar.getAttribute("aria-valuenow")) : -1, contatos: b.querySelectorAll(".mincont").length }; });
{ // P1: minerar, fechar, abrir de novo, F5 e outro aparelho
  const { ctx, pg, erros, cons } = await abrir(); mn.getResp = { ok: true, estado: "nenhum" }; await pg.locator("#minBloco button[data-min=pedir]").click(); await pg.waitForTimeout(150);
  const srvRodando = { ok: true, estado: "rodando", em: Date.now() - 60000, etapa: "maps", etapasFeitas: ["conferindo", "receita"] }; mn.getResp = srvRodando;
  await espera(pg, "#minBloco .minetapas li.atual", /Google Maps/, 3000); const r0 = await resumo(pg);
  await fecharFicha(pg); await abrirFicha(pg); let r1 = await resumo(pg);
  t("P1a minerar, fechar e abrir de novo: continua de onde estava (Google Maps, mesmas etapas, sem voltar a 0)", r1.atual === "Google Maps" && r1.feitas === r0.feitas && r1.pct >= r0.pct && r1.pct > 0, [r0, r1]);
  t("P1b ...sem botão Minerar de novo e ainda com 'Minerando…'", r1.pedir === 0 && /Minerando…/.test(r1.texto), r1.texto);
  await pg.reload(); await pg.waitForSelector("#blocos .col"); await pg.evaluate(() => { __shTeste.MIN.cadMs = 150; }); await abrirFicha(pg); let r2 = await resumo(pg);
  t("P1c F5: o progresso vem do servidor (Google Maps, sem botão)", r2.atual === "Google Maps" && r2.pedir === 0 && r2.feitas === 2, r2);
  const ap = await novoAparelho(); await abrirFicha(ap.pg); let r3 = await resumo(ap.pg);
  t("P1d outro aparelho (storage vazio): mesmo progresso, sem botão", r3.atual === "Google Maps" && r3.pedir === 0 && r3.feitas === 2, r3); await ap.c.close();
  // sem etapa do servidor: barra por tempo continua do tempo real (em), não volta a 0 depois do F5
  mn.getResp = { ok: true, estado: "rodando", em: Date.now() - 60000 }; await pg.reload(); await pg.waitForSelector("#blocos .col"); await abrirFicha(pg); let r4 = await resumo(pg);
  t("P1e sem etapa: depois do F5 a barra estimada reflete o tempo já gasto (~45%), não 0", r4.pct >= 30, r4);
  // pronto
  mn.getResp = { ...RES_PRONTO, em: Date.now() - 1000 }; await pg.waitForFunction(() => /\(62\) 3348-1722/.test(document.getElementById("minBloco").innerText), null, { timeout: 4000 }).catch(() => {}); await abrirFicha(pg);
  let p0 = await resumo(pg); t("P1f pronto: contatos na ficha", p0.contatos === 3 && p0.pedir === 0, p0);
  await fecharFicha(pg); await abrirFicha(pg); p0 = await resumo(pg); t("P1g pronto, fechar e abrir: contatos continuam", p0.contatos === 3, p0);
  await pg.reload(); await pg.waitForSelector("#blocos .col"); await abrirFicha(pg); p0 = await resumo(pg); t("P1h pronto, F5: contatos continuam (vêm do servidor)", p0.contatos === 3, p0);
  const ap2 = await novoAparelho(); await abrirFicha(ap2.pg); p0 = await resumo(ap2.pg); t("P1i pronto, outro aparelho: contatos continuam", p0.contatos === 3 && /\(62\) 3348-1722/.test(p0.texto), p0); await ap2.c.close();
  t("P1j sem erro", erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
}
{ // P2: outro lead enquanto o 1º minera, com resposta atrasada do 1º chegando depois
  const { ctx, pg, erros } = await abrir(); mn.getResp = null;
  mn.getDeal = { 1001: async () => { await pausa(1200); return JM({ ok: true, estado: "pronto", completo: true, em: Date.now(), contatos: RES_PRONTO.contatos, socios: ["Carlos Lima"] }); }, 1002: { ok: true, estado: "nenhum", modo: "live" } };
  await pg.evaluate(() => { const d = __shTeste.MIN.d[1001]; if (d) { d.lido = false; d.lendo = false; d.estado = ""; d.resp = null; } __shTeste.abrirLead(1001, null, null); }); await pg.waitForTimeout(150);
  await abrirFicha(pg, 1002); const b2 = await resumo(pg);
  t("P2a o 2º lead não mostra nada do 1º (sem contatos, sem sócio do 1º), o título é do 2º", b2.contatos === 0 && !/Carlos Lima|3348-1722|3311-1234/.test(b2.texto) && /1002/.test(await pg.locator("#leadTitulo").innerText()), [b2, await pg.locator("#leadTitulo").innerText()]);
  await pg.waitForTimeout(1500); const b2b = await resumo(pg);
  t("P2b a resposta ATRASADA do 1º chegou, e o bloco do 2º continua sem nada dele", b2b.contatos === 0 && !/Carlos Lima|3348-1722/.test(b2b.texto) && b2b.pedir === 1, b2b);
  t("P2c 'Pessoas e telefones' do 2º é do 2º", /Pessoa do lead 1002/.test(await pg.locator("#painelLead .pessoa").first().textContent()));
  await abrirFicha(pg, 1001); const b1 = await resumo(pg); t("P2d voltar ao 1º mostra o resultado dele", b1.contatos === 3 && /Carlos Lima/.test(b1.texto), b1);
  mn.getDeal[1002] = { ok: true, estado: "rodando", modo: "live", em: Date.now(), etapa: "receita", etapasFeitas: ["conferindo"] }; await pg.evaluate(() => { __shTeste.MIN.d[1002].lido = false; }); await abrirFicha(pg, 1002); await pg.waitForTimeout(400); const b2c = await resumo(pg);
  t("P2e 2º minerando e 1º pronto: cada bloco mostra só o seu", b2c.contatos === 0 && /Minerando/.test(b2c.texto) && b2c.atual === "Receita e sócios", b2c);
  t("P2f sem erro", erros.length === 0, erros); await ctx.close();
}
{ // P3: usar número, fechar e abrir; F5 vem do servidor
  const { ctx, pg, erros } = await abrirPronto(); await gravar(pg); await espera(pg, "#minBloco", /Gravado no sistema/, 2500);
  const noFicha = async () => /3348-1722/.test(await lerFicha(pg)) && /Gravado no sistema ✓/.test(await bloco(pg).innerText());
  t("P3a gravado: aparece na ficha e no bloco", await noFicha());
  await fecharFicha(pg); await abrirFicha(pg); t("P3b fechar e abrir: continua 'Gravado no sistema ✓' e o número na ficha", await noFicha());
  mn.getResp = { ...RES_PRONTO, usado: { fone: FONE1, campo: "celular", em: Date.now() } };
  await pg.reload(); await pg.waitForSelector("#blocos .col"); await abrirFicha(pg); t("P3c F5: vem do servidor (usado): Gravado e número na ficha", await noFicha());
  const ap = await novoAparelho(); await abrirFicha(ap.pg); t("P3d outro aparelho: idem", /3348-1722/.test(await lerFicha(ap.pg)) && /Gravado no sistema ✓/.test(await ap.pg.locator("#minBloco").innerText())); await ap.c.close();
  t("P3e sem erro", erros.length === 0, erros); await ctx.close();
}
// P4: layout com 8 contatos e textos longos
const LONGO = "sócio Maria Aparecida dos Santos Albuquerque (outra empresa: DROGARIA E PERFUMARIA SANTA LUZIA DO NORTE GOIANO LTDA)";
const oito = Array.from({ length: 8 }, (_, i) => ({ fone: i % 3 === 1 ? "5562" + String(33110000 + i * 111) : "55629" + String(81110000 + i * 1111), tipo: ["whatsapp", "fixo", "celular"][i % 3], de: i % 2 ? LONGO : "loja", fontes: ["Google Maps (ficha da loja Drogaria e Perfumaria Santa Luzia do Norte Goiano)", "fachada (foto)", "Instagram @drogariasantaluzianortegoiano", "Receita Federal (quadro societário)"].slice(0, 1 + (i % 4)), confianca: ["alta", "media", "baixa"][i % 3] }));
const RES_OITO = { ok: true, estado: "pronto", completo: false, em: Date.now() - 3600000, contatos: oito, socios: ["Maria Aparecida dos Santos Albuquerque", "José Carlos Pereira de Oliveira Filho"], jaTinhamos: ["5562999991111", "556233112222"], descartados: oito.slice(0, 3).map((c) => ({ fone: "556230" + c.fone.slice(-6), motivo: "número de contador: " + LONGO })), procurouEm: ["Receita", "Google Maps", "Fotos da fachada", "Guias e listas", "Busca na web", "Instagram", "Facebook", "Outras empresas dos sócios"], falhas: [{ fonte: "Receita", erro: "login_required" }, { fonte: "Instagram", erro: "bloqueado_429" }], avisoErro: "x" };
const AUDITA = () => {
  const out = []; const b = document.getElementById("minBloco"); const corpo = document.getElementById("leadCorpo"); const rod = document.getElementById("leadRodape");
  b.querySelectorAll("details").forEach((d) => { d.open = true; });
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
  const els = [...b.querySelectorAll("*")].filter(vis); const proprio = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const folhas = els.filter((e) => proprio(e) || ["BUTTON", "A", "LI", "SUMMARY"].includes(e.tagName) || /minbarra$/.test(e.className));
  for (let i = 0; i < folhas.length; i++) for (let j = i + 1; j < folhas.length; j++) { const a = folhas[i], c = folhas[j]; if (a.contains(c) || c.contains(a)) continue; const x = a.getBoundingClientRect(), y = c.getBoundingClientRect(); const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 2 && h > 2) out.push("sobrepoe: " + (a.className || a.tagName) + " «" + a.textContent.slice(0, 25) + "» x " + (c.className || c.tagName) + " «" + c.textContent.slice(0, 25) + "»"); }
  const cr = corpo.getBoundingClientRect(); if (corpo.scrollWidth > corpo.clientWidth + 1) out.push("painel com rolagem lateral " + corpo.scrollWidth + ">" + corpo.clientWidth);
  if (b.scrollWidth > b.clientWidth + 1) out.push("bloco mais largo que ele mesmo");
  for (const e of els) { const r = e.getBoundingClientRect(); if (r.right > cr.right + 1 || r.left < cr.left - 1) out.push("sai da largura do painel: " + (e.className || e.tagName) + " " + Math.round(r.right - cr.right)); const cs = getComputedStyle(e); if ((cs.overflowX !== "visible" || cs.overflowY !== "visible") && !/minbarra$/.test(e.className) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) out.push("texto cortado: " + (e.className || e.tagName)); if (cs.textOverflow === "ellipsis") out.push("reticências em " + e.className); }
  if (cr.bottom > rod.getBoundingClientRect().top + 1) out.push("o corpo da ficha invade o rodapé"); if (!(corpo.scrollHeight > corpo.clientHeight)) out.push("painel não rola");
  for (const e of [folhas[0], folhas[Math.floor(folhas.length / 2)], folhas[folhas.length - 1]]) { e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); if (r.bottom > rod.getBoundingClientRect().top + 1 || r.top < cr.top - 1) out.push("fica escondido atrás do rodapé/topo: " + (e.className || e.tagName) + " «" + e.textContent.slice(0, 30) + "» r=" + Math.round(r.top) + "-" + Math.round(r.bottom) + " corpo=" + Math.round(cr.top) + "-" + Math.round(cr.bottom) + " rod=" + Math.round(rod.getBoundingClientRect().top)); }
  return out;
};
for (const [w, h, slug] of [[1366, 768, "felipe"], [1440, 900, "felipe"], [1920, 1080, "paulo"]]) {
  for (const [nome, resp] of [["pronto8", RES_OITO], ["rodando8", { ...RES_OITO, estado: "rodando", etapa: "web", etapasFeitas: ["conferindo", "receita", "maps", "fotos", "guias"], completo: null }]]) {
    const { ctx, pg, erros, cons } = await abrir({ w, h, slug }); mn.getResp = resp; await rele(pg); await espera(pg, "#minBloco", /Maria Aparecida/, 3000); await pg.waitForTimeout(500);
    if (nome === "pronto8") { await pg.locator("#minBloco .mincont").nth(2).locator("button[data-min=contador]").click(); await pg.waitForTimeout(300); mn.usarResp = null; await pg.locator("#minBloco .mincont").first().locator("button[data-min=usar]").click(); await pg.locator("#minBloco button[data-min=gravar]").click(); await pg.waitForTimeout(500); }
    const prob = await pg.evaluate(AUDITA); t(`P4 ${w}x${h} (${slug}) ${nome}: sem sobreposição, nada sai do painel, nada cortado, nada atrás do rodapé`, prob.length === 0, prob);
    await pg.evaluate(() => { const b = document.getElementById("minBloco"); b.scrollIntoView({ block: "start" }); }); await pg.screenshot({ path: `${PRINTS}/${nome}_${w}.png` }); t(`P4 ${w}x${h} ${nome}: zero erro`, erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
  }
}
// P5: o resto da ficha continua igual à página de antes do Minerar
if (BASE) {
  const foto = async (htmlX) => { htmlServ = htmlX; const c = await abrir({ abrirFicha: false }); await c.pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await c.pg.waitForSelector("#painelLead .secao-tarefas"); await c.pg.waitForTimeout(700); const r = await c.pg.evaluate(() => { const corpo = document.getElementById("leadCorpo"); const kids = [...corpo.children].filter((e) => e.id !== "minBloco"); const rect = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }; return { html: kids.map((e) => e.outerHTML), barra: document.getElementById("leadBarra").innerHTML, titulo: document.getElementById("leadTitulo").textContent, rodape: document.getElementById("leadRodape").innerHTML, primeiro: rect(kids[0]), pos: [...corpo.children].map((e) => e.id === "minBloco" ? "MIN" : (e.querySelector("h3") || e.querySelector("summary") || e).textContent.slice(0, 20)), larg: Math.round(corpo.getBoundingClientRect().width) }; }); await c.ctx.close(); htmlServ = html; return r; };
  const antes = await foto(fs.readFileSync(BASE, "utf8")); const depois = await foto(html);
  t("P5a todas as seções que já existiam são IDÊNTICAS (HTML) às da página de antes", JSON.stringify(antes.html) === JSON.stringify(depois.html), [antes.html.length, depois.html.length]);
  t("P5b topo da ficha idêntico (título, barra, rodapé) e 'Pessoas e telefones' na MESMA posição (esquerda, topo, largura, altura)", antes.titulo === depois.titulo && antes.barra === depois.barra && antes.rodape === depois.rodape && JSON.stringify(antes.primeiro) === JSON.stringify(depois.primeiro) && antes.larg === depois.larg, [antes.primeiro, depois.primeiro]);
  t("P5c a mesma ordem das seções, com o Minerar inserido logo depois de 'Pessoas e telefones'", JSON.stringify(depois.pos.filter((x) => x !== "MIN")) === JSON.stringify(antes.pos) && depois.pos[1] === "MIN", [antes.pos, depois.pos]);
}

// 16) respostas novas do servidor (contador 422, confiança baixa, kv indisponível, agendor ocupado, cadastro mudou, restaurado)
{
  let c = await abrirPronto(); const linha1 = c.pg.locator("#minBloco .mincont").nth(1);
  mn.contResp = () => J({ ok: false, erro: "fone_fora_do_resultado", mensagem: "Esse número não está no resultado deste lead." }, 422); await linha1.locator("button[data-min=contador]").click(); await c.pg.waitForTimeout(400);
  t("V1 contador 422 fone_fora_do_resultado: mensagem do servidor ao lado do número e o botão volta ao normal ('É contador')", /Esse número não está no resultado deste lead\./.test(await linha1.innerText()) && await linha1.getByRole("button", { name: "É contador" }).count() === 1 && await linha1.getByRole("button", { name: "Tentar de novo" }).count() === 0, await linha1.innerText());
  mn.contResp = null; await linha1.locator("button[data-min=contador]").click(); await c.pg.waitForTimeout(400);
  mn.desfResp = () => J({ ok: false, erro: "fone_fora_do_resultado", mensagem: "Esse número não está no resultado deste lead." }, 422); await c.pg.locator("#minBloco button[data-min=desfazer]").click(); await c.pg.waitForTimeout(400);
  t("V2 desfazer 422: mensagem do servidor e o botão Desfazer continua", /Esse número não está no resultado deste lead\./.test(await c.pg.locator("#minBloco .mincontado").innerText()) && await c.pg.locator("#minBloco button[data-min=desfazer]").count() === 1);
  mn.desfResp = () => J({ ok: false, erro: "marcado_por_outro_lead", mensagem: "texto tecnico do servidor" }, 409); await c.pg.locator("#minBloco button[data-min=desfazer]").click(); await c.pg.waitForTimeout(400);
  t("V2c desfazer 409 marcado_por_outro_lead: 'Esse número foi marcado como contador em outro lead; não desfaço por aqui.' e o botão volta ao normal", /Esse número foi marcado como contador em outro lead; não desfaço por aqui\./.test(await c.pg.locator("#minBloco .mincontado").innerText()) && await c.pg.locator("#minBloco button[data-min=desfazer]").count() === 1);
  t("V2b sem erro de JavaScript", c.erros.length === 0 && c.cons.length === 0, [c.erros, c.cons]); await c.ctx.close();
  c = await abrirPronto(); const l0 = c.pg.locator("#minBloco .mincont").first();
  mn.usarResp = () => J({ ok: false, erro: "confianca_baixa", mensagem: "Esse número tem confiança baixa; não troco o que já está no cadastro. Adicione à mão se tiver certeza." }, 409); await l0.locator("button[data-min=usar]").click(); await c.pg.locator("#minBloco button[data-min=gravar]").click(); await c.pg.waitForTimeout(400);
  t("V3 confiança baixa (409): mostra a mensagem, 'Usar' some para esse número, 'É contador' continua, sem 'Gravado'", /Esse número tem confiança baixa/.test(await l0.innerText()) && await l0.locator("button[data-min=usar], button[data-min=gravar]").count() === 0 && await l0.locator("button[data-min=contador]").count() === 1 && !/Gravado/.test(await l0.innerText()), await l0.innerText());
  await c.pg.screenshot({ path: PRINTS + "/15_confianca_baixa.png" }); await c.ctx.close();
  c = await abrirPronto(); mn.usarResp = () => J({ ok: false, erro: "agendor_ocupado", agendado: true }, 202); await gravar(c.pg); await c.pg.waitForTimeout(400);
  let tx = await bloco(c.pg).innerText(); t("V4 agendor_ocupado + agendado: 'O sistema está ocupado; a Bia tenta de novo sozinha e avisa aqui.', sem Gravado e sem repetir", /O sistema está ocupado; a Bia tenta de novo sozinha e avisa aqui\./.test(tx) && !/Gravado no sistema ✓/.test(tx) && await temTentar(c.pg) === 0, tx); await c.ctx.close();
  c = await abrirPronto(); mn.usarResp = () => J({ ok: false, erro: "kv_indisponivel" }, 503); await gravar(c.pg); await c.pg.waitForTimeout(400);
  tx = await bloco(c.pg).innerText(); t("V5 503 kv_indisponivel: mesma frase, sem Gravado, sem repetir, sem texto técnico", /O sistema está ocupado; a Bia tenta de novo sozinha e avisa aqui\./.test(tx) && !/Gravado no sistema ✓/.test(tx) && !/kv_indisponivel/.test(tx) && await temTentar(c.pg) === 0, tx); await c.ctx.close();
  c = await abrirPronto(); mn.usarResp = () => J({ ok: false, erro: "cadastro_mudou", restaurado: false }, 409); await gravar(c.pg); await c.pg.waitForTimeout(400);
  tx = await bloco(c.pg).innerText(); t("V6 cadastro_mudou: texto claro, NUNCA 'Gravado ✓', sem repetir", /O cadastro mudou enquanto eu gravava\. Confira os telefones do lead; o Robert foi avisado\./.test(tx) && !/Gravado no sistema ✓/.test(tx) && await temTentar(c.pg) === 0 && !/3348-1722/.test(await lerFicha(c.pg)), tx);
  await c.pg.screenshot({ path: PRINTS + "/16_cadastro_mudou.png" }); await c.ctx.close();
  c = await abrirPronto(); mn.usarResp = () => J({ ok: true, restaurado: true }); await gravar(c.pg); await c.pg.waitForTimeout(400);
  tx = await bloco(c.pg).innerText(); t("V7 sucesso com restaurado:true: 'Gravado no sistema ✓' + linha pequena '(recoloquei um telefone que tinha sumido do cadastro)'", /Gravado no sistema ✓/.test(tx) && /\(recoloquei um telefone que tinha sumido do cadastro\)/.test(tx), tx);
  await c.ctx.close(); c = await abrirPronto(); mn.usarResp = () => J({ ok: true, outroCampoMudou: ["email", "obs"] }); await gravar(c.pg); await c.pg.waitForTimeout(400);
  tx = await bloco(c.pg).innerText(); t("V7b sucesso com outroCampoMudou: 'Gravado no sistema ✓' normal, sem mensagem extra e sem nomes de campo", /Gravado no sistema ✓/.test(tx) && !/outro|email|obs|mudou|recoloquei/i.test(tx.replace(/Gravado no sistema ✓/, "").replace(/outro/gi, (m, o, str) => /de: outro/i.test(str) ? "" : m)), tx);
  t("V8 sem erro em nenhum dos casos", c.erros.length === 0 && c.cons.length === 0, [c.erros, c.cons]); await c.ctx.close();
}

// 16b) estado terminal sem_cidade e estado desconhecido
{
  const MSG = "Não achei a cidade desta loja no cadastro. Preencha a cidade ou o CNPJ da empresa no Agendor e peça de novo."; const MSGV = MSG.replace("Agendor", "sistema"); // a página nunca mostra a palavra Agendor ao SDR (troca por 'sistema')
  const { ctx, pg, erros, cons } = await abrir(); mn.getResp = { ok: true, estado: "sem_cidade", mensagem: MSG, em: Date.now() };
  await rele(pg); await pg.waitForTimeout(500); const g0 = mn.gets; await pg.waitForTimeout(900);
  const r = await pg.evaluate(() => { const b = document.getElementById("minBloco"); return { tx: b.innerText, aviso: !!b.querySelector(".minaviso-box"), vermelho: !!b.querySelector(".minerro"), barra: b.querySelectorAll("[role=progressbar], .minprog, .minetapas").length, pedir: (b.querySelector("[data-min=pedir]") || {}).textContent || "", ls: Object.keys(localStorage).filter((k) => /min$/.test(k)).map((k) => localStorage.getItem(k)).join("|") }; });
  t("SC1 sem_cidade: mensagem do servidor visível, em aviso (não vermelho)", r.tx.includes(MSGV) && r.aviso && !r.vermelho, r);
  t("SC2 sem_cidade: sem barra, sem etapas, sem 'Ainda conferindo' nem 'Minerando'", r.barra === 0 && !/Ainda conferindo|Minerando/.test(r.tx), r);
  t("SC3 sem_cidade: poll parado (nenhuma consulta nova em 900 ms)", mn.gets === g0, [g0, mn.gets]);
  t("SC4 sem_cidade: botão 'Minerar de novo' disponível", /Minerar de novo/.test(r.pedir), r.pedir);
  t("SC5 sem_cidade: guardado no registro local do aparelho", /"1001"/.test(r.ls), r.ls);
  mn.getResp = { ok: true, estado: "fila", em: Date.now() + 1000, posicao: 1 };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pg.waitForTimeout(500);
  t("SC6 Minerar de novo: POST enviado e vai para a fila", mn.posts.length === 1 && /Minerando/.test(await bloco(pg).innerText()) && !/Não achei a cidade/.test(await bloco(pg).innerText()), [mn.posts, await bloco(pg).innerText()]);
  t("SC7 sem erro de JavaScript", erros.length === 0 && cons.length === 0, [erros, cons]); await ctx.close();
  // F5
  const c2 = await abrir({ abrirFicha: false }); mn.getResp = { ok: true, estado: "sem_cidade", mensagem: MSG, em: Date.now() - 3600000 };
  await c2.pg.reload(); await c2.pg.waitForSelector("#blocos .col"); await c2.pg.evaluate(() => { __shTeste.MIN.cadMs = 150; __shTeste.abrirLead(1001, null, null); });
  await c2.pg.waitForSelector("#minBloco .minaviso-box", { timeout: 6000 }).catch(() => {}); const g1 = mn.gets; await c2.pg.waitForTimeout(700);
  const tx2 = await bloco(c2.pg).innerText().catch(() => "");
  t("SC8 sem_cidade depois de F5: mensagem, botão Minerar de novo, sem barra, poll parado", tx2.includes(MSGV) && /Minerar de novo/.test(await c2.pg.locator("#minBloco button[data-min=pedir]").innerText().catch(() => "")) && !/Minerando/.test(tx2) && mn.gets === g1, [tx2, g1, mn.gets]);
  await c2.pg.screenshot({ path: PRINTS + "/16b_sem_cidade_1366.png" }); await c2.ctx.close();
  // sem_cidade sem mensagem do servidor: frase padrão
  const c3 = await abrir(); mn.getResp = { ok: true, estado: "sem_cidade", em: Date.now() }; await rele(c3.pg); await c3.pg.waitForTimeout(500);
  t("SC9 sem_cidade sem mensagem: frase padrão", /Não achei a cidade desta loja/.test(await bloco(c3.pg).innerText()), await bloco(c3.pg).innerText()); await c3.ctx.close();
  // desconhecido (também chegando no meio de uma fila)
  for (const [nome, ini] of [["direto", null], ["no meio da fila", { ok: true, estado: "fila", em: Date.now() - 5000 }]]) {
    const c = await abrir(); mn.getResp = ini || { ok: true, estado: "inventado_amanha", em: Date.now(), contatos: "lixo", mensagem: 42 };
    await rele(c.pg); await c.pg.waitForTimeout(400); if (ini) { mn.getResp = { ok: true, estado: "inventado_amanha", em: Date.now() }; await c.pg.waitForTimeout(700); }
    const g = mn.gets; await c.pg.waitForTimeout(700); const tx = await bloco(c.pg).innerText();
    t("SD1 estado desconhecido (" + nome + "): texto neutro, botão Minerar de novo, poll parado, sem barra", /Não consegui mostrar o resultado agora\./.test(tx) && /Minerar de novo/.test(await c.pg.locator("#minBloco button[data-min=pedir]").innerText().catch(() => "")) && !/Minerando/.test(tx) && mn.gets === g, [tx, g, mn.gets]);
    t("SD2 estado desconhecido (" + nome + "): sem erro de JavaScript", c.erros.length === 0 && c.cons.length === 0, [c.erros, c.cons]); await c.ctx.close();
  }
}

// 17) Iniciar (liberar/continuar): mensagem com número ao vivo, some em 8 s, parada honesta, ×, sem lista dos iniciados (Robert #5492 e #5494)
{
  const lib = { liberar: null, continuar: [], iCont: 0, delay: 500 };
  const novaPag = async () => {
    Object.assign(lib, { iCont: 0 }); dados.controle.pendentes = 0;
    const c = await abrir({ abrirFicha: false }); c.pg.removeAllListeners("dialog"); c.pg.on("dialog", (d) => d.accept());
    await c.ctx.route("https://gs-agendor-worker.robert131196.workers.dev/**", async (r) => {
      const pth = new URL(r.request().url()).pathname.replace(/^\/sdr-hoje/, "");
      if (pth === "/liberar" && r.request().method() === "POST") { const x = typeof lib.liberar === "function" ? lib.liberar() : lib.liberar; return r.fulfill(J(x.corpo, x.st || 200)); }
      if (pth === "/continuar" && r.request().method() === "POST") { await pausa(lib.delay); const q = lib.continuar[Math.min(lib.iCont++, lib.continuar.length - 1)]; if (q.antes) q.antes(); return r.fulfill(J(q.corpo)); }
      return r.fallback();
    });
    return c;
  };
  const sete = () => { dados.controle.pendentes = 4; return { corpo: { ok: true, pedido: 11, liberadosAgora: 7, pendentes: 4, mensagem: "Iniciei 7 leads.", liberados: Array.from({ length: 7 }, (_, i) => ({ dealId: 3000 + i, empresa: "Loja " + i })), rejeitados: [] } }; };
  const clicar = (pg) => pg.evaluate(() => document.getElementById("bLiberar").click());
  const txt = (pg) => pg.evaluate(() => document.getElementById("msgAcao").textContent);
  const lista = (pg) => pg.evaluate(() => { const d = document.getElementById("detLiberados"); return { oculto: d.classList.contains("hide") || getComputedStyle(d).display === "none", n: d.querySelectorAll("li").length }; });
  const topos = (pg) => pg.evaluate(() => Array.from(document.querySelectorAll("#cab .cab1 *, #cab #chips *")).filter((e) => e.getBoundingClientRect().width > 0).slice(0, 12).map((e) => Math.round(e.getBoundingClientRect().top)).join(","));
  // A) 7 de 11 -> 9 de 11 -> 11: texto a cada passo, some em 8 s
  let c = await novaPag(); lib.liberar = () => { dados.controle.pendentes = 4; return sete(); };
  lib.continuar = [{ corpo: { ok: true, pendentes: 2, liberadosAgora: 2 }, antes: () => { dados.controle.pendentes = 2; } }, { corpo: { ok: true, pendentes: 0, liberadosAgora: 2 }, antes: () => { dados.controle.pendentes = 0; } }];
  const topos0 = await topos(c.pg); const vistos = new Set(); let lis = { oculto: true, n: 0 }; await clicar(c.pg);
  const t0 = Date.now(); while (Date.now() - t0 < 6000) { const x = await txt(c.pg); if (x) vistos.add(x); const l = await lista(c.pg); if (!l.oculto || l.n) lis = l; if (/Todos os 11/.test(x)) break; await pausa(40); }
  t("L1 passo 1: 'Iniciados 7 de 11. Faltam 4; a página continua sozinha.'", vistos.has("Iniciados 7 de 11. Faltam 4; a página continua sozinha."), [...vistos]);
  t("L2 passo 2: 'Iniciados 9 de 11. Faltam 2; a página continua sozinha.'", vistos.has("Iniciados 9 de 11. Faltam 2; a página continua sozinha."), [...vistos]);
  t("L3 fim: 'Todos os 11 foram iniciados ✓'", vistos.has("Todos os 11 foram iniciados ✓"), [...vistos]);
  t("L4 a lista 'Quem foi iniciado agora' NÃO aparece em nenhum momento (os leads já estão na raia)", lis.oculto && lis.n === 0 && ![...vistos].some((x) => /Quem foi iniciado/.test(x)), lis);
  t("L4b o texto 'Quem foi iniciado agora' não está visível na tela", !(await c.pg.evaluate(() => /Quem foi iniciado agora/.test(Array.from(document.querySelectorAll("body *")).filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden").map((e) => e.childNodes.length && e.firstChild.nodeType === 3 ? e.firstChild.textContent : "").join(" ")))));
  await pausa(7000); t("L5 antes de 8 s a mensagem de fim ainda está lá", /Todos os 11 foram iniciados/.test(await txt(c.pg)), await txt(c.pg));
  await c.pg.screenshot({ path: PRINTS + "/17_iniciados_fim.png" });
  const topos1 = await topos(c.pg); await pausa(2200);
  t("L6 depois de 8 s a mensagem some sozinha", (await txt(c.pg)) === "", await txt(c.pg));
  t("L7 o resto do cabeçalho não pula de lugar quando a mensagem some", topos1 === await topos(c.pg), [topos1, await topos(c.pg)]);
  t("L7b sem erro de JavaScript", c.erros.length === 0 && c.cons.length === 0, [c.erros, c.cons]); await c.ctx.close();

  // B) mensagem de sucesso simples (sem pendentes) some em 8 s; rejeitados: lista curta que fica e tem ×
  c = await novaPag(); lib.liberar = { corpo: { ok: true, pedido: 10, liberadosAgora: 8, pendentes: 0, mensagem: "Iniciei 8 leads.", liberados: [{ dealId: 1, empresa: "Loja 1" }], rejeitados: [{ dealId: 5, empresa: "Empresa X", motivo: "sem telefone" }, { dealId: 6, empresa: "Empresa Y", motivo: "já tem tarefa" }] } };
  await clicar(c.pg); await espera(c.pg, "#msgAcao", /Iniciei 8 leads/, 4000);
  const det = () => c.pg.evaluate(() => { const d = document.getElementById("detLiberados"); return { oculto: d.classList.contains("hide"), aberto: d.open, resumo: document.getElementById("detResumo").textContent, itens: Array.from(d.querySelectorAll("li")).map((l) => l.textContent), x: !!d.querySelector(".msgx") }; });
  let dt = await det(); t("L8 rejeitados: lista curta 'Não iniciados (2)' com empresa e motivo, só eles", !dt.oculto && dt.resumo === "Não iniciados (2)" && dt.itens.join("|") === "Empresa X (sem telefone)|Empresa Y (já tem tarefa)" && dt.x, dt);
  await c.pg.screenshot({ path: PRINTS + "/18_nao_iniciados.png" });
  await pausa(8500); t("L9 sucesso simples sem pendentes some em 8 s", (await txt(c.pg)) === "", await txt(c.pg));
  dt = await det(); t("L10 a lista de não iniciados NÃO some sozinha (pede ação)", !dt.oculto && dt.itens.length === 2, dt);
  await c.pg.evaluate(() => document.querySelector("#detLiberados .msgx").click()); dt = await det(); t("L11 o × da lista fecha na hora", dt.oculto, dt);
  t("L11b sem erro de JavaScript", c.erros.length === 0 && c.cons.length === 0, [c.erros, c.cons]); await c.ctx.close();

  // C) × na mensagem fecha na hora e ela não volta nas próximas voltas
  c = await novaPag(); lib.delay = 700; lib.liberar = () => sete(); lib.continuar = [{ corpo: { ok: true, pendentes: 2, liberadosAgora: 2 }, antes: () => { dados.controle.pendentes = 2; } }, { corpo: { ok: true, pendentes: 0, liberadosAgora: 2 } }];
  await clicar(c.pg); await espera(c.pg, "#msgAcao", /Iniciados 7 de 11/, 4000);
  const bx = c.pg.locator("#msgAcao .msgx"); const r1 = await c.pg.evaluate(() => { const m = document.getElementById("msgAcao").getBoundingClientRect(), x = document.querySelector("#msgAcao .msgx").getBoundingClientRect(); return x.left >= m.left && x.right <= m.right + 1 && x.width >= 20 && x.height >= 20; });
  t("L12 o × existe, é clicável (tamanho) e está dentro da mensagem", await bx.count() === 1 && r1, r1);
  await bx.click(); t("L13 clicar no × fecha a mensagem na hora", (await txt(c.pg)) === ""); await pausa(2600);
  t("L14 depois do × a mensagem de andamento e o fim NÃO voltam", (await txt(c.pg)) === "", await txt(c.pg)); lib.delay = 500; await c.ctx.close();

  // D) para por segurança: texto honesto, estável, sem 'continua sozinha', não some sozinho
  c = await novaPag(); await c.pg.evaluate(() => { __shTeste.REDE.escala = 0.01; }); lib.liberar = () => sete(); lib.delay = 30;
  lib.continuar = [{ corpo: { ok: true, pendentes: 2, liberadosAgora: 0, ocupado: true }, antes: () => { dados.controle.pendentes = 2; } }];
  await clicar(c.pg); const okD = await espera(c.pg, "#msgAcao", /atualize em alguns minutos/, 15000); const tD = await txt(c.pg);
  t("L15 parada por segurança: 'Iniciados 9 de 11. Os 2 que faltam a Bia termina sozinha; atualize em alguns minutos.'", okD && tD === "Iniciados 9 de 11. Os 2 que faltam a Bia termina sozinha; atualize em alguns minutos.", tD);
  t("L16 parou: nunca fica escrito 'a página continua sozinha'", !/continua sozinha/.test(tD));
  await c.pg.screenshot({ path: PRINTS + "/19_parou_seguranca.png" }); await pausa(8800); t("L17 o aviso de parada NÃO some sozinho (pede ação)", (await txt(c.pg)) === tD, await txt(c.pg));
  await c.pg.reload(); await c.pg.waitForSelector("#blocos .col"); await pausa(500);
  t("L18 ao recarregar a página nada disso reaparece velho", (await txt(c.pg)) === "" && (await lista(c.pg)).oculto, await txt(c.pg));
  t("L18b sem erro de JavaScript", c.erros.length === 0 && c.cons.length === 0, [c.erros, c.cons]); await c.ctx.close(); lib.delay = 500;

  // E) fora do horário e outra aba
  c = await novaPag(); lib.liberar = () => sete(); lib.continuar = [{ corpo: { ok: true, aguardando: true, pendentes: 4 } }];
  await clicar(c.pg); t("L19 fora do horário: 'Fora do horário: os 4 que faltam começam no próximo horário de trabalho.'", await espera(c.pg, "#msgAcao", /^Fora do horário: os 4 que faltam começam no próximo horário de trabalho\.$/, 6000), await txt(c.pg)); await c.ctx.close();
  c = await novaPag(); lib.liberar = () => sete(); lib.delay = 400;
  lib.continuar = [{ corpo: { ok: true, pendentes: 2, liberadosAgora: 2 }, antes: () => { dados.controle.pendentes = 2; } }, { corpo: { ok: true, pendentes: 2, liberadosAgora: 2 } }];
  await clicar(c.pg); await espera(c.pg, "#msgAcao", /Iniciados 7 de 11/, 4000); await c.pg.evaluate(() => { const k = Object.keys(localStorage).find((x) => /lider$/.test(x)); localStorage.setItem(k, JSON.stringify({ id: "outra-aba", ts: Date.now() })); });
  t("L20 outra aba assumiu: 'Outra aba está iniciando os que faltam.'", await espera(c.pg, "#msgAcao", /^Outra aba está iniciando os que faltam\.$/, 6000), await txt(c.pg)); await c.ctx.close(); lib.delay = 500;

  // F) erro: não some sozinho
  c = await novaPag(); lib.liberar = { corpo: { ok: false, mensagem: "Não consegui iniciar agora." }, st: 400 };
  await clicar(c.pg); await espera(c.pg, "#msgAcao", /Não consegui iniciar agora/, 4000); await pausa(8800);
  t("L21 mensagem de erro NÃO some sozinha (e continua pedindo ação)", /Não consegui iniciar agora\..*Clique de novo/.test(await txt(c.pg)), await txt(c.pg));
  t("L21b sem erro de JavaScript", c.erros.length === 0 && c.cons.length === 0, [c.erros, c.cons]); await c.ctx.close(); dados.controle.pendentes = 0;
}
// 2b) botão "Copiar" em cada número (novos, já tinha, descartados): só dígitos com 55, "Copiado ✓" por 2 s, fallback, "Selecione e copie"
for (const modo of ["clipboard", "fallback", "tudo_falha"]) {
  const { ctx, pg, erros } = await abrir({ slug: "felipe" }); const saved = mn.getResp;
  await pg.evaluate((m) => { window.__copiado = []; window.__logs = [];
    if (m === "clipboard") Object.defineProperty(navigator, "clipboard", { value: { writeText: (x) => { window.__copiado.push(x); return Promise.resolve(); } }, configurable: true });
    else Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("negado")) }, configurable: true });
    document.execCommand = (c) => { if (c === "copy" && m === "fallback") { window.__copiado.push(document.activeElement && document.activeElement.value); return true; } return false; };
  }, modo);
  mn.getResp = RES_PRONTO; await pg.locator("#minBloco button[data-min=pedir]").click(); await espera(pg, "#minBloco", /\(62\) 3348-1722/, 4000);
  const bs = pg.locator("#minBloco .minacoes").first(); void bs;
  const btns = pg.locator("#minBloco .mintopo button[data-min=copiar]");
  if (modo === "clipboard") {
    t("C1 um 'Copiar' em cada um dos 3 números achados", await btns.count() === 3);
    t("C1b 'Já tinha' e 'descartados' também têm 'Copiar'", await pg.locator("#minBloco .minjatinha button[data-min=copiar]").count() === 1 && await pg.locator("#minBloco .mindescl button[data-min=copiar]").count() === 1);
    t("C1c botão pequeno com a classe 'sec'; 'Usar este número' e 'É contador' continuam", await btns.first().evaluate((b) => b.classList.contains("sec")) && await pg.locator("#minBloco button[data-min=usar]").count() === 3 && await pg.locator("#minBloco button[data-min=contador]").count() === 3);
    t("C1d o texto dos botões existentes não mudou", /Usar este número/.test(await bloco(pg).innerText()) && /É contador/.test(await bloco(pg).innerText()));
  }
  await btns.first().click(); await pausa(80);
  const tx1 = await btns.first().innerText();
  if (modo === "tudo_falha") {
    t("C5 tudo falhou: mostra 'Selecione e copie' e seleciona o número na tela", tx1 === "Selecione e copie" && await pg.evaluate(() => String(window.getSelection()).replace(/\s/g, "")) === "(62)3348-1722", [tx1]);
  } else {
    t(`C2 (${modo}) copia só dígitos com 55: 556233481722`, JSON.stringify(await pg.evaluate(() => window.__copiado)) === JSON.stringify(["556233481722"]), await pg.evaluate(() => window.__copiado));
    t(`C3 (${modo}) mostra 'Copiado ✓'`, tx1 === "Copiado ✓", tx1);
    await pausa(2200); t(`C4 (${modo}) volta a 'Copiar' depois de 2 s`, await btns.first().innerText() === "Copiar");
    // celular de 11 dígitos sem 55 e o já tinha: 5562999991111
    if (modo === "clipboard") {
      await pg.locator("#minBloco .minjatinha button[data-min=copiar]").click(); await pausa(60);
      t("C6 'Você já tinha' copia 5562999991111", (await pg.evaluate(() => window.__copiado)).pop() === "5562999991111");
      // REGRA MUDOU em 15/12/2026 (Robert #6279, "cuidado ao ocultar coisas"): a lista de descartados já vem ABERTA; antes o teste precisava clicar no título para abrir.
      t("C1c (regra de 15/12) 'Números descartados' já vem aberto: nenhum telefone escondido", await pg.locator("#minBloco details.mindesc").evaluate((x) => x.open === true));
      await pg.locator("#minBloco .mindescl button[data-min=copiar]").click(); await pausa(60);
      t("C7 descartado copia 556232220000", (await pg.evaluate(() => window.__copiado)).pop() === "556232220000");
      t("C8 copiar não grava nem marca contador (nenhum POST de usar/contador)", mn.usarPosts.length === 0 && mn.contPosts.length === 0, [mn.usarPosts, mn.contPosts]);
      await pg.setViewportSize({ width: 360, height: 740 }); await pausa(120);
      t("C9 celular 360px: sem rolagem lateral", await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      await pg.screenshot({ path: PRINTS + "/04_copiar_360.png" });
    }
  }
  t(`C10 (${modo}) nenhum erro de JavaScript`, erros.length === 0, erros); mn.getResp = saved; await ctx.close();
}
// sem número: nada de botão
{
  const { ctx, pg } = await abrir({ slug: "felipe" }); const saved = mn.getResp;
  mn.getResp = { ok: true, estado: "pronto", completo: true, em: Date.now(), contatos: [{ fone: "", tipo: "celular", confianca: "baixa" }], jaTinhamos: [], descartados: [{ fone: "", motivo: "x" }], procurouEm: ["Receita"], falhas: [] };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(700);
  t("C11 sem número nenhum 'Copiar' aparece", await pg.locator("#minBloco button[data-min=copiar]").count() === 0); mn.getResp = saved; await ctx.close();
}

// 13) AUDITORIA DA NOITE (10/12): motivo e mensagem do servidor na tela, precedência do erro, reabrir ficha, aba escondida, refazer, descoberta que falha, textos
const ESCONDE = (pg, v) => pg.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); document.dispatchEvent(new Event("visibilitychange")); }, v);
for (const [motivo, msg] of [["teto_dia", "O limite de minerações de hoje foi atingido; fica para amanhã."], ["cota_cloudflare", "A cota do navegador do mês acabou; sai sozinha quando renovar."]]) {
  const { ctx, pg, erros } = await abrir(); mn.postResp = { ok: true, estado: "fila", motivo, mensagem: msg, em: Date.now(), posicao: 1 }; mn.getResp = { ok: true, estado: "fila", motivo, mensagem: msg, em: Date.now(), posicao: 1 };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(700); const tx = await bloco(pg).innerText();
  t(`P1a (${motivo}) diz 'Fica para amanhã' e mostra a mensagem do servidor`, /Fica para amanhã/.test(tx) && tx.includes(msg), tx);
  t(`P1b (${motivo}) sem '1 a 3 minutos' e sem barra de progresso`, !/1 a 3 minutos/.test(tx) && await pg.locator("#minBloco [role=progressbar]").count() === 0, tx);
  const g0 = mn.gets; await pausa(900); t(`P1c (${motivo}) o polling parou (nenhuma leitura nova em 900 ms com cadência de 150 ms)`, mn.gets === g0, [g0, mn.gets]);
  t(`P1d (${motivo}) nenhum erro`, erros.length === 0, erros); await ctx.close();
}
{
  const { ctx, pg } = await abrir(); mn.postResp = { ok: true, estado: "fila", em: Date.now(), posicao: 3 }; mn.getResp = { ok: true, estado: "fila", em: Date.now(), posicao: 3, mensagem: "Na fila para minerar." };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(600); let tx = await bloco(pg).innerText();
  t("P1e posição 3: 'Na fila, posição 3' e SEM '1 a 3 minutos'", /Na fila, posição 3/.test(tx) && !/1 a 3 minutos/.test(tx), tx);
  mn.getResp = { ok: true, estado: "fila", em: Date.now(), posicao: 1 }; await pausa(600); tx = await bloco(pg).innerText();
  t("P1f posição 1 e sem motivo: volta o '1 a 3 minutos'", /1 a 3 minutos/.test(tx), tx);
  mn.getResp = { ok: true, estado: "rodando", em: Date.now(), etapa: "maps", etapasFeitas: ["conferindo"] }; await pausa(600); tx = await bloco(pg).innerText();
  t("P1g rodando: '1 a 3 minutos'", /1 a 3 minutos/.test(tx), tx);
  mn.getResp = { ok: true, estado: "nada_novo", completo: true, em: Date.now(), contatos: [], procurouEm: ["Receita"], falhas: [], mensagem: "Esta loja não tem ficha no Google Maps." }; await pausa(1500); tx = await bloco(pg).innerText();
  t("P1h nada_novo mostra a mensagem do servidor", /Esta loja não tem ficha no Google Maps/.test(tx) && !/Nada novo além do que você já tem/.test(tx), tx);
  mn.getResp = { ok: true, estado: "erro", em: Date.now(), mensagem: "Não consegui concluir a mineração por falta de cidade no cadastro." }; await pg.evaluate(() => { const d = __shTeste.MIN.d[1001]; d.lido = false; __shTeste.abrirLead(1001, null, null); }); await pausa(900); tx = await bloco(pg).innerText();
  t("P1i erro mostra a mensagem do servidor", /falta de cidade no cadastro/.test(tx), tx); await ctx.close();
}
{ // P1-2: precedência
  const { ctx, pg } = await abrir(); mn.postResp = () => J({ ok: false, erro: "outro_sdr", mensagem: "Este lead é de outro SDR." }, 403);
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(500); let tx = await bloco(pg).innerText();
  t("P2a POST 403 com mensagem própria mostra a mensagem do servidor", /Este lead é de outro SDR\./.test(tx) && !/Não consegui pedir a mineração agora/.test(tx), tx);
  mn.postResp = () => J({ ok: false, erro: "x" }, 429); await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(500); tx = await bloco(pg).innerText();
  t("P2b POST 429 sem mensagem: 'O sistema está ocupado agora'", /O sistema está ocupado agora/.test(tx), tx);
  mn.postResp = () => J({ ok: false, erro: "x" }, 500); await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(500); tx = await bloco(pg).innerText();
  t("P2c POST 500 sem mensagem: texto geral", /Não consegui pedir a mineração agora/.test(tx), tx); await ctx.close();
}
{ // P2-1: reabrir a ficha depois de mais de 5 min
  const { ctx, pg } = await abrir(); mn.postResp = { ok: true, estado: "rodando", em: Date.now(), etapa: "maps" }; mn.getResp = { ok: true, estado: "rodando", em: Date.now(), etapa: "maps" };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(500);
  await pg.evaluate(() => { __shTeste.MIN.d[1001].ini = Date.now() - 400000; }); await pausa(500);
  t("R1 passou de 5 min: fica 'demorando' (corte do polling contínuo)", /demorando mais que o normal/.test(await bloco(pg).innerText()));
  await pg.click("#bFecharLead"); await pausa(200); const g0 = mn.gets; mn.getResp = { ok: true, estado: "pronto", completo: true, em: Date.now(), contatos: [{ fone: "556233481722", tipo: "whatsapp", confianca: "alta" }], jaTinhamos: [], descartados: [], procurouEm: ["Receita"], falhas: [] };
  await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas");
  t("R2 reabrir lê na hora e mostra o resultado (sem ficar em 'demorando')", await espera(pg, "#minBloco", /\(62\) 3348-1722/, 2500) && mn.gets > g0 && !/demorando/.test(await bloco(pg).innerText()), [g0, mn.gets]);
  await ctx.close();
}
{ // P2-1b: reabrir recomeça o relógio
  const { ctx, pg } = await abrir(); mn.postResp = { ok: true, estado: "rodando", em: Date.now() }; mn.getResp = { ok: true, estado: "rodando", em: Date.now() };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(400); await pg.evaluate(() => { __shTeste.MIN.d[1001].ini = Date.now() - 400000; }); await pausa(500);
  await pg.click("#bFecharLead"); await pausa(200); await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas"); await pausa(900);
  const ini = await pg.evaluate(() => Date.now() - __shTeste.MIN.d[1001].ini);
  t("R3 ao reabrir o relógio recomeça (ini recente) e continua consultando", ini < 3000 && !/demorando/.test(await bloco(pg).innerText()), ini); await ctx.close();
}
{ // P2-2: aba em segundo plano
  const { ctx, pg } = await abrir(); mn.postResp = { ok: true, estado: "rodando", em: Date.now() }; mn.getResp = { ok: true, estado: "rodando", em: Date.now() };
  await pg.locator("#minBloco button[data-min=pedir]").click(); await pausa(500); await ESCONDE(pg, true); await pausa(400); const g0 = mn.gets; await pausa(1000);
  t("V1 aba escondida: nenhuma leitura nova", mn.gets === g0, [g0, mn.gets]);
  await pg.evaluate(() => { __shTeste.MIN.cadMs = 60000; }); mn.getResp = { ok: true, estado: "nada_novo", completo: true, em: Date.now(), contatos: [], procurouEm: ["Receita"], falhas: [] };
  await ESCONDE(pg, false); t("V2 ao voltar, relê na hora (mesmo com cadência de 60 s) e mostra o resultado", await espera(pg, "#minBloco", /Nada novo/, 1500) && mn.gets > g0, [g0, mn.gets]); await ctx.close();
}
{ // P2-3: refazer
  const { ctx, pg } = await abrir(); const dlg = []; pg.on("dialog", (d) => { dlg.push(d.message()); d.dismiss(); });
  mn.getResp = RES_PRONTO; await pg.locator("#minBloco button[data-min=pedir]").click().catch(() => {}); await pausa(900);
  await pg.evaluate(() => { const d = __shTeste.MIN.d[1001]; d.lido = false; __shTeste.abrirLead(1001, null, null); }); await pausa(700);
  t("F1 resultado completo: 'Minerar' some, mas há o link 'Minerar de novo'", await pg.locator("#minBloco button[data-min=pedir]").count() === 0 && await pg.locator("#minBloco button[data-min=refazer]").count() === 1);
  const posts0 = mn.posts.length; await pg.locator("#minBloco button[data-min=refazer]").click(); await pausa(200);
  t("F2 pede confirmação NA PÁGINA, sem confirm() e sem POST", /Buscar de novo\?/.test(await bloco(pg).innerText()) && dlg.length === 0 && mn.posts.length === posts0, [dlg, mn.posts.length, posts0]);
  await pg.locator("#minBloco button[data-min=refazer-cancelar]").click(); await pausa(100); t("F3 cancelar não envia nada e volta o link", mn.posts.length === posts0 && await pg.locator("#minBloco button[data-min=refazer]").count() === 1);
  await pg.locator("#minBloco button[data-min=refazer]").click(); mn.getResp = { ok: true, estado: "fila", em: Date.now(), posicao: 1 }; await pg.locator("#minBloco button[data-min=refazer-sim]").click(); await pausa(500);
  t("F4 confirmar envia UM POST com forcar:true e mostra 'Minerando…'", mn.posts.length === posts0 + 1 && mn.posts[mn.posts.length - 1].forcar === true && /Minerando/.test(await bloco(pg).innerText()), mn.posts);
  t("F5 nenhum confirm()/alert()", dlg.length === 0, dlg); await ctx.close();
}
{ // P2-4: descoberta que falha
  const { ctx, pg, erros } = await abrir({ abrirFicha: false, descResp: () => J({ ok: false, erro: "boom" }, 500) });
  await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas"); await pg.waitForSelector("#minBloco [data-min=tentar-descoberta]", { timeout: 4000 }).catch(() => {});
  const tx = await pg.locator("#minBloco").innerText().catch(() => "");
  t("D1 descoberta falhou: linha 'Mineração indisponível agora' com 'Tentar de novo'", /Mineração indisponível agora/.test(tx) && await pg.locator("#minBloco [data-min=tentar-descoberta]").count() === 1 && await pg.locator("[data-min=pedir]").count() === 0, tx);
  mn.descResp = null; await pg.locator("#minBloco [data-min=tentar-descoberta]").click(); await pg.waitForSelector("#minBloco [data-min=pedir]", { timeout: 4000 }).catch(() => {});
  t("D2 'Tentar de novo' com o servidor de volta: o botão Minerar aparece e o aviso sai", await pg.locator("#minBloco [data-min=pedir]").count() === 1 && !/indisponível/.test(await bloco(pg).innerText()));
  await ctx.close();
}
{ // P2-5: textos
  t("X1 nenhum 'Tentando de novo sozinho/sozinha' na página", !/entando de novo sozinh/i.test(html));
  t("X2 'Tentando de novo automaticamente' presente", /Tentando de novo automaticamente/.test(html));
  t("X3 pergunta de gravar diz onde grava", /como telefone do contato deste lead\?/.test(html) && !/neste lead no sistema\?/.test(html));
}

// 14) AUDITORIA (11/12): 'Minerar de novo' que falha não apaga o resultado; aviso de indisponível tenta de novo sozinho
for (const [nome, resp] of [["429", () => J({ ok: false, erro: "x" }, 429)], ["503", () => J({ ok: false, erro: "kv_indisponivel", mensagem: "Sem espaço agora." }, 503)], ["rede", null]]) {
  const { ctx, pg } = await abrir(); mn.getResp = RES_PRONTO; await pg.locator("#minBloco button[data-min=pedir]").click().catch(() => {}); await pausa(900);
  await pg.evaluate(() => { const d = __shTeste.MIN.d[1001]; d.lido = false; __shTeste.abrirLead(1001, null, null); }); await pausa(700);
  if (resp) mn.postResp = resp; else await ctx.route("https://gs-agendor-worker.robert131196.workers.dev/sdr-hoje/minerar", (r) => r.request().method() === "POST" ? r.abort() : r.fallback());
  await pg.locator("#minBloco button[data-min=refazer]").click(); await pg.locator("#minBloco button[data-min=refazer-sim]").click(); await pausa(1500); const tx = await bloco(pg).innerText();
  t(`G1 (${nome}) falha ao refazer: os contatos continuam na tela`, /\(62\) 3348-1722/.test(tx) && !/Já tentou e não achou/.test(tx), tx);
  t(`G2 (${nome}) aparece a mensagem de erro`, /Não consegui pedir|ocupado|Sem espaço/.test(tx), tx);
  t(`G3 (${nome}) o link 'Minerar de novo' continua clicável`, await pg.locator("#minBloco button[data-min=refazer]").isEnabled().catch(() => false)); await ctx.close();
}
{ // 11/12 reauditoria (ressalva A): sem_cidade (gravado como completo) + pedido novo que falha não pode sumir com o botão
  const MSG = "Não achei a cidade desta loja no cadastro. Preencha a cidade ou o CNPJ da empresa no Agendor e peça de novo.";
  const { ctx, pg } = await abrir(); mn.getResp = { ok: true, estado: "sem_cidade", mensagem: MSG, em: Date.now(), completo: true };
  await rele(pg); await pg.waitForTimeout(600);
  await pg.evaluate(() => { __shTeste.MIN.mapa[1001] = { e: Date.now(), c: 1 }; }); mn.postResp = () => J({ ok: false, erro: "x" }, 429);
  await pg.locator("#minBloco [data-min=pedir]").click().catch(() => {}); await pausa(1200); const tx = await bloco(pg).innerText();
  t("G4 sem_cidade + pedido que falha: o botão de pedir continua na tela", await pg.locator("#minBloco [data-min=pedir]").count() === 1, tx);
  t("G5 sem_cidade + pedido que falha: aparece a mensagem de erro e não o convite 'Já tentou e não achou'", /ocupado|Não consegui/.test(tx) && !/Já tentou e não achou/.test(tx), tx);
  await ctx.close();
}
{
  const { ctx, pg } = await abrir({ abrirFicha: false, descResp: () => J({ ok: false, erro: "boom" }, 500) });
  await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#minBloco [data-min=tentar-descoberta]", { timeout: 4000 }).catch(() => {});
  const d0 = mn.desc; await pausa(5000); t("H1 indisponível: tenta de novo sozinho com a ficha aberta (sem redesenhar)", mn.desc >= d0 + 2, [d0, mn.desc]);
  await ESCONDE(pg, true); await pausa(4500); const d1 = mn.desc; await pausa(1500); t("H2 aba escondida: não tenta", mn.desc === d1, [d1, mn.desc]);
  await ESCONDE(pg, false); await pausa(800); t("H3 ao voltar, tenta na hora", mn.desc > d1, [d1, mn.desc]);
  await pg.click("#bFecharLead"); await pausa(4500); const d2 = mn.desc; await pausa(1500); t("H4 ficha fechada: o timer para", mn.desc === d2, [d2, mn.desc]);
  await ctx.close();
}
await browser.close(); console.log(`\n=== HOJE MINERAR: ${ok} passou / ${falhas} falhou. Prints em ${PRINTS} ===`); process.exit(falhas ? 1 : 0);
