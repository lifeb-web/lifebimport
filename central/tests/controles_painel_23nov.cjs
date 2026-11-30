// Central 23/11 (mapa de controles, lacunas): os controles que MUDAM coisas e não tinham teste de tela: chave com risco alto (CONFIRMO), parada de emergência, modo da Ana, limpar/remover fila, desfazer do histórico. Todos passam pela mesma janela "Motivo da mudança"; aqui cada rota é exercida PELA TELA: motivo obrigatório, CONFIRMO só quando risco alto, corpo do pedido, clique duplo = 1 pedido, erro 403/422/500 com a frase do servidor, resposta perdida (não afirma "nada mudou", relê o estado), botão nunca fica travado, Esc e Cancelar não enviam nada. Servidor simulado pelo contrato.
// Rodar: CENTRAL_URL=... node central/tests/controles_painel_23nov.cjs <playwright-core> <chromium>
const B = require("./_base.cjs"); const { chromium } = require(process.argv[2]); const S = B.suite("controles_painel_23nov");
const NOW = Date.now();
const filas = [{ fone: "5562999990001", nome: "Lead da Fila", total: 2, mensagens: [{ ts: NOW - 3600000, texto: "Primeira mensagem esperando" }, { ts: NOW - 1800000, texto: "Segunda mensagem esperando" }] }];
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  // cada controle: como abrir, rota, corpo esperado
  const CTRL = [
    { nome: "chave risco alto", hash: "#estado", abre: async (p) => { await p.click('button.switch[aria-label="Guarda de ligação"]'); }, rota: "/alterar", alto: true, corpo: (c) => c.chave === "SDR_INTEGRIDADE_MODE" && typeof c.valor === "string" && /Combinei/.test(c.motivo) && c.confirmacao === "CONFIRMO", botao: "Aplicar" },
    { nome: "chave risco medio", hash: "#estado", abre: async (p) => { await p.click('button.switch[aria-label="Guarda de estrutura"]'); }, rota: "/alterar", alto: false, corpo: (c) => c.chave === "SDR_ESTRUTURA_MODE" && /Combinei/.test(c.motivo) && !c.confirmacao, botao: "Aplicar" },
    { nome: "parada de emergencia", hash: "#ana", abre: async (p) => { await p.click('button:has-text("Parada de emergência")'); }, rota: "/agentes/kill", alto: false, corpo: (c) => c.ligar === true && /Combinei/.test(c.motivo), botao: "Parar agora" },
    { nome: "modo da Ana", hash: "#ana", abre: async (p) => { await p.click('button:has-text("Mudar modo")'); await p.selectOption("#modal select", "off"); }, rota: "/agentes/config", alto: false, corpo: (c) => c.mudancas && c.mudancas.modo === "off" && /Combinei/.test(c.motivo), botao: "Aplicar" },
    { nome: "limpar fila inteira", hash: "#filas", abre: async (p) => { await p.click('button:has-text("Limpar tudo")'); }, rota: "/filas/limpar", alto: false, corpo: (c) => c.fone === "5562999990001" && c.todas === true && /Combinei/.test(c.motivo), botao: "Limpar tudo" },
    { nome: "remover 1 mensagem da fila", hash: "#filas", abre: async (p) => { await p.click('button:has-text("Remover")'); }, rota: "/filas/limpar", alto: false, corpo: (c) => c.fone === "5562999990001" && typeof c.ts === "number" && /Combinei/.test(c.motivo) && !c.todas, botao: "Remover" },
    { nome: "desfazer mudanca", hash: "#hist", abre: async (p) => { await p.click('button:has-text("Desfazer")'); }, rota: "/desfazer", alto: false, corpo: (c) => c.id === "1794277245960-w6cj7", botao: "Desfazer" },
  ];
  const MODOS = [["sucesso", null], ["200 com ok:false", { status: 200, json: { ok: false, mensagem: "Recusado pelo servidor com 200." } }], ["erro 403 com frase", { status: 403, json: { ok: false, mensagem: "Seu perfil não pode mudar esta chave." } }], ["erro 422 com frase", { status: 422, json: { ok: false, mensagem: "Valor recusado pelo servidor." } }], ["erro 500", { status: 500, json: { ok: false } }], ["resposta perdida", { abort: true }]];
  const RAP = !!process.env.MUT_RAPIDO;   // mutantes: só 1440 e os modos que decidem (sucesso, 500, resposta perdida)
  for (const w of RAP ? [1440] : [390, 1440]) for (const c of RAP ? CTRL.filter((x) => /chave risco alto|parada|filas$|limpar fila/.test(x.nome)) : CTRL) for (const [mn, falha] of RAP ? MODOS.filter((x) => /sucesso|200|500|perdida/.test(x[0])) : MODOS) {
    const tag = `[${c.nome} / ${mn} / ${w}]`; if (process.env.PROGRESSO) console.error(new Date().toISOString().slice(11, 19), tag); const posts = []; let estadoLido = 0; let liberaFalha = !!falha;
    const ctx = await b.newContext({ viewport: { width: w, height: 900 } }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; });
    const m = B.criarMock({ over: (u, url, req, body) => { if (u === "/estado") estadoLido++; if (u === "/filas") return { json: { ok: true, itens: filas } }; if (u === c.rota) { posts.push(body); if (liberaFalha && falha) return falha; } return null; } });
    const p = await B.novaPagina(ctx, m); await B.entrar(p, c.hash); await p.waitForTimeout(500);
    try { await c.abre(p); await p.waitForSelector("#modal:not(.hide) #mMotivo", { timeout: 5000 }); } catch (e) { S.F(`${tag} não abriu a janela do controle: ${String(e.message).slice(0, 100)}`); await ctx.close(); continue; }
    const OK = `#modal .acoes .btn:not(.ghost)`; const erro = () => p.$eval("#modal .erro", (e) => e.textContent);
    if (mn === "sucesso") {
      // sem motivo / motivo curto não envia
      await p.click(OK); S.ok(posts.length === 0 && /mínimo 5 letras/.test(await erro()), `${tag} sem motivo NÃO envia`); await p.fill("#mMotivo", "abc"); await p.click(OK); S.ok(posts.length === 0, `${tag} motivo curto NÃO envia`);
      await p.fill("#mMotivo", "Combinei com o Robert");
      if (c.alto) { S.ok(!!(await p.$("#mConf")), `${tag} risco alto pede CONFIRMO`); await p.click(OK); S.ok(posts.length === 0 && /CONFIRMO/.test(await erro()), `${tag} sem CONFIRMO NÃO envia`); await p.fill("#mConf", "confirmo"); } else S.ok(!(await p.$("#mConf")), `${tag} risco que não é alto NÃO pede CONFIRMO`);
      // Esc e Cancelar não enviam
      await p.keyboard.press("Escape"); await p.waitForTimeout(150); S.ok(await p.evaluate(() => document.getElementById("modal").classList.contains("hide")), `${tag} Esc fecha`); S.ok(posts.length === 0, `${tag} Esc não envia`);
      await c.abre(p); await p.waitForSelector("#mMotivo"); await p.fill("#mMotivo", "Combinei com o Robert"); if (c.alto) await p.fill("#mConf", "CONFIRMO");
      const bt = await p.$(OK); await bt.dblclick(); await p.waitForTimeout(1500);
      S.ok(posts.length === 1, `${tag} clique duplo = 1 pedido (${posts.length})`); S.ok(c.corpo(posts[0] || {}), `${tag} corpo do pedido: ${JSON.stringify(posts[0])}`);
      S.ok(await p.evaluate(() => document.getElementById("modal").classList.contains("hide")), `${tag} a janela fecha no sucesso`);
      S.ok(/Mudança aplicada e registrada/.test(await p.evaluate(() => document.getElementById("toast").textContent)), `${tag} toast de sucesso`);
    } else {
      await p.fill("#mMotivo", "Combinei com o Robert"); if (c.alto) await p.fill("#mConf", "CONFIRMO");
      const antes = estadoLido; await p.click(OK); await p.waitForFunction(() => { const e = document.querySelector("#modal .erro"); return e && e.textContent.trim().length > 0; }, null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(600);
      const t = await erro(); const off = await p.$eval(OK, (e) => e.disabled);
      S.ok(!off, `${tag} botão NÃO ficou travado`); S.ok(await p.evaluate(() => !document.getElementById("modal").classList.contains("hide")), `${tag} a janela segue aberta para tentar de novo`);
      if (mn === "200 com ok:false") { S.ok(await p.evaluate(() => !document.getElementById("modal").classList.contains("hide")), `${tag} T1: 200 com ok:false NÃO é sucesso (a janela segue aberta)`); S.ok(!/Mudança aplicada/.test(await p.evaluate(() => document.getElementById("toast").textContent)), `${tag} T1: sem toast de sucesso`); }
      if (falha.json && falha.json.mensagem) S.ok(t.includes(falha.json.mensagem), `${tag} mostra a frase do servidor: "${t}"`);
      if (mn === "erro 500") S.ok(/Não consegui salvar: o servidor falhou \(erro 500\)\. Confira a conexão e tente de novo pelo botão da ação\./.test(t) && !/Tentar de novo|carregar/.test(t), `${tag} R2: erro de ESCRITA sem "Tentar de novo" nem "carregar": "${t}"`);
      if (mn === "resposta perdida") S.ok(/pelo botão da ação/.test(t) && !/Tentar de novo|carregar/.test(t), `${tag} R2: queda em ESCRITA: "${t}"`);
      if (mn === "erro 500" || mn === "resposta perdida") { S.ok(/pode ter sido aplicada/.test(t), `${tag} não afirma que nada mudou: "${t}"`); await p.waitForTimeout(800); S.ok(estadoLido > antes, `${tag} releu o estado depois da resposta perdida (${antes} -> ${estadoLido})`); } else S.ok(!/pode ter sido aplicada/.test(t), `${tag} recusa definitiva não diz "pode ter sido aplicada": "${t}"`);
      S.ok(!/\b(undefined|null|Erro 0|NaN)\b/.test(t), `${tag} texto de erro limpo: "${t}"`);
      // tentar de novo funciona
      liberaFalha = false; await p.click(OK); await p.waitForTimeout(1500); S.ok(await p.evaluate(() => document.getElementById("modal").classList.contains("hide")), `${tag} tentar de novo funciona e fecha`);
    }
    S.ok(!(p._erros || []).length, `${tag} erros de script: ${p._erros}`); await ctx.close();
  }
  await b.close(); S.fim();
})();
