// Central 23/11 (CEN-04 / ANA-26): o status que a Meta devolve (enviada, entregue, lida, falhou) aparece na conversa EM PALAVRAS (faixa na conversa, cartão "Status da Meta" na ficha, tique que explica ao tocar). Chromium real; servidor da Ana/Bia simulado pelo contrato (hist[].ent / wid / entErro).
// Rodar: CENTRAL_URL=... node central/tests/entrega_meta_23nov.cjs <playwright-core> <chromium>
const B = require("./_base.cjs"); const { chromium } = require(process.argv[2]); const S = B.suite("entrega_meta_23nov");
const NOW = Date.now(), H = 3600000; const FONE = B.FONE;
const CASOS = {
  falhou: [{ de: "lead", ts: NOW - 30 * H, texto: "oi" }, { de: "ana", ts: NOW - 29 * H, texto: "Olá!", wid: "a", ent: "read" }, { de: "ana", ts: NOW - 5 * H, texto: "Posso explicar?", wid: "b", ent: "failed", entErro: { codigo: 131049 } }],
  entregue_sem_vista: [{ de: "lead", ts: NOW - 30 * H, texto: "oi" }, { de: "ana", ts: NOW - 6 * H, texto: "Olá!", wid: "a", ent: "delivered" }, { de: "ana", ts: NOW - 5 * H, texto: "Posso explicar?", wid: "b", ent: "delivered" }],
  entregue_lead_respondeu: [{ de: "ana", ts: NOW - 9 * H, texto: "Olá!", wid: "a", ent: "delivered" }, { de: "lead", ts: NOW - 8 * H, texto: "oi, pode" }],
  entregue_resposta_no_meio: [{ de: "ana", ts: NOW - 9 * H, texto: "Olá!", wid: "a", ent: "delivered" }, { de: "lead", ts: NOW - 8 * H, texto: "oi" }, { de: "ana", ts: NOW - 5 * H, texto: "Posso explicar?", wid: "b", ent: "delivered" }],
  lida: [{ de: "lead", ts: NOW - 3 * H, texto: "oi" }, { de: "ana", ts: NOW - 2 * H, texto: "Olá!", wid: "a", ent: "read" }],
  enviada_recente: [{ de: "lead", ts: NOW - 3 * H, texto: "oi" }, { de: "ana", ts: NOW - 20 * 60000, texto: "Olá!", wid: "a", ent: "sent" }],
  enviada_antiga: [{ de: "lead", ts: NOW - 30 * H, texto: "oi" }, { de: "ana", ts: NOW - 10 * H, texto: "Olá!", wid: "a", ent: "sent" }],
  sem_status: [{ de: "lead", ts: NOW - 3 * H, texto: "oi" }, { de: "ana", ts: NOW - 2 * H, texto: "Olá!" }],
  so_lead: [{ de: "lead", ts: NOW - 3 * H, texto: "oi" }],
};
const conv = (h) => ({ ok: true, humano: false, pausado: false, estagio: "perguntou_cnpj", pendentes: 0, hist: h, nome: "Lead Teste", notas: [], log: [], dados: {} });
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  for (const [nome, h] of Object.entries(CASOS)) for (const w of process.env.MUT_RAPIDO ? [1440] : [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, hasTouch: w < 500 }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; });
    const m = B.criarMock({ conversa: () => conv(h) }); const p = await B.novaPagina(ctx, m); const tag = `[${nome} ${w}]`;
    await B.entrar(p, "#atendimento-" + FONE); await p.waitForSelector("#atMsgs", { timeout: 8000 }); await p.waitForTimeout(500);
    // tocar no tique explica em palavras (celular não tem mouse)
    if (nome === "entregue_sem_vista" || nome === "falhou") { const tq = await p.$("#atMsgs .tq:not(.recebida):not(.lida)"); if (tq) { await tq.click(); await p.waitForTimeout(200); const t = await p.evaluate(() => document.getElementById("toast").textContent); S.ok(/chegou ao celular|NÃO chegou/.test(t), `${tag} tocar no tique explica: ${t}`); } else S.F(`${tag} sem tique clicável`); }
    await p.evaluate(() => { const a = document.querySelector(".ax"); if (a) a.classList.add("fichaOn"); }); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const fx = document.querySelector("[data-status-meta]"); const cd = document.querySelector("[data-card=status-meta]"); return { faixa: fx ? fx.textContent : null, faixaEstado: fx ? fx.getAttribute("data-status-meta") : null, card: cd ? cd.textContent : null, cardEstado: cd ? cd.getAttribute("data-estado") : null, tom: cd ? ((cd.querySelector(".smeta") || {}).className || "").replace(/.*smeta /, "") : null, lateral: document.documentElement.scrollWidth > innerWidth + 1, tiques: [...document.querySelectorAll("#atMsgs .tq")].map((x) => x.className + "|" + x.title + "|" + x.getAttribute("role")) }; });
    S.ok(r.tiques.filter((x) => /^tq (enviada|entregue|lida|falhou)\|/.test(x) && !/\|(Lida pela Ana|Recebida)\|/.test(x)).every((x) => /\|button$/.test(x)), `${tag} T4: tique da Ana é botão (role=button): ${r.tiques}`);
    const faixaEsperada = { falhou: "falhou", entregue_sem_vista: "entregue", entregue_resposta_no_meio: "entregue", enviada_antiga: "enviada", sem_status: "semstatus" }[nome] || null;
    S.ok(r.faixaEstado === faixaEsperada, `${tag} faixa na conversa: esperado ${faixaEsperada}, veio ${r.faixaEstado}`);
    const cardEsperado = { falhou: "falhou", entregue_sem_vista: "entregue", entregue_resposta_no_meio: "entregue", entregue_lead_respondeu: "respondeu", lida: "lida", enviada_recente: "enviada", enviada_antiga: "enviada", sem_status: "semstatus" }[nome] || null;
    S.ok(r.cardEstado === cardEsperado, `${tag} cartão da ficha: esperado ${cardEsperado}, veio ${r.cardEstado}`);
    S.ok(!r.lateral, `${tag} rolagem lateral`);
    if (nome === "falhou") { S.ok(/NÃO foi entregue/.test(r.faixa), `${tag} faixa diz NÃO foi entregue: ${r.faixa}`); S.ok(/NÃO foi entregue/.test(r.card), `${tag} cartão diz NÃO foi entregue: ${r.card}`); }
    if (nome === "entregue_sem_vista") { S.ok(/2 mensagens entregues, sem aviso de leitura desde a última fala do lead/.test(r.card), `${tag} contagem de 2 entregues sem leitura: ${r.card}`); S.ok(/chegou ao celular do lead, sem aviso de leitura da Meta/.test(r.faixa), `${tag} frase da faixa: ${r.faixa}`); S.ok(/há 5h/.test(r.faixa), `${tag} faixa diz há quanto tempo: ${r.faixa}`); S.ok(/desligou a confirmação de leitura/.test(r.card), `${tag} explica a confirmação de leitura desligada`); }
    if (nome === "entregue_resposta_no_meio") S.ok(/1 mensagem entregue, sem aviso de leitura/.test(r.card) && !/2 mensagens/.test(r.card), `${tag} só conta o que veio DEPOIS da última fala do lead: ${r.card}`);
    if (nome === "entregue_lead_respondeu") { S.ok(/respondeu depois/.test(r.card || "") && !/sem aviso de leitura|ainda não/.test(r.card || ""), `${tag} A1: lead respondeu depois = viu, sem "ainda não foi vista": ${r.card}`); S.ok(r.tom === "ok", `${tag} A1: tom verde, veio ${r.tom}`); }
    if (nome === "enviada_recente" || nome === "enviada_antiga") { S.ok(/1 mensagem enviada, sem confirmação de entrega/.test(r.card) && !/entregues?\b/.test(r.card.replace(/confirmação de entrega|confirmou que chegou/g, "")), `${tag} A2: enviada NÃO vira "entregue": ${r.card}`); S.ok(r.tom === "aviso", `${tag} tom aviso`); }
    if (nome === "sem_status") S.ok(/Status da Meta ainda não confirmado/.test(r.card) && !/entreg|lida/.test(r.card.replace(/Status da Meta nas mensagens da Ana|ainda não confirmado/g, "")), `${tag} sem status = "ainda não confirmado": ${r.card}`);
    if (nome !== "lida") S.ok(!/Lida: o lead abriu/.test(r.card || ""), `${tag} T2: só "lida" afirma leitura: ${r.card}`);
    const tomEsp = { falhou: "pr", lida: "ok", entregue_lead_respondeu: "ok" }[nome] || (cardEsperado ? "aviso" : null); if (tomEsp) S.ok(r.tom === tomEsp, `${tag} T2: tom da mensagem ${tomEsp}, veio ${r.tom}`);
    if (nome === "falhou") S.ok(!/Veja o cartão/.test(r.card), `${tag} A3: sem cartão de entrega, o texto não aponta para ele: ${r.card}`);
    if (nome === "enviada_antiga") S.ok(/ainda não confirmou/.test(r.faixa), `${tag} enviada antiga: ${r.faixa}`);
    // jargão proibido (Robert: linguagem natural)
    const texto = (r.faixa || "") + " " + (r.card || ""); S.ok(!/\b(delivered|read|sent|failed|status|webhook|payload)\b/i.test(texto.replace(/Status da Meta/g, "")), `${tag} jargão em inglês no texto: ${texto}`);
    S.ok(!(p._erros || []).length, `${tag} erros de script: ${p._erros}`); await ctx.close();
  }
  // unidade: função pura
  const ctx = await b.newContext(); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; }); const p = await B.novaPagina(ctx, B.criarMock()); await B.entrar(p);
  const u = await p.evaluate(({ NOW }) => { const T = window.__centralTeste; return ({ vazio: T.entregaResumo([], NOW), nulo: T.entregaResumo(null, NOW), pend: T.entregaResumo([{ de: "ana", ts: NOW, texto: "x", pend: true, wid: "w", ent: "sent" }], NOW), naoEnviado: T.entregaResumo([{ de: "ana", ts: NOW - 1000, naoEnviado: true, texto: "x" }], NOW), frase: [T.entregaFrase("falhou", { entErro: { codigo: 131026 } }), T.entregaFrase("lida", {}), T.entregaFrase("zzz", {})] }); }, { NOW });
  S.ok(u.vazio === null && u.nulo === null && u.pend === null, "função pura: vazio, nulo e pendente devolvem null");
  S.ok(u.naoEnviado && u.naoEnviado.estado === "falhou", "função pura: naoEnviado = falhou");
  const F = await p.evaluate(() => { const T = window.__centralTeste; return { f131049: T.entregaFrase("falhou", { entErro: { codigo: 131049 } }, false), f130472: T.entregaFrase("falhou", { entErro: { codigo: 130472 } }, true), f131026: T.entregaFrase("falhou", { entErro: { codigo: 131026 } }, false), lida: T.entregaFrase("lida", {}), ent: T.entregaFrase("entregue", {}), env: T.entregaFrase("enviada", {}), resp: T.entregaFrase("respondeu", {}), sem: T.entregaFrase("", {}) }; });
  // R1 (reauditoria): a página NUNCA promete nem nega reenvio; só conta o que aconteceu. Tabela: código da Meta x tem cartão x variações do histórico -> texto exato.
  const CODS = [131049, 130472, 131047, 131056, 130429, 131048, 131026, 131000, 0];
  const T = await p.evaluate(({ CODS, NOW }) => { const X = window.__centralTeste; const out = []; for (const cod of CODS) for (const cart of [true, false]) { const q = cod ? { entErro: { codigo: cod } } : {}; out.push({ cod, cart, frase: X.entregaFrase("falhou", q, cart) });
      for (const [nome, h] of [["marketing", [{ de: "ana", ts: NOW - 5000, tipo: "modelo", modelo: "ana_abertura_drogaria", wid: "a", ent: "failed", ...q }]], ["ja_era_utilidade", [{ de: "ana", ts: NOW - 5000, tipo: "modelo", modelo: "ana_cadastro_recebido_b", wid: "a", ent: "failed", ...q }]], ["ja_reenviou", [{ de: "ana", ts: NOW - 9000, tipo: "modelo", modelo: "ana_abertura_drogaria", wid: "a", ent: "failed", ...q }, { de: "ana", ts: NOW - 5000, tipo: "modelo", modelo: "ana_cadastro_recebido_b", wid: "b", ent: "failed", ...q }]], ["lead_respondeu", [{ de: "ana", ts: NOW - 9000, wid: "a", ent: "failed", ...q }, { de: "lead", ts: NOW - 5000, texto: "oi" }]]]) { const r = X.entregaResumo(h, NOW, cart); out.push({ cod, cart, caso: nome, titulo: r && r.titulo, explica: r && r.explica, estado: r && r.estado }); } } return out; }, { CODS, NOW });
  let nTab = 0; for (const l of T) { nTab++;
    const txt = (l.frase || "") + " " + (l.titulo || "") + " " + (l.explica || ""); S.ok(!/reenvi|reenvia|UMA vez|automátic|tentar? de novo, a Ana|vai tentar reenviar/.test(txt.replace("Se a Ana vai tentar de novo, a página não sabe: confirme com a equipe.", "")), `R1: promete reenvio (cód ${l.cod} ${l.caso || ""}): ${txt}`);
    if (l.frase) { const esp = "Esta mensagem NÃO chegou ao lead" + (l.cod ? " (código " + l.cod + ")" : "") + ". A Meta recusou a entrega." + (l.cart ? ' O que a Ana vai fazer a seguir está no cartão "Entrega da mensagem" da ficha.' : " Se a Ana vai tentar de novo, a página não sabe: confirme com a equipe."); S.ok(l.frase === esp, `R1: texto exato cód ${l.cod} cartão ${l.cart}: ${l.frase}`); }
    else S.ok(l.estado === "falhou" && (!l.cod || l.titulo.includes("código " + l.cod)) && !/reenvi/.test(l.titulo), `R1: título só conta o fato (cód ${l.cod} ${l.caso}): ${l.titulo}`); }
  S.ok(nTab >= 9 * 2 * 5, "R1: tabela completa (" + nTab + " linhas)");
  S.ok(F.lida === "Lida: o lead abriu a mensagem." && F.ent === "Entregue: chegou ao celular do lead, mas a Meta ainda não avisou que ele viu. Se o lead desligou a confirmação de leitura, a Meta nunca avisa." && F.env === "Enviada: saiu da Life B, mas a Meta ainda não confirmou que chegou ao celular do lead (celular desligado ou sem internet)." && F.resp === "O lead respondeu depois: isso prova que ele viu as mensagens." && F.sem === "Status da Meta ainda não confirmado para esta mensagem.", "T2: frases exatas por estado: " + JSON.stringify(F));
  S.ok(/131026/.test(u.frase[0]) && /Lida/.test(u.frase[1]) && /ainda não confirmado/.test(u.frase[2]), "frases por estado");
  await ctx.close(); await b.close(); S.fim();
})();
