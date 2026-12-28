// Central 28/12/2026: aba Filas com todos os tipos de fila (rótulo, selos "silenciado" e "saiu do time", aviso de lista incompleta + Carregar mais, data só com ts>0, Limpar por tipo e Limpar tudo)
// e COMPATÍVEL com o servidor antigo (sem os campos novos a aba fica como era). Servidor falso; nada vai a produção.
// Rodar: node central/tests/filas_completas_28dez.cjs [caminho-do-jsdom]     (UMA vez, nice -n 19, TZ=UTC)
const fs = require("fs"), path = require("path");
const { JSDOM, VirtualConsole } = require(process.argv[2] || "/tmp/jsd/node_modules/jsdom");
const html = fs.readFileSync(process.env.CENTRAL_HTML || path.join(__dirname, "..", "index.html"), "utf8");
const CARDS = fs.readFileSync(path.join(__dirname, "..", "cards.json"), "utf8"); const SEMENTE = fs.readFileSync(path.join(__dirname, "..", "instagram_semente.json"), "utf8"); const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "fixture.json"), "utf8"));
let n = 0; const falhas = []; const ok = (c, m) => { n++; if (!c) falhas.push(m); }; const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const NOW = Date.now();
const NOVO = { ok: true, incompleto: false, cursor: null, itens: [
  { fone: "5511900000001", nome: "Ana Teste", total: 3, mensagens: [{ ts: NOW - 3600000, texto: "msg da Bia", tipo: "bia", rotulo: "x" }, { ts: 0, texto: "Aviso de cutucada enviado; esperando a pessoa abrir a conversa.", tipo: "esperando_abrir", rotulo: "x" }, { ts: NOW + 86400000, texto: "Agendado para 30/12/2026 10:00: ligar", tipo: "lembrete", rotulo: "x" }], tipos: [{ tipo: "bia", rotulo: "x", total: 1 }, { tipo: "esperando_abrir", rotulo: "x", total: 1 }, { tipo: "lembrete", rotulo: "x", total: 1 }], silenciado: true, saiu: false },
  { fone: "5511900000002", nome: "Beto Saiu", total: 1, mensagens: [{ ts: NOW - 7200000, texto: "fila do Solicita", tipo: "solicita", rotulo: "x" }], tipos: [{ tipo: "solicita", rotulo: "x", total: 1 }], silenciado: false, saiu: true },
  { fone: "5511900000003", nome: null, total: 1, mensagens: [{ ts: NOW, texto: "guardada", tipo: "folga", rotulo: "x" }], tipos: [{ tipo: "folga", rotulo: "x", total: 1 }], silenciado: false, saiu: false } ] };
const ANTIGO = { ok: true, itens: [{ fone: "5511900000009", nome: "Cris", total: 2, mensagens: [{ ts: NOW - 3600000, texto: "antiga 1" }, { ts: NOW - 1800000, texto: "antiga 2" }] }] };
async function boot(resp, extra = {}) {
  const log = []; const vc = new VirtualConsole(); const erros = []; vc.on("jsdomError", (e) => { const t = String(e.detail || e.message || e); if (/parse CSS|scrollTo/i.test(t + String(e.message))) return; erros.push(t); }); vc.on("error", (e) => erros.push(String(e)));
  const dom = new JSDOM(html, { url: "https://projetojlbv.com.br/central/#filas", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.fetch = async (u, init = {}) => { const url = new URL(u, "https://x.test"); const p = url.pathname.replace("/central", ""); let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) {} log.push({ m: init.method || "GET", p, q: url.search, body }); let j = { ok: true };
      if (p === "/acesso/estado") j = { ok: true, precisaPrimeiroAcesso: false }; else if (p === "/acesso/entrar") j = { ok: true, token: "tok", usuario: "robert@x.com", nome: "Robert", papel: "robert", expiraEm: Date.now() + 36e5 }; else if (p === "/eu") j = { ok: true, usuario: "robert@x.com", nome: "Robert", papel: "robert" };
      else if (p === "/estado") j = { ...fx.est, agora: Date.now() }; else if (p === "/historico") j = fx.h; else if (p === "/filas") j = (extra.filas ? extra.filas(url) : resp); else if (p === "/filas/limpar") j = { ok: true, removidas: 1, restam: 0 }; else if (p === "/calendario") j = { ok: true, hoje: "2026-12-28", dias: [] }; else if (p === "/usuarios") j = { ok: true, itens: [] }; else if (p === "/agentes") j = { ok: true, agentes: [] };
      return new Response(JSON.stringify(j), { status: 200, headers: { "content-type": "application/json" } }); };
    w.Response = Response; w.scrollTo = () => {}; w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })); w.__CENTRAL_TESTE = true; w.localStorage.setItem("cl_tok", "tok"); } });
  const w = dom.window; await tick(300);
  const u = w.document.querySelector("#usuario"); if (u) { u.value = "robert@x.com"; w.document.querySelector("#senha").value = "x"; const f = w.document.querySelector("form"); if (f) f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); }
  await tick(600); return { w, d: w.document, log, erros };
}
const visivel = (d) => { const c = d.body.cloneNode(true); c.querySelectorAll("script,style").forEach((x) => x.remove()); return c.textContent; };
const txt = (d) => (d.querySelector("#conteudo, main, body") || d.body).textContent;
(async () => {
  // servidor NOVO
  { const B = await boot(NOVO); const d = B.d; const T = visivel(d);
    ok(/Silenciado/.test(T) && /Saiu do time/.test(T), "selos Silenciado e Saiu do time aparecem"); ok(d.querySelectorAll(".pill.alto").length >= 2, "selos usam a classe pill alto (igual ao resto)");
    ok(/Avisos da Bia/.test(T) && /Esperando abrir a conversa/.test(T) && /Lembrete agendado/.test(T) && /Solicita/.test(T) && /Guardada por folga/.test(T), "rótulos legíveis por tipo");
    ok(!/Mensagens guardadas da Bia/.test(T) && !/\brep\b/i.test(T.slice(T.indexOf("Tudo o que a Bia"), T.indexOf("Tudo o que a Bia") + 3000)), "usa os rótulos da página, sem 'rep'");
    const rows = [...d.querySelectorAll(".row-i")]; const marc = rows.find((r) => /cutucada enviado/.test(r.textContent)); ok(marc && !/\d\d\/\d\d \d\d:\d\d/.test(marc.querySelector("small").textContent.replace(/Esperando abrir a conversa/, "")), "marcador sem data (ts 0) não mostra data");
    const bia = rows.find((r) => /msg da Bia/.test(r.textContent)); ok(bia && /Avisos da Bia · \d\d\/\d\d \d\d:\d\d/.test(bia.querySelector("small").textContent), "mensagem com ts>0 mostra rótulo e data: " + (bia && bia.querySelector("small").textContent));
    const btns = [...d.querySelectorAll("button")].map((b) => b.textContent); ok(btns.filter((x) => x === "Limpar tudo").length === 3, "Limpar tudo em cada pessoa"); ok(btns.filter((x) => x === "Limpar este tipo").length === 3, "Limpar este tipo só na pessoa com mais de um tipo (3 tipos)"); ok(!btns.includes("Carregar mais"), "sem aviso de incompleta quando está completa"); ok(!d.querySelector(".aviso") || !/incompleta/i.test(d.querySelector(".aviso").textContent), "sem banner");
    ok(B.erros.length === 0, "sem erro de JavaScript: " + B.erros.slice(0, 2)); }
  // limpar por tipo / tudo / mensagem: corpo enviado
  async function clicarLimpar(B, rotuloBotao, idx, motivo) { const bs = [...B.d.querySelectorAll("button")].filter((b) => b.textContent === rotuloBotao); bs[idx].click(); await tick(120); const im = B.d.querySelector("#mMotivo"); if (im) im.value = motivo; const ok2 = B.d.querySelector("#modal .acoes .btn:not(.ghost)"); if (ok2) ok2.click(); await tick(300); }
  { const B = await boot(NOVO); await clicarLimpar(B, "Limpar este tipo", 0, "Teste por tipo da página"); const x = B.log.filter((l) => l.p === "/filas/limpar"); ok(x.length === 1 && x[0].body.tipo === "bia" && x[0].body.fone === "5511900000001" && !x[0].body.todas, "Limpar este tipo envia {fone, tipo}: " + JSON.stringify(x[0] && x[0].body)); }
  { const B = await boot(NOVO); await clicarLimpar(B, "Limpar tudo", 0, "Teste limpar tudo da página"); const x = B.log.filter((l) => l.p === "/filas/limpar"); ok(x.length === 1 && x[0].body.todas === true && !x[0].body.tipo, "Limpar tudo envia {fone, todas:true}: " + JSON.stringify(x[0] && x[0].body)); }
  { const B = await boot(NOVO); await clicarLimpar(B, "Remover", 0, "Teste remover uma mensagem"); const x = B.log.filter((l) => l.p === "/filas/limpar"); ok(x.length === 1 && x[0].body.tipo === "bia" && x[0].body.ts > 0, "Remover envia {fone, ts, tipo}: " + JSON.stringify(x[0] && x[0].body)); }
  { const B = await boot(NOVO); await clicarLimpar(B, "Remover", 1, "Teste remover marcador sem data"); const x = B.log.filter((l) => l.p === "/filas/limpar"); ok(x.length === 1 && x[0].body.tipo === "esperando_abrir" && x[0].body.ts === 0, "Remover de marcador envia ts 0 + tipo: " + JSON.stringify(x[0] && x[0].body)); }
  // lista incompleta
  { let pag = 0; const B = await boot(null, { filas: (url) => { if (url.searchParams.get("cursor")) { pag++; return { ok: true, incompleto: false, cursor: null, itens: [{ fone: "5511900000003", nome: null, total: 1, mensagens: [{ ts: NOW, texto: "segunda página", tipo: "folga", rotulo: "x" }], tipos: [{ tipo: "folga", rotulo: "x", total: 1 }], silenciado: false, saiu: false }, { fone: "5511900000044", nome: "Dani", total: 1, mensagens: [{ ts: NOW, texto: "só na 2ª", tipo: "bia", rotulo: "x" }], tipos: [{ tipo: "bia", rotulo: "x", total: 1 }], silenciado: false, saiu: false }] }; }
      return { ok: true, incompleto: true, cursor: "abc", aviso: "A lista está incompleta: há mais filas além destas. Peça a próxima página.", itens: [{ fone: "lista_incompleta", nome: "Lista incompleta", total: 1, mensagens: [{ ts: null, texto: "aviso" }], tipos: [], sintetico: true }, ...NOVO.itens] }; } });
    ok(/A lista está incompleta/.test(visivel(B.d)), "aviso de lista incompleta aparece"); ok(!/Lista incompleta · /.test(visivel(B.d)), "o cartão sintético não vira pessoa na tela"); const mais = [...B.d.querySelectorAll("button")].find((b) => b.textContent === "Carregar mais"); ok(!!mais, "botão Carregar mais");
    if (mais) { mais.click(); await tick(300); ok(pag === 1 && /só na 2ª/.test(visivel(B.d)), "Carregar mais junta a próxima página"); ok(visivel(B.d).split("5511900000003").length - 1 === 1, "pessoa repetida entre páginas aparece uma vez só"); ok(!/A lista está incompleta/.test(visivel(B.d)), "aviso some quando completa"); }
    ok(B.erros.length === 0, "sem erro de JavaScript (incompleta): " + B.erros.slice(0, 2)); }
  // servidor ANTIGO
  { const B = await boot(ANTIGO); const d = B.d; const T = visivel(d); ok(/Cris/.test(T) && /antiga 1/.test(T) && /2 mensagens esperando/.test(T), "servidor antigo: cartão como sempre");
    ok(!/Silenciado|Saiu do time|Carregar mais|Limpar este tipo/.test(T), "servidor antigo: nenhum selo/botão novo"); const bs = [...d.querySelectorAll("button")].map((b) => b.textContent); ok(bs.includes("Limpar tudo") && bs.filter((x) => x === "Remover").length === 2, "servidor antigo: Limpar tudo e Remover por mensagem");
    const rows = [...d.querySelectorAll(".row-i")].filter((r) => /antiga/.test(r.textContent)); ok(rows.length === 2 && rows.every((r) => /\d\d\/\d\d \d\d:\d\d/.test(r.querySelector("small").textContent)), "servidor antigo: data aparece");
    await clicarLimpar(B, "Remover", 0, "Teste do servidor antigo remover"); const x = B.log.filter((l) => l.p === "/filas/limpar"); ok(x.length === 1 && x[0].body.ts > 0 && x[0].body.tipo === undefined, "servidor antigo: Remover envia {fone, ts} sem tipo: " + JSON.stringify(x[0] && x[0].body)); ok(B.erros.length === 0, "servidor antigo: sem erro de JavaScript: " + B.erros.slice(0, 2)); }
  // vazio
  { const B = await boot({ ok: true, itens: [] }); ok(/Nenhuma fila com mensagem agora/.test(visivel(B.d)), "vazio: mensagem de sempre"); }
  console.log(`filas_completas_28dez: ${n} verificações; falhas: ${falhas.length}`); if (falhas.length) { console.log(falhas.map((f) => "  - " + f).join("\n")); process.exit(1); }
  process.exit(0);
})();
