// Central 23/11 (CEN-26, "tela cheia que sai sozinha"): a tela cheia do Atendimento NÃO pode sair sem o usuário pedir. Fica ligada durante: atualizações automáticas da lista (4 s) e da conversa, estado geral (render), mensagem nova do lead, falha passageira do servidor (500 e rede caída), troca de tamanho/rotação do aparelho e hashchange para a mesma conversa. Sai só com o botão ou Esc, e a escolha fica lembrada ao recarregar.
// Rodar: CENTRAL_URL=... node central/tests/tela_cheia_fica_23nov.cjs <playwright-core> <chromium>
const B = require("./_base.cjs"); const { chromium } = require(process.argv[2]); const S = B.suite("tela_cheia_fica_23nov");
const FONE = B.FONE; const NOW = Date.now();
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  for (const w of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 } }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; });
    let falha = null; let msgs = 1;
    const hist = () => Array.from({ length: msgs }, (_, i) => ({ de: i % 2 ? "ana" : "lead", ts: NOW - (msgs - i) * 60000, texto: "mensagem " + i, ...(i % 2 ? { wid: "w" + i, ent: "read" } : {}) }));
    const m = B.criarMock({ conversa: () => ({ ok: true, humano: false, pausado: false, estagio: "perguntou_cnpj", pendentes: 0, hist: hist(), nome: "Lead Teste", notas: [], log: [], dados: {} }), over: (u) => { if (falha && (u === "/agentes" || u === "/agentes/conversa" || u === "/estado")) return falha; return null; } });
    const p = await B.novaPagina(ctx, m); const tag = `[${w}]`;
    await B.entrar(p, "#atendimento"); await p.waitForSelector("#atBtnTela", { timeout: 8000 }); await p.waitForTimeout(400);   // o botão fica no cabeçalho da lista (no celular a lista e a conversa não aparecem juntas)
    const ligada = () => p.evaluate(() => ({ tc: !!(window.__centralTeste && window.__centralTeste.AT.tc), cls: !!document.querySelector(".ax.tc"), html: document.documentElement.classList.contains("tcOn"), pressed: ((document.getElementById("atBtnTela") || { getAttribute() { return "true"; } }).getAttribute("aria-pressed")) }));
    await p.click("#atBtnTela"); await p.waitForTimeout(500); await p.evaluate((f) => { location.hash = "#atendimento-" + f; }, FONE); await p.waitForSelector("#atMsgs", { timeout: 8000 }); await p.waitForTimeout(500); let e = await ligada();
    S.ok(e.tc && e.cls && e.html && e.pressed === "true", `${tag} ligou a tela cheia: ${JSON.stringify(e)}`);
    const manter = async (rot) => { await p.waitForTimeout(300); const x = await ligada(); S.ok(x.tc && x.cls && x.html && x.pressed === "true", `${tag} tela cheia continua depois de: ${rot} ${JSON.stringify(x)}`); };
    await p.waitForTimeout(9000); await manter("2 ciclos de atualização automática (9 s)");
    msgs = 4; await p.waitForTimeout(5500); await manter("mensagem nova chegando");
    await p.evaluate(() => window.__centralTeste.carregar()); await manter("atualização do estado geral (45 s)");
    await p.evaluate(() => window.__centralTeste.render({ auto: true })); await manter("redesenho automático da tela");
    falha = { status: 500, json: { ok: false } }; await p.waitForTimeout(5500); await manter("servidor com erro 500 por 5 s"); falha = { abort: true }; await p.waitForTimeout(5500); await manter("rede caída por 5 s"); falha = null; await p.waitForTimeout(4500); await manter("servidor de volta");
    await p.setViewportSize({ width: w < 500 ? 844 : 700, height: w < 500 ? 390 : 900 }); await manter("rotação/troca de tamanho"); await p.setViewportSize({ width: w, height: w < 500 ? 844 : 900 });  await manter("voltar ao tamanho");
    await p.evaluate((f) => { location.hash = "#atendimento-" + f; }, FONE); await manter("hashchange para a mesma conversa");
    // recarregar a página: a escolha é lembrada
    await p.reload(); await p.waitForSelector("#atMsgs", { timeout: 8000 }).catch(async () => { await p.fill("#usuario", "robert@x.com"); await p.fill("#senha", "x"); await p.click("#btnEntrar"); await p.waitForSelector("#atMsgs", { timeout: 8000 }); }); await p.waitForTimeout(600); e = await ligada(); S.ok(e.tc && e.cls, `${tag} depois de recarregar a escolha é lembrada: ${JSON.stringify(e)}`);
    // só sai quando o usuário pede (botão)
    await p.keyboard.press("Escape"); await p.waitForTimeout(400); e = await ligada(); S.ok(!e.tc && !e.cls && !e.html, `${tag} Esc sai da tela cheia: ${JSON.stringify(e)}`);
    S.ok(!(p._erros || []).length, `${tag} erros de script: ${p._erros}`); await ctx.close();
  }
  await b.close(); S.fim();
})();
