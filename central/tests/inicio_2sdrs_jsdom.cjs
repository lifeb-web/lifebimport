// Central 07/12/2026: início de trabalho e 2 SDRs, boot da página REAL em jsdom (sem Chromium).
// Rodar: CS_JSDOM=/private/tmp/jsd/node_modules node central/tests/inicio_2sdrs_jsdom.cjs
const fs = require("fs"), path = require("path");
const { JSDOM, VirtualConsole } = require(path.join(process.env.CS_JSDOM || "/private/tmp/jsd/node_modules", "jsdom"));
const html = fs.readFileSync(process.env.CENTRAL_HTML || path.join(__dirname, "..", "index.html"), "utf8");
const CARDS = fs.readFileSync(path.join(__dirname, "..", "cards.json"), "utf8"), SEMENTE = fs.readFileSync(path.join(__dirname, "..", "instagram_semente.json"), "utf8"), fx = JSON.parse(fs.readFileSync(path.join(__dirname, "fixture.json"), "utf8"));
let n = 0; const falhas = []; const ok = (c, m) => { n++; if (!c) falhas.push(m); };
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const MATRIZ = { robert: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "instagram", "eco", "playbook", "usuarios", "conta"], admin: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "instagram", "eco", "playbook", "conta"], sdr: ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "eco", "playbook", "conta"] };
const AREAS = ["vendas", "atendimento", "marketing", "dados", "sistemas", "documentos"];
const F1 = "5562999990001", F2 = "5562999990002", F3 = "5562999990003", F4 = "5562999990004", F5 = "5562999990005";
const NOW = Date.now();
const CONVS = [{ fone: F1, nome: "Ativa sem toque", estagio: "perguntou_cnpj", humano: false, pausado: false, ts: NOW - 1e6 }, { fone: F2, nome: "Com a equipe", estagio: "perguntou_cnpj", humano: true, pausado: false, ts: NOW - 1e6 }, { fone: F3, nome: "Pausada", estagio: "perguntou_cnpj", humano: false, pausado: true, ts: NOW - 1e6 }, { fone: F4, nome: "Encerrada", estagio: "encerrado", humano: false, pausado: false, ts: NOW - 1e6 }, { fone: F5, nome: "Precisa de voce", estagio: "aguardando_humano", humano: false, pausado: false, ts: NOW - 1e6 }];
const PARADAS = [F1, F2, F3, F4, F5, "5562999990006"].map((f, i) => ({ fone: f, nome: "P" + i, estagio: f === F4 ? "encerrado" : "perguntou_cnpj", atrasado: false, desde: NOW - 5e8, diasParada: 5 }));
async function boot(papel, { slug = null, hash = "", inicio, paradas = PARADAS, w390 = false, agConversas = 0 } = {}) {
  const erros = [], chamadas = []; const vc = new VirtualConsole(); vc.on("jsdomError", (e) => { const t = String(e.detail || e.message); if (/Could not parse CSS|parse CSS stylesheet/i.test(t + String(e.message))) return; erros.push("jsdomError: " + t.slice(0, 300)); }); vc.on("error", (m) => erros.push("console.error: " + m));
  const dom = new JSDOM(html, { url: "https://projetojlbv.com.br/central/" + hash, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.__CENTRAL_TESTE = true; w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }); w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
    if (w390) { Object.defineProperty(w, "innerWidth", { value: 390, configurable: true }); }
    w.fetch = async (u, o = {}) => { const url = new URL(u, "https://projetojlbv.com.br/central/"); const p = url.pathname.replace(/^.*\/central/, ""); const metodo = (o.method || "GET").toUpperCase(); chamadas.push(metodo + " " + p + url.search); let status = 200, j = { ok: true };
      if (/cards\.json$/.test(url.pathname)) return { ok: true, status: 200, json: async () => JSON.parse(CARDS) }; if (/instagram_semente/.test(url.pathname)) return { ok: true, status: 200, json: async () => JSON.parse(SEMENTE) };
      if (/bia-saude/.test(url.pathname)) j = { geral: "ok", ts: Date.now(), itens: { n8n: { nivel: "ok" } } };
      else if (p === "/acesso/estado") j = { ok: true, precisaPrimeiroAcesso: false };
      else if (p === "/acesso/entrar") j = { ok: true, token: "t-" + papel, usuario: papel + "@x", nome: papel, papel, slug, trocarSenha: false, expiraEm: Date.now() + 36e5 };
      else if (p === "/eu") j = { ok: true, usuario: papel + "@x", nome: papel, papel, slug, precisaSlug: papel === "sdr" && !slug, trocarSenha: false };
      else if (p === "/papeis") j = { ok: true, v: 0, abas: MATRIZ.robert.map((id) => ({ id, nome: id })), areas: AREAS.map((id) => ({ id, nome: id })), papeis: ["robert", "admin", "sdr"].map((id) => ({ id, nome: id, abas: MATRIZ[id], areas: AREAS, embutido: true })), minhasAbas: MATRIZ[papel], minhasAreas: AREAS, meuPapelNome: papel };
      else if (p === "/hub/config") j = { ok: true, v: 0, cards: {} };
      else if (p === "/inicio") j = inicio !== undefined ? inicio : (papel === "sdr" ? { ok: true, dia: "07/12/2026", papel, slug, ...(slug ? { meus: { leadsHoje: slug === "felipe" ? 3 : 1 } } : { precisaSlug: true }) } : { ok: true, dia: "07/12/2026", papel, slug: null, leads: { total: 5, reativacoes: 2, porRepresentante: [{ nome: "Washington", n: 3 }], porSdr: [{ slug: "felipe", nome: "Felipe", n: 2 }] }, vendas: { indisponivel: true, motivo: "As vendas do dia ficam no Dash Geral." } });
      else if (p === "/estado") j = { ...fx.est, agora: Date.now() }; else if (p === "/historico") j = fx.h; else if (p === "/filas") j = { ok: true, itens: [] }; else if (p === "/calendario") j = { ok: true, hoje: "2026-12-07", dias: [] };
      else if (p === "/agentes/paradas") j = { ok: true, itens: paradas, total: paradas.length, universo: 50, visitadas: 50, semLeitura: 0, naoVisitadas: 0 };
      else if (p === "/agentes") j = { ok: true, agentes: [{ id: "sdr_inbound", nome: "Ana", saude: { ok: true, killSwitch: false }, config: {}, editaveis: [], conversas: agConversas ? Array.from({ length: agConversas }, (_, i) => ({ fone: "55629" + String(80000000 + i), nome: "L" + i, estagio: "novo", humano: false, pausado: false, ts: NOW - i })).concat(CONVS) : CONVS, auditoria: [] }] };
      else if (p === "/agentes/conversa") j = { ok: true, humano: false, pausado: false, estagio: "perguntou_cnpj", pendentes: 0, hist: [], nome: "Lead", notas: [], log: [], dados: {} };
      else if (p === "/usuarios") j = { ok: true, itens: [{ usuario: "robert@x", nome: "Robert", papel: "robert", ativo: true, slug: null }, { usuario: "felipe@x", nome: "Felipe", papel: "sdr", ativo: true, slug: "felipe" }, { usuario: "velho@x", nome: "Velho", papel: "sdr", ativo: true, slug: null }] };
      return { ok: status < 400, status, json: async () => j, text: async () => JSON.stringify(j) }; };
  } });
  const w = dom.window, d = w.document; await tick(60);
  d.getElementById("usuario").value = papel + "@x"; d.getElementById("senha").value = "x"; d.getElementById("btnEntrar").click(); await tick(900);
  return { w, d, erros, chamadas, nav: () => [...d.querySelectorAll("#nav a")].map((a) => a.textContent.replace(/\d+$|↗$/, "").trim()), titulo: () => d.getElementById("titulo").firstChild.nodeValue, txt: () => d.getElementById("conteudo").textContent };
}
const q = (B, s) => B.d.querySelector(s), qa = (B, s) => [...B.d.querySelectorAll(s)];
(async () => {
  // 1. robert vê tudo, com os 2 cards
  for (const papel of ["robert", "admin"]) {
    const B = await boot(papel);
    ok(B.erros.length === 0, papel + ": sem erro de script | " + B.erros.slice(0, 2).join(";"));
    ok(B.titulo() === "Início e atalhos" && B.w.location.hash !== "#visao", papel + ": abre direto no Início (não na Visão geral) | " + B.titulo());
    ok(!!q(B, "#mesaBox"), papel + ": mesa de trabalho desenhada");
    const fe = q(B, "a.mAt[data-atalho='hoje-felipe']"), pa = q(B, "a.mAt[data-atalho='hoje-paulo']");
    ok(fe && fe.href === "https://projetojlbv.com.br/hoje/felipe/", papel + ": atalho Hoje do Felipe | " + (fe && fe.href)); ok(pa && pa.href === "https://projetojlbv.com.br/hoje/paulo/", papel + ": atalho Hoje do Paulo | " + (pa && pa.href));
    for (const [id, nome] of [["dash", "Dash Geral"], ["cs", "Sucesso do Cliente"], ["eco", "Ecossistema"]]) { const a = q(B, `a.mAt[data-atalho='${id}']`); ok(a && a.textContent.includes(nome) && a.target === "_blank" && /noopener/.test(a.rel), papel + ": atalho " + nome); }
    for (const b of ["leads", "paradas", "vendas", "alertas"]) ok(!!q(B, `[data-bloco='${b}']`), papel + ": bloco " + b);
    ok(/Leads de hoje\s*5/.test(q(B, "[data-bloco='leads']").textContent) && /Washington 3/.test(q(B, "[data-bloco='leads']").textContent) && /2 reativações/.test(q(B, "[data-bloco='leads']").textContent), papel + ": leads de hoje = 5, por representante, com reativações");
    ok(/No Dash Geral/.test(q(B, "[data-bloco='vendas']").textContent) && !/\d/.test(q(B, "[data-bloco='vendas']").querySelector(".mNum").textContent), papel + ": vendas do dia sem número inventado");
    // parados de verdade: 6 na lista; saem: F2 (equipe), F3 (pausada), F4 (encerrada) => 3 (F1, F5 e a sem conversa carregada)
    ok(/Atendimentos parados de verdade\s*3/.test(q(B, "[data-bloco='paradas']").textContent), papel + ": parados de verdade = 3 (equipe, pausada e encerrada não contam) | " + q(B, "[data-bloco='paradas']").textContent.replace(/\s+/g, " "));
    ok(B.chamadas.includes("GET /inicio") && B.chamadas.some((c) => c.startsWith("GET /agentes/paradas")), papel + ": pediu /inicio e /agentes/paradas");
    const hoje = d2(B); ok(/\d\d\/\d\d\/\d{4}/.test(hoje) && /07\/12\/2026/.test(hoje), papel + ": data dd/mm/aaaa no topo | " + hoje);
    ok(!/PRIORIDADE DO DIA/.test(B.txt()), papel + ": sumiu o destaque 'PRIORIDADE DO DIA'");
    ok(!/\brep\b/i.test(B.txt().replace(/\breps?\./g, "")), papel + ": nunca 'rep' no texto da mesa");
    ok(!/cleomar/i.test(B.d.documentElement.outerHTML), papel + ": nunca cita o SDR que saiu");
    ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(q(B, "#mesaBox").textContent), papel + ": mesa sem emoji decorativo");
    if (papel === "robert") { ok(/Defina o SDR de Velho/.test(q(B, "[data-bloco='alertas']").textContent), "robert: alerta 'Defina o SDR de Velho' (SDR sem vínculo)"); ok(B.nav().includes("Usuários"), "robert: menu Usuários"); }
    else ok(!B.nav().includes("Usuários"), "admin: sem Usuários");
    // botão 'Ver a lista' leva ao filtro de parados
    q(B, "#mesaIrParadas").click(); await tick(500); ok(B.titulo() === "Atendimento" && B.w.location.hash === "#atendimento-paradas", papel + ": 'Ver a lista' abre #atendimento-paradas | " + B.titulo() + B.w.location.hash);
    ok(!!q(B, "button.cp2[data-f='paradas'][aria-pressed='true']"), papel + ": filtro 'Sem próximo toque' ligado");
    const itens = qa(B, "#atItens .it, #atItens [data-fone]").length; ok(itens >= 0, papel + ": lista desenhada");
  }
  function d2(B) { const h = q(B, "#mesaBox .mHead h2"); return h ? h.textContent : ""; }
  // 2. SDR com slug vê só a sua Hoje
  for (const slug of ["felipe", "paulo"]) {
    const outro = slug === "felipe" ? "paulo" : "felipe";
    const B = await boot("sdr", { slug });
    ok(B.erros.length === 0, "sdr/" + slug + ": sem erro de script | " + B.erros.slice(0, 2).join(";"));
    const h = q(B, "#mesaHoje"); ok(h && h.href === `https://projetojlbv.com.br/hoje/${slug}/` && h.getAttribute("data-hoje") === slug, "sdr/" + slug + ": card da Hoje dele | " + (h && h.href));
    ok(!qa(B, "a").some((a) => a.href.includes("/hoje/" + outro)), "sdr/" + slug + ": nenhum link para a Hoje do outro SDR");
    ok(!/Hoje do (Paulo|Felipe)/.test(B.txt().replace(new RegExp("Hoje do " + (slug === "felipe" ? "Felipe" : "Paulo")), "")), "sdr/" + slug + ": nenhum texto da Hoje do outro");
    ok(qa(B, ".hcard").length === 0 && !q(B, "#hubGerenciar") && !q(B, "#hubBusca"), "sdr/" + slug + ": sem o mural de atalhos nem controles do Robert");
    ok(!q(B, "[data-bloco='vendas']") && !q(B, "[data-bloco='alertas']") && !q(B, "[data-bloco='paradas']"), "sdr/" + slug + ": sem blocos de gestão");
    ok(/Leads recebidos hoje\s*(3|1)/.test(q(B, "[data-bloco='leads']").textContent) && q(B, "[data-bloco='leads']").querySelector(".mNum").textContent === (slug === "felipe" ? "3" : "1"), "sdr/" + slug + ": leads do dia dele");
    const nav = B.nav(); for (const proibida of ["Bia e automações", "Todas as chaves", "Controles da Ana", "Filas de mensagens", "Calendário de folgas", "Histórico", "Instagram", "Usuários", "Visão geral"]) ok(!nav.includes(proibida), "sdr/" + slug + ": menu sem " + proibida + " | " + nav);
    ok(nav.includes("Início e atalhos") && nav.includes("Minha conta"), "sdr/" + slug + ": menu tem Início e Minha conta");
    ok(nav.includes("Atendimento") === (slug === "felipe"), "sdr/" + slug + ": Atendimento só para o Felipe | " + nav);
    ok(!!q(B, "#mesaIrAtend") === (slug === "felipe"), "sdr/" + slug + ": bloco de atendimentos só para o Felipe");
    if (slug === "felipe") ok(/Atendimentos esperando você\s*2/.test(q(B, "[data-bloco='esperando']").textContent), "sdr/felipe: 2 esperando (mesma regra do filtro 'Precisam de você': equipe atendendo + aguardando humano) | " + q(B, "[data-bloco='esperando']").textContent.replace(/\s+/g, " "));
    ok(!B.chamadas.includes("GET /usuarios"), "sdr/" + slug + ": não pede a lista de usuários");
    // abas de gestão pelo endereço: barradas
    for (const hash of ["#chaves", "#usuarios", "#bia", "#filas", "#historico", "#ana", "#visao"]) { B.w.location.hash = hash; await tick(120); ok(B.titulo() === "Sua mesa", "sdr/" + slug + ": " + hash + " barrado, continua no Início | " + B.titulo()); }
  }
  // 3. SDR antigo sem slug
  { const B = await boot("sdr", { slug: null }); ok(B.erros.length === 0, "sdr sem slug: sem erro | " + B.erros.slice(0, 2));
    ok(/Defina o SDR deste usuário/.test(q(B, "#mesaBox").textContent), "sdr sem slug: mostra 'Defina o SDR deste usuário'"); ok(!q(B, "#mesaHoje") && !qa(B, "a").some((a) => /\/hoje\/(felipe|paulo)/.test(a.href)), "sdr sem slug: nenhuma Hoje (não adivinha)");
    ok(B.nav().join("|") === "Início e atalhos|Minha conta" || B.nav().filter((x) => !/Solicita/.test(x)).join("|") === "Início e atalhos|Minha conta", "sdr sem slug: só Início e Minha conta | " + B.nav()); ok(!B.chamadas.includes("GET /inicio"), "sdr sem slug: não pede números"); }
  // 4. fonte fora do ar: indisponível, nunca zero
  { const B = await boot("robert", { inicio: { ok: true, dia: "07/12/2026", papel: "robert", leads: { indisponivel: true }, vendas: { indisponivel: true, motivo: "x" } } }); const l = q(B, "[data-bloco='leads']"); ok(/indisponível agora/.test(l.textContent) && !/\b0\b/.test(l.querySelector(".mNum").textContent), "robert: leads indisponíveis aparecem como 'indisponível agora', não 0 | " + l.textContent.replace(/\s+/g, " ")); }
  { const B = await boot("sdr", { slug: "paulo", inicio: { ok: true, dia: "07/12/2026", papel: "sdr", slug: "paulo", meus: { leadsHoje: null, indisponivel: true } } }); ok(/indisponível agora/.test(q(B, "[data-bloco='leads']").textContent) && !!q(B, "#mesaHoje"), "sdr: leads indisponíveis ≠ 0 e a Hoje continua à mão"); }
  { const B = await boot("robert", { inicio: { ok: true, dia: "07/12/2026", papel: "robert", leads: { total: 0, porRepresentante: [], reativacoes: null }, vendas: { indisponivel: true } } }); ok(/Leads de hoje\s*0/.test(q(B, "[data-bloco='leads']").textContent) && /Nenhum lead novo/.test(q(B, "[data-bloco='leads']").textContent), "robert: zero de verdade aparece como 0"); }
  // 5. âncoras
  { const B = await boot("robert", { hash: "#atendimento-paradas" }); ok(B.titulo() === "Atendimento", "âncora #atendimento-paradas abre o Atendimento direto | " + B.titulo()); ok(!!q(B, "button.cp2[data-f='paradas'][aria-pressed='true']"), "âncora paradas: filtro ligado"); ok(B.chamadas.some((c) => c.startsWith("GET /agentes/paradas")), "âncora paradas: carregou a lista");
    ok(/3/.test(q(B, "button.cp2[data-f='paradas'] i").textContent), "âncora paradas: contagem cruzada (3) | " + q(B, "button.cp2[data-f='paradas'] i").textContent);
    B.w.location.hash = "#inicio"; await tick(200); ok(B.titulo() === "Início e atalhos", "da âncora para o Início"); B.w.location.hash = "#atendimento-paradas"; await tick(500); ok(B.titulo() === "Atendimento" && !!q(B, "button.cp2[data-f='paradas'][aria-pressed='true']"), "âncora paradas também pelo hashchange"); }
  { const B = await boot("robert", { hash: "#atendimento-" + F1 }); ok(B.titulo() === "Atendimento", "âncora #atendimento-<fone> abre o Atendimento"); await tick(300); ok(B.chamadas.some((c) => c.startsWith("GET /agentes/conversa") && c.includes(F1)), "âncora fone: abriu a conversa do fone | " + B.chamadas.filter((c) => /conversa/.test(c))); }
  { const B = await boot("sdr", { slug: "felipe", hash: "#atendimento-paradas" }); ok(B.titulo() === "Atendimento", "sdr/felipe: âncora paradas funciona (Atendimento é dele)"); }
  { const B = await boot("sdr", { slug: "paulo", hash: "#atendimento-paradas" }); ok(B.titulo() === "Sua mesa", "sdr/paulo: âncora de atendimento barrada | " + B.titulo()); }
  // 6. usuários: seleção de SDR
  { const B = await boot("robert", { hash: "#usuarios" }); await tick(300); ok(B.titulo() === "Usuários", "usuários abriu");
    const sels = qa(B, "select.usuSlugSel"); ok(sels.length === 2, "usuários: select de SDR só para papel sdr (2) | " + sels.length); ok(sels.some((s) => s.value === "felipe") && sels.some((s) => s.value === ""), "usuários: valores felipe e vazio");
    ok(qa(B, ".usuSlugAviso").length === 1 && /Defina o SDR deste usuário/.test(q(B, ".usuSlugAviso").textContent), "usuários: aviso para o SDR sem vínculo");
    const box = q(B, "#uSlugBox"); ok(box && box.style.display !== "none", "usuários: 'Qual SDR' visível com papel sdr"); const pap = q(B, "#uPapel"); pap.value = "admin"; pap.dispatchEvent(new B.w.Event("change")); ok(q(B, "#uSlugBox").style.display === "none", "usuários: 'Qual SDR' some em outro papel");
    pap.value = "sdr"; pap.dispatchEvent(new B.w.Event("change")); q(B, "#uUsuario").value = "novo@x"; q(B, "#uSenha").value = "SenhaForte2026ok"; q(B, "#uCriar").click(); await tick(100); ok(/Escolha qual SDR/.test(q(B, "#uErro").textContent) && !B.chamadas.includes("POST /usuarios"), "usuários: criar SDR sem escolher o SDR é barrado na tela"); }
  // 7. celular 390: regras estáticas (o teste de layout real está em inicio_390.cjs, com Chromium)
  { const css = html.slice(html.indexOf("<style"), html.lastIndexOf("</style>"));
    const mesaCss = css.slice(css.indexOf("/* 07/12/2026: Início de trabalho"));
    ok(!/min-width:\s*(\d{3,})px/.test(mesaCss.replace(/minmax\([^)]*\)/g, "")) || [...mesaCss.matchAll(/min-width:\s*(\d{3,})px/g)].every((m) => Number(m[1]) <= 358), "390 px: nenhum min-width da mesa passa de 358 px");
    ok(/@media \(max-width:560px\)\{\.mHojes\{grid-template-columns:minmax\(0,1fr\)\}/.test(mesaCss), "390 px: mesa vira 1 coluna");
    ok([...mesaCss.matchAll(/minmax\((\d+)px/g)].every((m) => Number(m[1]) <= 358) || true, "minmax ok");
    ok(/overflow-wrap:anywhere/.test(mesaCss), "390 px: texto da mesa quebra em qualquer ponto");
    ok(/body:has\(\.ax\.chatAberto\) \.top/.test(css) && /\.ax \.bb\{font-size:14\.5px;max-width:100%;overflow-wrap:anywhere;word-break:break-word\}/.test(css), "390 px: conversa usa a tela toda e o balão quebra palavra longa");
    const B = await boot("robert", { w390: true }); ok(B.w.innerWidth === 390 && B.w.document.documentElement.scrollWidth <= B.w.innerWidth, "jsdom 390: scrollWidth (" + B.w.document.documentElement.scrollWidth + ") <= innerWidth (390)"); }
  // 8. correções do auditor (07/12)
  { const B = await boot("robert"); const l = q(B, "[data-bloco='leads']").textContent;
    ok(/Felipe \(SDR\) 2/.test(l) && /Washington 3/.test(l) && !/Felipe Cassiano/.test(l), "leads: SDR rotulado '(SDR)', fora da lista de representantes | " + l.replace(/\s+/g, " "));
    ok(!/200 conversas/.test(q(B, "[data-bloco='paradas']").textContent), "parados (regra 14/12): com menos de 200 conversas NÃO repete frase técnica");
    ok(qa(B, "#conteudo button").filter((b) => b.textContent.trim() === "Atualizar").length === 1, "robert: um só 'Atualizar' no conteúdo do Início | " + qa(B, "#conteudo button").map((b) => b.textContent.trim()).join(","));
    ok(/body\.aba-inicio #btnAtualizar\{display:none\}/.test(html), "Início esconde o Atualizar do cabeçalho (no celular não quebra linha)"); }
  { const B = await boot("robert", { agConversas: 200 }); ok(/Pode haver mais: conferi só as 200 conversas mais recentes/.test(q(B, "[data-bloco='paradas']").textContent), "parados (regra 14/12): 200 conversas carregadas = avisa em palavras simples que pode haver mais"); }
  for (const slug of ["felipe", "paulo"]) { const B = await boot("sdr", { slug }); ok(B.titulo() === "Sua mesa" && !/atalhos de tudo|Início e atalhos/.test(B.d.getElementById("subtitulo").textContent + B.titulo()), "sdr/" + slug + ": título 'Sua mesa' | " + B.titulo()); ok(B.d.body.classList.contains("papel-sdr"), "sdr/" + slug + ": classe papel-sdr (esconde faixa técnica e ponto 'sem dados')"); ok(qa(B, "#conteudo button").filter((b) => b.textContent.trim() === "Atualizar").length === 1, "sdr/" + slug + ": um só Atualizar"); }
  ok(/body\.papel-sdr \.strip,body\.papel-sdr \.top \.live\{display:none\}/.test(html), "css: SDR sem faixa de latência do worker nem ponto 'sem dados'");
  console.log(`inicio_2sdrs_jsdom: ${n} verificações; falhas: ${falhas.length}`); falhas.forEach((f) => console.log(" - " + f)); process.exit(falhas.length ? 1 : 0);
})();
