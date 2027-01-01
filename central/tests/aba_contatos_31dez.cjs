// Central 31/12: aba CONTATOS (estados, filtros, ficha, inadimplência, edição, justificativa, histórico, o que falta, segurança de texto, tamanhos de tela, contraste). Só dados SINTÉTICOS (contatos_fixture.json = respostas reais do simulador do caderno).
// Rodar (um por vez, nice 19): CENTRAL_URL=http://127.0.0.1:8941/central/ TZ=UTC node central/tests/aba_contatos_31dez.cjs <playwright-core> <chromium>
const { chromium } = require(process.argv[2]); const B = require("./_base.cjs"); const M = require("./_contatos_mock.cjs"); const T = B.suite("aba_contatos_31dez");
const C = M.FX.cnpjs; const [C1, C2, C3, C4, C5, C6] = C;
async function abrir(b, opts = {}, hash = "#contatos", w = 1440, tema) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, timezoneId: "UTC", colorScheme: tema === "escuro" ? "dark" : "light" });
  const m = M.criar(opts); const mock = B.criarMock({ papel: opts.papelCentral, over: async (u, url, req, body) => m.over(u, url, req, body) });
  const p = await B.novaPagina(ctx, mock); await B.entrar(p, hash); await p.waitForTimeout(500); return { p, m, ctx, mock };
}
const txt = (p, sel) => p.$eval(sel, (e) => e.textContent);
const N = (s) => String(s).replace(/\u00a0/g, " ").replace(/\u2011/g, "-");
const VISIVEL = `(function(){var r=document.querySelector('.ct');return r?r.innerText:'';})()`;
async function abrirLoja(p, cnpj) { await p.click(`.ctLoja[data-cnpj='${cnpj}']`); await p.waitForSelector("#ctNome", { timeout: 8000 }); }
async function semRolagemLateral(p) { return p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, fora: [...document.querySelectorAll(".ct *")].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== "hidden" && r.right > document.documentElement.clientWidth + 1 && !e.closest(".ctChips"); }).slice(0, 3).map((e) => e.className + ":" + Math.round(e.getBoundingClientRect().right)) })); }
async function alvosPequenos(p) { return p.evaluate(() => [...document.querySelectorAll(".ct button, .ct input:not([type=checkbox]):not([type=radio]), .ct select, .ct textarea, .ct label.ctCk")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 43.5 && !e.closest(".hide"); }).slice(0, 5).map((e) => e.tagName + "." + e.className + " " + Math.round(e.getBoundingClientRect().height))); }
const AUDIT_CONTRASTE = `(function(){
  function lum(c){var a=c.map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2];}
  function rgb(s){var m=/rgba?\\((\\d+)[, ]+(\\d+)[, ]+(\\d+)(?:[, /]+([\\d.]+))?/.exec(s);return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null;}
  function fundo(e){var x=e;while(x){var c=rgb(getComputedStyle(x).backgroundColor);if(c&&c[3]>0.5)return c;x=x.parentElement;}return [255,255,255,1];}
  var out=[];var sels=['.ctInadBloco','.ctInadBloco .ctInadSub','.ctInadBloco small','.ctPill','.ctK b','.ctK span','.ctFaixa','.chip','.chip[aria-pressed=true]','.ctLoja .t b','.ctLoja .t small','.ctMeta','.ctRot','.ctHQuem','.ctHQuando','.ctUso','.ctNota','.btn','.btn.ghost','.btn.perigo','.ctFN span','.ctFonteIt small','.ctAjuda','.ctDiv','h3','.ctSub'];
  sels.forEach(function(s){[].slice.call(document.querySelectorAll('.ct '+s+',.ct'+s)).slice(0,40).forEach(function(e){var r=e.getBoundingClientRect();if(!r.width||!e.textContent.trim())return;var cs=getComputedStyle(e);var f=rgb(cs.color),b=fundo(e);if(!f)return;var l1=lum(f),l2=lum(b);var cr=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);var px=parseFloat(cs.fontSize);var gr=px>=24||(px>=18.66&&+cs.fontWeight>=700);if(cr<(gr?3:4.5))out.push(s+' '+cr.toFixed(2)+' "'+e.textContent.trim().slice(0,30)+'"');});});
  return out;})()`;
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  // 1) não ligado
  { const { p, ctx } = await abrir(b, { ligado: false }); await p.waitForSelector("#ctOff");
    T.ok(/ainda não está ligado/.test(await txt(p, "#ctOff h3")), "N1 cartão 'ainda não ligado'"); T.ok(/ainda não está ligado à Central \(exemplo\)/.test(await txt(p, "#ctMsgSrv")), "N2 mostra a mensagem do servidor");
    T.ok(!(await p.$(".ctK")) && !(await p.$("#ctLojas")), "N3 sem números zerados fingindo dado nem lista"); await ctx.close(); }
  // 2) erro geral e erro parcial
  { const { p, ctx } = await abrir(b, { get: (u) => (u === "/contatos" ? { status: 502, json: { ok: false, mensagem: "Falha de exemplo ao ligar." } } : null) }); await p.waitForSelector("#ctErro"); T.ok(/Falha de exemplo/.test(await txt(p, "#ctErro")) && !!(await p.$("#ctRetry")), "E1 erro geral com frase e botão de tentar de novo"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { falhas: { lojas: true, saude: true } }); await p.waitForSelector(".ctListaErro"); T.ok(!(await p.isVisible("#ctKpis")) && !(await p.isVisible("#ctFila")), "E2 lista falhou sem nunca ter lido: cartões de números e 'para você decidir' somem");
    T.ok(/Não consegui ler o caderno de contatos agora/.test(await txt(p, ".ctListaErro")) && !!(await p.$("#ctListaRetry")), "E3 erro só na lista, com botão de tentar de novo"); T.ok(/Não consegui ler agora|Não consegui ler o caderno/.test(await txt(p, "#ctFontes")), "E4 erro só no painel 'quem alimenta'"); await ctx.close(); }
  { let falha = false; const { p, ctx } = await abrir(b, { get: (u) => (falha && u.startsWith("/contatos/lojas") ? { status: 502, json: { ok: false, mensagem: "x" } } : null) }); await p.waitForSelector(".ctLoja"); falha = true; await p.fill("#ctBusca", "zzz"); await p.waitForSelector(".ctListaErro");
    const k = N(await txt(p, "#ctKpis")), cl = await p.$eval("#ctKpis", (e) => e.className), op = await p.$eval("#ctFila", (e) => e.style.opacity);
    T.ok(/velho/.test(cl) && /última leitura que deu certo, das \d\d:\d\d/.test(k) && op === "0.55", "E2b lista falhou depois de ter lido: números esmaecidos com a hora da última leitura", cl + k.slice(0, 80)); await ctx.close(); }
  // 3) ligado, lista e números
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja");
    const k = await p.$$eval("#ctKpis .ctK", (l) => l.map((x) => x.querySelector("b").textContent)); const r = m.fx.resumo;
    T.ok(k[0] === String(r.lojas_no_caderno) && k[1] === String(r.com_contato_confirmado) && k[2] === String(r.lojas_sem_contato) && k[4] === String(r.inadimplencia.lojas), "L1 cartões batem com o resumo do caderno: " + k);
    T.ok(/Lista de inadimplentes de 30\/12\/2026: 1 loja\./.test(N(await txt(p, "#ctInadFaixa"))) && /1 possível \(mesmo nome de sócio/.test(N(await txt(p, "#ctInadFaixa"))), "L2 faixa com a data da lista e os possíveis: " + N(await txt(p, "#ctInadFaixa")));
    const linhas = await p.$$eval("#ctLista .ctLoja", (l) => l.map((x) => x.textContent)); T.ok(linhas.length === 6, "L3 seis lojas na lista: " + linhas.length);
    const mm = await p.$eval(`.ctLoja[data-cnpj='${C2}']`, (e) => e.innerHTML); T.ok(/ctInadPill/.test(mm) && /INADIMPLENTE/.test(mm), "L4 loja inadimplente com selo INADIMPLENTE");
    const pf = await p.$eval(`.ctLoja[data-cnpj='${C5}']`, (e) => e.innerHTML); T.ok(/class="ctPill poss"/.test(pf) && /Possível inadimplência/.test(pf) && !/ctInadPill/.test(pf), "L5 'possível (mesmo nome de sócio)' é diferente de certo");
    T.ok(/Sem nenhum contato/.test(await p.$eval(`.ctLoja[data-cnpj='${C3}']`, (e) => e.textContent)), "L6 loja sem contato marcada");
    T.ok(/Selo|6 de 10|alimentando/.test(await txt(p, "#ctSelo")), "L7 selo dos sistemas: " + await txt(p, "#ctSelo"));
    T.ok(!!(await p.$("#nav a[data-aba='contatos']")), "L8 'Contatos' no menu");
    await ctx.close(); }
  // 4) ficha da loja inadimplente
  { const { p, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C2);
    const ib = await p.$eval("#ctInad", (e) => ({ c: e.className, t: e.textContent })); T.ok(/\bsim\b/.test(ib.c) && /INADIMPLENTE/.test(ib.t) && /lista de 30\/12\/2026/.test(ib.t) && /CNPJ desta loja/.test(ib.t), "F1 selo grande INADIMPLENTE com 'lista de 30/12/2026' e o motivo: " + ib.t);
    await ctx.close(); }
  // 5) possível
  { const { p, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C5);
    const ib = await p.$eval("#ctInad", (e) => ({ c: e.className, t: e.textContent })); T.ok(/possivel/.test(ib.c) && /Possível inadimplência/.test(ib.t) && /mesmo nome de sócio/.test(ib.t) && /NÃO é certo/.test(ib.t) && !/INADIMPLENTE/.test(ib.t), "P1 possível diferenciado e avisando que não é certo: " + ib.t); await ctx.close(); }
  // 6) lista velha: nunca diz "em dia"
  { const { p, ctx } = await abrir(b, { variante: "velha" }); await p.waitForSelector(".ctLoja");
    T.ok(/está velha/.test(N(await txt(p, "#ctInadFaixa"))) && /30\/12\/2026/.test(await txt(p, "#ctInadFaixa")) && /nenhuma loja aparece como inadimplente nem como em dia/.test(N(await txt(p, "#ctInadFaixa"))), "V1 faixa avisa lista velha: " + N(await txt(p, "#ctInadFaixa")));
    T.ok(/velha|inad/.test(await p.$eval("#ctKInad", (e) => e.className)) && /lista (VELHA, )?de 30\/12\/2026/.test(await txt(p, "#ctKInad")), "V2 cartão da inadimplência em alerta");
    await abrirLoja(p, C2); const ib = await p.$eval("#ctInad", (e) => ({ c: e.className, t: e.textContent })); T.ok(/velha/.test(ib.c) && /Situação desconhecida/.test(ib.t) && /está velha demais/.test(ib.t) && !/INADIMPLENTE|Em dia/.test(ib.t), "V3 ficha com lista velha: desconhecido, nunca 'em dia': " + ib.t);
    await abrirLoja(p, C1).catch(() => {}); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { mut: (fx) => { fx.resumo.inadimplencia.referencia_estimada = true; Object.values(fx.loja).forEach((l) => { l.inadimplencia_referencia_estimada = true; }); } }); await p.waitForSelector(".ctLoja"); T.ok(/data estimada/.test(await txt(p, "#ctInadFaixa")), "V4 aviso de data estimada na faixa"); await abrirLoja(p, C2); T.ok(/data estimada/.test(await txt(p, "#ctInad")), "V5 aviso de data estimada na ficha"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { mut: (fx) => { fx.resumo.inadimplencia.referencia_estimada = true; } }); await p.waitForSelector(".ctLoja"); T.ok(/data estimada/.test(await txt(p, "#ctKInad")), "V4b cartão do topo também diz 'data estimada'"); T.ok((() => { const h = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8"); const sdr = /sdr:\[[^\]]*\]/.exec(h.slice(h.indexOf("var PAPEIS_PADRAO")))[0]; const sa = /var SDR_ABAS=\{[^}]*\}/.exec(h)[0]; const rb = /robert:\[[^\]]*\]/.exec(h.slice(h.indexOf("var PAPEIS_PADRAO")))[0]; return !sdr.includes("contatos") && !sa.includes("contatos") && rb.includes("contatos"); })(), "SDR1 a aba Contatos não é do SDR (só gestor/administrador)"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { mut: (fx) => { fx.loja[C1].atualizado_em = "2027-01-01T02:47:00.000Z"; fx.lojas_todas.itens[0].atualizado_em = "2027-01-01T02:47:00.000Z"; } }); await p.waitForSelector(".ctLoja");
    T.ok(/Atualizado em 31\/12\/2026/.test(N(await txt(p, "#ctLista"))) && !/01\/01\/2027/.test(N(await txt(p, "#ctLista"))), "TZ1 instante 2027-01-01T02:47Z aparece como 31/12/2026 (Brasília)");
    { const h = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8"); const a = h.indexOf("function finData(s)"), z = h.indexOf("function finDataHora"); const z2 = h.indexOf("\n", z); const fx = new Function("finTxt", "TZ_BR", h.slice(a, z2) + "; return {finData, finDataHora};")((v) => (v == null ? "" : String(v)), "America/Sao_Paulo");
      T.ok(fx.finData("2026-12-30") === "30/12/2026" && fx.finData("2027-01-01T02:47:00Z") === "31/12/2026" && fx.finData("2027-01-01T03:00:00Z") === "01/01/2027" && fx.finDataHora("2027-01-01T02:47:00Z") === "31/12/2026 23:47", "TZ2 finData/finDataHora: data da lista por texto, instantes em Brasília"); } await ctx.close(); }
  { const { p, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); const chips = N(await txt(p, ".ctChips"));
    T.ok(/Dado divergente/.test(chips) && /Não querem mensagem/.test(chips) && /Inadimplentes/.test(chips) && /Em dia/.test(chips) && /Sem contato do financeiro/.test(chips) && !/Em conflito|Pediram para parar|\brep\b/.test(chips), "F1 nomes dos filtros");
    for (const [f, re] of [["em_conflito", /dois sistemas discordam/], ["pediram_parar", /pediu para não receber mais mensagens/], ["sem_contato", /sem nenhum contato/], ["divergente", /aparece diferente/], ["sem_telefone", /nenhum telefone/]]) { await p.$eval(`.ctChips [data-m=${f}]`, (e) => e.click()); await p.waitForTimeout(250); T.ok(re.test(N(await txt(p, "#ctFiltroDesc"))) && (await p.$eval(`.ctChips [data-m=${f}]`, (e) => e.getAttribute("aria-pressed"))) === "true", `F2 filtro ${f} liga e diz o que lista`); await p.$eval(`.ctChips [data-m=${f}]`, (e) => e.click()); await p.waitForTimeout(250); }
    await p.fill("#ctBusca", "MERCADO modelo"); await p.waitForTimeout(700); T.ok(/1 loja encontrada/.test(N(await txt(p, "#ctContagem"))), "B1 busca mostra 'N loja(s) encontrada(s)'");
    await p.click("#ctLimpar"); await p.waitForTimeout(500); T.ok((await p.inputValue("#ctBusca")) === "" && (await p.$$("#ctLista .ctLoja")).length === 6 && /6 lojas encontradas/.test(N(await txt(p, "#ctContagem"))), "B2 limpar tudo");
    await ctx.close(); }
  { const { p, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); const lt = N(await txt(p, "#ctLista"));
    T.ok(/Em dia · lista de 30\/12\/2026/.test(lt) && !/Inadimplência desconhecida/.test(lt), "S1 loja fora da lista, lista em dia: selo verde 'Em dia · lista de ...'"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { variante: "velha" }); await p.waitForSelector(".ctLoja"); const lt = N(await txt(p, "#ctLista")); T.ok(!/Inadimplência desconhecida/.test(lt) && (lt.match(/lista de inadimplentes está velha/g) || []).length === 1, "S2 lista velha: um aviso no topo, nenhum selo por loja", lt.slice(0, 200)); await ctx.close(); }
  { const { p, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); const lt = N(await txt(p, "#ctLista"));
    T.ok(/5 contatos \(1 número errado\)/.test(lt) && /Atualizado em 31\/12\/2026/.test(lt) && /sem data de atualização/.test(lt) && /INADIMPLENTE · lista de 30\/12\/2026/.test(lt), "C1 lista: contatos com números errados, data de atualização e selo com a data da lista", lt.slice(0, 200));
    await abrirLoja(p, C1); T.ok(/Contatos \(5, 1 número errado\)/.test(N(await txt(p, "#ctContatos h3"))), "C2 ficha usa a mesma conta da lista"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { variante: "velha" }); await p.waitForSelector(".ctLoja"); const k = N(await txt(p, "#ctKInad")); T.ok(/VELHA/.test(k) && /não vale/.test(k) && /^desconhecido/.test(k), "V5 cartão do topo avisa lista velha e não mostra número", k); await ctx.close(); }
  for (const [n, um, vs] of [[0, "0 lojas", "0 possíveis"], [1, "1 loja\\.", "1 possível"], [2, "2 lojas", "2 possíveis"]]) {
    const { p, ctx } = await abrir(b, { mut: (fx) => { fx.resumo.inadimplencia.lojas = n; fx.resumo.inadimplencia.lojas_possiveis_por_nome_de_socio = n; fx.resumo.lojas_no_caderno = n; fx.resumo.lojas_sem_contato = n; fx.resumo.lojas_sem_email_utilizavel = n; fx.resumo.itens_para_decidir = n; } }); await p.waitForSelector(".ctLoja");
    const f = N(await txt(p, "#ctInadFaixa")), kp = N(await p.$eval("#ctKpis", (e) => e.innerText)).replace(/\s+/g, " ");
    T.ok(new RegExp(um).test(f) && (n === 0 || new RegExp(vs).test(f)), `PL${n} faixa com singular/plural certo`, f);
    const sing = n === 1; T.ok(sing ? /1 loja no caderno/.test(kp) && /1 loja sem nenhum contato/.test(kp) && /1 loja sem e-mail/.test(kp) && /1 item para você decidir/.test(kp) : new RegExp(`${n} lojas no caderno`).test(kp) && /lojas sem e-mail/.test(kp), `PL${n} cartões do topo`, kp);
    T.ok(sing ? !/\b1 lojas|\b1 itens/.test(kp + f) : true, `PL${n} nunca "1 lojas"`); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { mut: (fx) => { fx.saude.total = 1; fx.saude.alimentando = 1; fx.saude.texto = ""; fx.resumo.fontes = { total: 1, alimentando: 1, texto: "" }; } }); await p.waitForSelector(".ctLoja"); T.ok(/1 de 1 sistema alimentando/.test(N(await txt(p, "#ctSelo"))), "PL-sel 1 de 1 sistema (singular)"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { mut: (fx) => { fx.resumo.inadimplencia = { referencia: null, atualizado_em: null, lojas: 0, dias_desde: null, desatualizada: true }; Object.values(fx.loja).forEach((l) => { l.inadimplente = null; l.inadimplencia_referencia = null; l.inadimplente_possivel = false; }); } }); await p.waitForSelector(".ctLoja"); T.ok(/ainda não chegou/.test(await txt(p, "#ctInadFaixa")), "V6 lista nunca recebida: faixa avisa"); await abrirLoja(p, C2); T.ok(/Situação desconhecida/.test(await txt(p, "#ctInad")) && /ainda não chegou/.test(await txt(p, "#ctInad")), "V7 ficha: desconhecida"); await ctx.close(); }
  // 7) ficha completa da loja 1
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1);
    const cs = await p.$$eval(".ctContato", (l) => l.map((x) => ({ t: x.textContent, morto: x.classList.contains("morto") }))); T.ok(cs.length === 5, "C1 cinco contatos na loja 1: " + cs.length);
    const mar = cs.find((x) => /Marina Fictícia/.test(x.t)); T.ok(mar && /Confirmado pela loja em \d{2}\/\d{2}\/\d{4}/.test(mar.t) && /\(62\) 90000-0001/.test(mar.t) && /contato1@exemplo\.test/.test(mar.t) && /Financeiro/.test(mar.t) && /veio do Agendor/.test(mar.t) && /veio do Financeiro Life B/.test(mar.t), "C2 contato confirmado: nome, telefone, e-mail, papel, estado com data e fontes");
    const car = cs.find((x) => /Carlos Inventado/.test(x.t)); T.ok(car && /Ainda não confirmado/.test(car.t) && /Comprador/.test(car.t) && /Atualizado em \d{2}\/\d{2}\/\d{4}/.test(car.t), "C3 contato não confirmado");
    const err = cs.find((x) => x.morto && /Número errado/.test(x.t)); T.ok(!!err && /Número errado: nenhum sistema usa/.test(err.t), "C4 número errado riscado e explicado");
    const ctd = cs.find((x) => /Contador/.test(x.t)); T.ok(!!ctd && /Contador nunca recebe mensagem/.test(ctd.t), "C5 contador explicado");
    const tela = N(await p.evaluate(VISIVEL)); T.ok(!/[a-z]{3,}_[a-z_]{2,}/.test(tela), "C6 nenhum código interno na tela: " + (tela.match(/[a-z]{3,}_[a-z_]{2,}/) || [""])[0]);
    T.ok(!/\brep\b/i.test(tela) && /Representante/.test(tela), "C7 'representante', nunca 'rep'");
    T.ok(!/\d{4}-\d{2}-\d{2}/.test(tela) && /\d{2}\/\d{2}\/\d{4}/.test(tela), "C8 datas só dd/mm/aaaa");
    T.ok(!/Felipe|Paulo|Washington|Cleomar|Robert|Marques/.test(tela), "C9 nenhum nome de pessoa da equipe na tela");
    const cad = N(await txt(p, "#ctCad")); T.ok(/Razão social/.test(cad) && /Drogaria Exemplo Ltda/.test(cad) && /Fonte: cadastro do ERP · 30\/12\/2026 \(recebido \d{2}\/\d{2}\/\d{4}\)/.test(cad) && /Outra fonte diz: Drogaria Exemplo Comércio Ltda \(Receita Federal, 29\/12\/2026\)/.test(cad) && /R\$ 18\.450,50/.test(cad) && /74000-000/.test(cad) && /João Fictício de Souza \(Sócio-administrador\)/.test(cad), "C10 cadastro completo com fonte, data e divergência: " + cad.slice(0, 300));
    T.ok((await p.$$("#ctCad button")).length >= 10 && /Dado errado/.test(await p.$eval("#ctCad button", (e) => e.textContent)), "C11 botão 'Dado errado' em cada dado");
    T.ok(/Prefere contato de manhã/.test(await txt(p, "#ctObs")), "C12 observações da loja"); await ctx.close(); }
  // 8) dado errado (justificativa obrigatória)
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1);
    await p.click("#ctCad .ctDado:has-text('Cidade') button"); await p.waitForSelector(".ctMotivo textarea");
    await p.click(".ctMotivo .btn:not(.ghost)"); T.ok(/pelo menos 10 letras/.test(await txt(p, ".ctMotivo .erro")) && m.log.posts.length === 0, "D1 sem motivo: erro na tela e nada enviado");
    await p.fill(".ctMotivo textarea", "aaaaaaaaaaaa"); await p.click(".ctMotivo .btn:not(.ghost)"); T.ok(m.log.posts.length === 0, "D2 motivo sem sentido (letras repetidas): nada enviado");
    await p.fill(".ctMotivo textarea", "A loja fica em outra cidade, conferi no cartão do CNPJ"); await p.click(".ctMotivo .btn:not(.ghost)"); await p.waitForTimeout(500);
    const po = m.log.posts[0]; T.ok(po && po.u === "/contatos/acao/apontar_dado" && po.body.campo === "endereco_cidade" && po.body.cnpj === C1 && /outra cidade/.test(po.body.justificativa) && po.body.por === undefined && po.body.usuario === undefined, "D3 apontar dado: envia campo, loja e motivo, sem papel nem usuário: " + JSON.stringify(po)); await ctx.close(); }
  { const { p, m, ctx } = await abrir(b, { mut: (fx) => { fx.loja[C1].cadastro.endereco_cidade.valor = null; } }); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1);
    const bt = N(await txt(p, "#ctCad .ctDado:has-text('Cidade') button")); T.ok(/Falta este dado/.test(bt) && /sem dado/.test(N(await txt(p, "#ctCad .ctDado:has-text('Cidade')"))), "D4 campo vazio: botão 'Falta este dado' e '— sem dado'", bt);
    await p.click("#ctCad .ctDado:has-text('Cidade') button"); await p.fill(".ctMotivo textarea", "A cidade não veio de nenhum sistema da loja"); await p.click(".ctMotivo .btn:not(.ghost)"); await p.waitForTimeout(500);
    const po = m.log.posts[0]; T.ok(po && po.body.tipo === "faltando" && po.body.campo === "endereco_cidade", "D5 apontar campo vazio envia tipo 'faltando': " + JSON.stringify(po)); await ctx.close(); }
  // 9) ação destrutiva e confirmar
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1);
    const car = ".ctContato:has-text('Carlos Inventado')"; await p.click(car + " button:has-text('Número errado')"); await p.waitForSelector(".ctMotivo");
    await p.click(".ctMotivo .btn.perigo"); T.ok(m.log.posts.length === 0 && /pelo menos 10 letras/.test(await txt(p, ".ctMotivo .erro")), "X1 'Número errado' sem motivo: bloqueado na tela");
    await p.fill(".ctMotivo textarea", "A loja disse que o número é de outra pessoa"); await p.click(".ctMotivo .btn.perigo"); await p.waitForTimeout(500);
    const po = m.log.posts[0]; T.ok(po && po.u === "/contatos/acao/marcar_numero_errado" && po.body.justificativa.length > 10 && po.body.contato_id === "c2" && po.body.cnpj === C1, "X2 envia a ação com motivo e contato: " + JSON.stringify(po));
    T.ok(!!(await p.$("#ctNome")) && /Número errado marcado|Feito/.test(await txt(p, "#toast")), "X3 diz 'feito' só depois do ok: toast " + await txt(p, "#toast"));
    await p.click(".ctContato:has-text('Marina') button:has-text('Não usar')"); await p.waitForSelector(".ctMotivo"); await p.click(".ctMotivo .btn.ghost"); T.ok(!(await p.$(".ctMotivo")), "X4 cancelar fecha a caixa de motivo sem enviar"); T.ok(m.log.posts.length === 1, "X5 cancelar não enviou nada");
    await p.click(".ctContato:has-text('Carlos Inventado') button:has-text('Confirmar')"); await p.waitForSelector(".ctMotivo"); await p.fill(".ctMotivo textarea", "Falei com a loja e ele confirmou"); await p.click(".ctMotivo .btn:not(.ghost)"); await p.waitForTimeout(400); T.ok(m.log.posts[1] && m.log.posts[1].u === "/contatos/acao/confirmar", "X6 confirmar contato com motivo"); await ctx.close(); }
  // 10) falha na ação: nunca diz feito
  { const { p, m, ctx } = await abrir(b, { post: () => ({ status: 422, json: { ok: false, erro: "acao_recusada", mensagem: "Alguém mudou esse contato depois. Atualize a tela e veja o que mudou." } }) }); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1);
    await p.click(".ctContato:has-text('Carlos Inventado') button:has-text('Não usar')"); await p.waitForSelector(".ctMotivo"); await p.fill(".ctMotivo textarea", "Esse contato não é mais da loja"); await p.click(".ctMotivo .btn.perigo"); await p.waitForTimeout(500);
    T.ok(/Alguém mudou esse contato/.test(await txt(p, ".ctMotivo .erro")) && /Alguém mudou/.test(await txt(p, "#toast")) && !!(await p.$(".ctMotivo")), "R1 recusa do caderno aparece na caixa e a caixa continua aberta");
    await ctx.close(); }
  // 11) edição no lugar
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1);
    const car = ".ctContato:has-text('Carlos Inventado')"; await p.click(car + " button:has-text('Editar')"); await p.waitForSelector("#ctFormEditar");
    await p.click("#ctEdSalvar"); T.ok(/Nada mudou/.test(await txt(p, "#ctFormEditar .erro")) && m.log.posts.length === 0, "G1 salvar sem mudar nada: avisa");
    await p.fill("#ctEdFone", "62 98888-7777"); T.ok(!(await p.$eval("#ctAntigoBox", (e) => e.classList.contains("hide"))) && (await p.$eval("#ctJustBox", (e) => e.classList.contains("hide"))), "G2 trocar o telefone pergunta se o antigo estava errado (e ainda não pede motivo)");
    await p.click("#ctEdSalvar"); T.ok(/errado ou ainda vale/.test(await txt(p, "#ctFormEditar .erro")) && m.log.posts.length === 0, "G3 sem responder o antigo: bloqueia");
    await p.check("input[name=antigo][value=errado]"); T.ok(!(await p.$eval("#ctJustBox", (e) => e.classList.contains("hide"))), "G4 antigo errado: aparece a caixa de motivo");
    await p.click("#ctEdSalvar"); T.ok(/palavras de verdade/.test(await txt(p, "#ctFormEditar .erro")) && m.log.posts.length === 0, "G5 sem motivo: bloqueia");
    await p.fill("#ctEdJust", "A loja informou o número novo por telefone"); await p.click("#ctEdSalvar"); await p.waitForTimeout(500);
    const po = m.log.posts[0]; T.ok(po && po.u === "/contatos/acao/editar_contato" && po.body.telefone === "62 98888-7777" && po.body.antigo === "errado" && /número novo/.test(po.body.justificativa) && po.body.contato_id === "c2" && po.body.nome === undefined, "G6 envia só o que mudou: " + JSON.stringify(po && po.body)); await ctx.close(); }
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1);
    await p.click(".ctContato:has-text('Carlos Inventado') button:has-text('Editar')"); await p.waitForSelector("#ctFormEditar"); await p.fill("#ctEdNome", "Carlos Novo Nome"); T.ok(await p.$eval("#ctJustBox", (e) => e.classList.contains("hide")), "G7 contato não confirmado: mudar o nome não pede motivo"); await p.click("#ctEdSalvar"); await p.waitForTimeout(400);
    T.ok(m.log.posts[0] && m.log.posts[0].body.nome === "Carlos Novo Nome" && m.log.posts[0].body.justificativa === undefined && m.log.posts[0].body.contato_confirmado === undefined, "G8 envia só o nome");
    await p.click(".ctContato:has-text('Marina') button:has-text('Editar')"); await p.waitForSelector("#ctFormEditar"); await p.fill("#ctEdNome", "Marina Outra"); T.ok(!(await p.$eval("#ctJustBox", (e) => e.classList.contains("hide"))) && /confirmado pela loja/.test(await txt(p, "#ctFormEditar")), "G9 contato confirmado: qualquer mudança pede motivo");
    await p.click("#ctEdSalvar"); T.ok(/palavras de verdade/.test(await txt(p, "#ctFormEditar .erro")) && m.log.posts.length === 1, "G10 sem motivo: bloqueia"); await p.fill("#ctEdFone", "6299999"); await p.fill("#ctEdMail", "outro@exemplo.test"); await p.fill("#ctEdJust", "A loja confirmou o novo contato hoje"); await p.click("#ctEdSalvar"); T.ok(/duas edições separadas/.test(await txt(p, "#ctFormEditar .erro")), "G11 telefone e e-mail juntos: manda fazer em duas edições"); await ctx.close(); }
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1);
    await p.click(".ctContato:has-text('Carlos Inventado') button:has-text('É contador')"); await p.waitForTimeout(400); T.ok(m.log.posts[0] && m.log.posts[0].u === "/contatos/acao/marcar_contador" && m.log.posts[0].body.contato_id === "c2", "G12 'É contador' envia a ação (não destrutiva, sem motivo)");
    await p.click(".ctContato:has-text('Contador') button:has-text('Não é contador')"); await p.waitForSelector(".ctMotivo"); T.ok(/Contador|contador/.test(await txt(p, ".ctMotivo")), "G13 'Não é contador' pede motivo"); await ctx.close(); }
  // 12) novo contato
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C3);
    T.ok(/Esta loja não tem nenhum contato/.test(await txt(p, "#ctSemContato")) && /Nenhuma loja pode ficar sem contato/.test(await txt(p, "#ctSemContato")), "H1 loja sem contato: aviso forte");
    await p.click("#ctNovoBtn"); await p.waitForSelector("#ctFormNovo"); await p.click("#ctFormNovo .btn:not(.ghost)"); T.ok(/telefone ou o e-mail/.test(N(await txt(p, "#ctFormNovo .erro"))) && m.log.posts.length === 0, "H2 sem telefone nem e-mail: bloqueia");
    await p.fill("#ctNovoFone", "123"); await p.click("#ctFormNovo .btn:not(.ghost)"); T.ok(/DDD/.test(await txt(p, "#ctFormNovo .erro")), "H3 telefone curto: bloqueia");
    await p.fill("#ctNovoFone", "(62) 97777-6666"); await p.fill("#ctNovoNome", "Pessoa Nova Teste"); await p.check("#ctFormNovo input[value=financeiro]"); await p.click("#ctFormNovo .btn:not(.ghost)"); await p.waitForTimeout(500);
    const po = m.log.posts[0]; T.ok(po && po.u === "/contatos/acao/adicionar_contato" && po.body.telefone === "(62) 97777-6666" && po.body.nome === "Pessoa Nova Teste" && JSON.stringify(po.body.papeis) === '["financeiro"]' && po.body.cnpj === C3, "H4 adiciona contato: " + JSON.stringify(po && po.body)); await ctx.close(); }
  // 13) histórico
  { const { p, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1); await p.click("#ctHistBtn"); await p.waitForSelector(".ctHItem");
    const h = N(await txt(p, "#ctHist")); T.ok(/Nome alterado/.test(h) && /financeiro\.exemplo \(financeiro\)/.test(h) && /de «sem nome» para «Carlos Inventado Júnior»/.test(h) && /Observação na loja/.test(h) && /ana\.exemplo \(SDR\)/.test(h), "I1 histórico com usuário, papel, tipo e detalhe: " + h.slice(0, 260));
    T.ok(!/Ficha aberta/.test(h), "I2 'ficha aberta' não polui o histórico"); T.ok(/\d{2}\/\d{2}\/\d{4}/.test(h) && !/editou_nome|abriu_ficha/.test(h), "I3 datas dd/mm/aaaa e nenhum código");
    await p.click(".ctContato:has-text('Carlos') button:has-text('Histórico')"); await p.waitForTimeout(500); T.ok(/Mostrando só o histórico de/.test(await txt(p, "#ctHist")) && !/Observação na loja/.test(await txt(p, "#ctHist")), "I4 histórico de um contato só"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { mut: (fx) => { fx.fresca; fx.historico[C1].itens.unshift({ seq: 99, em: "2026-12-31T15:30:00.000Z", quem: { tipo: "pessoa", nome: "gestor", usuario: "gestor.exemplo" }, o_que: "marcou_numero_errado", contato_id: "c4", justificativa: "A própria loja disse que não é esse número" }); } }); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C1); await p.click("#ctHistBtn"); await p.waitForSelector(".ctHItem"); T.ok(/Marcado como número errado/.test(await txt(p, "#ctHist")) && /Motivo: A própria loja disse que não é esse número/.test(await txt(p, "#ctHist")) && /gestor\.exemplo \(gestor\)/.test(await txt(p, "#ctHist")), "I5 ação destrutiva no histórico mostra o motivo"); await ctx.close(); }
  // 14) filtros combinados, ordem, total, avisos, busca, endereço
  const ultima = (m) => [...m.log.gets].reverse().find((g) => /^\/contatos\/lojas\?/.test(g)) || "";
  const mais = (p) => p.$eval("#ctMaisF", (e) => { e.open = true; });
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja");
    await p.$eval(".ctChips [data-m=sem_email]", (e) => e.click()); await p.waitForTimeout(250); await p.$eval(".ctChips [data-m=sem_financeiro]", (e) => e.click()); await p.waitForTimeout(250); await p.$eval(".ctChips [data-i=sim]", (e) => e.click()); await p.waitForTimeout(500);
    const u = ultima(m); T.ok(/sem_email=1/.test(u) && /sem_financeiro=1/.test(u) && /inadimplente=sim/.test(u) && /ordem=nome/.test(u) && /dir=asc/.test(u) && !/filtro=/.test(u) && /limite=50/.test(u), "Q1 três filtros ligados viram UMA busca: " + u);
    T.ok((await p.$$eval("#ctAtivos .ctAtivo", (l) => l.map((x) => x.textContent))).length === 3 && /Limpar tudo/.test(await txt(p, "#ctAtivos")), "Q1b linha de filtros ligados com X em cada e 'Limpar tudo'");
    await p.click("#ctAtivos .ctAtivo[data-a=sem_email]"); await p.waitForTimeout(500); const u2 = ultima(m); T.ok(!/sem_email/.test(u2) && /sem_financeiro=1/.test(u2) && /inadimplente=sim/.test(u2), "Q1c o X tira só aquele filtro");
    await p.$eval(".ctChips [data-i=nao]", (e) => e.click()); await p.waitForTimeout(400); const u3 = ultima(m); T.ok(/inadimplente=nao/.test(u3) && !/inadimplente=sim/.test(u3) && (await p.$eval(".ctChips [data-i=sim]", (e) => e.getAttribute("aria-pressed"))) === "false", "Q2 Inadimplentes e Em dia são excludentes");
    await p.click("#ctLimpar"); await p.waitForTimeout(500); T.ok(!/sem_financeiro|inadimplente/.test(ultima(m)) && (await p.$$("#ctLista .ctLoja")).length === 6, "Q2b limpar tudo");
    await mais(p); await p.selectOption("#ctUf", "GO"); await p.waitForTimeout(300); await p.fill("#ctCidade", "anapolis"); await p.waitForTimeout(800); await p.fill("#ctRepr", "Beta"); await p.waitForTimeout(800); await p.fill("#ctAntes", "2026-12-31"); await p.waitForTimeout(500); await p.selectOption("#ctTipo", "cliente"); await p.waitForTimeout(400);
    const u4 = ultima(m); T.ok(/uf=GO/.test(u4) && /cidade=anapolis/.test(u4) && /representante=Beta/.test(u4) && /atualizado_antes=2026-12-31/.test(u4) && /tipo=cliente/.test(u4), "Q3 estado, cidade, representante, 'sem mudança desde' e tipo: " + u4);
    T.ok(/Sem mudança desde 31\/12\/2026/.test(await txt(p, "#ctAtivos")) && /Estado: GO/.test(await txt(p, "#ctAtivos")), "Q3b filtros de campo aparecem na linha de ligados (data dd/mm/aaaa)");
    await p.click("#ctLimpar"); await p.waitForTimeout(600);
    await p.selectOption("#ctOrdem", "cidade|desc"); await p.waitForTimeout(500); const u5 = ultima(m); const ordC = await p.$$eval("#ctLista .ctLoja b", (l) => l.map((x) => x.textContent.replace(/\s+/g, " ").trim()));
    T.ok(/ordem=cidade/.test(u5) && /dir=desc/.test(u5) && ordC.length === 6 && /Perfumaria/.test(ordC[0]), "Q4 ordenar por cidade (Z a A): " + ordC.join(" | "));
    await p.selectOption("#ctOrdem", "contatos|desc"); await p.waitForTimeout(500); T.ok(/ordem=contatos/.test(ultima(m)) && /Drogaria Exemplo/.test(await txt(p, "#ctLista .ctLoja b")), "Q4b ordenar por mais contatos");
    await p.selectOption("#ctOrdem", "atualizado|asc"); await p.waitForTimeout(500); T.ok(/ordem=atualizado/.test(ultima(m)) && /dir=asc/.test(ultima(m)), "Q4c ordenar por atualização mais antiga");
    T.ok(/nome, CNPJ, telefone, cidade, bairro, representante, sócio ou e-mail/.test(N(await txt(p, "#ctBuscaDica"))), "Q5 dica do que dá para buscar");
    await ctx.close(); }
  { const { p, m, ctx } = await abrir(b, { atrasoLojas: (sp) => ((sp.get("q") || "").includes("model") ? 1800 : 0) }); await p.waitForSelector(".ctLoja");
    await p.fill("#ctBusca", "modelo"); await p.waitForTimeout(500); await p.fill("#ctBusca", "exemplo"); await p.waitForTimeout(2600);
    const nomes = await p.$$eval("#ctLista .ctLoja b", (l) => l.map((x) => x.textContent)); T.ok(nomes.length === 3 && !nomes.some((x) => /Mercado Modelo/.test(x)) && /3 lojas encontradas/.test(N(await txt(p, "#ctContagem"))), "Q6 resposta atrasada da busca antiga NÃO sobrescreve a nova: " + nomes.join("|"));
    T.ok((await p.$$eval("#ctLista mark.ctMk", (l) => l.map((x) => x.textContent.toLowerCase()))).every((t) => t === "exemplo") && (await p.$$("#ctLista mark.ctMk")).length === 3, "Q7 termo buscado destacado no nome");
    await p.fill("#ctBusca", "ANAPOLIS"); await p.waitForTimeout(700); T.ok(/Mercado Modelo/.test(await txt(p, "#ctLista .ctLoja")) && (await p.$$("#ctLista mark.ctMk")).length === 0, "Q7b busca sem acento e sem maiúscula acha a loja (o termo não está no nome, sem destaque)");
    await p.fill("#ctBusca", "ex"); await p.waitForTimeout(700); T.ok(/pelo menos 3 letras ou números/.test(await txt(p, "#ctNota")) && !/q=ex(&|$)/.test(ultima(m)), "Q8 busca curta não chama o servidor e avisa"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { extra: { total_exato: false, indice_incompleto: true } }); await p.waitForSelector(".ctLoja");
    T.ok(/Pelo menos 6 lojas encontradas \(índice sendo montado\)/.test(N(await txt(p, "#ctContagem"))) && /índice de busca ainda está sendo montado/.test(N(await txt(p, "#ctAvisos"))), "Q9 total inexato: 'pelo menos N' e aviso do índice, nunca número exato"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { extra: { aviso: ["inadimplencia_socio_desconhecida"] } }); await p.waitForSelector(".ctLoja");
    T.ok(/Cruzamento por sócio ainda não carregado: "Em dia" pode estar incompleto/.test(N(await txt(p, "#ctAvisos"))), "Q10 aviso conhecido vira frase"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { extra: { aviso: ["codigo_novo_xyz"] } }); await p.waitForSelector(".ctLoja"); const t = N(await txt(p, "#ctAvisos")); T.ok(/aviso sobre estes números/.test(t) && !/codigo_novo_xyz/.test(t), "Q11 aviso desconhecido: frase genérica, sem código na tela"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { extra: { aviso: ["x"], aviso_texto: ["A lista de inadimplentes está velha: não dá para afirmar quem está em dia."] } }); await p.waitForSelector(".ctLoja"); const t = N(await txt(p, "#ctAvisos")); T.ok(/A lista de inadimplentes está velha: não dá para afirmar/.test(t) && !/aviso sobre estes números/.test(t), "Q12 frase pronta do servidor (aviso_texto) vale mais que a tradução local"); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { extra: { aviso: ["inadimplencia_desconhecida"], aviso_texto: ["A lista de inadimplentes está velha: por isso nenhuma loja aparece como em dia."] } }); await p.waitForSelector(".ctLoja");
    await p.$eval(".ctChips [data-i=nao]", (e) => e.click()); await p.$eval(".ctChips [data-m=pediram_parar]", (e) => e.click()); await p.waitForTimeout(700);
    const ord = await p.$eval("#ctLista", (e) => { const a = e.querySelector("#ctAvisos"), v = e.querySelector("#ctListaVazia"); return !!a && !!v && !!(a.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING); });
    T.ok(/Nenhuma loja com esses filtros/.test(await txt(p, "#ctListaVazia")) && ord && /nenhuma loja aparece como em dia/.test(await txt(p, "#ctAvisos")) && !!(await p.$("#ctVazioLimpar")), "Q13 lista vazia: faixa amarela com o motivo ACIMA do 'Nenhuma loja', e botão de limpar");
    await p.click("#ctVazioLimpar"); await p.waitForTimeout(600); T.ok((await p.$$("#ctLista .ctLoja")).length === 6, "Q13b limpar a partir do estado vazio"); await ctx.close(); }
  { const { p, m, ctx } = await abrir(b, { lojas422: (sp) => (sp.get("cidade") ? { erro: "cidade_invalida", mensagem: "A cidade está inválida (no máximo 60 letras)." } : null) }); await p.waitForSelector(".ctLoja"); await mais(p);
    await p.fill("#ctCidade", "zzz"); await p.waitForTimeout(900); T.ok(/A cidade está inválida \(no máximo 60 letras\)/.test(await txt(p, "#ctLista")) && !!(await p.$("#ctListaRetry")), "Q14 erro 422 mostra a mensagem do servidor com 'Tentar de novo'");
    await p.fill("#ctCidade", ""); await p.waitForTimeout(900); T.ok((await p.$$("#ctLista .ctLoja")).length === 6 && !(await p.$("#ctListaRetry")), "Q14b corrigindo o campo a lista volta"); await ctx.close(); }
  { const { p, m, ctx } = await abrir(b, { pagina: 4 }); await p.waitForSelector(".ctLoja");
    T.ok((await p.$$("#ctLista .ctLoja")).length === 4 && /6 lojas encontradas · mostrando 4/.test(N(await txt(p, "#ctContagem"))), "Q15 total 6 com 4 na tela");
    await p.click("#ctMais"); await p.waitForTimeout(500); T.ok((await p.$$("#ctLista .ctLoja")).length === 6 && /cursor=o%3A4/.test(ultima(m)) && !(await p.$("#ctMais")), "Q15b 'Carregar mais lojas' usa o cursor e junta sem repetir"); await ctx.close(); }
  { const { p, m, ctx } = await abrir(b, {}, "#contatos?sem_email=1&uf=GO&inadimplente=nao&q=exemplo&ordem=cidade&dir=desc&cidade=Goi%C3%A2nia");
    await p.waitForSelector(".ctLoja"); const u = ultima(m); await mais(p);
    T.ok(/q=exemplo/.test(u) && /sem_email=1/.test(u) && /uf=GO/.test(u) && /inadimplente=nao/.test(u) && /ordem=cidade/.test(u) && /dir=desc/.test(u) && /cidade=Goi%C3%A2nia/.test(u), "H1 o endereço restaura busca e filtros: " + u);
    T.ok((await p.inputValue("#ctBusca")) === "exemplo" && (await p.inputValue("#ctOrdem")) === "cidade|desc" && (await p.inputValue("#ctCidade")) === "Goiânia" && (await p.$eval(".ctChips [data-m=sem_email]", (e) => e.getAttribute("aria-pressed"))) === "true", "H2 campos e botões refletem o endereço");
    await p.$eval(".ctChips [data-m=sem_telefone]", (e) => e.click()); await p.waitForTimeout(300); T.ok(/sem_telefone=1/.test(await p.evaluate(() => location.hash)) && /q=exemplo/.test(await p.evaluate(() => location.hash)), "H3 mudar filtro atualiza o endereço");
    await p.goBack(); await p.waitForTimeout(800); T.ok(!/sem_telefone/.test(await p.evaluate(() => location.hash)) && (await p.$eval(".ctChips [data-m=sem_telefone]", (e) => e.getAttribute("aria-pressed"))) === "false" && !/sem_telefone/.test(ultima(m)), "H4 botão voltar desfaz o filtro");
    await p.evaluate(() => { location.hash = "#contatos?sem_email=1&uf=XX&ordem=uf&marca_falsa=1&tipo=qualquer"; }); await p.waitForTimeout(800); const uh = ultima(m); T.ok(/sem_email=1/.test(uh) && !/uf=XX|ordem=uf|marca_falsa|tipo=qualquer/.test(uh), "H5 valores desconhecidos no endereço são ignorados"); await ctx.close(); }
  // 15) o que falta, decidir, quem alimenta
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector("#ctFalta");
    const n = await p.$$eval(".ctFN b", (l) => l.map((x) => x.textContent)); T.ok(JSON.stringify(n) === JSON.stringify(["1", "1", "3"]), "W1 contagens do que falta: " + n);
    T.ok(/Farmácia Sem Contato/.test(await txt(p, "#ctFalta")) && /Sem e-mail/.test(N(await txt(p, "#ctFalta"))), "W2 lista do que falta com as faltas de cada loja");
    await p.selectOption("#ctFaltaTipo", "cliente"); await p.waitForTimeout(400); T.ok(m.log.gets.some((g) => /falta\?tipo_loja=cliente/.test(g)), "W3 tipo de loja no painel");
    await p.click(".ctFaltaLista .ctLoja >> nth=0"); await p.waitForSelector("#ctNome"); T.ok(/Farmácia Sem Contato/.test(await txt(p, "#ctNome")), "W4 clicar numa loja do painel abre a ficha");
    T.ok(/Para você decidir/.test(await txt(p, "#ctFila")) && /podem ser a mesma pessoa/.test(await txt(p, "#ctFila")), "W5 fila de decisões com a descrição do caderno");
    T.ok(/Quem alimenta/.test(await txt(p, "#ctFontes")) && /CRM de vendas/.test(await txt(p, "#ctFontes")) && /em dia/.test(await txt(p, "#ctFontes")), "W6 quem alimenta (com 'em dia'/'atrasado')"); await ctx.close(); }
  // 16) unir
  { const { p, m, ctx } = await abrir(b); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C6); await p.waitForSelector("#ctConfl");
    T.ok(/Unir num contato só/.test(await txt(p, "#ctConfl")) && /Manter separados/.test(await txt(p, "#ctConfl")), "Y1 decisão de duplicado na ficha");
    await p.click("#ctConfl button:has-text('Unir')"); await p.waitForSelector("#ctConfl .ctMotivo"); await p.click("#ctConfl .ctMotivo .btn.perigo"); T.ok(m.log.posts.length === 0, "Y2 unir sem motivo: nada enviado");
    await p.fill("#ctConfl .ctMotivo textarea", "É a mesma pessoa: mesmo número e mesmo e-mail"); await p.click("#ctConfl .ctMotivo .btn.perigo"); await p.waitForTimeout(500); T.ok(m.log.posts[0] && m.log.posts[0].u === "/contatos/acao/unir" && /mesma pessoa/.test(m.log.posts[0].body.justificativa) && /^cf-/.test(m.log.posts[0].body.id), "Y3 unir envia o item e o motivo"); await ctx.close(); }
  // 17) perfil só leitura
  { const { p, ctx } = await abrir(b, { acoes: [], papel: "suporte" }); await p.waitForSelector(".ctLoja"); T.ok(/só consulta os contatos/.test(await txt(p, "#ctSoLe")), "S1 aviso de só consulta"); await abrirLoja(p, C1);
    T.ok((await p.$$(".ctContato .ctAc button:not(:has-text('Histórico'))")).length === 0 && !(await p.$("#ctNovoBtn")) && !(await p.$("#ctCad button")) && !(await p.$("#ctObsTxt")), "S2 sem nenhum botão de edição, só Histórico"); await ctx.close(); }
  // 18) texto de terceiros nunca vira HTML
  { const MAL = '<img src=x onerror="window.__xss=1">Loja Exemplo';
    const { p, ctx } = await abrir(b, { mut: (fx) => { fx.loja[C1].nome = MAL; fx.loja[C1].contatos[0].nome = MAL; fx.loja[C1].observacoes = [{ texto: MAL, quem: { usuario: "x.exemplo", nome: "sdr" }, em: "2026-12-31T10:00:00Z" }]; fx.lojas_todas.itens[0].nome = MAL; } }); await p.waitForSelector(".ctLoja");
    T.ok(!(await p.evaluate(() => window.__xss)) && (await p.$$(".ct img")).length === 0 && /<img src=x/.test(await txt(p, ".ctLoja")), "T1 nome de loja com HTML aparece como texto");
    await abrirLoja(p, C1); T.ok(!(await p.evaluate(() => window.__xss)) && (await p.$$(".ct img")).length === 0 && /<img src=x/.test(await txt(p, "#ctContatos")) && /<img src=x/.test(await txt(p, "#ctObs")), "T2 contato e observação com HTML aparecem como texto"); await ctx.close(); }
  // 19) papel novo (financeiro) com a aba
  { const papeis = { ok: true, v: 1, abas: [{ id: "inicio", nome: "Início e atalhos" }, { id: "contatos", nome: "Contatos" }, { id: "conta", nome: "Minha conta" }], areas: [], meuPapelNome: "Financeiro", minhasAbas: ["inicio", "contatos", "conta"], papeis: [{ id: "financeiro", nome: "Financeiro", abas: ["inicio", "contatos", "conta"], areas: [], embutido: false }] };
    const { p, ctx } = await abrir(b, { papelCentral: "financeiro", papeis, papel: "financeiro", acoes: M.TODAS.filter((x) => x !== "reativar_x") }, "#inicio"); await p.click("#nav a[data-aba='contatos']"); await p.waitForSelector(".ctLoja"); T.ok(true, "Z1 papel novo com a aba abre os Contatos"); T.ok(!!(await p.$("#nav a[data-aba='contatos']")) && !(await p.$("#nav a[data-aba='estado']")), "Z2 menu só com o que o papel vê"); await ctx.close(); }
  // 20) tamanhos de tela: sem rolagem lateral, sem corte, alvo de toque >= 44 px
  for (const w of [360, 390, 768, 1280, 1440]) {
    const { p, ctx } = await abrir(b, {}, "#contatos", w); await p.waitForSelector(".ctLoja");
    let r = await semRolagemLateral(p); T.ok(r.sw <= r.cw && r.fora.length === 0, `Tela ${w}: lista sem rolagem lateral nem corte ` + JSON.stringify(r)); let ap = await alvosPequenos(p); T.ok(ap.length === 0, `Tela ${w}: lista com alvos de toque >= 44 px ` + JSON.stringify(ap));
    await abrirLoja(p, C1); { const al = await p.evaluate(() => { window.scrollTo(0, 1e6); const r = document.getElementById("ctHistBtn").getBoundingClientRect(); const n = document.querySelector("nav"); const nr = n.getBoundingClientRect(); return getComputedStyle(n).position === "fixed" ? r.bottom <= nr.top + 1 : true; }); T.ok(al, `Tela ${w}: o último botão da ficha não fica escondido sob a barra de abas`); } await p.$eval("#ctHistBtn", (e) => e.click()); await p.waitForSelector(".ctHItem"); await p.click(".ctContato:has-text('Carlos') button:has-text('Editar')"); await p.waitForSelector("#ctFormEditar"); await p.fill("#ctEdFone", "62 98888-7777"); await p.check("input[name=antigo][value=errado]");
    r = await semRolagemLateral(p); T.ok(r.sw <= r.cw && r.fora.length === 0, `Tela ${w}: ficha e edição sem rolagem lateral nem corte ` + JSON.stringify(r)); ap = await alvosPequenos(p); T.ok(ap.length === 0, `Tela ${w}: ficha com alvos de toque >= 44 px ` + JSON.stringify(ap)); await ctx.close(); }
  // 21) contraste AA em claro e escuro
  for (const tema of ["claro", "escuro"]) {
    const { p, ctx } = await abrir(b, {}, "#contatos", 1280, tema); await p.waitForSelector(".ctLoja"); let c = await p.evaluate(AUDIT_CONTRASTE); T.ok(c.length === 0, `Contraste AA (${tema}) lista: ` + JSON.stringify(c.slice(0, 5)));
    await abrirLoja(p, C2); c = await p.evaluate(AUDIT_CONTRASTE); T.ok(c.length === 0, `Contraste AA (${tema}) ficha inadimplente: ` + JSON.stringify(c.slice(0, 5))); await abrirLoja(p, C5).catch(() => {}); await p.click(`.ctLoja[data-cnpj='${C5}']`).catch(() => {}); c = await p.evaluate(AUDIT_CONTRASTE); T.ok(c.length === 0, `Contraste AA (${tema}) ficha possível: ` + JSON.stringify(c.slice(0, 5))); await ctx.close(); }
  { const { p, ctx } = await abrir(b, { variante: "velha" }, "#contatos", 1280, "claro"); await p.waitForSelector(".ctLoja"); await abrirLoja(p, C2); const c = await p.evaluate(AUDIT_CONTRASTE); T.ok(c.length === 0, "Contraste AA ficha com lista velha: " + JSON.stringify(c.slice(0, 5))); await ctx.close(); }
  await b.close(); T.fim();
})().catch((e) => { console.log("ERRO NO TESTE:", e.stack); process.exit(2); });
