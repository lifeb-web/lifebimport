// Central 31/12: aba FINANCEIRO (estados, números, ações, segurança de texto, menu por papel, caixa "sem troca" em Usuários). Dados claramente fictícios.
// Rodar (um por vez, nice 19): CENTRAL_URL=http://127.0.0.1:8831/central/ TZ=UTC node central/tests/aba_financeiro_31dez.cjs <playwright-core> <chromium>
const { chromium } = require(process.argv[2]); const B = require("./_base.cjs"); const T = B.suite("aba_financeiro_31dez");
const MAL = '<img src=x onerror="window.__xss=1">Loja Exemplo';
function dados(extra = {}) {
  const base = {
    gerado_em: "2026-12-31T17:40:00Z",
    aprovacoes_pendentes: {
      contatos_indicados: [{ id: "ci1", cnpj: "00000000000491", telefone: "****1234", ref: "r-ci1", indicado_por: "a própria loja", criado_em: "2026-12-31T12:00:00Z" }],
      emails: [{ id: "em1", cnpj: "00000000000572", telefone: "****5678", ref: "r-em1", email: "c***@exemplo.com.br", criado_em: "2026-12-31T12:30:00Z" }],
      numeros_suspensos: [{ telefone: "****7777", ref: "r-susp", desde: "2026-12-30T10:00:00Z" }],
    },
    numeros_que_pediram_parar: [{ telefone: "****9999", ref: "r-parar", desde: "2026-12-30T15:00:00Z" }],
    avisos_pendentes: 0, avisos: { mudo: false },
    lojas: [
      { cnpj: "00000000000191", nome: MAL, estado_geral: "aguardando_pessoa", aguardando_pessoa: true,
        contatos: [{ telefone: "****1111", ref: "r-c1", tem_email: true, estado: "ativo", origem: "cadastro", papel: "financeiro" }, { telefone: "****2222", tem_email: false, estado: "ativo", origem: "indicado", papel: "dono" }],
        boletos: [{ tarefa_id: "t1", nf: "1001", parcela: "2/3", vencimento: "2027-01-05", valor: 1240, estado: "enviada", tentativas: 1, proxima_em: "2027-01-02T12:00:00Z", encerrada: false, ultimo_evento: { descricao: "boleto_enviado", em: "2026-12-31T13:03:00Z" } },
                  { tarefa_id: "t2", nf: "1000", parcela: "1/3", vencimento: "2026-12-05", valor: 1240, estado: "cancelada_pela_loja", encerrada: true, ultimo_evento: "loja_cancelou" }],
        conversa: [{ direcao: "entrada", texto: "Esse boleto eu já paguei <b>semana passada</b>", em: "2026-12-31T15:12:00Z" }, { direcao: "saida", texto: "Certo, vou conferir.", em: "2026-12-31T15:13:00Z", destino_final: "****1111" }],
        pessoas: [{ id: "pessoa:1", cnpj: "00000000000191", motivo: "contestado", tipo: "devolucao", tarefas: ["t1"], detalhe: MAL + " disse: já paguei", criado_em: "2026-12-31T15:12:00Z", resolvido: false }] },
      { cnpj: "00000000000272", nome: "Perfumaria Exemplo Dois", estado_geral: "aguardando_confirmacao", contatos: [{ telefone: "****3333", ref: "r-c3", tem_email: true, estado: "ativo", origem: "cadastro", papel: "financeiro" }],
        boletos: [{ tarefa_id: "t3", nf: "1002", parcela: "1/1", vencimento: "2027-01-06", valor: 2980.5, estado: "enviada", tentativas: 2, ultimo_evento: { descricao: "boleto_enviado", em: "2026-12-31T10:03:00Z" } }], conversa: [], pessoas: [] },
      { cnpj: "00000000000353", nome: "Farmácia Exemplo Três", estado_geral: "concluida", contatos: [], boletos: [{ tarefa_id: "t4", nf: "1003", parcela: "1/2", vencimento: "2027-01-07", valor: 860, estado: "confirmada", encerrada: true, ultimo_evento: "loja_confirmou" }], conversa: [], pessoas: [] },
      { cnpj: "00000000000434", nome: "Drogaria Exemplo Quatro", estado_geral: "parada_por_dados", contatos: [], boletos: [{ tarefa_id: "t5", nf: "1004", parcela: "3/3", vencimento: "2027-01-08", valor: 3415.9, estado: "nova", bloqueio: "boleto_nao_chegou", motivo: "sem arquivo" }], conversa: [], pessoas: [] },
    ],
    aguardando_pessoa_sem_loja: [{ id: "pessoa:9", cnpj: "00000000009999", motivo: "remetente_desconhecido", tipo: "aviso", tarefas: [], detalhe: "TEXTO INTERNO que não deve aparecer", criado_em: "2026-12-31T16:00:00Z", resolvido: false }],
    falhas_recentes: [{ componente: "envio", mensagem: "Falha de exemplo" }],
  };
  return Object.assign(base, extra);
}
const ok = (d, acoes = []) => ({ ok: true, ligado: true, acoes, dados: d });
const txt = (p, sel) => p.$eval(sel, (e) => e.textContent);
const N = (s) => String(s).replace(/\u00a0/g, " ");
async function abrir(b, opts = {}, hash = "#financeiro", w = 1440) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
  const estado = { get: opts.get || (() => ({ json: ok(dados()) })), post: opts.post || (() => ({ json: { ok: true } })) };
  const mock = B.criarMock({ papel: opts.papel, over: async (u, url, req, body) => {
    if (opts.papeis && u === "/papeis") return { json: opts.papeis };
    if (u === "/financeiro" && req.method() === "GET") return estado.get(); if (u.startsWith("/financeiro/acao/")) return estado.post(u, body); return null; } });
  const p = await B.novaPagina(ctx, mock); await B.entrar(p, hash); await p.waitForTimeout(400); return { p, mock, ctx };
}
const gets = (m) => m.log.filter((x) => x.m === "GET" && x.u === "/financeiro").length;
const posts = (m) => m.log.filter((x) => x.m === "POST" && x.u.startsWith("/financeiro/acao/"));
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  // 1) não ligado
  { const { p, ctx } = await abrir(b, { get: () => ({ json: { ok: true, ligado: false, mensagem: "O agente ainda não está ligado (exemplo)." } }) });
    T.ok(!!(await p.$("#finOff")), "N1 cartão 'ainda não ligado'"); T.ok(/ainda não está ligado \(exemplo\)/.test(await txt(p, "#finMsgSrv")), "N2 mostra a mensagem do servidor");
    T.ok(!(await p.$("#finKpis")) && !(await p.$(".finK")), "N3 sem números zerados fingindo dado"); T.ok(!(await p.$("#finSelo")) && !(await p.$("#finTrava")), "N4 sem selo nem botão de parar"); await ctx.close(); }
  // 2) ligado com dados
  { const { p, mock, ctx } = await abrir(b); await p.waitForSelector("#finKpis");
    const n = await p.$$eval(".finK b", (l) => l.map((x) => x.textContent)); T.ok(JSON.stringify(n) === JSON.stringify(["2", "2", "1", "1"]), "D1 números esperando/enviados/confirmados/parados: " + n);
    T.ok(/Envios ligados/.test(await txt(p, "#finSelo")) && /Parar todos os envios/.test(await txt(p, "#finTrava")), "D2 selo ligado e botão Parar");
    T.ok(/Precisa de você/.test(await txt(p, "#finPrecisa")) && (await p.$$("#finPrecisa .finIt")).length === 2 && !/TEXTO INTERNO/.test(await txt(p, "#finPrecisa")) && /Mensagem de número desconhecido/.test(await txt(p, "#finPrecisa")), "D3 duas pendências (uma de loja, outra sem loja) e texto interno do motivo sem fala da loja não aparece");
    const tab = N(await txt(p, "#finTab")); T.ok(/05\/01\/2027/.test(tab) && /R\$ 1\.240,00/.test(tab) && /R\$ 2\.980,50/.test(tab) && /NF 1001 · 2\/3/.test(tab), "D4 vencimento dd/mm/aaaa, valor em R$, NF e parcela");
    T.ok(/Enviado, esperando a loja/.test(tab) && /Confirmado pela loja/.test(tab) && /Parado: boleto nao chegou|Parado: boleto não chegou/i.test(tab) && /Cancelada pela loja/.test(tab), "D5 selos de situação (conhecidos e desconhecido com _ trocado)");
    const chips = await p.$$eval(".finChips .chip", (l) => l.map((x) => x.textContent)); T.ok(chips[0] === "Todas 4" && chips.some((c) => /Paradas 1/.test(c)) && chips.some((c) => /Concluídas 1/.test(c)), "D6 filtros com contagem: " + chips);
    await p.click(".finChips .chip[data-f='concluida']"); T.ok((await p.$$("#finTab tr[data-loja]")).length === 1, "D7 filtro por situação");
    await p.click(".finChips .chip[data-f='todas']"); await p.fill("#finBusca", "000000000002"); T.ok((await p.$$("#finTab tr[data-loja]")).length === 1 && /Perfumaria/.test(await txt(p, "#finTab")), "D8 busca por CNPJ");
    await p.fill("#finBusca", "farmacia"); T.ok((await p.$$("#finTab tr[data-loja]")).length === 1, "D9 busca por nome sem acento"); await p.fill("#finBusca", "");
    await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finDet .finConv"); const det = await txt(p, ".finDet");
    T.ok(/Esse boleto eu já paguei <b>semana passada<\/b>/.test(det) && /Certo, vou conferir\./.test(det) && /\*\*\*\*1111/.test(det) && /\*\*\*\*2222/.test(det), "D10 Ver conversa abre a loja com conversa e contatos mascarados");
    T.ok((await p.$$eval(".finMs.loja", (l) => l.length)) === 1 && (await p.$$eval(".finMs.agente", (l) => l.length)) === 1, "D12 direção loja/agente");
    T.ok(p._erros === undefined, "D13 sem erro de JavaScript: " + JSON.stringify(p._erros)); await ctx.close(); }
  // 3) envios parados
  { const { p, ctx } = await abrir(b, { get: () => ({ json: ok(dados({ trava_parar: true })) }) }); await p.waitForSelector("#finSelo");
    T.ok(/Envios parados por uma pessoa/.test(await txt(p, "#finSelo")) && /Voltar a enviar/.test(await txt(p, "#finTrava")) && !!(await p.$("#finParado")), "P1 selo vermelho, frase e botão Voltar a enviar"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { get: () => ({ json: ok(dados({ avisos: { mudo: true, seguidas: 3, desde: "2026-12-31T10:00:00Z" } })) }) }); await p.waitForSelector("#finSelo");
    T.ok(/avisos não estão sendo entregues/.test(await txt(p, "#finSelo")) && /não resolve este caso/.test(await txt(p, "#finMudoAuto")) && /3 falhas seguidas/.test(await txt(p, "#finMudoAuto")) && /Parar todos os envios/.test(await txt(p, "#finTrava")) && !(await p.$("#finParado")), "P2 agente parou sozinho: selo vermelho, explica que Voltar a enviar não resolve e não oferece Voltar a enviar"); await ctx.close(); }
  // 4) erro e tentar de novo
  { let falha = true; const { p, ctx } = await abrir(b, { get: () => (falha ? { status: 502, json: { ok: false, ligado: true, mensagem: "Agente fora do ar (exemplo)." } } : { json: ok(dados()) }) }); await p.waitForSelector("#finErro");
    T.ok(/Agente fora do ar \(exemplo\)/.test(await txt(p, "#finErro")) && !!(await p.$("#finRetry")), "E1 mensagem do servidor e botão Tentar de novo"); falha = false; await p.click("#finRetry"); await p.waitForSelector("#finKpis"); T.ok(true, "E2 tentar de novo carrega"); await ctx.close(); }
  // 5) carregando
  { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const mock = B.criarMock({ over: async (u, url, req) => (u === "/financeiro" ? { delay: 1500, json: ok(dados()) } : null) }); const p = await B.novaPagina(ctx, mock); await B.entrar(p, "#financeiro");
    T.ok(!!(await p.$(".fin[aria-busy='true']")) && /Carregando o Financeiro/.test(await txt(p, ".fin")), "C1 estado carregando"); await p.waitForSelector("#finKpis", { timeout: 6000 }); await ctx.close(); }
  // 6) cada botão chama a rota certa com o corpo certo
  { const { p, mock, ctx } = await abrir(b); await p.waitForSelector("#finKpis"); const ult = () => posts(mock).slice(-1)[0];
    await p.click("#finPrecisa .finIt >> nth=0 >> text=Resolvido"); await p.waitForTimeout(300); T.ok(ult() && ult().u === "/financeiro/acao/resolver_pessoa" && JSON.stringify(ult().body) === JSON.stringify({ id: "pessoa:1" }), "B1 resolver_pessoa {id}");
    const aprov = (txt_, i) => p.click(`#finAprov .finIt >> nth=${i} >> text=${txt_}`);
    await aprov("Aprovar", 0); await p.waitForTimeout(250); T.ok(ult().u.endsWith("/aprovar_contato") && ult().body.id === "ci1", "B2 aprovar_contato {id}");
    await aprov("Recusar", 0); await p.waitForTimeout(250); T.ok(ult().u.endsWith("/recusar_contato") && ult().body.id === "ci1", "B3 recusar_contato {id}");
    await aprov("Aprovar", 1); await p.waitForTimeout(250); T.ok(ult().u.endsWith("/aprovar_email") && ult().body.id === "em1", "B4 aprovar_email {id}");
    await aprov("Recusar", 1); await p.waitForTimeout(250); T.ok(ult().u.endsWith("/recusar_email") && ult().body.id === "em1", "B5 recusar_email {id}");
    await aprov("Retomar", 2); await p.waitForTimeout(250); T.ok(ult().u.endsWith("/retomar_numero") && JSON.stringify(ult().body) === JSON.stringify({ ref: "r-susp" }), "B6 retomar_numero {ref} (só ref, sem telefone)");
    const antes = posts(mock).length; await aprov("Liberar de novo", 3); await p.waitForSelector(".finMotivo input"); T.ok(/precisa confirmar de novo/.test(await txt(p, ".finMotivo")), "B7 texto de ajuda do Liberar de novo");
    await p.fill(".finMotivo input", "curto"); await p.click(".finMotivo >> text=Enviar"); T.ok(posts(mock).length === antes && /pelo menos 10 letras/.test(await txt(p, ".finMotivo .erro")), "B8 motivo com menos de 10 letras: avisa e não envia");
    await p.fill(".finMotivo input", "a loja confirmou por telefone"); await p.click(".finMotivo >> text=Enviar"); await p.waitForTimeout(300); T.ok(ult().u.endsWith("/liberar_parar") && JSON.stringify(ult().body) === JSON.stringify({ ref: "r-parar", motivo: "a loja confirmou por telefone" }), "B9 liberar_parar {ref, motivo} sem telefone: " + JSON.stringify(ult().body));
    // trava: pede confirmação antes
    const n0 = posts(mock).length; await p.click("#finTrava"); T.ok(posts(mock).length === n0 && !!(await p.$("#finConf")), "B10 parar pede confirmação e ainda não envia"); await p.click("#finTravaNao"); T.ok(!(await p.$("#finConf")), "B11 cancelar fecha");
    await p.click("#finTrava"); await p.click("#finTravaOk"); await p.waitForTimeout(300); T.ok(ult().u.endsWith("/trava_parar") && ult().body.ligar === true && typeof ult().body.ligar === "boolean", "B12 trava_parar {ligar:true}");
    // reabrir: abre a loja 1
    await p.click("#finTab tr[data-loja='00000000000191'] >> text=Abrir"); await p.waitForSelector(".finDet");
    const btnsReabrirC = await p.$$eval(".finDet button", (l) => l.filter((x) => x.textContent === "Reabrir contato").map((x) => x.disabled)); T.ok(JSON.stringify(btnsReabrirC) === JSON.stringify([false, true]), "B14 contato sem ref: botão desabilitado: " + btnsReabrirC);
    T.ok(/Indisponível nesta versão/.test(await txt(p, ".finDet")), "B15 dica 'indisponível nesta versão' visível");
    await p.click(".finDet button:text('Reabrir contato') >> nth=0"); await p.fill(".finMotivo input", "reabrir porque o telefone voltou"); await p.click(".finMotivo >> text=Enviar"); await p.waitForTimeout(300);
    T.ok(ult().u.endsWith("/reabrir_contato") && ult().body.cnpj === "00000000000191" && ult().body.ref === "r-c1" && ult().body.motivo === "reabrir porque o telefone voltou" && !("telefone" in ult().body), "B16 reabrir_contato {cnpj, ref, motivo}: " + JSON.stringify(ult().body));
    await p.click(".finDet button:text('Reabrir boleto')"); await p.fill(".finMotivo input", "boleto novo gerado no sistema"); await p.click(".finMotivo >> text=Enviar"); await p.waitForTimeout(300);
    T.ok(ult().u.endsWith("/reabrir_tarefa") && JSON.stringify(ult().body) === JSON.stringify({ tarefa_id: "t2", motivo: "boleto novo gerado no sistema" }), "B17 reabrir_tarefa {tarefa_id, motivo} (só boleto encerrado tem o botão)");
    T.ok((await p.$$eval(".finDet button", (l) => l.filter((x) => x.textContent === "Reabrir boleto").length)) === 1, "B18 boleto em andamento não tem Reabrir");
    // depois de sucesso recarrega
    T.ok(gets(mock) >= 8, "B19 recarrega os dados depois de cada ação com sucesso (GETs: " + gets(mock) + ")");
    const nv = posts(mock).length; await p.click("#finTrava"); await p.click("#finTravaOk"); await p.waitForTimeout(300); T.ok(posts(mock).length === nv + 1, "B20 nova confirmação funciona"); await ctx.close(); }
  // 7) trava desligar
  { const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(dados({ trava_parar: true })) }) }); await p.waitForSelector("#finTrava"); await p.click("#finTrava"); await p.click("#finTravaOk"); await p.waitForTimeout(300); T.ok(posts(mock).slice(-1)[0].body.ligar === false, "B21 Voltar a enviar manda {ligar:false}"); await ctx.close(); }
  // 8) recusa do servidor: mostra a mensagem e não mostra sucesso
  for (const [st, js] of [[422, { ok: false, mensagem: "Recusado pelo agente (exemplo)." }], [200, { ok: false, mensagem: "Não era para fazer (exemplo)." }], [200, {}]]) {
    const { p, mock, ctx } = await abrir(b, { post: () => ({ status: st, json: js }) }); await p.waitForSelector("#finKpis"); const g0 = gets(mock);
    await p.click("#finPrecisa .finIt >> nth=0 >> text=Resolvido"); await p.waitForTimeout(400);
    const to = await p.$eval("#toast", (e) => e.textContent); const er = await txt(p, "#finPrecisa .finIt >> nth=0 >> .erro"); const esperado = js.mensagem || "O agente não confirmou";
    T.ok(to.indexOf(esperado.slice(0, 12)) >= 0 && er.indexOf(esperado.slice(0, 12)) >= 0, `R1 recusa ${st}/${JSON.stringify(js)}: mostra a mensagem (toast e na linha): ${to} | ${er}`);
    T.ok(!/resolvido\./i.test(to) && gets(mock) === g0, "R2 não mostra 'feito' e não recarrega como se tivesse dado certo");
    T.ok(!(await p.$eval("#finPrecisa .finIt >> nth=0 >> button:text('Resolvido')", (e) => e.disabled)), "R3 botão volta a ficar disponível"); await ctx.close(); }
  // 9) sem ref
  { const d = dados(); delete d.aprovacoes_pendentes.numeros_suspensos[0].ref; delete d.numeros_que_pediram_parar[0].ref; const { p, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finAprov");
    const bt = await p.$$eval("#finAprov button", (l) => l.filter((x) => /Retomar|Liberar de novo/.test(x.textContent)).map((x) => [x.disabled, x.title])); T.ok(bt.length === 2 && bt.every((x) => x[0] && /Indisponível nesta versão/.test(x[1])), "S1 sem ref: Retomar e Liberar de novo desabilitados com dica: " + JSON.stringify(bt));
    T.ok((await txt(p, "#finAprov")).split("Indisponível nesta versão").length === 3, "S2 dica também visível no texto (celular)"); await ctx.close(); }
  // 10) texto malicioso
  { const { p, ctx } = await abrir(b); await p.waitForSelector("#finKpis"); const tudo = async () => ({ img: await p.$$eval("#conteudo img", (l) => l.length), x: await p.evaluate(() => window.__xss), t: await p.$eval("#conteudo", (e) => e.textContent) });
    let r = await tudo(); T.ok(r.img === 0 && !r.x && r.t.indexOf('<img src=x onerror="window.__xss=1">Loja Exemplo') >= 0, "X1 nome e fala de loja aparecem como texto, sem virar elemento"); await p.click("#finTab tr[data-loja='00000000000191'] >> text=Abrir"); await p.waitForTimeout(200); r = await tudo();
    T.ok(r.img === 0 && !r.x && (await p.$$eval(".finConv b", (l) => l.length)) === 0, "X2 conversa aberta: <b> da mensagem não vira elemento"); await ctx.close(); }
  { const s = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8"); const blk = s.slice(s.indexOf("/*FINANCEIRO-INI*/"), s.indexOf("/*FINANCEIRO-FIM*/")); T.ok(blk.length > 1000 && !/innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|document\.write/.test(blk), "X3 bloco do Financeiro sem innerHTML nem armazenamento no aparelho"); }
  // 11) menu por papel
  { const abas = [{ id: "inicio", nome: "Início e atalhos" }, { id: "financeiro", nome: "Financeiro" }, { id: "conta", nome: "Minha conta" }, { id: "estado", nome: "Bia" }];
    const papeis = { ok: true, v: 1, abas, areas: [], meuPapelNome: "Financeiro", minhasAbas: ["inicio", "financeiro", "conta"], papeis: [{ id: "financeiro", nome: "Financeiro", abas: ["inicio", "financeiro", "conta"], areas: [], embutido: false }] };
    const { p, mock, ctx } = await abrir(b, { papel: "financeiro", papeis }, "#inicio"); await p.click("#nav a[data-aba='financeiro']"); await p.waitForSelector("#finKpis"); await p.waitForTimeout(600);
    const nav = await p.$$eval("#nav a[data-aba]", (l) => l.map((x) => x.getAttribute("data-aba"))); T.ok(JSON.stringify(nav) === JSON.stringify(["inicio", "financeiro", "conta"]), "M1 papel só com financeiro vê só 3 itens: " + nav);
    const proibidas = mock.log.filter((x) => x.m === "GET" && ["/estado", "/historico", "/filas", "/calendario", "/agentes"].some((r) => x.u.startsWith(r))); T.ok(proibidas.length === 0, "M2 não pede dados de outras abas: " + proibidas.map((x) => x.u));
    T.ok(!/Não consegui (atualizar|carregar)|erro 40|Seu perfil não pode/.test(await txt(p, "#conteudo")), "M3 nenhuma mensagem de erro de outra aba na tela"); T.ok(/Financeiro/.test(await txt(p, "#titulo")), "M4 título da aba"); await ctx.close(); }
  { const { p, mock, ctx } = await abrir(b, { papel: "sdr" }, "#financeiro"); await p.waitForTimeout(500);
    const nav = await p.$$eval("#nav a[data-aba]", (l) => l.map((x) => x.getAttribute("data-aba"))); T.ok(nav.indexOf("financeiro") < 0, "M5 sdr não vê a aba no menu"); T.ok(gets(mock) === 0 && !(await p.$(".fin")), "M6 sdr abrindo #financeiro não carrega nem desenha a aba"); await ctx.close(); }
  for (const papel of ["robert", "admin"]) { const { p, ctx } = await abrir(b, { papel }, "#inicio"); const nav = await p.$$eval("#nav a[data-aba]", (l) => l.map((x) => x.getAttribute("data-aba"))); T.ok(nav.indexOf("financeiro") >= 0, "M7 " + papel + " vê a aba"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, {}, "#inicio"); const grupos = await p.$$eval("#nav .grp", (l) => l.map((x) => x.textContent)); T.ok(grupos.indexOf("Financeiro") >= 0, "M8 grupo Financeiro no menu"); await ctx.close(); }
  // 12) Usuários: caixa "sem troca"
  { for (const marcar of [true, false]) { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const mock = B.criarMock({}); const p = await B.novaPagina(ctx, mock); await B.entrar(p, "#usuarios"); await p.waitForSelector("#uCriar");
      T.ok(!(await p.$eval("#uSemTroca", (e) => e.checked)) && /Não exigir troca de senha no primeiro acesso/.test(await txt(p, ".usuSemTroca")), "U1 caixa existe e vem desmarcada");
      await p.fill("#uUsuario", "teste." + (marcar ? "a" : "b") + "@exemplo.com"); await p.fill("#uNome", "Teste"); await p.selectOption("#uPapel", "admin"); await p.fill("#uSenha", "Senha12345abc"); if (marcar) await p.check("#uSemTroca"); await p.click("#uCriar"); await p.waitForTimeout(400);
      const c = mock.log.filter((x) => x.m === "POST" && x.u === "/usuarios").slice(-1)[0]; T.ok(c && c.body.criar === true && (marcar ? c.body.semTroca === true : !("semTroca" in c.body)), `U2 marcada=${marcar}: corpo ${JSON.stringify(Object.assign({}, c && c.body, { senha: "***" }))}`); await ctx.close(); } }

  // 13) respostas REAIS do agente (copiadas de financeiro_real_1.json e financeiro_real_2.json)
  const R1 = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "financeiro_real_1.json"), "utf8")), R2 = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "financeiro_real_2.json"), "utf8"));
  const clone = (x) => JSON.parse(JSON.stringify(x));
  { const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(clone(R1)) }) }); await p.waitForSelector("#finKpis");
    const n = await p.$$eval(".finK b", (l) => l.map((x) => x.textContent)); T.ok(JSON.stringify(n) === JSON.stringify(["5", "0", "0", "1"]), "RA1 números reais: " + n);
    T.ok(/Envios parados por uma pessoa/.test(await txt(p, "#finSelo")) && /Voltar a enviar/.test(await txt(p, "#finTrava")), "RA2 trava_parar=true: parado por uma pessoa");
    const pr = N(await txt(p, "#finPrecisa")); T.ok((await p.$$("#finPrecisa .finIt")).length === 5 && /Não achamos telefone desta loja/.test(pr) && /Chegou mensagem de um número que não conhecemos/.test(pr) && !/Cnpj/.test(pr) && /NF 2002 · parcela/.test(pr) && /\(3 boletos\)/.test(pr), "RA3 5 linhas (itens iguais agrupados), motivos com rótulo humano e NF/parcela");
    T.ok(!/nenhuma fonte|Mensagem de número que o agente não conhece/.test(pr), "RA4 detalhe técnico não aparece");
    const tab = N(await txt(p, "#finTab")); T.ok(/Não entregue/.test(tab) && /Devolvido para uma pessoa/.test(tab) && /Parado: aguardando o arquivo do boleto/.test(tab) && /Boleto recebido do sistema/.test(tab) && /NF 1001 · parcela 1/.test(tab) && /30\/03\/2027/.test(tab) && /R\$ 1\.044,54/.test(tab) && /30\/12\/2026 09:00/.test(tab) && /Não achamos telefone desta loja: nenhuma das nossas bases/.test(tab), "RA5 tabela com rótulos de ev, bloqueio objeto, parcela número, estado nao_entregue");
    T.ok(!/\[object Object\]|undefined|null|_/.test(tab.replace(/CNPJ/g, "")), "RA6 nada de [object Object], undefined, null ou _ na tabela");
    T.ok(/Liberar de novo/.test(await txt(p, "#finAprov")) && !(await p.$eval("#finAprov button:text('Liberar de novo')", (e) => e.disabled)), "RA7 quem pediu para parar (nível de cima) com botão habilitado");
    const fx = N(await p.$eval("#finFalhas", (e) => e.textContent)); T.ok(/recusada por segurança porque a tarefa já estava em outro estado/.test(fx) && /Falhas recentes do agente \(2\)/.test(fx) && !/cernex_post|Cernex post|Estado|09:00|30\/12\/2026/.test(fx.replace(/O Cernex diz[^.]*\./, "")) && (await p.$$eval("#finFalhas .finFalha", (l) => l.every((x) => x.children.length === 1))), "RA8 falhas recentes: só a frase do agente, sem componente nem hora");
    T.ok(p._erros === undefined, "RA9 sem erro de JavaScript: " + JSON.stringify(p._erros)); await ctx.close(); }
  const comJanela = (d, ate) => { d.lojas.forEach((l) => l.contatos.forEach((c) => { c.pode_responder_ate = ate; })); return d; };
  { const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(comJanela(clone(R2), new Date(Date.now() + 3 * 3600e3).toISOString())) }) }); await p.waitForSelector("#finKpis");
    const n = await p.$$eval(".finK b", (l) => l.map((x) => x.textContent)); T.ok(JSON.stringify(n) === JSON.stringify(["4", "0", "0", "0"]), "RB1 números reais da conversa: " + n);
    T.ok(/Envios ligados/.test(await txt(p, "#finSelo")) && !(await p.$("#finRespSaem")), "RB2 selo ligado (config, trava e mudo falsos), sem a frase de respostas");
    const pr = N(await txt(p, "#finPrecisa")); T.ok(/A loja contestou o boleto/.test(pr) && /Um e-mail da loja espera aprovação/.test(pr) && /Um número respondeu algo que o sistema não entende/.test(pr) && /A loja escreveu algo que precisa de uma pessoa/.test(pr) && /“esse boleto eu ja paguei semana passada, pode conferir\?”/.test(pr) && /“manda para o meu contador no \*\*\*\*2222”/.test(pr), "RB3 motivos humanos; fala da loja entre aspas só em contestado e resposta_para_pessoa");
    T.ok(!/O e-mail \*\*\*@\*\*\*|Resposta não automática|nada é enviado/.test(pr), "RB3b detalhe técnico dos outros motivos não aparece");
    T.ok(/Nada esperando aprovação/.test(await txt(p, "#finAprov")), "RB4 pedido de e-mail e número em espera aparecem só em Precisa de você (um lugar só)");
    T.ok(/Loja contestou/.test(N(await txt(p, "#finTab"))), "RB4b estado contestada");
    T.ok((await p.$$("#finPrecisa .finIt")).length === 4 && n[0] === "4", "RB4c número do topo = linhas da lista (4)");
    const ult = () => posts(mock).slice(-1)[0], corpos = () => posts(mock).map((x) => x.u.replace("/financeiro/acao/", "") + ":" + JSON.stringify(x.body));
    await p.click("#finPrecisa .finIt:has-text('Um e-mail da loja') >> text=Aprovar e-mail"); await p.waitForTimeout(500);
    T.ok(corpos().length === 2 && corpos()[0] === 'aprovar_email:{"id":"b8fc02ec11ae"}' && /^resolver_pessoa:\{"id":"pessoa:00000000000100:email_para_aprovar:[0-9a-f]+"\}$/.test(corpos()[1]), "RB5 Aprovar e-mail: aprovar_email com o id do pedido e depois resolver_pessoa: " + corpos());
    const n0 = posts(mock).length; await p.click("#finPrecisa .finIt:has-text('Um e-mail da loja') >> text=Recusar e-mail"); await p.waitForTimeout(500); T.ok(posts(mock)[n0].u.endsWith("/recusar_email") && posts(mock)[n0 + 1].u.endsWith("/resolver_pessoa"), "RB5b Recusar e-mail: recusar_email e depois resolver_pessoa");
    const n1 = posts(mock).length; await p.click("#finPrecisa .finIt:has-text('Um número respondeu') >> text=/Retomar envios a /"); await p.waitForTimeout(500);
    T.ok(posts(mock)[n1].u.endsWith("/retomar_numero") && JSON.stringify(posts(mock)[n1].body) === JSON.stringify({ ref: "PdynsQLhKV2UxkAT5OLfDK" }) && posts(mock)[n1 + 1].u.endsWith("/resolver_pessoa") && posts(mock).length === n1 + 2, "RB6 Retomar envios: retomar_numero com o ref e depois resolver_pessoa");
    const n2 = posts(mock).length; await p.click("#finPrecisa .finIt:has-text('Um número respondeu') >> text=Manter pausado e tirar da lista"); await p.waitForTimeout(400); T.ok(posts(mock).length === n2 + 1 && posts(mock)[n2].u.endsWith("/resolver_pessoa"), "RB6b Manter pausado: só resolver_pessoa");
    T.ok(/Leia a resposta, responda à loja e depois libere o número\./.test(await txt(p, "#finPrecisa")), "RB6c texto de ajuda");
    await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finDet .finConv"); await p.waitForSelector(".finDet .finResp");
    const det = N(await txt(p, ".finDet")); T.ok(/Este número recebe os boletos/.test(det) && /Sim, recebe/.test(det) && /esse boleto eu ja paguei/.test(det) && /Número confirmado/.test(det) && /anexo: 9001-1_0001234567\.pdf/.test(det) && /mensagem padrão/.test(det) && /toque em botão/.test(det), "RB7 Ver conversa leva à loja aberta com conversa e caixa de resposta");
    T.ok(/motivo: a loja contestou o boleto/.test(det), "RB8 boleto contestado com motivo humano");
    T.ok(!(await p.$eval(".finResp textarea", (e) => e.disabled)), "RB9 com pode_responder_ate no futuro vindo do arquivo: caixa habilitada"); await ctx.close(); }
  { const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(comJanela(clone(R2), new Date(Date.now() - 3600e3).toISOString())) }) }); await p.waitForSelector("#finKpis"); await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finResp");
    T.ok(await p.$eval(".finResp textarea", (e) => e.disabled) && await p.$eval(".finRespBt", (e) => e.disabled) && /A loja não escreveu nas últimas 24 horas/.test(await txt(p, ".finResp")), "RB10 janela vencida: caixa e botão desabilitados com a explicação"); await ctx.close(); }
  // agrupamento e itens especiais
  { const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(clone(R1)) }) }); await p.waitForSelector("#finKpis"); const blocos = await p.$$eval("#finPrecisa .finLoja", (l) => l.map((x) => [x.querySelector(".finLojaNome").textContent, x.querySelectorAll(".finIt").length]));
    T.ok(blocos.length === 5 && blocos.every((x) => x[1] === 1) && blocos.some((x) => x[0] === "Sem loja identificada"), "G1 um bloco por loja (4 lojas + Sem loja identificada), uma linha cada: " + JSON.stringify(blocos));
    const tres = await txt(p, "#finPrecisa .finLoja:has-text('TESTE TRES') .finIt"); T.ok(/\(3 boletos\)/.test(tres) && /NF 2002 · parcela 1, NF 2002 · parcela 2, NF 2002 · parcela 3|NF 2002 · parcela 2, NF 2002 · parcela 1, NF 2002 · parcela 3/.test(N(tres)), "G2 três itens iguais viram uma linha '(3 boletos)': " + tres);
    await p.click("#finPrecisa .finLoja:has-text('TESTE TRES') >> text=Resolvido"); await p.waitForTimeout(500); const rs = posts(mock); T.ok(rs.length === 3 && rs.every((x) => x.u.endsWith("/resolver_pessoa")) && new Set(rs.map((x) => x.body.id)).size === 3, "G3 um clique resolve os 3: " + rs.map((x) => x.body.id));
    T.ok(!/nenhuma fonte|Mensagem de número que o agente não conhece/.test(await txt(p, "#finPrecisa")), "G4 detalhe técnico dos motivos sem fala da loja não aparece");
    const k = Number(await txt(p, ".finK b")); T.ok(k === (await p.$$("#finPrecisa .finIt")).length, "G5 número do topo = linhas da lista (real 1): " + k); await ctx.close(); }
  { const d = clone(R2); d.aprovacoes_pendentes.emails.push({ id: "outro", cnpj: "00000000000999", telefone: "****0000", ref: "rx", email: "z***@exemplo.test", criado_em: "2026-12-30T12:00:00Z" }); d.lojas[1].contatos[0].ref = "";
    const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finKpis");
    T.ok(/z\*\*\*@exemplo\.test/.test(await txt(p, "#finAprov")) && !/c\*\*\*@exemplo\.test/.test(await txt(p, "#finAprov")), "G6 só o pedido de e-mail SEM item em Precisa de você aparece em Aprovações");
    const bt = await p.$$eval("#finPrecisa .finIt:has-text('Um número respondeu') button", (l) => l.map((x) => x.textContent)); T.ok(bt.length === 2 || bt.length === 1, "G7b botões do número em espera: " + bt); await ctx.close(); }
  { const d = clone(R2); d.lojas[1].contatos = []; d.aprovacoes_pendentes.numeros_suspensos = []; const { p, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finKpis");
    const bt = await p.$$eval("#finPrecisa .finIt:has-text('Um número respondeu') button", (l) => l.map((x) => x.textContent)); T.ok(JSON.stringify(bt) === JSON.stringify(["Manter pausado e tirar da lista"]), "G8 sem ref: só 'Manter pausado e tirar da lista': " + bt); await ctx.close(); }
  { const d = clone(R2); d.aprovacoes_pendentes.emails = []; const { p, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finKpis");
    const bt = await p.$$eval("#finPrecisa .finIt:has-text('Um e-mail da loja') button", (l) => l.map((x) => x.textContent)); T.ok(JSON.stringify(bt) === JSON.stringify(["Resolvido"]), "G9 e-mail sem pedido correspondente: só 'Resolvido': " + bt); await ctx.close(); }
  // falha no meio da sequência
  { const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(clone(R2)) }), post: (u) => (u.endsWith("resolver_pessoa") ? { status: 422, json: { ok: false, mensagem: "Pessoa não encontrada (exemplo)." } } : { json: { ok: true } }) }); await p.waitForSelector("#finKpis");
    await p.click("#finPrecisa .finIt:has-text('Um e-mail da loja') >> text=Aprovar e-mail"); await p.waitForTimeout(600); const to = await p.$eval("#toast", (e) => e.textContent);
    T.ok(/Parte já feita \(1 de 2\)/.test(to) && /Pessoa não encontrada/.test(to) && !/aprovado\./i.test(to), "G10 falha no 2º passo: diz que a 1ª parte foi feita e mostra a mensagem, sem 'aprovado'"); await ctx.close(); }
  // estados dos envios (3 motivos)
  { const casos = [[{ parado_por_configuracao: true }, /trava de emergência do sistema/, false], [{ parado_por_configuracao: true, trava_parar: true, avisos: { mudo: true } }, /trava de emergência do sistema/, false], [{ trava_parar: true }, /parados por uma pessoa/, true], [{ avisos: { mudo: true } }, /avisos não estão sendo entregues/, true], [{}, /Envios ligados/, true]];
    for (const [extra, re, temBotao] of casos) { const { p, ctx } = await abrir(b, { get: () => ({ json: ok(dados(extra)) }) }); await p.waitForSelector("#finSelo"); const t = await txt(p, "#finSelo"); const parado = !/Envios ligados/.test(t);
      T.ok(re.test(t), "ES1 selo " + JSON.stringify(extra) + ": " + t); T.ok(!!(await p.$("#finTrava")) === temBotao, "ES2 botão de parar/voltar " + (temBotao ? "existe" : "NÃO existe") + " em " + JSON.stringify(extra));
      T.ok(!!(await p.$("#finRespSaem")) === parado && (!parado || /Respostas escritas por você às lojas continuam saindo\./.test(await txt(p, "#finRespSaem"))), "ES3 frase das respostas só quando parado: " + JSON.stringify(extra));
      if (extra.parado_por_configuracao) T.ok(/Só quem cuida do sistema consegue religar\. Os botões desta tela não desfazem essa parada\./.test(await txt(p, "#finParadoConfig")), "ES4 frase da trava de emergência"); await ctx.close(); }
    { const d = dados({ trava_parar: true }); delete d.parado_por_configuracao; const { p, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finSelo"); T.ok(/por uma pessoa/.test(await txt(p, "#finSelo")) && !!(await p.$("#finTrava")), "ES5 agente antigo sem parado_por_configuracao = falso"); await ctx.close(); } }
  // 14) caixa de resposta
  const pronto = (mod) => { const d = clone(R2); mod(d.lojas[0].contatos[0], d); return d; };
  const fut = () => new Date(Date.now() + 3 * 3600e3).toISOString();
  { const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(pronto((c) => { c.pode_responder_ate = fut(); })) }) }); await p.waitForSelector("#finKpis"); await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finResp");
    T.ok(!(await p.$eval(".finResp textarea", (e) => e.disabled)) && /Dá para responder até \d\d\/\d\d\/\d{4} \d\d:\d\d \(regra do WhatsApp: 24 horas depois da última mensagem da loja\)/.test(await txt(p, ".finResp")), "RP1 dentro da janela: habilitada e mostra o prazo");
    await p.fill(".finResp textarea", "a"); await p.click(".finRespBt"); T.ok(/pelo menos 2 letras/.test(await txt(p, ".finResp .erro")) && posts(mock).length === 0, "RP2 texto curto demais: avisa e não envia");
    await p.fill(".finResp textarea", "Oi, vamos conferir"); T.ok(/18\/1000 letras/.test(await txt(p, ".finCont")), "RP3 contador de letras: " + await txt(p, ".finCont"));
    await p.click(".finRespBt"); await p.waitForTimeout(400); const u = posts(mock).slice(-1)[0]; T.ok(u && u.u === "/financeiro/acao/responder_loja" && JSON.stringify(u.body) === JSON.stringify({ cnpj: "00000000000100", ref: "oQ43z6KHzn5VNtmcAPclGb", texto: "Oi, vamos conferir" }), "RP4 responder_loja {cnpj, ref, texto}: " + JSON.stringify(u && u.body));
    T.ok(/Resposta enviada/.test(await p.$eval("#toast", (e) => e.textContent)) && (await p.$eval(".finResp textarea", (e) => e.value)) === "", "RP5 sucesso: avisa e limpa a caixa"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { get: () => ({ json: ok(pronto((c) => { c.pode_responder_ate = new Date(Date.now() - 3600e3).toISOString(); })) }) }); await p.waitForSelector("#finKpis"); await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finResp");
    T.ok(await p.$eval(".finResp textarea", (e) => e.disabled) && /O WhatsApp só deixa responder texto livre nesse prazo/.test(await txt(p, ".finResp")), "RP6 janela vencida: caixa desabilitada com a explicação"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { get: () => ({ json: ok(pronto((c) => { c.pode_responder_ate = fut(); c.estado = "optout"; })) }) }); await p.waitForSelector("#finKpis"); await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finResp");
    T.ok(await p.$eval(".finResp textarea", (e) => e.disabled) && /Este número pediu para parar\./.test(await txt(p, ".finResp")), "RP7 optout: desabilitada mesmo com janela aberta"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { get: () => ({ json: ok(pronto((c) => { c.pode_responder_ate = fut(); c.estado = "invalido"; })) }) }); await p.waitForSelector("#finKpis"); await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finResp");
    T.ok(await p.$eval(".finResp textarea", (e) => e.disabled) && /Este número foi marcado como inválido\./.test(await txt(p, ".finResp")), "RP7b invalido: desabilitada mesmo com janela aberta"); await ctx.close(); }
  for (const [motivo, frase, mens] of [["fora_da_janela_24h", "A loja não escreveu nas últimas 24 horas", ""], ["optout", "Este número pediu para parar.", ""], ["ref_desconhecido", "não conhece mais este número", ""], ["falha_envio", "não aceitou o envio agora", ""], ["resposta_repetida", "Essa mesma resposta acabou de ser enviada a este número. Não mandei de novo.", ""], ["falha_envio", "mensagem pronta do servidor (exemplo)", "mensagem pronta do servidor (exemplo)"]]) {
    const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(pronto((c) => { c.pode_responder_ate = fut(); })) }), post: () => ({ status: 422, json: Object.assign({ ok: false, motivo }, mens ? { mensagem: mens } : {}) }) }); await p.waitForSelector("#finKpis"); const g0 = gets(mock);
    await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finResp"); await p.fill(".finResp textarea", "Texto que não pode sumir"); await p.click(".finRespBt"); await p.waitForTimeout(400);
    T.ok(new RegExp(frase.replace(/[.*+?()]/g, "\\$&")).test(await txt(p, ".finResp .erro")) && new RegExp(frase.replace(/[.*+?()]/g, "\\$&")).test(await p.$eval("#toast", (e) => e.textContent)), "RP8 recusa " + motivo + (mens ? " com mensagem do servidor (tem prioridade)" : " sem mensagem (mapa de reserva)") + ": " + frase);
    T.ok((await p.$eval(".finResp textarea", (e) => e.value)) === "Texto que não pode sumir" && !/enviada pelo/i.test(await p.$eval("#toast", (e) => e.textContent)) && gets(mock) === g0, "RP9 recusa: o texto fica na caixa, sem 'enviada' e sem recarregar"); await ctx.close(); }
  { const { p, mock, ctx } = await abrir(b, { get: () => ({ json: ok(pronto((c, d) => { c.pode_responder_ate = fut(); d.lojas[0].conversa[5].texto = '<img src=x onerror="window.__xss=1">oi'; d.lojas[0].conversa.push({ em: "2026-12-30T13:00:00.000Z", direcao: "saida", canal: "whatsapp", tipo: "pessoa", texto: "Resposta escrita por gente", status: "enviado", destino_final: "****4321" }); })) }) }); await p.waitForSelector("#finKpis"); await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finResp");
    T.ok((await p.$$eval("#conteudo img", (l) => l.length)) === 0 && !(await p.evaluate(() => window.__xss)) && /<img src=x onerror=/.test(await txt(p, ".finConv")), "RP10 texto malicioso na conversa vira texto");
    T.ok(/Resposta do financeiro/.test(await txt(p, ".finConv")) && (await p.$$eval(".finMs.pessoa", (l) => l.length)) === 1, "RP11 mensagem tipo 'pessoa' marcada como Resposta do financeiro");
    await p.fill(".finResp textarea", '<img src=x onerror="window.__xss=2">'); await p.click(".finRespBt"); await p.waitForTimeout(300); T.ok(posts(mock).slice(-1)[0].body.texto === '<img src=x onerror="window.__xss=2">' && !(await p.evaluate(() => window.__xss)), "RP12 o que a pessoa digita vai como texto puro"); await ctx.close(); }

  // 15) robustez: dados quebrados não derrubam a aba; nome longo; muitas lojas; conversa grande
  { const feio = { gerado_em: "lixo", lojas: [null, "x", 5, { cnpj: "00000000000191", nome: 12345, contatos: "não é lista", boletos: [null, { nf: "1" }, { nf: "2", valor: "abc", vencimento: null, estado: 7, ultimo_evento: [] }], conversa: null, pessoas: [null, "x", { id: "pessoa:z", motivo: null, detalhe: null }] }, { cnpj: null, nome: null, boletos: {}, conversa: [null, 3, { texto: { a: 1 } }] }],
      aprovacoes_pendentes: "oops", aguardando_pessoa_sem_loja: "x", numeros_que_pediram_parar: [null, { telefone: 1 }], avisos: "quebrado", falhas_recentes: [null, 4] };
    const { p, ctx } = await abrir(b, { get: () => ({ json: ok(feio) }) }); await p.waitForSelector("#finKpis", { timeout: 8000 }); T.ok(!!(await p.$("#finSelo")) && !!(await p.$("#finPrecisa")) && !!(await p.$("#finLojas")), "RO1 dados quebrados: números, Precisa de você e lojas aparecem");
    await p.click("#finTab tr[data-loja] >> nth=0 >> text=Abrir").catch(() => {}); await p.waitForTimeout(200); T.ok(!!(await p.$("#finTab")) && p._erros === undefined, "RO2 abrir loja com dados quebrados não dá erro de JavaScript: " + JSON.stringify(p._erros)); await ctx.close(); }
  { const d = { lojas: "não é lista" }; const { p, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finKpis"); T.ok(/Ninguém esperando você agora/.test(await txt(p, "#finPrecisa")) && /Nenhuma loja no Financeiro/.test(await txt(p, "#finTab")), "RO3 lojas que não é lista: tela vazia sem quebrar"); await ctx.close(); }
  { const grande = dados(); grande.lojas[0].nome = "LOJA " + "ABCDEFGHIJ".repeat(30); grande.lojas[0].conversa = Array.from({ length: 100 }, (_, i) => ({ em: "2026-12-30T12:00:00Z", direcao: i % 2 ? "saida" : "entrada", tipo: "texto", texto: "mensagem " + i })); grande.lojas[0].pessoas[0].detalhe = "X".repeat(400);
    for (let i = 0; i < 500; i++) grande.lojas.push({ cnpj: String(10000000000000 + i), nome: "Loja Exemplo " + i, estado_geral: "concluida", contatos: [], boletos: [{ tarefa_id: "g" + i, nf: String(i), parcela: 1, vencimento: "2027-01-01", valor: 10, estado: "confirmada" }], conversa: [], pessoas: [] });
    for (const w of [1440, 390]) { const { p, ctx } = await abrir(b, { get: () => ({ json: ok(grande) }) }, "#financeiro", w); await p.waitForSelector("#finKpis"); await p.click("#finTab tr[data-loja='00000000000191'] >> text=Abrir"); await p.waitForSelector(".finConv");
      const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, cards: [...document.querySelectorAll("#conteudo .card")].filter((c) => c.scrollWidth > c.clientWidth + 1).length, linhas: document.querySelectorAll("#finTab tr[data-loja]").length, msgs: document.querySelectorAll(".finConv .finMs").length }));
      T.ok(m.sw <= m.iw && m.cards === 0, `RO4 largura ${w}: nome de 300 letras e detalhe longo quebram linha sem estourar (scrollWidth ${m.sw}/${m.iw}, cartões estourados ${m.cards})`); T.ok(m.linhas <= 70 && m.msgs === 40, `RO5 largura ${w}: 501 lojas paginadas (${m.linhas} linhas) e conversa de 100 mostra as últimas 40 (${m.msgs})`); await ctx.close(); } }
  // 16) celular 390x844 (janela, não página inteira): menu inferior no rodapé e sem cobrir botão
  { const { p, ctx } = await abrir(b, { get: () => ({ json: ok((() => { const d = clone(R2); d.lojas.forEach((l) => l.contatos.forEach((c) => { c.pode_responder_ate = new Date(Date.now() + 3 * 3600e3).toISOString(); })); return d; })()) }) }, "#financeiro", 390);
    await p.waitForSelector("#finKpis"); const nav = await p.$eval("#nav", (e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, ih: window.innerHeight }; }); T.ok(Math.abs(nav.bottom - nav.ih) < 2 && nav.top > nav.ih - 120, "CE1 menu inferior fixo no rodapé do celular: " + JSON.stringify(nav));
    await p.click("#finPrecisa .finLoja >> nth=0 >> text=Ver conversa"); await p.waitForSelector(".finRespBt"); await p.$eval(".finRespBt", (e) => e.scrollIntoView({ block: "end" })); await p.evaluate(() => window.scrollBy(0, 0)); await p.waitForTimeout(300);
    const r = await p.$eval(".finRespBt", (e) => { const r = e.getBoundingClientRect(); const nv = document.getElementById("nav").getBoundingClientRect(); const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { b: r.bottom, navTop: nv.top, livre: topo === e || e.contains(topo) }; });
    T.ok(r.livre, "CE2 botão Responder não fica coberto pelo menu inferior depois de rolar até ele: " + JSON.stringify(r));
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(300); const ult = await p.evaluate(() => { const bs = [...document.querySelectorAll("#conteudo button")].filter((x) => x.offsetParent); const u = bs[bs.length - 1]; const r = u.getBoundingClientRect(); const nv = document.getElementById("nav").getBoundingClientRect(); return { b: r.bottom, navTop: nv.top }; }); T.ok(ult.b <= ult.navTop + 1, "CE3 no fim da página o último botão fica acima do menu: " + JSON.stringify(ult)); await ctx.close(); }

  // 17) rodada 4: motivos escritos pelo agente, nada de código na tela
  const fs = require("fs"), pth = require("path"); const MOT = JSON.parse(fs.readFileSync(pth.join(__dirname, "financeiro_motivos_61.json"), "utf8")); const codigos = Object.keys(MOT);
  const lojasMot = (cods) => cods.map((c, i) => ({ cnpj: "0000000" + String(1000 + i).padStart(7, "0"), nome: "Loja Fictícia " + (i + 1), estado_geral: "aguardando_pessoa", aguardando_pessoa: true, contatos: [], boletos: [], conversa: [], pessoas: [{ id: "pessoa:x" + i, cnpj: "0000000" + String(1000 + i).padStart(7, "0"), tarefas: [], motivo: c, tipo: "aviso", detalhe: "detalhe fictício número " + (i + 1), criado_em: "2026-12-30T12:00:00.000Z", resolvido: false }] }));
  const base4 = (extra) => Object.assign({ gerado_em: "2026-12-30T12:00:00.000Z", aprovacoes_pendentes: { contatos_indicados: [], emails: [], numeros_suspensos: [] }, numeros_que_pediram_parar: [], parado_por_configuracao: false, trava_parar: false, trava_parar_por: null, trava_parar_desde: null, avisos_aguardando_conferencia: 0, avisos_pendentes: 0, avisos: { mudo: false, seguidas: 0 }, aguardando_pessoa_sem_loja: [], falhas_recentes: [] }, extra);
  T.ok(codigos.length === 61, "M0 arquivo com os 61 motivos do agente: " + codigos.length);
  { const d = base4({ lojas: lojasMot(codigos), motivos_texto: MOT }); const { p, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finPrecisa .finIt");
    const itens = await p.$$eval("#finPrecisa .finIt", (l) => l.map((x) => ({ t: x.querySelector(".t b").textContent, a: (x.querySelector(".finAjuda") || {}).textContent || "", tudo: x.textContent })));
    T.ok(itens.length === 61, "M1 61 pendências na tela: " + itens.length);
    const ruins = []; codigos.forEach((c, i) => { const it = itens[i]; if (!it || it.t !== MOT[c].titulo) ruins.push(c + " título"); else if (MOT[c].fazer && c !== "numero_aguardando_pessoa" && it.a !== MOT[c].fazer) ruins.push(c + " fazer"); });
    T.ok(ruins.length === 0, "M2 título (e o que fazer) de cada um dos 61 motivos é o texto do agente: " + ruins.slice(0, 5));
    const code = []; const tela = await txt(p, "#finPrecisa"); codigos.forEach((c) => { if (tela.indexOf(c) >= 0) code.push(c); }); T.ok(code.length === 0 && !/[a-z]_[a-z]/.test(tela), "M3 nenhum dos 61 códigos nem palavra com sublinhado na tela: " + code.slice(0, 5));
    const comDet = ["dado_empurrado_diverge", "aviso_nunca_conferido", "entrada_fora_do_escopo", "entrada_resposta_fora_do_contrato", "entrada_tarefa_inexistente", "contestado", "resposta_para_pessoa"]; const sem = comDet.filter((c) => !/“detalhe fictício número \d+”/.test(itens[codigos.indexOf(c)].tudo)); T.ok(sem.length === 0, "M4 detalhe entre aspas nos motivos que pedem: " + sem); await ctx.close(); }
  { const d = base4({ lojas: lojasMot(codigos) }); const { p, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finPrecisa .finIt");
    const itens = await p.$$eval("#finPrecisa .finIt", (l) => l.map((x) => ({ t: x.querySelector(".t b").textContent, tudo: x.textContent }))); const tela = await txt(p, "#finPrecisa");
    const code = codigos.filter((c) => tela.indexOf(c) >= 0); const ig = itens.filter((x, i) => x.t === codigos[i] || x.t.replace(/ /g, "_").toLowerCase() === codigos[i]);
    T.ok(code.length === 0 && ig.length === 0 && !/[a-z]_[a-z]/.test(tela), "M5 agente antigo (sem motivos_texto): nenhum código na tela, nem como palavras: " + code.slice(0, 4));
    const gen = itens.filter((x) => x.t === "Pendência que precisa de uma pessoa"); const conhecidos = ["sem_contato", "contestado", "email_para_aprovar", "numero_aguardando_pessoa", "resposta_para_pessoa", "remetente_desconhecido"]; T.ok(gen.length === 61 - conhecidos.length && gen.every((x) => /“detalhe fictício número \d+”/.test(x.tudo)), "M6 sem frase do agente: título genérico e detalhe entre aspas (" + gen.length + " itens); os 6 do mapa de reserva seguem com frase"); await ctx.close(); }
  { const R3 = JSON.parse(fs.readFileSync(pth.join(__dirname, "financeiro_real_1.json"), "utf8")); R3.lojas = lojasMot(["dado_empurrado_diverge", "dado_empurrado_diverge", "sem_contato"]); R3.lojas[1].cnpj = R3.lojas[0].cnpj; R3.lojas[1].pessoas[0].cnpj = R3.lojas[0].cnpj; R3.lojas[1].pessoas[0].detalhe = "outro detalhe fictício"; R3.aguardando_pessoa_sem_loja = [];
    const { p, ctx } = await abrir(b, { get: () => ({ json: ok(R3) }) }); await p.waitForSelector("#finPrecisa .finIt"); const k = await p.$$eval("#finPrecisa .finIt", (l) => l.map((x) => x.textContent)); const dv = k.filter((x) => /dados diferentes dos que ele mesmo confirmou/.test(x));
    T.ok(dv.length === 2 && /“detalhe fictício número 1”/.test(dv.join("|")) && /“outro detalhe fictício”/.test(dv.join("|")) && /Vale o dado confirmado/.test(dv[0]), "M7 dado_empurrado_diverge: dois detalhes diferentes na mesma loja = duas linhas, cada uma com o seu detalhe e o que fazer"); await ctx.close(); }
  // 18) avisos aguardando conferência
  for (const [n, quer] of [[3, true], [0, false], [undefined, false]]) { const d = base4({ lojas: [], motivos_texto: MOT }); if (n !== undefined) d.avisos_aguardando_conferencia = n; else delete d.avisos_aguardando_conferencia; const { p, ctx } = await abrir(b, { get: () => ({ json: ok(d) }) }); await p.waitForSelector("#finKpis"); const e = await p.$("#finConferencia");
    T.ok(quer ? !!e && /^3 boletos avisados pelo sistema do financeiro aguardando conferência/.test(N(await e.textContent())) && /Se esse número não baixar, avise quem cuida do sistema\./.test(N(await e.textContent())) : !e, "AC avisos_aguardando_conferencia=" + n + (quer ? " mostra a linha e a ajuda" : " não mostra nada")); await ctx.close(); }
  // 19) trava com dono
  const abasP = [{ id: "inicio", nome: "Início e atalhos" }, { id: "financeiro", nome: "Financeiro" }, { id: "conta", nome: "Minha conta" }]; const papeisFin = { ok: true, v: 1, abas: abasP, areas: [], meuPapelNome: "Financeiro", minhasAbas: ["inicio", "financeiro", "conta"], papeis: [{ id: "financeiro", nome: "Financeiro", abas: ["inicio", "financeiro", "conta"], areas: [], embutido: false }] };
  async function trava(papel, por, extra) { const d = base4(Object.assign({ lojas: [], trava_parar: true, trava_parar_por: por, trava_parar_desde: "2026-12-30T15:00:00.000Z", motivos_texto: MOT }, extra || {})); const { p, ctx, mock } = await abrir(b, { papel, papeis: papel === "financeiro" ? papeisFin : undefined, get: () => ({ json: ok(d) }) }, "#inicio"); await p.click("#nav a[data-aba='financeiro']"); await p.waitForSelector("#finKpis"); return { p, ctx, mock }; }
  { const { p, ctx } = await trava("financeiro", "gestor"); const t = N(await txt(p, "#finParado")); T.ok(!(await p.$("#finTrava")) && /Parado pelo gestor em 30\/12\/2026 12:00/.test(t) && /Só o gestor consegue religar\./.test(t) && /Envios parados por uma pessoa/.test(await txt(p, "#finSelo")), "TG1 papel financeiro vendo trava do gestor: sem 'Voltar a enviar', com 'Só o gestor consegue religar.': " + t); await ctx.close(); }
  { const { p, ctx } = await trava("robert", "gestor"); T.ok(!!(await p.$("#finTrava")) && /Voltar a enviar/.test(await txt(p, "#finTrava")) && /Parado pelo gestor em /.test(await txt(p, "#finParado")) && !/Só o gestor consegue religar/.test(await txt(p, "#finParado")), "TG2 robert vê o botão Voltar a enviar na trava do gestor"); await ctx.close(); }
  { const { p, ctx } = await trava("admin", "gestor"); T.ok(!!(await p.$("#finTrava")), "TG3 admin conta como gestor: vê o botão"); await ctx.close(); }
  { const { p, ctx } = await trava("financeiro", "financeiro"); T.ok(!!(await p.$("#finTrava")) && /Parado pelo financeiro em 30\/12\/2026 12:00/.test(N(await txt(p, "#finParado"))), "TG4 trava do próprio financeiro: botão aparece e texto 'Parado pelo financeiro em ...'"); await ctx.close(); }
  { const { p, ctx } = await trava("financeiro", "gestor", { trava_do_gestor: { mensagem: "Mensagem pronta do servidor: fale com o gestor." } }); T.ok(/Mensagem pronta do servidor: fale com o gestor\./.test(await txt(p, "#finParado")), "TG5 mensagem pronta do servidor é mostrada"); await ctx.close(); }
  { const { p, ctx } = await trava("robert", null); T.ok(/Parado por uma pessoa/.test(await txt(p, "#finParado")) && !!(await p.$("#finTrava")), "TG6 trava sem dono conhecido: frase neutra e botão"); await ctx.close(); }
  { const d = base4({ lojas: [], trava_parar: true, trava_parar_por: "financeiro" }); const { p, ctx, mock } = await abrir(b, { get: () => ({ json: ok(d) }), post: () => ({ status: 403, json: { ok: false, motivo: "trava_do_gestor" } }) }); await p.waitForSelector("#finTrava"); await p.click("#finTrava"); await p.click("#finTravaOk"); await p.waitForTimeout(400); T.ok(/Só o gestor consegue religar\./.test(await txt(p, "#finConf")), "TG7 servidor recusa por trava_do_gestor sem mensagem: frase de reserva"); await ctx.close(); }
  // 20) traço sob a coluna Valor: a célula do valor nunca vira flex
  { const { p, ctx } = await abrir(b); await p.waitForSelector("#finTab td.num"); const r = await p.$$eval("#finTab tr[data-loja]", (l) => l.map((tr) => { const c = [...tr.children].map((x) => getComputedStyle(x)); const n = tr.querySelector("td.num"); const al = tr.children[2]; return n ? { disp: getComputedStyle(n).display, bn: getComputedStyle(n).borderBottomWidth, ba: getComputedStyle(al).borderBottomWidth, hn: n.getBoundingClientRect().height, ha: al.getBoundingClientRect().height } : null; }).filter(Boolean));
    T.ok(r.length > 0 && r.every((x) => x.disp === "table-cell" && x.bn === x.ba && Math.abs(x.hn - x.ha) < 1.5), "TR1 célula do valor é célula de tabela (sem borda curta) e tem a mesma altura das vizinhas: " + JSON.stringify(r[0])); await ctx.close(); }
  // 21) conjunto sintético 3: os quatro cartões com números diferentes de zero, conferidos à mão
  { const S3 = JSON.parse(fs.readFileSync(pth.join(__dirname, "financeiro_sintetico_3.json"), "utf8"));
    let env = 0, conf = 0, par = 0; S3.lojas.forEach((l) => l.boletos.forEach((x) => { if (x.estado === "enviada") env++; if (x.estado === "confirmada") conf++; if (x.estado === "nova" && x.bloqueio) par++; })); let esp = S3.aguardando_pessoa_sem_loja.filter((x) => !x.resolvido).length; S3.lojas.forEach((l) => l.pessoas.forEach((x) => { if (!x.resolvido) esp++; }));
    T.ok(JSON.stringify([esp, env, conf, par]) === JSON.stringify([4, 3, 2, 1]), "S0 contagem à mão do conjunto sintético: " + [esp, env, conf, par]);
    const { p, ctx } = await abrir(b, { get: () => ({ json: ok(clone(S3)) }) }); await p.waitForSelector("#finKpis"); const n = await p.$$eval(".finK b", (l) => l.map((x) => Number(x.textContent)));
    T.ok(JSON.stringify(n) === JSON.stringify([esp, env, conf, par]) && n.every((x) => x > 0), "S1 os quatro cartões batem com a contagem à mão (esperando, enviados, confirmados, parados): " + n + " x " + [esp, env, conf, par]);
    T.ok((await p.$$("#finPrecisa .finIt")).length === esp && /2 boletos avisados pelo sistema do financeiro aguardando conferência/.test(N(await txt(p, "#finConferencia"))), "S2 lista Precisa de você com " + esp + " linhas e aviso de conferência"); await ctx.close(); }
  await b.close(); T.fim();
})().catch((e) => { console.log("ERRO NO TESTE:", e.stack); process.exit(2); });
