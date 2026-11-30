// Central 23/11 (CEN-09): "orientação sem efeito". Cada instrução da ficha diz em palavras se TEVE EFEITO (aplicada / guardada / sem efeito / não entendida) e um cartão "Orientação sem efeito" aparece quando a Ana não vai agir. Ponta a ponta: a equipe orienta pela tela, o servidor (simulado pelo contrato da Ana: instrucoes[].resolvida/consumidaEm/naoEntendida/agora) guarda, e a ficha muda quando a Ana aplica.
// Rodar: CENTRAL_URL=... node central/tests/instrucao_efeito_23nov.cjs <playwright-core> <chromium>
const B = require("./_base.cjs"); const { chromium } = require(process.argv[2]); const S = B.suite("instrucao_efeito_23nov");
const NOW = Date.now(), H = 3600000, MIN = 60000; const FONE = B.FONE;
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  // 1) unidade: tabela de decisão
  { const ctx = await b.newContext(); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; }); const p = await B.novaPagina(ctx, B.criarMock()); await B.entrar(p);
    const T = [
      [{ resolvida: true, consumidaEm: NOW - H }, {}, "aplicada", /Aplicada pela Ana em \d{2}\/\d{2} \d{2}:\d{2}/],
      [{ resolvida: true }, {}, "aplicada", /^Aplicada pela Ana\.$/],
      [{ naoEntendida: true, agora: true, ts: NOW - MIN }, {}, "nao_entendida", /não entendeu/],
      [{ texto: "x", ts: NOW - H }, { humano: true }, "sem_efeito", /equipe está atendendo/],
      [{ texto: "x", ts: NOW - H }, { pausado: true }, "sem_efeito", /pausada/],
      [{ texto: "x", ts: NOW - H }, { estagio: "encerrado" }, "sem_efeito", /encerrada/],
      [{ texto: "x", ts: NOW - H }, { encerrado: true }, "sem_efeito", /encerrada/],
      [{ texto: "x", ts: NOW - H }, { encerrado: { motivo: "recusa", ts: NOW } }, "sem_efeito", /encerrada/],   // formato REAL da Ana (conversa.js visao): objeto
      [{ texto: "x", ts: NOW - H }, { encerrado: null }, "guardada", /Guardada/],
      [{ texto: "x", ts: NOW - H }, { estagio: "aguardando_humano" }, "sem_efeito", /passada à equipe/],
      [{ texto: "x", agora: true, ts: NOW - 30 * MIN }, {}, "sem_efeito", /ainda não agiu \(já faz 30 min\)/],
      [{ texto: "x", agora: true, ts: NOW - 5 * MIN }, {}, "guardada", /segue na próxima resposta/],
      [{ texto: "x", ts: NOW - 20 * H }, {}, "guardada", /segue na próxima resposta/],
      [{ texto: "x", ts: NOW - 20 * H, resolvida: true }, { humano: true }, "aplicada", /Aplicada/],
      [null, null, "guardada", /Guardada/],
    ];
    for (const [q, v, k, re] of T) { const r = await p.evaluate(({ q, v, NOW }) => { const e = window.__centralTeste.insEstado(q, v, NOW); return { k: e.k, texto: e.texto }; }, { q, v, NOW }); S.ok(r.k === k && re.test(r.texto), `insEstado(${JSON.stringify(q)}, ${JSON.stringify(v)}) = ${JSON.stringify(r)} (esperado ${k} ${re})`); }
    await ctx.close(); }
  // 2) tela: ficha com os 4 estados e o cartão
  const mundo = { humano: false, pausado: false, ins: [] };
  const posts = []; let falha = null;
  for (const w of process.env.MUT_RAPIDO ? [1440] : [390, 1440]) {
    mundo.humano = false; mundo.pausado = false; posts.length = 0; falha = null;
    mundo.ins = [{ ts: NOW - 5 * H, quem: "Robert", texto: "Oferecer comodato com calma", resolvida: true, consumidaEm: NOW - 4 * H }, { ts: NOW - 3 * H, quem: "Bruno", texto: "Pergunte quantas lojas e fale do projeto dos EUA", agora: true, naoEntendida: true }, { ts: NOW - 2 * MIN, quem: "Luiz", texto: "Seja mais direta" }];
    const ctx = await b.newContext({ viewport: { width: w, height: 844 } }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; });
    const m = B.criarMock({ conversa: () => ({ ok: true, humano: mundo.humano, pausado: mundo.pausado, estagio: "perguntou_cnpj", pendentes: 0, hist: [{ de: "lead", ts: NOW - 4 * H, texto: "oi" }], nome: "Lead", notas: [], log: [], dados: {}, instrucoes: mundo.ins }),
      over: (u, url, req, body) => { if (u === "/agentes/conversa/instrucao") { posts.push(body); if (falha) return { status: falha, json: { ok: false, erro: "falha_interna", mensagem: "Erro simulado" } }; mundo.ins.push({ ts: Date.now(), quem: "Robert", texto: body.texto, ...(body.quando === "agora" ? { agora: true } : {}) }); return { json: { ok: true, total: mundo.ins.length, ...(mundo.humano ? { motivo: "equipe_atendendo" } : {}) } }; } return null; } });
    const p = await B.novaPagina(ctx, m); const tag = `[${w}]`;
    await B.entrar(p, "#atendimento-" + FONE); await p.waitForSelector("#atMsgs", { timeout: 8000 }); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector(".ax").classList.add("fichaOn")); await p.waitForTimeout(300);
    let r = await p.evaluate(() => ({ card: !!document.querySelector("[data-card=orientacao-sem-efeito]"), cardTxt: (document.querySelector("[data-card=orientacao-sem-efeito]") || {}).textContent || "", itens: [...document.querySelectorAll("[data-ins-estado]")].map((x) => x.getAttribute("data-ins-estado")), lateral: document.documentElement.scrollWidth > innerWidth + 1 }));
    S.ok(r.card && /não entendeu/.test(r.cardTxt) && /Pergunte quantas lojas/.test(r.cardTxt), `${tag} cartão com a orientação não entendida: ${r.cardTxt}`);
    S.ok(JSON.stringify(r.itens) === JSON.stringify(["aplicada", "nao_entendida", "guardada"]), `${tag} estados na lista: ${r.itens}`);
    S.ok(!/Seja mais direta/.test(r.cardTxt), `${tag} a guardada normal NÃO entra no cartão de sem efeito`); S.ok(!r.lateral, `${tag} rolagem lateral`);
    // equipe assume: a orientação guardada vira "sem efeito" e entra no cartão
    mundo.humano = true; await p.evaluate(() => window.__centralTeste.buscar(true)); await p.waitForTimeout(800); await p.evaluate(() => window.__centralTeste.desenhar(false)); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector(".ax").classList.add("fichaOn"));
    r = await p.evaluate(() => ({ cardTxt: (document.querySelector("[data-card=orientacao-sem-efeito]") || {}).textContent || "", itens: [...document.querySelectorAll("[data-ins-estado]")].map((x) => x.getAttribute("data-ins-estado")) }));
    S.ok(/Seja mais direta/.test(r.cardTxt) && /equipe está atendendo/.test(r.cardTxt), `${tag} com a equipe atendendo a guardada entra no cartão: ${r.cardTxt}`);
    // a Ana aplica: o cartão some e a lista mostra "aplicada"
    mundo.humano = false; mundo.ins = mundo.ins.map((x) => ({ ...x, resolvida: true, consumidaEm: NOW, naoEntendida: false })); await p.evaluate(() => window.__centralTeste.buscar(true)); await p.waitForTimeout(800); await p.evaluate(() => window.__centralTeste.desenhar(false)); await p.waitForTimeout(300);
    r = await p.evaluate(() => ({ card: !!document.querySelector("[data-card=orientacao-sem-efeito]"), itens: [...document.querySelectorAll("[data-ins-estado]")].map((x) => x.getAttribute("data-ins-estado")) }));
    S.ok(!r.card && r.itens.every((k) => k === "aplicada") && r.itens.length >= 3, `${tag} depois que a Ana aplica: sem cartão e tudo aplicado: ${JSON.stringify(r)}`);
    // "Escrever de novo" abre o formulário de instrução
    mundo.ins = [{ ts: NOW - H, quem: "Bruno", texto: "orienta mal", agora: true, naoEntendida: true }]; await p.evaluate(() => window.__centralTeste.buscar(true)); await p.waitForTimeout(800); await p.evaluate(() => window.__centralTeste.desenhar(false)); await p.evaluate(() => document.querySelector(".ax").classList.add("fichaOn")); await p.waitForTimeout(300);
    const bt = await p.$("[data-card=orientacao-sem-efeito] button"); S.ok(!!bt, `${tag} botão Escrever de novo`); if (bt) { await bt.click(); await p.waitForSelector("#modal:not(.hide)", { timeout: 3000 }).catch(() => S.F(`${tag} formulário não abriu`)); const t = await p.evaluate(() => (document.getElementById("modal") || {}).textContent || ""); S.ok(/Instruir a Ana/.test(t), `${tag} abre o formulário de instruir`); await p.keyboard.press("Escape"); }
    S.ok(!(p._erros || []).length, `${tag} erros de script: ${p._erros}`); await ctx.close();
  }
  await b.close(); S.fim();
})();
