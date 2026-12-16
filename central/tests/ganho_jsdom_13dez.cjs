// Central 13/12/2026 (Robert #5781/#5786/#5794): "Marcar como ganho" = a qualificação da Ana feita à mão. jsdom + o código REAL de central/index.html (bloco var PS={} .. axOcultar: faixa, psPedir, psGanhoTexto, axGanho, axPassar). API simulada; sem Chromium.
// Rodar: node central/tests/ganho_jsdom_13dez.cjs [caminho-do-jsdom]   (padrão: /private/tmp/jsd/node_modules/jsdom)
const fs = require("fs"), path = require("path"), vm = require("vm");
const { JSDOM } = require(process.argv[2] || "/private/tmp/jsd/node_modules/jsdom");
const html = fs.readFileSync(process.env.CENTRAL_HTML || path.join(__dirname, "..", "index.html"), "utf8");
let n = 0; const falhas = []; const ok = (c, m) => { n++; if (!c) falhas.push(m); };
const bloco = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i + 1); if (i < 0 || j < i) throw new Error("bloco não achado " + a); return html.slice(i, j); };
const fn = (nome) => { const m = html.match(new RegExp("^(async )?function " + nome + "\\(.*$", "m")); if (!m) throw new Error("função não achada: " + nome); return m[0]; };
const tick = (ms = 8) => new Promise((r) => setTimeout(r, ms));
const F = "5562999990000";
async function mundo(o = {}) {
  const dom = new JSDOM("<!doctype html><body><div id='modal' class='overlay hide'></div></body>", { url: "https://projetojlbv.com.br/central/", pretendToBeVisual: true }); const win = dom.window, document = win.document;   /* 16/12: aba escondida não lê mais o repasse; o jsdom padrão é escondido */
  const m = { calls: [], toasts: [], apos: [], resp: o.resp || (() => null) };
  const sb = { document, window: win, console, Date, Math, JSON, Object, Array, String, Number, Promise, encodeURIComponent, setTimeout, clearTimeout, location: { hash: "" },
    AT: { fone: F, conv: { v: o.v || { nome: "Matheus", notas: [], log: [] } } }, $: (id) => document.getElementById(id), toast: (t) => m.toasts.push(t), sdrNome: () => "Felipe",
    atAposAcao: (a) => { m.apos.push(a); }, atAtualizarLista: () => {},
    api: async (metodo, caminho, corpo) => { m.calls.push({ metodo, caminho, corpo }); const r = m.resp(metodo, caminho, corpo, m); return r || { status: 202, j: { ok: true, aceito: true, pedido: (corpo && corpo.pedido) || "p1", estado: "passando" } }; } };
  win.__PS_INTERVALO_TESTE = 5; vm.createContext(sb); const D = (src) => vm.runInContext(src, sb);
  D(`function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}`); D(`var window=this.window;`);
  D(fn("acaoMsgErro")); D(`var TZ_BR="America/Sao_Paulo";`); D(fn("fmtData")); D(fn("axModal")); D(fn("axErro")); D(fn("axAcoes")); D(`function fecharModal(){$('modal').classList.add('hide');$('modal').textContent='';}`);
  D(bloco("var PS={};", "function axOcultar(")); m.D = D; m.doc = document; m.win = win; return m; }
const modal = (m) => m.doc.getElementById("modal"); const aberto = (m) => !modal(m).classList.contains("hide");
const clique = (e) => e.dispatchEvent(new e.ownerDocument.defaultView.Event("click", { bubbles: true }));
const bt = (m, txt) => [...modal(m).querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(txt));
const faixa = (m) => m.doc.getElementById("psBarra"); const linha = (m) => faixa(m) && faixa(m).querySelector(".psLinha");
const OK_EST = (conf, avisoFelipe = "enviado") => (metodo, caminho, corpo) => metodo === "GET" && /passar-felipe\?fone=/.test(caminho) ? { status: 200, j: { ok: true, estado: "ok", sdrDealId: 5151, qualificar: true, confirmado: conf, ...(avisoFelipe ? { avisoFelipe } : {}) } } : null;
(async () => {
  // 1) modal
  { const m = await mundo(); m.D("axGanho()"); await tick();
    ok(aberto(m) && /Marcar como ganho/.test(modal(m).querySelector("h3,h2,.mt,b") ? modal(m).textContent : ""), "1 abre a janela 'Marcar como ganho'");
    const tx = modal(m).textContent; ok(/como se a Ana tivesse qualificado/.test(tx) && /GANHO no Agendor/.test(tx) && /como qualificado \(etapa "Ana qualificou"\)/.test(tx), "1 explica: ganho da Ana + Felipe como qualificado");
    ok(/marcado à mão por você/.test(tx) && /Nada é enviado ao lead/.test(tx) && /aviso de lead qualificado/.test(tx), "1 diz que fica registrado quem marcou, que nada vai ao lead e que o Felipe é avisado");
    ok(!!m.doc.getElementById("gnObs") && m.doc.getElementById("gnObs").maxLength === 600, "1 campo de observação opcional (máx 600)");
    ok(!/\brep\b/i.test(tx) && !/—/.test(tx), "1 sem 'rep' e sem travessão"); }
  // 2) envio: corpo com qualificar:true, pedido e observação; faixa de ganho
  { const m = await mundo({ resp: OK_EST({ ganhoManual: true, etapa: "Ana qualificou", dono: "Felipe", anaGanho: true, moveu: false }) }); m.D("axGanho()"); await tick(); m.doc.getElementById("gnObs").value = "  fechou por telefone "; clique(bt(m, "Marcar como ganho")); await tick(20);
    const post = m.calls.find((c) => c.metodo === "POST"); ok(post && post.caminho === "/agentes/conversa/passar-felipe" && post.corpo.qualificar === true && post.corpo.observacao === "fechou por telefone" && /^p[a-z0-9]+$/.test(post.corpo.pedido) && post.corpo.fone === F, "2 POST na rota do repasse com qualificar:true, pedido e observação: " + JSON.stringify(post && post.corpo));
    ok(!m.calls.some((c) => /conversa\/fechar/.test(c.caminho)), "2 NÃO usa a rota antiga de fechar");
    ok(!aberto(m), "2 a janela fecha quando o servidor aceita");
    await tick(60); const l = linha(m); ok(l && l.getAttribute("data-estado") === "ok" && /^Ganho conferido no Agendor/.test(l.textContent), "2 faixa: 'Ganho conferido no Agendor': " + (l && l.textContent));
    ok(l && /Negócio da Ana: ganho; lead com o Felipe na etapa Ana qualificou \(dono Felipe\), negócio 5151\. Ficou registrado que foi marcado à mão por você\. O Felipe foi avisado\./.test(l.textContent), "2 faixa com o que a Bia leu de volta: " + (l && l.textContent));
    ok(m.toasts.some((t) => /Negócio da Ana: ganho/.test(t)), "2 aviso na tela"); ok(m.apos.includes("assumir"), "2 a conversa aparece assumida"); }
  // 3) textos do que NÃO deu certo no Agendor (nunca finge)
  for (const [nome, conf, re] of [["Ana já fechada", { ganhoManual: true, etapa: "Ana qualificou", anaJaFechada: true, anaGanho: false }, /O negócio da Ana já estava fechado no Agendor e não foi alterado/],
    ["Felipe em outro funil", { ganhoManual: true, anaGanho: true, aviso: "negocio_do_felipe_em_outro_funil" }, /Negócio da Ana: ganho; o negócio do Felipe está em outro funil e não foi movido/],
    ["Felipe fechado", { ganhoManual: true, anaGanho: true, aviso: "negocio_do_felipe_fechado" }, /o negócio do Felipe já estava fechado e não foi alterado/],
    ["Felipe adiante", { ganhoManual: true, anaGanho: true, aviso: "negocio_do_felipe_adiante" }, /o negócio do Felipe já estava numa etapa à frente e não foi puxado de volta/],
    ["Felipe já ganho", { ganhoManual: true, anaGanho: true, aviso: "negocio_do_felipe_ja_ganho" }, /o negócio do Felipe já estava ganho e não foi alterado/]]) {
    const m = await mundo({ resp: OK_EST(conf) }); m.D("axGanho()"); await tick(); clique(bt(m, "Marcar como ganho")); await tick(80); const l = linha(m); ok(l && re.test(l.textContent), "3 " + nome + ": " + (l && l.textContent)); }
  // 3b) resultado do aviso ao Felipe: a faixa nunca diz "avisado" sem ter avisado
  for (const [av, re, nao] of [["enviado", /O Felipe foi avisado\./, null], ["fila", /O aviso ao Felipe não saiu agora e vai ser reenviado sozinho\./, /foi avisado/], ["falhou", /ATENÇÃO: o aviso ao Felipe NÃO saiu; avise-o\./, /foi avisado/], ["guardado", /ficou guardado/, /foi avisado/], ["desligado", /está desligado na configuração: o Felipe NÃO foi avisado/, null], ["ja_avisado", /O Felipe já tinha sido avisado deste lead\./, null], [null, null, /avis/]]) {
    const m = await mundo({ resp: OK_EST({ ganhoManual: true, etapa: "Ana qualificou", anaGanho: true }, av) }); m.D("axGanho()"); await tick(); clique(bt(m, "Marcar como ganho")); await tick(80); const l = linha(m); const tx = l ? l.textContent : "";
    ok((!re || re.test(tx)) && (!nao || !nao.test(tx)), "3b aviso " + av + ": " + tx); }
  // 4) falha: texto do ganho e 'Tentar de novo' volta ao ganho (não ao Passar ao Felipe)
  { const m = await mundo({ resp: (me, c) => me === "GET" ? { status: 200, j: { ok: true, estado: "falhou", retentavel: true, mensagem: "O ganho não foi confirmado no Agendor (a conversa ficou com você). Nada foi enviado ao lead. Toque de novo em Marcar como ganho: repetir é seguro." } } : null });
    m.D("axGanho()"); await tick(); clique(bt(m, "Marcar como ganho")); await tick(80); const l = linha(m);
    ok(l && /^Falhou: o ganho não terminou/.test(l.textContent) && /O ganho não foi confirmado/.test(l.textContent), "4 faixa de falha do ganho: " + (l && l.textContent));
    clique(l.querySelector(".psTentar")); await tick(); ok(aberto(m) && /Marcar como ganho/.test(modal(m).textContent) && !!m.doc.getElementById("gnObs") && !m.doc.getElementById("psObs"), "4 'Tentar de novo' reabre o GANHO, não o Passar ao Felipe"); }
  // 4b) recusa como DECISÃO (Ana perdida): mensagem do servidor, sem "Tentar de novo"
  { const m = await mundo({ resp: (me) => me === "GET" ? { status: 200, j: { ok: true, estado: "falhou", retentavel: false, decisao: true, motivo: "negocio_da_ana_perdido", mensagem: "O negócio da Ana está PERDIDO no Agendor; nada foi feito. Reabra o negócio no Agendor e marque o ganho de novo." } } : null });
    m.D("axGanho()"); await tick(); clique(bt(m, "Marcar como ganho")); await tick(80); const l = linha(m); ok(l && /Reabra o negócio no Agendor/.test(l.textContent) && !l.querySelector(".psTentar"), "4b decisão: orientação na faixa e SEM 'Tentar de novo': " + (l && l.textContent)); }
  // 5) 409 (repasse comum em andamento): mostra a mensagem e não fecha
  { const m = await mundo({ resp: (me) => me === "POST" ? { status: 409, j: { ok: false, erro: "outro_pedido_em_andamento", mensagem: "Já tem um 'Passar ao Felipe' desta conversa em andamento (veja a faixa no canto). Espere terminar e marque o ganho depois." } } : null });
    m.D("axGanho()"); await tick(); clique(bt(m, "Marcar como ganho")); await tick(20); ok(aberto(m) && /Espere terminar e marque o ganho depois/.test(modal(m).querySelector(".erro").textContent) && !/Toque em Marcar/.test(modal(m).querySelector(".erro").textContent), "5 409: mensagem do servidor, sem mandar repetir"); }
  // 6) sem conexão: diz que pode ter chegado
  { const m = await mundo({ resp: () => ({ status: 0, j: {} }) }); m.D("axGanho()"); await tick(); clique(bt(m, "Marcar como ganho")); await tick(1200);
    ok(aberto(m) && /Sem conexão/.test(modal(m).querySelector(".erro").textContent) && /repetir é seguro/.test(modal(m).querySelector(".erro").textContent), "6 sem rede: aviso honesto e repetir é seguro"); ok(m.calls.filter((c) => c.metodo === "POST").length === 2 && new Set(m.calls.filter((c) => c.metodo === "POST").map((c) => c.corpo.pedido)).size === 1, "6 repetiu 1 vez com o MESMO pedido"); }
  // 7) já marcado antes: aviso
  { const m = await mundo({ v: { nome: "Matheus", notas: [{ texto: "Ganho marcado manualmente pela Central por Robert: a conversa foi qualificada e passada ao Felipe (etapa 'Ana qualificou').", quem: "Robert", ts: Date.parse("2026-12-13T16:30:00Z") }], log: [] } }); m.D("axGanho()"); await tick();
    ok(/O ganho desta conversa já foi marcado em .* por Robert\. Marcar de novo só confere/.test(modal(m).textContent), "7 avisa que o ganho já foi marcado e por quem"); }
  // 8) repasse comum continua igual
  { const m = await mundo({ resp: (me, c) => me === "GET" ? { status: 200, j: { ok: true, estado: "ok", sdrDealId: 4242, confirmado: { etapa: "Repasse da Ana", dono: "Felipe" } } } : null }); m.D("axPassar()"); await tick(); clique(bt(m, "Passar ao Felipe")); await tick(80);
    const post = m.calls.find((c) => c.metodo === "POST"); ok(post && post.corpo.qualificar === undefined, "8 Passar ao Felipe NÃO manda qualificar"); const l = linha(m); ok(l && /^Conferido no Agendor/.test(l.textContent) && /Etapa Repasse da Ana, dono Felipe, negócio 4242/.test(l.textContent), "8 faixa do repasse comum igual: " + (l && l.textContent)); }
  // 9) ganho em andamento + abrir o ganho de novo: avisa e usa o MESMO pedido
  { const m = await mundo({ resp: (me) => me === "GET" ? { status: 200, j: { ok: true, estado: "passando" } } : null }); m.D("axGanho()"); await tick(); clique(bt(m, "Marcar como ganho")); await tick(20); const p1 = m.calls.find((c) => c.metodo === "POST").corpo.pedido;
    m.D("axGanho()"); await tick(); ok(/Já tem um ganho desta conversa em andamento/.test(modal(m).textContent), "9 avisa ganho em andamento"); clique(bt(m, "Marcar como ganho")); await tick(20); const ps = m.calls.filter((c) => c.metodo === "POST"); ok(ps.length === 2 && ps[1].corpo.pedido === p1, "9 segundo clique usa o MESMO pedido");
    m.D("axPassar()"); await tick(); clique(bt(m, "Passar ao Felipe")); await tick(20); const ps2 = m.calls.filter((c) => c.metodo === "POST"); ok(ps2.length === 3 && ps2[2].corpo.pedido !== p1 && ps2[2].corpo.qualificar === undefined, "9 Passar ao Felipe durante o ganho NÃO reaproveita o pedido do ganho"); }
  console.log(`ganho_jsdom_13dez: ${n} verificações, ${falhas.length} falhas`); for (const x of falhas) console.log(" FALHOU: " + x); process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.log("ERRO", e && e.stack || e); process.exit(1); });
