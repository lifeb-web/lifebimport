// Central 23/11 (CEN-17): cancelar toques da Ana PELA TELA, ponta a ponta, inclusive quando a resposta se perde. A tela lê a conversa de volta antes de dizer o que houve ("cancelados", "conferi e nada foi cancelado" ou "não consegui confirmar"), nunca trava, e clique duplo vale um pedido só. Servidor simulado pelo contrato (POST /agentes/conversa/cancelar-retornos {fone,motivo,ids}).
// Rodar: CENTRAL_URL=... node central/tests/cancelar_toques_23nov.cjs <playwright-core> <chromium>
const B = require("./_base.cjs"); const { chromium } = require(process.argv[2]); const S = B.suite("cancelar_toques_23nov");
const NOW = Date.now(), D = 86400000; const FONE = B.FONE;
const novoMundo = () => ({ ret: [{ id: 11, quando: NOW + D, motivo: "abandono|3", etapa: 3, status: "pendente" }, { id: 12, quando: NOW + 3 * D, motivo: "abertura", etapa: 1, status: "pendente" }], posts: [], leituras: 0, modo: "ok", leituraFalha: false, susp: [] });
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  const CASOS = [
    ["feliz", "ok", /Toques cancelados|cancelad/i, "saiu"],
    ["resposta perdida, servidor FEZ", "perde_depois", /cancelad/i, "saiu"],
    ["resposta perdida, servidor FEZ e a Ana agendou OUTRO toque no meio", "perde_depois_novo", /cancelad/i, "saiu_mais_novo"],
    ["resposta perdida, servidor NAO fez", "perde_antes", /Conferi e nada foi cancelado/, "ainda"],
    ["erro 500 e leitura tambem falha", "erro500_sem_leitura", /Não consegui confirmar se os toques/, "ainda"],
    ["erro 422 do servidor", "recusa", /Motivo recusado pelo servidor/, "ainda"],
  ];
  for (const w of process.env.MUT_RAPIDO ? [1440] : [390, 1440]) for (const [nome, modo, re, estadoFinal] of CASOS) {
    const M = novoMundo(); M.modo = modo; const tag = `[${nome} ${w}]`;
    const ctx = await b.newContext({ viewport: { width: w, height: 844 } }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; });
    const m = B.criarMock({
      conversa: () => ({ ok: true, humano: false, pausado: false, estagio: "perguntou_cnpj", pendentes: 0, hist: [{ de: "lead", ts: NOW - 3600000, texto: "oi" }], nome: "Lead Teste", notas: [], log: [], dados: {}, retornos: M.ret }),
      over: (u, url, req, body) => {
        if (u === "/agentes/conversa" && M.modo === "erro500_sem_leitura" && M.posts.length) return { status: 500, json: { ok: false } };
        if (u === "/agentes/conversa/cancelar-retornos") { M.posts.push(body);
          if (M.modo === "ok") { M.ret.forEach((x) => { if (body.ids.includes(x.id)) x.status = "cancelado"; }); return { json: { ok: true, cancelados: body.ids.length, mensagem: "Toques cancelados." } }; }
          if (M.modo === "perde_depois" || M.modo === "perde_depois_novo") { if (M.modo === "perde_depois_novo") M.ret.push({ id: 99, quando: NOW + 9 * D, motivo: "outro", etapa: 2, status: "pendente" });   /* T3: o toque 99 NÃO estava no pedido: a leitura de volta só pode olhar os ids pedidos */ M.ret.forEach((x) => { if (body.ids.includes(x.id)) x.status = "cancelado"; }); return { abort: true }; }
          if (M.modo === "perde_antes") return { abort: true };
          if (M.modo === "erro500_sem_leitura") return { status: 500, json: { ok: false, erro: "falha_interna" } };
          if (M.modo === "recusa") return { status: 422, json: { ok: false, erro: "motivo_invalido", mensagem: "Motivo recusado pelo servidor." } }; }
        return null; } });
    const p = await B.novaPagina(ctx, m);
    await B.entrar(p, "#atendimento-" + FONE); await p.waitForSelector("#atMsgs", { timeout: 8000 }); await p.waitForTimeout(500);
    await p.click("#atChat .hd .mn button"); await p.waitForSelector(".ax .mm"); await p.click('.ax .mm button:has-text("Cancelar toques pendentes")'); await p.waitForSelector("#ctMotivo");
    const lista = await p.$$eval("#ctLista li", (x) => x.length); S.ok(lista === 2, `${tag} a lista mostra os 2 toques: ${lista}`);
    // motivo curto não envia
    await p.fill("#ctMotivo", "abc"); await p.click("#modal .acoes .btn.perigo"); await p.waitForTimeout(250); S.ok(M.posts.length === 0, `${tag} motivo curto NÃO envia`); S.ok(/mínimo 5 letras/.test(await p.$eval("#modal [role=alert]", (e) => e.textContent)), `${tag} avisa do motivo curto`);
    await p.fill("#ctMotivo", "Combinei outro dia com o cliente");
    // clique duplo = 1 pedido
    const bt = await p.$("#modal .acoes .btn.perigo"); await bt.dblclick(); await p.waitForFunction(() => { const t = document.getElementById("toast"); const e = document.querySelector("#modal [role=alert]"); return (t && !t.classList.contains("hide")) || (e && e.textContent.trim().length > 0 && !/mínimo 5/.test(e.textContent)); }, null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(300);
    S.ok(M.posts.length === 1, `${tag} clique duplo vale 1 pedido só: ${M.posts.length}`);
    S.ok(M.posts[0] && M.posts[0].fone === FONE && M.posts[0].ids.join() === "11,12" && /Combinei/.test(M.posts[0].motivo), `${tag} corpo do pedido: ${JSON.stringify(M.posts[0])}`);
    const tela = await p.evaluate(() => ({ modalAberto: !document.getElementById("modal").classList.contains("hide"), erro: (document.querySelector("#modal [role=alert]") || {}).textContent || "", toast: document.getElementById("toast").classList.contains("hide") ? "" : document.getElementById("toast").textContent, btnOff: !!(document.querySelector("#modal .acoes .btn.perigo") || {}).disabled }));
    const texto = tela.modalAberto ? tela.erro : tela.toast;
    S.ok(re.test(texto), `${tag} mensagem honesta: "${texto}" (esperado ${re})`);
    S.ok(!tela.btnOff, `${tag} botão NÃO ficou travado depois da resposta`);
    if (modo === "ok" || modo.startsWith("perde_depois")) S.ok(!tela.modalAberto, `${tag} janela fechou no sucesso`); else S.ok(tela.modalAberto, `${tag} janela segue aberta no erro para tentar de novo`);
    const pend = M.ret.filter((x) => x.status === "pendente").length; S.ok((estadoFinal === "saiu" && pend === 0) || (estadoFinal === "saiu_mais_novo" && pend === 1) || (estadoFinal === "ainda" && pend === 2), `${tag} estado final do servidor: ${pend} pendentes`);
    if (modo === "ok") { await p.waitForTimeout(800); const fic = await p.evaluate(() => { document.querySelector(".ax").classList.add("fichaOn"); return !!document.querySelector("#atFicha") && /Retorno combinado/.test(document.getElementById("atFicha").textContent); }); S.ok(!fic, `${tag} a ficha deixa de mostrar "Retorno combinado" depois de cancelar`); }
    S.ok(!(p._erros || []).length, `${tag} erros de script: ${p._erros}`); await ctx.close();
  }
  // suspender junto
  { const M = novoMundo(); const susp = []; const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; });
    const m = B.criarMock({ conversa: () => ({ ok: true, humano: false, pausado: false, estagio: "perguntou_cnpj", pendentes: 0, hist: [{ de: "lead", ts: NOW - 3600000, texto: "oi" }], nome: "Lead Teste", notas: [], log: [], dados: {}, retornos: M.ret }), over: (u, url, req, body) => { if (u === "/agentes/conversa/cancelar-retornos") { M.posts.push(body); M.ret.forEach((x) => (x.status = "cancelado")); return { json: { ok: true, mensagem: "Toques cancelados." } }; } if (/controle/.test(u)) { susp.push(body); return { json: { ok: true } }; } return null; } });
    const p = await B.novaPagina(ctx, m); await B.entrar(p, "#atendimento-" + FONE); await p.waitForSelector("#atMsgs"); await p.waitForTimeout(400);
    await p.click("#atChat .hd .mn button"); await p.click('.ax .mm button:has-text("Cancelar toques pendentes")'); await p.waitForSelector("#ctMotivo"); await p.check("#ctSuspender"); await p.fill("#ctMotivo", "Cliente pediu para parar"); await p.click("#modal .acoes .btn.perigo"); await p.waitForTimeout(1500);
    S.ok(susp.length === 1 && susp[0].acao === "suspender", `suspender junto: ${JSON.stringify(susp)}`); S.ok(/suspensos/.test(await p.evaluate(() => document.getElementById("toast").textContent)), "toast diz que suspendeu"); await ctx.close(); }
  await b.close(); S.fim();
})();
