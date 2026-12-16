// Central 16/12/2026 (custo Cloudflare): leitura por inatividade. Relógio FALSO em jsdom conta as chamadas da conversa aberta, do repasse ao Felipe e do painel ao vivo:
// ativo 1,5 s; parado 90 s = 6 s; parado 10 min = 20 s; aba escondida = zero chamadas e leitura imediata ao voltar; mexida/envio volta ao rápido na hora. Rodar: node central/tests/poll_ocioso_16dez.cjs [caminho-do-jsdom]
const fs = require("fs"), path = require("path");
const { JSDOM, VirtualConsole } = require(process.argv[2] || "/tmp/jsd/node_modules/jsdom");
const html = fs.readFileSync(process.env.CENTRAL_HTML || path.join(__dirname, "..", "index.html"), "utf8");
const CARDS = fs.readFileSync(path.join(__dirname, "..", "cards.json"), "utf8"); const SEMENTE = fs.readFileSync(path.join(__dirname, "..", "instagram_semente.json"), "utf8"); const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "fixture.json"), "utf8"));
let n = 0; const falhas = []; const ok = (c, m) => { n++; if (!c) falhas.push(m); };
let CLK = null; const TEMPOS = []; const MUD = { conv: {}, lista: [], humano: false };
const tick = (ms = 30) => CLK.avance(ms);
// Relógio falso: o tempo só anda quando o teste manda. Troca setTimeout/setInterval/Date da janela.
function criaRelogio(w) { const c = { now: Date.UTC(2026, 11, 16, 15, 0, 0), id: 1, fila: [] };
  w.setTimeout = (fn, ms = 0, ...a) => { const id = c.id++; c.fila.push({ id, t: c.now + Math.max(0, +ms || 0), fn: () => fn(...a), every: 0 }); return id; };
  w.setInterval = (fn, ms = 0, ...a) => { const id = c.id++; ms = Math.max(1, +ms || 1); c.fila.push({ id, t: c.now + ms, fn: () => fn(...a), every: ms }); return id; };
  w.clearTimeout = w.clearInterval = (id) => { c.fila = c.fila.filter((x) => x.id !== id); };
  const D = w.Date; class FD extends D { constructor(...a) { if (a.length) super(...a); else super(c.now); } static now() { return c.now; } } w.Date = FD;
  const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
  c.flush = flush;
  c.avance = async (ms) => { const alvo = c.now + ms; for (;;) { let q = null; for (const x of c.fila) if (x.t <= alvo && (!q || x.t < q.t || (x.t === q.t && x.id < q.id))) q = x; if (!q) break; c.now = Math.max(c.now, q.t); if (q.every) q.t += q.every; else c.fila = c.fila.filter((x) => x !== q); try { q.fn(); } catch (e) {} await flush(); } c.now = alvo; await flush(); };
  return c; }
const MATRIZ = { robert: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "instagram", "eco", "usuarios", "conta"], admin: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "instagram", "eco", "conta"], sdr: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "eco", "conta"], marketing: ["inicio", "hist", "conta"] };
const AREAS = ["vendas", "atendimento", "marketing", "dados", "sistemas", "documentos"];
async function boot(papel, hash = "") {
  const erros = []; const vc = new VirtualConsole(); vc.on("jsdomError", (e) => { const t = String(e.detail || e.message); if (/Could not parse CSS|parse CSS stylesheet/i.test(t + String(e.message))) return; erros.push("jsdomError: " + t.slice(0, 300)); }); vc.on("error", (m) => erros.push("console.error: " + m));
  const chamadas = []; CLK = null;
  const dom = new JSDOM(html, { url: "https://projetojlbv.com.br/central/" + hash, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.__CENTRAL_TESTE = true; CLK = criaRelogio(w); w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })); w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
    w.fetch = async (u, o = {}) => { const url = new URL(u, "https://projetojlbv.com.br/central/"); const p = url.pathname.replace(/^.*\/central/, ""); const metodo = (o.method || "GET").toUpperCase(); chamadas.push(metodo + " " + p); TEMPOS.push([CLK.now, metodo + " " + p]); let status = 200, j = { ok: true };
      if (/cards\.json$/.test(url.pathname)) return { ok: true, status: 200, json: async () => JSON.parse(CARDS) }; if (/instagram_semente/.test(url.pathname)) return { ok: true, status: 200, json: async () => JSON.parse(SEMENTE) };
      if (/bia-saude/.test(url.pathname)) j = { geral: "ok", ts: Date.now(), itens: { n8n: { nivel: "ok" }, webhooks: { nivel: "ok" } } };
      else if (p === "/acesso/estado") j = { ok: true, precisaPrimeiroAcesso: false };
      else if (p === "/acesso/entrar") j = { ok: true, token: "t-" + papel, usuario: papel + "@x", nome: papel, papel, trocarSenha: false, expiraEm: Date.now() + 36e5 };
      else if (p === "/eu") j = { ok: true, usuario: papel + "@x", nome: papel, papel, trocarSenha: false };
      else if (p === "/papeis") { const abas = MATRIZ[papel]; j = { ok: true, v: 0, abas: Object.keys({}).length ? [] : MATRIZ.robert.map((id) => ({ id, nome: id })), areas: AREAS.map((id) => ({ id, nome: id })), papeis: [{ id: "robert", nome: "Robert", abas: MATRIZ.robert, areas: AREAS, embutido: true }, { id: "admin", nome: "Administrador", abas: MATRIZ.admin, areas: AREAS, embutido: true }, { id: "sdr", nome: "SDR", abas: MATRIZ.sdr, areas: AREAS, embutido: true }, { id: "marketing", nome: "Marketing", abas: MATRIZ.marketing, areas: ["marketing", "documentos"], embutido: false }], minhasAbas: abas, minhasAreas: papel === "marketing" ? ["marketing", "documentos"] : AREAS, meuPapelNome: papel === "marketing" ? "Marketing" : papel }; }
      else if (p === "/hub/config") j = { ok: true, v: 0, cards: {} };
      else if (p === "/estado") { if (papel === "marketing") { status = 403; j = { ok: false, erro: "sem_acesso_a_aba" }; } else j = { ...fx.est, agora: Date.now() }; }
      else if (p === "/historico") j = fx.h; else if (p === "/filas") j = { ok: true, itens: [] }; else if (p === "/calendario") j = { ok: true, hoje: "2026-11-19", dias: [] };
      else if (p === "/agentes") j = { ok: true, agentes: [{ id: "sdr_inbound", nome: "Ana", saude: { ok: true, killSwitch: false }, config: {}, editaveis: [], conversas: MUD.lista, auditoria: [] }] };
      else if (p === "/agentes/conversa" && metodo === "GET") { const f = url.searchParams.get("fone"); j = MUD.conv[f] ? MUD.conv[f]() : { ok: true, humano: MUD.humano, pausado: false, estagio: "perguntou_cnpj", pendentes: 0, hist: [], nome: "Lead", notas: [], log: [], dados: {} }; }
      else if (p === "/agentes/conversa/passar-felipe" && metodo === "GET") j = { ok: true, estado: "passando" };
      else if (p === "/usuarios") j = { ok: true, itens: [{ usuario: "robert@x", nome: "Robert", papel: "robert", ativo: true }, { usuario: "mari", nome: "Mari", papel: "marketing", ativo: true }] };
      else if (p === "/instagram/fila") j = { ok: true, hoje: "2026-11-19", teto: 2, euPossoAprovar: papel === "robert", contagem: {}, itens: [{ id: "ig_a1", v: 1, titulo: "Post de teste", tipo: "carrossel", legenda: "Legenda", alt: "Alt", midias: [], miniatura: null, agendarPara: "2026-11-20", hora: null, status: "aguardando", hash: "abcdef123456", aprovacao: null, comentarios: [], historico: [], publicacao: null, links: [] }] };
      else if (p === "/instagram/metricas") j = { ok: true, metricas: null };
      return { ok: status < 400, status, json: async () => j, text: async () => JSON.stringify(j) }; };
  } });
  const w = dom.window, d = w.document; await CLK.avance(60);
  d.getElementById("usuario").value = papel + "@x"; d.getElementById("senha").value = "x"; d.getElementById("btnEntrar").click(); await CLK.avance(400);
  return { w, d, erros, chamadas, nav: () => [...d.querySelectorAll("#nav a")].map((a) => a.textContent.replace(/\d+$|↗$/, "").trim()), titulo: () => d.getElementById("titulo").firstChild.nodeValue, clicaNav: async (nome) => { const a = [...d.querySelectorAll("#nav a")].find((x) => x.textContent.startsWith(nome)); a.dispatchEvent(new w.Event("click", { bubbles: true, cancelable: true })); await tick(250); } };
}
const F = "5562999990000", F2 = "5562999990001", F3 = "5562999990002";
const CONV = "GET /agentes/conversa", PASSAR = "GET /agentes/conversa/passar-felipe";
const tempos = (k, a = -Infinity, b = Infinity) => TEMPOS.filter((x) => x[1] === k && x[0] > a && x[0] <= b).map((x) => x[0]);
const gaps = (v) => v.slice(1).map((x, i) => x - v[i]);
const mexe = async (B, tipo = "pointermove") => { B.d.dispatchEvent(new B.w.Event(tipo, { bubbles: true })); await CLK.flush(); };
const esconde = async (B, h) => { Object.defineProperty(B.d, "hidden", { configurable: true, get: () => h }); B.d.dispatchEvent(new B.w.Event("visibilitychange")); await CLK.flush(); };
const TODOS_IGUAIS = (v, x) => v.length > 0 && v.every((g) => g === x);
(async () => {
  // ===== 1. Conversa aberta: ativo 5 min, parado 30 min, escondido 30 min, volta ao ativo, envio =====
  { TEMPOS.length = 0; MUD.humano = true; const B = await boot("robert", "#atendimento-" + F); const { w, d } = B; await CLK.avance(300);
    ok(B.erros.length === 0, "1: nenhum erro de script no boot | " + B.erros.join(" ; ")); ok(!!d.getElementById("atChat"), "1: conversa aberta pelo link #atendimento");
    ok(w.__centralTeste.atGapConv() === 1500 && w.__centralTeste.atAtivo(), "1: logo ao abrir está no ritmo rápido");
    // 1a. ativo 5 min (mexe a cada 60 s)
    const t0 = CLK.now; for (let i = 0; i < 5; i++) { await mexe(B); await CLK.avance(60000); } const t1 = CLK.now;
    const a = tempos(CONV, t0, t1); ok(a.length >= 195 && a.length <= 205, "1a: ~200 leituras em 5 min ativo (1,5 s) | " + a.length);
    gaps(a).forEach((g, i) => ok(g === 1500, "1a: intervalo ativo #" + i + " = 1500 | " + g));
    // 1b. parado 30 min
    const tA = w.__centralTeste.AT.ultAtiv; await CLK.avance(1800000); const tB = CLK.now;
    const rap = tempos(CONV, t1, tA + 90000); gaps(rap).forEach((g, i) => ok(g === 1500, "1b: até 90 s parado segue 1500 #" + i + " | " + g));
    const m6 = tempos(CONV, tA + 92000, tA + 600000); ok(m6.length >= 80 && m6.length <= 90, "1b: de 90 s a 10 min ~85 leituras (6 s) | " + m6.length); ok(TODOS_IGUAIS(gaps(m6), 6000), "1b: todos os intervalos de 90 s a 10 min = 6000 | " + [...new Set(gaps(m6))]);
    const m20 = tempos(CONV, tA + 620000, tB); ok(m20.length >= 55 && m20.length <= 62, "1b: depois de 10 min ~60 leituras em 20 min (20 s) | " + m20.length); ok(TODOS_IGUAIS(gaps(m20), 20000), "1b: todos os intervalos depois de 10 min = 20000 | " + [...new Set(gaps(m20))]);
    const tot = tempos(CONV, t1, tB).length; ok(tot >= 160 && tot <= 180, "1b: 30 min parado = ~168 leituras (antes: 1200) | " + tot); ok(tot < 1200 / 5, "1b: queda de pelo menos 5x frente ao 1,5 s fixo | " + tot);
    ok(w.__centralTeste.atGapConv() === 20000 && !w.__centralTeste.atAtivo(), "1b: ritmo atual = 20 s");
    // 1c. aba escondida 30 min
    await esconde(B, true); const th = CLK.now; await CLK.avance(1800000); ok(TEMPOS.filter((x) => x[0] > th).length === 0, "1c: aba escondida 30 min = ZERO chamadas de qualquer tipo | " + TEMPOS.filter((x) => x[0] > th).map((x) => x[1]).slice(0, 5));
    await esconde(B, false); const tv = CLK.now; const v0 = tempos(CONV, tv - 1, tv); ok(v0.length === 1 && v0[0] === tv, "1c: ao voltar à aba a leitura é IMEDIATA (mesmo instante) | " + v0.length);
    await CLK.avance(60000); const v1 = tempos(CONV, tv, tv + 60000); ok(v1.length >= 2 && v1.length <= 3 && gaps(v1).every((g) => g >= 19800 && g <= 20500), "1c: voltou visível sem mexer: segue 20 s | " + v1.length + " " + gaps(v1));
    // 1d. volta ao ativo: primeira mexida lê NA HORA e passa a 1,5 s
    const tm = CLK.now; await mexe(B); const m0 = tempos(CONV, tm - 1, tm); ok(m0.length === 1 && m0[0] === tm, "1d: primeira mexida depois de parado lê na hora | " + m0.length);
    ok(w.__centralTeste.atGapConv() === 1500 && w.__centralTeste.atAtivo(), "1d: ritmo voltou a 1,5 s"); await mexe(B); await mexe(B, "keydown"); ok(tempos(CONV, tm - 1, tm).length === 1, "1d: mexidas seguidas NÃO disparam leituras extras");
    for (let i = 0; i < 15; i++) { await CLK.avance(1000); await mexe(B); } const r = tempos(CONV, tm, tm + 15000); ok(r.length >= 8 && r.length <= 10, "1d: 15 s depois da mexida = 8 a 10 leituras (1,5 s) | " + r.length); gaps(r).forEach((g, i) => ok(g >= 1300 && g <= 1800, "1d: intervalo rápido #" + i + " | " + g));
    // 1d2. cada tipo de gesto acorda
    for (const tipo of ["pointerdown", "keydown", "wheel", "touchstart", "focusin"]) { await esconde(B, false); await CLK.avance(120000); const ta = CLK.now; await mexe(B, tipo); ok(tempos(CONV, ta - 1, ta).length === 1 && w.__centralTeste.atAtivo(), "1d2: '" + tipo + "' acorda e lê na hora"); }
    // 1d3. rolagem automática da página NÃO conta como mexida
    await CLK.avance(120000); const ts0 = w.__centralTeste.AT.ultAtiv; d.getElementById("atChat") && d.getElementById("atChat").dispatchEvent(new w.Event("scroll")); await CLK.flush(); ok(w.__centralTeste.AT.ultAtiv === ts0 && !w.__centralTeste.atAtivo(), "1d3: evento 'scroll' (a página rola sozinha) não conta como atividade");
    // 1e. mensagem enviada volta ao rápido
    await CLK.avance(700000); ok(w.__centralTeste.atGapConv() === 20000, "1e: parado > 10 min = 20 s antes de enviar"); await CLK.avance(30000);
    const ta = d.querySelector("#atChat textarea"); const be = [...d.querySelectorAll("#atChat button")].find((b) => /^Enviar$/.test(b.textContent.trim())); ok(!!ta && !!be, "1e: campo e botão Enviar existem (conversa assumida)");
    if (ta && be) { ta.value = "Oi, tudo bem?"; const ts = CLK.now; be.click(); await CLK.avance(200); ok(B.chamadas.some((c) => c === "POST /agentes/conversa/enviar"), "1e: o envio saiu"); ok(w.__centralTeste.atGapConv() === 1500, "1e: depois de enviar o ritmo é 1,5 s (sem pointer/tecla)"); const te = CLK.now; await CLK.avance(10000); const e = tempos(CONV, te, te + 10000); ok(e.length >= 5 && e.length <= 7, "1e: 10 s depois do envio: 5 a 7 leituras | " + e.length); gaps(e).forEach((g, i) => ok(g >= 1300 && g <= 1800, "1e: intervalo pós-envio #" + i + " | " + g)); }
    ok(B.erros.length === 0, "1: nenhum erro de script ao longo de tudo | " + B.erros.slice(0, 2).join(" ; "));
  }
  // ===== 2. Repasse ao Felipe (passar-felipe) =====
  { TEMPOS.length = 0; MUD.humano = false; const B = await boot("robert", "#atendimento-" + F); const { w } = B; await CLK.avance(300); TEMPOS.length = 0;
    const T = w.__centralTeste; const e = { pedido: "p1", estado: "passando", fone: F }; T.PS[F] = e; const t0 = CLK.now; T.psSeguir(F);
    await CLK.avance(60000 - 300); const a = tempos(PASSAR, t0, t0 + 60000); ok(a.length >= 38 && a.length <= 42, "2a: ativo: ~40 leituras/min (1,5 s) | " + a.length); gaps(a).slice(1).forEach((g, i) => ok(g === 1500, "2a: intervalo ativo #" + i + " | " + g));
    await esconde(B, true); const th = CLK.now; await CLK.avance(180000); ok(tempos(PASSAR, th).length === 0, "2b: aba escondida: repasse não lê nada (3 min) | " + tempos(PASSAR, th).length);
    await esconde(B, false); const tv = CLK.now; ok(tempos(PASSAR, tv - 1, tv).length === 1, "2b: ao voltar a aba, lê na hora e retoma o acompanhamento");
    await CLK.avance(360000); const m = tempos(PASSAR, tv, tv + 360000); ok(TODOS_IGUAIS(gaps(m), 6000) && m.length >= 59, "2c: parado entre 90 s e 10 min: 6 s | " + [...new Set(gaps(m))] + " n=" + m.length);
    await CLK.avance(120000); const n = tempos(PASSAR, tv + 380000, tv + 480000); ok(n.length >= 4 && TODOS_IGUAIS(gaps(n), 20000), "2d: parado > 10 min: 20 s | " + [...new Set(gaps(n))] + " n=" + n.length);
    ok(e.estado === "passando", "2: repasse segue acompanhado, sem falhar antes de 12 min | " + e.estado); await mexe(B); ok(w.__centralTeste.atGapConv() === 1500, "2e: mexer volta o repasse ao ritmo rápido");
    const tq = CLK.now; await CLK.avance(4000); ok(tempos(PASSAR, tq - 1, tq + 4000).length >= 1, "2e: e a próxima leitura do repasse chega em poucos segundos");
    ok(B.erros.length === 0, "2: sem erro de script | " + B.erros.slice(0, 2).join(" ; "));
  }
  // ===== 3. Painel ao vivo (mural) =====
  { TEMPOS.length = 0; MUD.humano = false; MUD.conv = {}; const B = await boot("robert", ""); const { w } = B; await CLK.avance(100000); const velho = CLK.now - 3600000;
    MUD.lista = [F, F2, F3].map((f, i) => ({ fone: f, nome: "Lead " + i, ts: velho, estagio: "perguntou_cnpj", humano: false, pausado: false, pendentes: 0 })); w.__centralTeste.ir("atend"); await CLK.avance(3000); await CLK.avance(20000);
    w.__centralTeste.atWallLigar(true); await CLK.avance(500); TEMPOS.length = 0; const t0 = CLK.now; await CLK.avance(120000);
    const ciclos = [...new Set(tempos(CONV, t0, t0 + 120000))]; ok(ciclos.length >= 9 && ciclos.length <= 11, "3a: painel calmo (sem mensagem nova): ~10 ciclos em 2 min (12 s) | " + ciclos.length); ok(TODOS_IGUAIS(gaps(ciclos), 12000), "3a: intervalo calmo = 12000 | " + [...new Set(gaps(ciclos))]);
    ok(tempos(CONV, t0, t0 + 120000).length === ciclos.length * 3, "3a: cada ciclo lê as 3 conversas (e nada além) | " + tempos(CONV, t0, t0 + 120000).length);
    // chega mensagem nova do lead: aparece em até 12 s
    const tm = CLK.now; MUD.conv[F2] = () => ({ ok: true, humano: false, pausado: false, estagio: "perguntou_cnpj", pendentes: 0, hist: [{ de: "lead", texto: "Quero comprar", ts: tm, tipo: "texto" }], nome: "Lead 1", notas: [], log: [], dados: {} });
    await CLK.avance(12100); const wd = w.__centralTeste.AT.wallData[F2]; ok(!!wd && wd.v.hist.length === 1 && wd.v.hist[0].texto === "Quero comprar", "3b: mensagem nova do lead aparece no painel em até 12 s");
    ok(/Quero comprar/.test(w.document.getElementById("atWall") ? w.document.getElementById("atWall").textContent : ""), "3b: e está desenhada na tela do painel");
    const tq = CLK.now; await CLK.avance(60000); const q = [...new Set(tempos(CONV, tq, tq + 60000))]; ok(q.length >= 14 && q.length <= 16, "3c: com mensagem nos últimos 2 min o painel lê a cada 4 s | " + q.length); ok(TODOS_IGUAIS(gaps(q), 4000), "3c: intervalo ativo do painel = 4000 | " + [...new Set(gaps(q))]);
    await CLK.avance(120000); const tc = CLK.now; await CLK.avance(60000); const c2 = [...new Set(tempos(CONV, tc, tc + 60000))]; ok(TODOS_IGUAIS(gaps(c2), 12000), "3d: 2 min sem mensagem nova: volta a 12 s | " + [...new Set(gaps(c2))]);
    await esconde(B, true); const th = CLK.now; await CLK.avance(1800000); ok(TEMPOS.filter((x) => x[0] > th).length === 0, "3e: painel com aba escondida 30 min = zero chamadas | " + TEMPOS.filter((x) => x[0] > th).length);
    await esconde(B, false); await CLK.flush(); ok(tempos(CONV, CLK.now - 1, CLK.now).length === 3, "3e: ao voltar a aba o painel lê as 3 conversas na hora");
    ok(B.erros.length === 0, "3: sem erro de script | " + B.erros.slice(0, 2).join(" ; "));
  }
  console.log("poll_ocioso_16dez: " + n + " verificações, " + falhas.length + " falhas"); falhas.forEach((f) => console.log(" X " + f)); process.exit(falhas.length ? 1 : 0);
})();
