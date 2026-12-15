// 15/12/2026 (Robert #6164): semáforo do Início tem que se atualizar quando a saúde chega depois do desenho.
// Central 19/11: BOOT da página inteira em jsdom (script real, sem Chromium): login, menu por papel, Início, Instagram, Usuários, apelido #atalhos. Pega erro de ligação entre blocos que os testes por bloco não pegam.
// Rodar: node central/tests/boot_jsdom.cjs [caminho-do-jsdom]
const fs = require("fs"), path = require("path");
const { JSDOM, VirtualConsole } = require(process.argv[2] || "/tmp/jsd/node_modules/jsdom");
const html = fs.readFileSync(process.env.CENTRAL_HTML || path.join(__dirname, "..", "index.html"), "utf8");
const CARDS = fs.readFileSync(path.join(__dirname, "..", "cards.json"), "utf8"); const SEMENTE = fs.readFileSync(path.join(__dirname, "..", "instagram_semente.json"), "utf8"); const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "fixture.json"), "utf8"));
let n = 0; const falhas = []; const ok = (c, m) => { n++; if (!c) falhas.push(m); };
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const MATRIZ = { robert: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "instagram", "eco", "usuarios", "conta"], admin: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "instagram", "eco", "conta"], sdr: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "eco", "conta"], marketing: ["inicio", "hist", "conta"] };
const AREAS = ["vendas", "atendimento", "marketing", "dados", "sistemas", "documentos"];
async function boot(papel, hash = "", saudeOpc = {}) {
  const erros = []; const vc = new VirtualConsole(); vc.on("jsdomError", (e) => { const t = String(e.detail || e.message); if (/Could not parse CSS|parse CSS stylesheet/i.test(t + String(e.message))) return; erros.push("jsdomError: " + t.slice(0, 300)); }); vc.on("error", (m) => erros.push("console.error: " + m));
  const chamadas = [];
  const dom = new JSDOM(html, { url: "https://projetojlbv.com.br/central/" + hash, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.__CENTRAL_TESTE = true; w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })); w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
    w.fetch = async (u, o = {}) => { const url = new URL(u, "https://projetojlbv.com.br/central/"); const p = url.pathname.replace(/^.*\/central/, ""); const metodo = (o.method || "GET").toUpperCase(); chamadas.push(metodo + " " + p); let status = 200, j = { ok: true };
      if (/cards\.json$/.test(url.pathname)) return { ok: true, status: 200, json: async () => JSON.parse(CARDS) }; if (/instagram_semente/.test(url.pathname)) return { ok: true, status: 200, json: async () => JSON.parse(SEMENTE) };
      if (/bia-saude/.test(url.pathname)) { saudeOpc.n = (saudeOpc.n || 0) + 1; if (saudeOpc.falhaAte && saudeOpc.n <= saudeOpc.falhaAte) throw new Error("rede"); if (saudeOpc.atraso) await new Promise((r) => setTimeout(r, saudeOpc.atraso)); j = saudeOpc.corpo ? saudeOpc.corpo() : { geral: "ok", ts: Date.now(), itens: { n8n: { nivel: "ok" }, webhooks: { nivel: "ok" }, varreduraSdr: { nivel: "ok" }, garantiaTarefa: { nivel: "ok" }, atividadesSdr: { nivel: "ok" } } }; }
      else if (p === "/acesso/estado") j = { ok: true, precisaPrimeiroAcesso: false };
      else if (p === "/acesso/entrar") j = { ok: true, token: "t-" + papel, usuario: papel + "@x", nome: papel, papel, trocarSenha: false, expiraEm: Date.now() + 36e5 };
      else if (p === "/eu") j = { ok: true, usuario: papel + "@x", nome: papel, papel, trocarSenha: false };
      else if (p === "/papeis") { const abas = MATRIZ[papel]; j = { ok: true, v: 0, abas: Object.keys({}).length ? [] : MATRIZ.robert.map((id) => ({ id, nome: id })), areas: AREAS.map((id) => ({ id, nome: id })), papeis: [{ id: "robert", nome: "Robert", abas: MATRIZ.robert, areas: AREAS, embutido: true }, { id: "admin", nome: "Administrador", abas: MATRIZ.admin, areas: AREAS, embutido: true }, { id: "sdr", nome: "SDR", abas: MATRIZ.sdr, areas: AREAS, embutido: true }, { id: "marketing", nome: "Marketing", abas: MATRIZ.marketing, areas: ["marketing", "documentos"], embutido: false }], minhasAbas: abas, minhasAreas: papel === "marketing" ? ["marketing", "documentos"] : AREAS, meuPapelNome: papel === "marketing" ? "Marketing" : papel }; }
      else if (p === "/hub/config") j = { ok: true, v: 0, cards: {} };
      else if (p === "/estado") { if (papel === "marketing") { status = 403; j = { ok: false, erro: "sem_acesso_a_aba" }; } else j = { ...fx.est, agora: Date.now() }; }
      else if (p === "/historico") j = fx.h; else if (p === "/filas") j = { ok: true, itens: [] }; else if (p === "/calendario") j = { ok: true, hoje: "2026-11-19", dias: [] };
      else if (p === "/agentes") j = { ok: true, agentes: [{ id: "sdr_inbound", nome: "Ana", saude: { ok: true, killSwitch: false }, config: {}, editaveis: [], conversas: [], auditoria: [] }] };
      else if (p === "/usuarios") j = { ok: true, itens: [{ usuario: "robert@x", nome: "Robert", papel: "robert", ativo: true }, { usuario: "mari", nome: "Mari", papel: "marketing", ativo: true }] };
      else if (p === "/instagram/fila") j = { ok: true, hoje: "2026-11-19", teto: 2, euPossoAprovar: papel === "robert", contagem: {}, itens: [{ id: "ig_a1", v: 1, titulo: "Post de teste", tipo: "carrossel", legenda: "Legenda", alt: "Alt", midias: [], miniatura: null, agendarPara: "2026-11-20", hora: null, status: "aguardando", hash: "abcdef123456", aprovacao: null, comentarios: [], historico: [], publicacao: null, links: [] }] };
      else if (p === "/instagram/metricas") j = { ok: true, metricas: null };
      return { ok: status < 400, status, json: async () => j, text: async () => JSON.stringify(j) }; };
  } });
  const w = dom.window, d = w.document; await tick(60);
  d.getElementById("usuario").value = papel + "@x"; d.getElementById("senha").value = "x"; d.getElementById("btnEntrar").click(); await tick(400);
  return { w, d, erros, chamadas, nav: () => [...d.querySelectorAll("#nav a")].map((a) => a.textContent.replace(/\d+$|↗$/, "").trim()), titulo: () => d.getElementById("titulo").firstChild.nodeValue, clicaNav: async (nome) => { const a = [...d.querySelectorAll("#nav a")].find((x) => x.textContent.startsWith(nome)); a.dispatchEvent(new w.Event("click", { bubbles: true, cancelable: true })); await tick(250); } };
}
const led = (B, id) => { const e = B.d.querySelector("#hubSem .hsm[data-sistema='" + id + "'] .hled"); return e ? e.className.replace("hled", "").trim() : "nenhum"; };
const tickJ = (B, ms) => new Promise((r) => B.w.setTimeout(r, ms));
(async () => {
  // 1. saúde chega DEPOIS do Início desenhado (caso do print 15/12): o semáforo tem que ficar verde sem recarregar a página
  { const B = await boot("robert", "#inicio", { atraso: 300 }); ok(B.titulo() === "Início e atalhos", "abriu no Início | " + B.titulo());
    await tick(900);
    ok(led(B, "bia") === "ok", "bia verde depois que a saúde chegou | " + led(B, "bia"));
    ok(led(B, "hoje") === "ok" && led(B, "n8n") === "ok", "hoje e n8n verdes | " + led(B, "hoje") + " " + led(B, "n8n"));
    ok(B.d.querySelectorAll("#hubSem").length === 1, "um semáforo só (trocado, não duplicado)");
    ok(B.erros.length === 0, "sem erro de script | " + B.erros.slice(0, 2).join(";")); }
  // 2. primeira leitura falha, a seguinte (45 s) dá certo: o semáforo se acerta sozinho
  { const op = { falhaAte: 1 }; const B = await boot("robert", "#inicio", op); await tick(500);
    ok(["off", "nenhum"].includes(led(B, "bia")), "sem saúde: cinza (nunca verde por falta de dado) | " + led(B, "bia"));
    B.d.getElementById("btnAtualizar").click(); await tick(300); ok(led(B, "bia") === "ok", "leitura seguinte deu certo: bia verde | " + led(B, "bia")); }
  // 3. saúde muda de ok para falha numa recarga: o semáforo acompanha
  { let est = "ok"; const B = await boot("robert", "#inicio", { corpo: () => ({ geral: est, ts: Date.now(), itens: { n8n: { nivel: est } } }) }); await tick(500);
    ok(led(B, "bia") === "ok", "começa verde"); est = "falha"; B.d.getElementById("btnAtualizar").click(); await tick(300); ok(led(B, "bia") === "bad" && led(B, "n8n") === "bad", "virou falha sem recarregar a página | " + led(B, "bia") + " " + led(B, "n8n"));
    const busca = B.d.querySelector("#hubBusca, .hub input"); if (busca) { busca.value = "dash"; busca.dispatchEvent(new B.w.Event("input")); } B.d.getElementById("btnAtualizar").click(); await tick(300);
    ok(!busca || busca.value === "dash", "a busca digitada não some com a atualização"); }
  // 4. outras abas não são afetadas
  { const B = await boot("robert", "#instagram"); await tick(400); ok(B.titulo() === "Instagram" && !B.d.getElementById("hubSem"), "Instagram não ganha semáforo"); ok(B.erros.length === 0, "Instagram sem erro"); }
  console.log(`semaforo_15dez: ${n} verificações; falhas: ${falhas.length}`); falhas.forEach((f) => console.log(" - " + f)); process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.log("ERRO NO TESTE:", e.stack); process.exit(2); });
