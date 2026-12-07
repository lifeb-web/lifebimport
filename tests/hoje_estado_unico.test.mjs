// Página Hoje (07/12): UMA faixa de estado, espelho coordenado (sinal espelhoCoord) e campos da empresa em negócio ganho (sinal acoes.camposEmpresaGanho).
// Rodar: CS_JSDOM=/private/tmp/jsd/node_modules node tests/hoje_estado_unico.test.mjs
import { createRequire } from "node:module"; import { readFileSync } from "node:fs";
const require = createRequire((process.env.CS_JSDOM || "/private/tmp/jsd/node_modules") + "/");
const { JSDOM } = require("jsdom");
const html = readFileSync(new URL("../hoje/felipe/index.html", import.meta.url), "utf8");
let ok = 0, f = 0; const t = (n, c, x) => { if (c) ok++; else { f++; console.log("FALHOU:", n, x !== undefined ? JSON.stringify(x) : ""); } };
function pagina(path = "/hoje/felipe/") {
  const urls = []; const timers = [];
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://projetojlbv.com.br" + path, pretendToBeVisual: true,
    beforeParse(w) { w.fetch = async (u) => { urls.push(String(u)); return { status: 200, headers: { get: () => null }, json: async () => ({ ok: true }) }; };
      const si = w.setInterval.bind(w); w.setInterval = (fn, ms) => { timers.push({ fn, ms }); return si(fn, 3600000); }; } });
  const w = dom.window; return { w, d: w.document, urls, timers, ev: (c) => { const H = w.__shTeste; return new Function("H","S","REDE","faixa","gravarSaida","w", c)(H, H.estado(), H.REDE, H.faixa, H.gravarSaida, w); } };
}
const fx = (p) => [...p.d.querySelectorAll("#faixas .faixa")].map((x) => ({ id: x.id, txt: x.textContent }));
const est = (p) => fx(p).filter((x) => x.id === "fx_estado");
const velhas = (p) => fx(p).filter((x) => /^fx_(rede|agendor|fila|offline)$/.test(x.id));
const reset = (p) => { p.ev("S.est={rede:'',agendor:false,fila:false,offline:false};S.estTxt='';gravarSaida([]);['rede','agendor','fila','offline','estado','desfazer'].forEach(function(i){faixa(i,'');});"); };

// ---- FAIXA ÚNICA ----
{ const p = pagina(); reset(p);
  t("E1 tudo ok: nenhuma faixa de estado", fx(p).length === 0, fx(p));
  p.ev("S.token='t'; REDE.motivo='servidor'; faixa('rede','O servidor não está respondendo direito, tentando de novo...','aviso')");
  t("E2 só servidor instável (sem fila): 1 linha 'Servidor instável'", est(p).length === 1 && /^Servidor instável: mostrando o que já tinha, tentando de novo$/.test(est(p)[0].txt) && velhas(p).length === 0, fx(p));
  p.ev("gravarSaida([{id:'a',tipo:'tarefa'},{id:'b',tipo:'nota'},{id:'c',tipo:'campos'}])");
  t("E3 servidor instável COM fila (3): vira 'Sistema lento ... (3 pendentes)' na MESMA linha", est(p).length === 1 && est(p)[0].txt === "Sistema lento: suas ações estão na fila e serão feitas (3 pendentes)", fx(p));
  p.ev("faixa('fila','Sincronizando…: a ação ficou na fila e conclui sozinha.',''); faixa('agendor','O sistema está ocupado. Tentando de novo sozinho…','')");
  t("E4 fila + agendor + servidor: continua 1 linha só", fx(p).filter((x) => x.id === "fx_estado").length === 1 && velhas(p).length === 0 && fx(p).length === 1, fx(p));
  p.ev("gravarSaida([{id:'a',tipo:'tarefa'}])"); t("E5 o N acompanha a fila real (1 pendente, singular)", /\(1 pendente\)$/.test(est(p)[0].txt), est(p));
  p.ev("faixa('offline','Sem internet. x','aviso')");
  t("E6 sem internet tem prioridade sobre fila e servidor: 'Sem conexão: suas ações ficam guardadas aqui'", est(p).length === 1 && est(p)[0].txt === "Sem conexão: suas ações ficam guardadas aqui" && fx(p).length === 1, fx(p));
  p.ev("faixa('offline','')"); t("E7 voltou a internet mas a fila e o servidor seguem: volta a 'Sistema lento'", /^Sistema lento/.test(est(p)[0].txt), est(p));
  p.ev("faixa('fila',''); faixa('agendor',''); faixa('rede',''); gravarSaida([])");
  t("E8 tudo normalizado: a faixa some sozinha", fx(p).length === 0, fx(p)); p.w.close(); }
{ const p = pagina(); reset(p);
  p.ev("REDE.motivo='rede'; faixa('rede','Sem conexão, tentando de novo...','aviso')");
  t("E9 só rede (fetch falhando): 'Sem conexão'", est(p).length === 1 && /^Sem conexão: suas ações ficam guardadas aqui$/.test(est(p)[0].txt), fx(p));
  p.ev("reset=0"); reset(p);
  p.ev("faixa('agendor','O sistema está ocupado. Tentando de novo sozinho…','')");
  t("E10 Agendor ocupado sem fila: 'Sistema lento', sem 'pendentes' inventado", est(p).length === 1 && /^Sistema lento: mostrando o que já tinha/.test(est(p)[0].txt) && !/pendente/.test(est(p)[0].txt), est(p));
  reset(p); p.ev("faixa('fila','x','')"); t("E11 'ação ficou na fila' do servidor (já fora do livro): 'Sistema lento ... serão feitas' sem N", est(p)[0].txt === "Sistema lento: suas ações estão na fila e serão feitas", est(p));
  reset(p); p.ev("faixa('rede','x','aviso'); faixa('desfazer','Tarefa excluída (sem ligação). Dá para desfazer por 5 segundos.','ok',{rot:'Desfazer',acao:function(){}})");
  t("E12 aviso de AÇÃO com botão (Desfazer) fica separado da linha de estado: 2 faixas, só 1 de estado", fx(p).length === 2 && est(p).length === 1 && !!p.d.querySelector("#fx_desfazer button"), fx(p));
  // combinações: nunca 2 faixas de estado, qualquer subconjunto dos 4 sinais e com/sem fila
  let maxEstado = 0, ruim = 0; for (let m = 0; m < 16; m++) for (const n of [0, 2]) { reset(p); p.ev(`gravarSaida(${JSON.stringify(Array.from({ length: n }, (_, i) => ({ id: "x" + i, tipo: "nota" })))})`);
    p.ev(`REDE.motivo='servidor'; ${m & 1 ? "faixa('rede','x','aviso');" : ""}${m & 2 ? "faixa('agendor','x','');" : ""}${m & 4 ? "faixa('fila','x','');" : ""}${m & 8 ? "faixa('offline','x','aviso');" : ""}`);
    const e = est(p).length; maxEstado = Math.max(maxEstado, e); if (velhas(p).length || (m ? e !== 1 : e !== 0)) ruim++; }
  t("E13 as 16 combinações x com/sem fila: nunca mais de 1 faixa de estado, nunca as antigas, vazio só quando nada falha", maxEstado === 1 && ruim === 0, { maxEstado, ruim });
  const todos = []; for (let m = 1; m < 16; m++) { reset(p); p.ev(`REDE.motivo='servidor'; ${m & 1 ? "faixa('rede','x','aviso');" : ""}${m & 2 ? "faixa('agendor','x','');" : ""}${m & 4 ? "faixa('fila','x','');" : ""}${m & 8 ? "faixa('offline','x','aviso');" : ""}`); todos.push(est(p)[0].txt); }
  t("E14 os textos possíveis são só os 4 combinados (sem 'rep', sem fornecedor 'Sistema lento' só quando é o Agendor)", new Set(todos).size <= 4 && todos.every((x) => !/\brep\b/i.test(x)), [...new Set(todos)]);
  // cartão do lead
  t("E15 cartão do lead: linha curta, sem repetir o estado global", /Dados deste lead de alguns instantes atrás\./.test(html) && !/Não consegui atualizar agora\. Estou mostrando o que já tinha\./.test(html));
  p.w.close(); }

// ---- ESPELHO (sinal espelhoCoord) ----
const espera = (ms = 60) => new Promise((r) => setTimeout(r, ms));
async function cenario(espelho) {
  const p = pagina(); const S = p.w.__shTeste.estado(); S.token = "t"; S.tem = true; S.dados = espelho ? { espelhoCoord: true } : {};
  const doDados = () => p.urls.filter((u) => /\/dados/.test(u));
  p.w.__shTeste.agendar(); const relogio = p.timers.filter((x) => x.ms === 60000).pop();
  p.urls.length = 0; relogio.fn(); await espera(); const urlRelogio = doDados().slice();
  S.dados = espelho ? { espelhoCoord: true } : {}; p.w.__shTeste.iniciarPoll(); const poll = p.timers.filter((x) => x.ms === 10000 || x.ms === 30000).pop();
  const vol = async (seg) => { p.urls.length = 0; S.carregando = false; S.dados = espelho ? { espelhoCoord: true } : {}; S.ocultoDesde = Date.now() - seg * 1000; Object.defineProperty(p.d, "hidden", { value: false, configurable: true }); p.d.dispatchEvent(new p.w.Event("visibilitychange")); await espera(); return doDados().slice(); };
  const v10 = await vol(10), v60 = await vol(60), v180 = await vol(180);
  p.p = p; return { p, urlRelogio, poll, v10, v60, v180 };
}
{ const c = await cenario(true);
  t("M1 com espelhoCoord: o relógio de 60 s NÃO manda frescoTarefas", c.urlRelogio.length === 1 && !/fresco/.test(c.urlRelogio[0]), c.urlRelogio);
  t("M2 com espelhoCoord: o poll com lead aberto passa a 30 s", !!c.poll && c.poll.ms === 30000, c.poll && c.poll.ms);
  t("M3 com espelhoCoord: volta à aba após 10 s ou 1 min lê o espelho (sem frescoTarefas)", c.v10.length === 1 && !/fresco/.test(c.v10[0]) && c.v60.length === 1 && !/fresco/.test(c.v60[0]), { a: c.v10, b: c.v60 });
  t("M4 com espelhoCoord: volta à aba após mais de 2 min manda frescoTarefas=1", c.v180.length === 1 && /frescoTarefas=1/.test(c.v180[0]), c.v180);
  c.p.w.close(); }
{ const c = await cenario(false);
  t("M5 sem o sinal: poll continua 10 s", !!c.poll && c.poll.ms === 10000, c.poll && c.poll.ms);
  t("M6 sem o sinal: volta à aba após 10 s e após 1 min continua pedindo frescoTarefas=1 (comportamento de hoje)", /frescoTarefas=1/.test(c.v10[0] || "") && /frescoTarefas=1/.test(c.v60[0] || ""), { a: c.v10, b: c.v60 });
  t("M7 sem o sinal: o relógio de 60 s também não manda frescoTarefas (já era assim)", c.urlRelogio.length === 1 && !/fresco/.test(c.urlRelogio[0]), c.urlRelogio);
  c.p.w.close(); }
{ const p = pagina(); const S = p.w.__shTeste.estado(); S.dados = { espelhoCoord: "true" }; t("M8 só o booleano true liga o sinal (string 'true' não)", p.w.__shTeste.espelhoCoord() === false); S.dados = { espelhoCoord: true }; t("M9 true liga", p.w.__shTeste.espelhoCoord() === true); p.w.close(); }

// ---- CAMPOS DA EMPRESA EM NEGÓCIO GANHO (sinal acoes.camposEmpresaGanho) ----
function ganho(sinal, status = "ganho") {
  const p = pagina(); const posts = [];
  const f0 = p.w.fetch; p.w.fetch = async (u, init) => { if (init && init.body) posts.push({ u: String(u), b: JSON.parse(init.body) }); return { status: 200, headers: { get: () => null }, json: async () => ({ ok: true, confirmado: true }) }; };
  const S = p.w.__shTeste.estado(); S.token = "t"; S.tem = true;
  const lead = { dealId: 77, titulo: "Loja Teste", status, funil: "outbound", acoes: sinal === undefined ? {} : { camposEmpresaGanho: sinal }, empresa: { nome: "Loja Teste", cnpj: "11222333000181", campos: { quantidade_de_lojas: "2", cnpj_loja_02: "" } }, pessoas: [], tarefas: [], dono: { nome: "Felipe" } };
  const L = { dealId: 77, lead, edits: {}, origemCampo: {}, refs: {}, opcoes: { quantidade_de_lojas: ["1", "2", "3 ou mais"] } }; S.L = L; p.d.getElementById("painelLead").classList.remove("hide");
  p.w.__shTeste.renderLead(); return { p, L, posts, S };
}
const id = (p, i) => p.d.getElementById(i);
{ const g = ganho(true);
  t("C1 ganho COM o sinal: os 3 campos aparecem (quantidade de lojas, CNPJ loja 02 e 03)", !!id(g.p, "lf_e_quantidade_de_lojas") && !!id(g.p, "lf_e_cnpj_loja_02") && !!id(g.p, "lf_e_cnpj_loja_03") && !!g.p.d.querySelector("[data-fk=salvar-empresa-ganho]"));
  t("C2 ... e NENHUM outro campo editável (nada de CNPJ da empresa, endereço, observação)", !id(g.p, "lf_e_cnpj") && !id(g.p, "lf_n_observacao_sdr") && !id(g.p, "lf_e_end_rua") && !id(g.p, "lf_e_nome"));
  const i2 = id(g.p, "lf_e_cnpj_loja_02"); i2.value = "11222333000181"; i2.dispatchEvent(new g.p.w.Event("input"));
  t("C3 máscara 00.000.000/0000-00 ao digitar", i2.value === "11.222.333/0001-81", i2.value);
  i2.value = "11.222.333/0001-82"; i2.dispatchEvent(new g.p.w.Event("input")); i2.dispatchEvent(new g.p.w.Event("blur"));
  t("C4 CNPJ com dígito errado: erro na tela e Salvar não envia", /não é válido/.test(g.p.d.querySelector("#lf_e_cnpj_loja_02")?.parentNode.textContent || "") , g.p.d.querySelector("#lf_e_cnpj_loja_02")?.parentNode.textContent);
  g.L.edits["n.observacao_sdr"] = "rascunho velho"; // sobra de rascunho: nunca pode sair no ganho
  g.p.d.querySelector("[data-fk=salvar-empresa-ganho]").click(); await espera(120);
  t("C5 clicar Salvar com CNPJ inválido: nada é enviado ao servidor", g.posts.length === 0, g.posts);
  i2.value = "11.222.333/0001-81"; i2.dispatchEvent(new g.p.w.Event("input"));
  const q = id(g.p, "lf_e_quantidade_de_lojas"); q.value = "3 ou mais"; q.dispatchEvent(new g.p.w.Event("change"));
  t("C6 o diff só tem os campos da empresa pedidos (rascunho antigo ignorado)", JSON.stringify(g.p.w.__shTeste.calcDiff(g.L).map((x) => x.k).sort()) === JSON.stringify(["e.cnpj_loja_02", "e.quantidade_de_lojas"]), g.p.w.__shTeste.calcDiff(g.L));
  g.p.d.querySelector("[data-fk=salvar-empresa-ganho]").click(); await espera(150);
  const pc = g.posts.filter((x) => /\/lead\/77\/campos$/.test(x.u));
  t("C7 envio pela rota /campos só com esses campos, CNPJ só dígitos", pc.length === 1 && JSON.stringify(Object.keys(pc[0].b).filter((k) => k !== "base" && k !== "confirmaTelefone")) === '["empresa"]' && pc[0].b.empresa.cnpj_loja_02 === "11222333000181" && pc[0].b.empresa.quantidade_de_lojas === "3 ou mais" && !pc[0].b.negocio && !pc[0].b.pessoa, pc);
  g.p.w.close(); }
{ for (const [rot, sinal, status] of [["sem o sinal", undefined, "ganho"], ["sinal false", false, "ganho"], ["sinal true mas negócio perdido", true, "perdido"], ["sinal 'true' texto", "true", "ganho"]]) { const g = ganho(sinal, status);
    t("C8 ganho " + rot + ": nenhum campo editável (igual a hoje)", !id(g.p, "lf_e_cnpj_loja_02") && !id(g.p, "lf_e_quantidade_de_lojas") && !g.p.d.querySelector("[data-fk=salvar-empresa-ganho]") && /Quantidade de lojas|Empresa e qualificação/.test(g.p.d.body.textContent), rot); g.p.w.close(); } }

console.log(`hoje_estado_unico: ${ok} ok, ${f} falhas`); process.exit(f ? 1 : 0);
