// Central 30/11: marcar PERDIDO/GANHO, desfazer, encerrar sem resposta EM LOTE e órfãos. jsdom + o bloco REAL /*FECHAR-INI*/../*FECHAR-FIM*/ de central/index.html (+ acaoManual, axModal etc. reais). API simulada; sem Chromium.
// Rodar: node central/tests/fechar_jsdom_30nov.cjs [caminho-do-jsdom]   (padrão: /private/tmp/jsd/node_modules/jsdom)
const fs = require("fs"), path = require("path"), vm = require("vm");
const { JSDOM } = require(process.argv[2] || "/private/tmp/jsd/node_modules/jsdom");
const HTMLP = process.env.CENTRAL_HTML || path.join(__dirname, "..", "index.html"); const html = fs.readFileSync(HTMLP, "utf8");
let n = 0; const falhas = []; const ok = (c, m) => { n++; if (!c) falhas.push(m); };
const bloco = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i + 1); if (i < 0 || j < i) throw new Error("bloco não achado " + a); return html.slice(i, j); };
const fn = (nome) => { const m = html.match(new RegExp("^(async )?function " + nome + "\\(.*$", "m")); if (!m) throw new Error("função não achada: " + nome); return m[0]; };
const tick = (ms = 6) => new Promise((r) => setTimeout(r, ms));
const FECHAR = bloco("/*FECHAR-INI*/", "/*FECHAR-FIM*/");
const F = "5562999990000";
async function mundo(o = {}) {
  const dom = new JSDOM("<!doctype html><body><div id='c'></div><div id='modal' class='overlay hide'></div><div id='toast'></div></body>", { url: "https://projetojlbv.com.br/central/" }); const win = dom.window, document = win.document;
  const m = { calls: [], toasts: [], buscou: 0, lista: 0, agentes: 0, esperas: [], resp: o.resp || (() => null) };
  const delays = []; const sb = { document, window: win, console, Date, Math, JSON, Object, Array, String, Number, Promise, encodeURIComponent, Set, Map,
    setTimeout: (f, ms) => { if (ms === 7) { m.esperas.push(ms); return setTimeout(f, 0); } return setTimeout(f, ms); }, clearTimeout,
    S: { eu: o.eu || { usuario: "robert", nome: "Robert", papel: "robert" }, aba: "atend", ag: { conversas: [] } },
    AT: { fone: F, conv: { v: o.v || { estagio: "perguntou_cnpj", log: [] } }, par: { itens: o.par || [{ fone: F, nome: "Maria" }, { fone: "5562999990002", nome: "Outro" }], map: { [F]: { fone: F } }, est: "ok" } },
    $: (id) => document.getElementById(id), toast: (t) => m.toasts.push(t), sdrNome: () => "Felipe", atNomeConv: () => "Maria", axFone: (f) => "(" + f.slice(2, 4) + ") " + f.slice(4), atDataHoraBR: (ms) => { const d = new Date(ms - 3 * 3600000).toISOString(); return d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) + " " + d.slice(11, 16); },
    atBuscarConversa: async () => { m.buscou++; if (o.recarregaV) sb.AT.conv = { v: o.recarregaV }; }, atDesenharChat: () => {}, atDesenharLista: () => { m.lista++; }, carregarAgentes: async () => { m.agentes++; },
    api: async (metodo, caminho, corpo) => { m.calls.push({ metodo, caminho, corpo }); const r = m.resp(metodo, caminho, corpo, m); return r || { status: 200, j: { ok: true } }; } };
  sb.window = win; vm.createContext(sb); const D = (src) => vm.runInContext(src, sb);
  D(`function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}`);
  D(fn("erroTxt")); D(fn("erroEscrita")); D(bloco("var ACAO_VOO={};", "// o servidor confirma lendo a conversa")); D(fn("axModal")); D(fn("axErro")); D(fn("axAcoes"));
  D(`function fecharModal(){$('modal').classList.add('hide');$('modal').textContent='';}`);
  D(o.ganho ? FECHAR.replace("var FE_GANHO_LIGADO=false;", "var FE_GANHO_LIGADO=true;") : FECHAR); m.D = D; /* a página não tem gancho de console: o teste troca a constante no texto do bloco */ m.sb = sb; m.doc = document; m.win = win; return m; }
const modal = (m) => m.doc.getElementById("modal"); const aberto = (m) => !modal(m).classList.contains("hide");
const clique = (e) => e.dispatchEvent(new e.ownerDocument.defaultView.Event("click", { bubbles: true }));
const bt = (m, txt) => [...modal(m).querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(txt));
const radios = (m) => [...modal(m).querySelectorAll("input[name=feMot]")];

(async () => {
// ===== 1. Cartão da ficha =====
{ const m = await mundo(); const c = m.D("feFichaCard({estagio:'perguntou_cnpj',log:[]})"); m.doc.body.appendChild(c);
  ok(c.querySelector("#feBtnPerdido") && c.querySelector("#feBtnPerdido").textContent === "Marcar perdido", "1 botão Marcar perdido na ficha");
  ok(!c.querySelector("#feBtnGanho") && !/Marcar ganho/.test(c.textContent) && /Passar ao Felipe/.test(c.textContent), "1 (A3) Marcar ganho ESCONDIDO por padrão (decisão do Robert pendente) e o texto manda usar Passar ao Felipe");
  { const mg = await mundo({ ganho: true }); const cg = mg.D("feFichaCard({estagio:'x',log:[]})"); ok(cg.querySelector("#feBtnGanho") && cg.querySelector("#feBtnGanho").textContent === "Marcar ganho", "1 com a flag ligada o botão Marcar ganho aparece"); }
  { const m0 = await mundo(); m0.D("axFechar('ganho')"); await tick(); ok(!aberto(m0) && /ainda não está liberado/.test(m0.toasts[0]) && m0.calls.length === 0, "1 (A3) mesmo chamando axFechar('ganho') direto, sem a flag NADA abre e nada é pedido"); }
  ok(/Encerrar este lead/.test(c.textContent) && !/\brep\b/i.test(c.textContent), "1 título em português, sem 'rep'");
  const fc = m.D("feFichaCard({fechadoCentral:{resultado:'perdido',motivo:'sem_interesse',quem:'Ana Paula',ts:1796000000000,agendor:{rotulo:'Negócio fechado no Agendor e conferido'}}})");
  ok(!fc.querySelector("#feBtnPerdido") && !fc.querySelector("#feBtnGanho") && fc.querySelector("#feDesfazer"), "1 fechada: some Marcar, aparece Desfazer");
  ok(/Marcado como perdido \(Sem interesse\) por Ana Paula em \d\d\/\d\d\/\d{4} \d\d:\d\d/.test(fc.textContent), "1 fechada: resumo com motivo, quem e data dd/mm/aaaa: " + fc.textContent);
  const fd = m.D("feFichaCard({fechadoCentral:{resultado:'ganho',desfeito:true}})"); ok(!!fd.querySelector("#feBtnPerdido"), "1 fechamento DESFEITO volta a mostrar os botões");
  const pz = m.D("feFichaCard({pausado:true,log:[{acao:'controle_pausar',quem:'Robert',ts:1}]})"); ok(/Pausada por Robert/.test(pz.textContent), "1 pausada mostra 'Pausada por Robert'"); }

// ===== 2. Marcar perdido: fluxo completo =====
{ let solta; const m = await mundo({ resp: (me, c, corpo) => (c === "/agentes/conversa/fechar" ? new Promise((r) => { solta = () => r({ status: 200, j: { ok: true, agendor: { estado: "fechado" }, toquesConfirmados: true } }); }) : null) });
  m.D("axFechar('perdido')"); await tick(); ok(aberto(m) && /Marcar como perdido/.test(modal(m).querySelector("h3").textContent), "2 janela abre");
  ok(radios(m).length === 6 && ["Cadência esgotada / sem resposta", "Fora do perfil", "Sem interesse", "Dados falsos / lixo", "Já é cliente"].every((t) => modal(m).textContent.includes(t)), "2 lista de motivos completa (6)");
  clique(bt(m, "Continuar")); ok(/Escolha o motivo da perda/.test(modal(m).querySelector(".erro").textContent) && !modal(m).querySelector("#feT1").hidden, "2 sem motivo: erro e continua na 1ª tela");
  radios(m)[0].checked = true; modal(m).querySelector("#feObs").value = "  só   clicou  "; clique(bt(m, "Continuar"));
  ok(modal(m).querySelector("#feT1").hidden && !modal(m).querySelector("#feT2").hidden && /PERDIDO no Agendor \(motivo: Cadência esgotada \/ sem resposta\)/.test(modal(m).querySelector("#feResumo").textContent) && /Nada é enviado ao lead/.test(modal(m).textContent), "2 2ª tela: resumo do que vai acontecer, dentro da página");
  ok(m.calls.length === 0, "2 nada foi chamado antes de confirmar"); clique(bt(m, "Voltar")); ok(!modal(m).querySelector("#feT1").hidden, "2 Voltar retorna"); clique(bt(m, "Continuar"));
  const bc = modal(m).querySelector("#feConfirmar"); clique(bc); await tick();
  ok(bc.disabled && /Marcando/.test(bc.textContent), "2 carregando: botão desligado e 'Marcando…'"); clique(bc); ok(m.calls.filter((c) => c.caminho === "/agentes/conversa/fechar").length === 1, "2 clique duplo = 1 pedido");
  const ch = m.calls[0]; ok(ch.metodo === "POST" && ch.corpo.fone === F && ch.corpo.resultado === "perdido" && ch.corpo.motivo === "cadencia_esgotada" && ch.corpo.observacao === "só clicou" && ch.corpo.confirmarEquipe === false && ch.corpo.confirmarPausada === false, "2 corpo certo: " + JSON.stringify(ch.corpo));
  solta(); await tick(20); ok(!aberto(m), "2 sucesso: janela fecha"); ok(m.toasts.length === 1 && /marcado como perdido/i.test(m.toasts[0]) && /parou de mandar/.test(m.toasts[0]) && /fechado no Agendor e conferido/.test(m.toasts[0]), "2 aviso de sucesso diz o que houve: " + m.toasts[0]);
  ok(m.sb.AT.par.itens.every((x) => x.fone !== F) && m.sb.AT.par.itens.length === 1, "2 o lead SAI da lista Sem próximo toque"); ok(m.buscou === 1 && m.lista >= 1, "2 ficha e lista refeitas"); }
// pendente na fila: aviso honesto
{ const m = await mundo({ ganho: true, resp: () => ({ status: 200, j: { ok: true, agendor: { estado: "pendente" } } }) }); m.D("axFechar('ganho')"); await tick(); clique(bt(m, "Continuar")); clique(m.doc.getElementById("feConfirmar")); await tick(20);
  ok(/vai repetir sozinha/.test(m.toasts[0]) && /marcado como ganho/i.test(m.toasts[0]), "2b Agendor pendente: o aviso NÃO finge que conferiu: " + m.toasts[0]); }

// ===== 3. Ganho =====
{ const m = await mundo({ ganho: true }); m.D("axFechar('ganho')"); await tick(); ok(radios(m).length === 0 && /Marcar como ganho/.test(modal(m).querySelector("h3").textContent) && /Passar ao Felipe/.test(modal(m).textContent), "3 ganho: sem motivo; avisa do 'Passar ao Felipe'");
  clique(bt(m, "Continuar")); ok(/GANHO no Agendor/.test(modal(m).querySelector("#feResumo").textContent), "3 resumo de ganho"); clique(m.doc.getElementById("feConfirmar")); await tick(20);
  ok(m.calls[0].corpo.resultado === "ganho" && !("motivo" in m.calls[0].corpo), "3 corpo de ganho sem motivo"); }

// ===== 4. Erros: nada de falso sucesso =====
for (const [nome, resp, esp] of [["502 da Bia", { status: 502, j: { ok: false, mensagem: "O Agendor não respondeu agora. Nada foi feito; a conversa da Ana continua como estava." } }, /Nada foi feito/], ["409 outro funil", { status: 409, j: { ok: false, erro: "outro_funil", mensagem: "O negócio não está no funil da Ana." } }, /funil da Ana/], ["500 sem mensagem", { status: 500, j: {} }, /erro 500/], ["queda de rede", { status: 0, j: { ok: false, rede: "Sem conexão com o servidor. Confira a internet." } }, /Sem conexão/], ["403", { status: 403, j: {} }, /perfil/]]) {
  const m = await mundo({ resp: (me, c) => (c === "/agentes/conversa/fechar" ? resp : { status: 200, j: { ok: true } }) }); m.D("axFechar('perdido')"); await tick(); radios(m)[2].checked = true; clique(bt(m, "Continuar")); clique(m.doc.getElementById("feConfirmar")); await tick(30);
  const er2 = modal(m).querySelector("#feT2 .erro").textContent; ok(aberto(m) && esp.test(er2), `4 ${nome}: a janela continua aberta com a mensagem: ${er2}`); ok(m.toasts.length === 0, `4 ${nome}: nenhum aviso de sucesso`); ok(!m.doc.getElementById("feConfirmar").disabled && /Marcar como perdido/.test(m.doc.getElementById("feConfirmar").textContent), `4 ${nome}: botão volta a funcionar (tentar de novo)`);
  ok(m.sb.AT.par.itens.length === 2, `4 ${nome}: o lead NÃO sai da lista`); ok(!/Tentar de novo/.test(er2), `4 ${nome}: sem 'Tentar de novo' em escrita (regra R2)`); }
// resposta perdida, mas o servidor fechou: a tela LÊ DE VOLTA e confirma
{ const m = await mundo({ resp: (me, c) => (me === "POST" ? { status: 0, j: { rede: "x" } } : { status: 200, j: { ok: true, fechadoCentral: { resultado: "perdido", desfeito: false } } }) }); m.D("axFechar('perdido')"); await tick(); radios(m)[1].checked = true; clique(bt(m, "Continuar")); clique(m.doc.getElementById("feConfirmar")); await tick(30);
  ok(!aberto(m) && m.toasts.length === 1 && m.calls.some((c) => c.metodo === "GET" && /\/agentes\/conversa\?fone=/.test(c.caminho)), "4b resposta perdida + conferência lida: trata como feito"); }
{ const m = await mundo({ resp: (me, c) => (me === "POST" ? { status: 0, j: { rede: "x" } } : { status: 200, j: { ok: true, fechadoCentral: null } }) }); m.D("axFechar('perdido')"); await tick(); radios(m)[1].checked = true; clique(bt(m, "Continuar")); clique(m.doc.getElementById("feConfirmar")); await tick(30);
  ok(aberto(m) && m.toasts.length === 0, "4c resposta perdida e a leitura mostra que NÃO fechou: continua aberta, sem sucesso falso"); }

// ===== 5. Equipe e pausa exigem confirmação explícita =====
{ const m = await mundo({ v: { humano: true, estagio: "x", log: [] } }); m.D("axFechar('perdido')"); await tick(); ok(/A equipe está atendendo/.test(modal(m).textContent) && m.doc.getElementById("feConfEquipe"), "5 equipe: aviso e caixa de confirmação");
  radios(m)[0].checked = true; clique(bt(m, "Continuar")); ok(/Marque a confirmação/.test(modal(m).querySelector("#feT1 .erro").textContent) && !modal(m).querySelector("#feT1").hidden, "5 sem marcar a caixa: não avança");
  m.doc.getElementById("feConfEquipe").checked = true; clique(bt(m, "Continuar")); clique(m.doc.getElementById("feConfirmar")); await tick(); ok(m.calls[0].corpo.confirmarEquipe === true && m.calls[0].corpo.confirmarPausada === false, "5 confirmado: confirmarEquipe vai true"); }
{ const m = await mundo({ ganho: true, v: { pausado: true, estagio: "x", log: [{ acao: "controle_pausar", quem: "Robert", ts: 1 }] } }); m.D("axFechar('ganho')"); await tick(); ok(/Pausada por Robert/.test(modal(m).textContent) && m.doc.getElementById("feConfPausa") && !m.doc.getElementById("feConfEquipe"), "5b pausada: mostra QUEM pausou e pede confirmação própria");
  clique(bt(m, "Continuar")); ok(/Ana está pausada/.test(modal(m).querySelector("#feT1 .erro").textContent), "5b sem caixa não avança"); m.doc.getElementById("feConfPausa").checked = true; clique(bt(m, "Continuar")); clique(m.doc.getElementById("feConfirmar")); await tick(); ok(m.calls[0].corpo.confirmarPausada === true, "5b confirmarPausada true"); }
{ const m = await mundo({ ganho: true, v: { estagio: "x", log: [] }, resp: () => ({ status: 409, j: { ok: false, erro: "precisa_confirmar", motivoConfirmacao: "com_equipe", mensagem: "A equipe está atendendo este lead. Confirme que quer mesmo fechar." } }) }); m.D("axFechar('ganho')"); await tick(); clique(bt(m, "Continuar")); clique(m.doc.getElementById("feConfirmar")); await tick(20);
  ok(aberto(m) && !modal(m).querySelector("#feT1").hidden && m.doc.getElementById("feConfEquipe") && /Confirme que quer mesmo fechar/.test(modal(m).querySelector("#feT1 .erro").textContent), "5c o servidor pediu confirmação (mudou enquanto clicava): volta à 1ª tela com a caixa"); }
{ const m = await mundo({ v: { estagio: "x", log: [], fechadoCentral: { resultado: "ganho", quem: "X", ts: 1796000000000 } } }); m.D("axFechar('perdido')"); await tick(); ok(!aberto(m) && /já foi marcado como ganho/.test(m.toasts[0]), "5d já fechada: não abre janela, avisa"); }

// ===== 6. Desfazer =====
{ const m = await mundo({ v: { estagio: "encerrado", log: [], fechadoCentral: { resultado: "perdido", motivo: "sem_interesse", quem: "Ana Paula", ts: 1796000000000 } }, resp: (me, c) => (c === "/agentes/conversa/desfazer-fechar" ? { status: 200, j: { ok: true, reaberta: true, agendor: { estado: "reaberto" } } } : null) });
  m.D("axDesfazerFechar()"); await tick(); ok(/NÃO voltam sozinhos/.test(modal(m).textContent) && /Marcado como perdido/.test(modal(m).textContent), "6 desfazer avisa que os toques cancelados não voltam");
  clique(bt(m, "Desfazer o fechamento")); await tick(20); ok(m.calls[0].caminho === "/agentes/conversa/desfazer-fechar" && !aberto(m) && /reaberta/.test(m.toasts[0]) && m.buscou === 1, "6 desfazer ok: janela fecha, aviso e ficha refeita"); }
{ const m = await mundo({ v: { fechadoCentral: { resultado: "ganho" } }, resp: () => ({ status: 409, j: { ok: false, mensagem: "O negócio mudou de estado depois do fechamento; reabra pelo Agendor." } }) }); m.D("axDesfazerFechar()"); await tick(); clique(bt(m, "Desfazer o fechamento")); await tick(20); ok(aberto(m) && /reabra pelo Agendor/.test(modal(m).querySelector(".erro").textContent) && m.toasts.length === 0, "6b desfazer recusado: mostra o motivo, sem falso sucesso"); }

// ===== 7. LOTE =====
const itensSim = (extra = []) => [
  { fone: "5562999990001", nome: "Ana Um", estado: "ativa", estadoRotulo: "A Ana está atendendo", diasParada: 7, elegivel: true, motivo: "elegivel", rotulo: "x", dealId: 11, agendor: { funil: "Ana SDR IA", etapa: "Abertura enviada", status: "aberto", dono: "Ana" }, depois: { status: "Perdido", motivo: "Cadência esgotada / sem resposta" } },
  { fone: "5562999990002", nome: "Bia Dois", estado: "ativa", estadoRotulo: "A Ana está atendendo", diasParada: 6, elegivel: true, motivo: "elegivel", rotulo: "x", dealId: null, semNegocio: true, depois: { status: "Perdido", motivo: "Cadência esgotada / sem resposta" } },
  { fone: "5562999990003", nome: "Janaina", estado: "ativa", estadoRotulo: "A Ana está atendendo", diasParada: 4, elegivel: false, motivo: "lead_respondeu", rotulo: "O lead escreveu algo além do texto do botão", dealId: 13 },
  { fone: "5562999990004", nome: "Pausado", estado: "pausada", estadoRotulo: "Pausada por Robert", pausadaPor: "Robert", pausada: true, diasParada: 9, elegivel: true, motivo: "elegivel", rotulo: "x", dealId: 14, depois: { status: "Perdido", motivo: "Cadência esgotada / sem resposta" } },
  ...extra];
const simOk = (itens, ex = {}) => ({ status: 200, j: { ok: true, dias: 5, total: itens.length, elegiveis: itens.filter((x) => x.elegivel).length, geradoEm: 1796000000000, itens, crmFalhou: false, ...ex } });
{ const m = await mundo({ eu: { papel: "sdr" } }); m.D("feLoteAbrir()"); ok(!aberto(m) && /Só o Robert e o Administrador/.test(m.toasts[0]) && m.calls.length === 0, "7 perfil sdr: não abre o lote, nada chamado");
  ok(m.D("fePodeLote()") === false && (await mundo({ eu: { papel: "admin" } })).D("fePodeLote()") === true && (await mundo({ eu: { papel: "treinamento" } })).D("fePodeLote()") === false, "7 só robert e admin"); }
{ const m = await mundo({ resp: (me, c) => (/simular/.test(c) ? simOk(itensSim()) : null) }); m.D("feLoteAbrir()"); await tick(); ok(aberto(m) && /Encerrar sem resposta/.test(modal(m).querySelector("h3").textContent) && m.calls.length === 0, "7a abre sem chamar ninguém (nada é feito sem Simular)");
  ok(m.doc.getElementById("feDias").value === "5", "7a padrão 5 dias"); clique(m.doc.getElementById("feSimular")); await tick(20);
  ok(m.calls[0].caminho === "/agentes/fechar/simular?dias=5" && m.calls[0].metodo === "GET", "7b simular pede 5 dias, pausadas desligado: " + m.calls[0].caminho);
  const lis = [...modal(m).querySelectorAll(".fli")]; ok(lis.length === 4, "7b lista os 4 com nome"); const por = (f) => lis.find((l) => l.dataset.fone === f);
  ok(!por("5562999990001").querySelector("input").disabled && por("5562999990001").querySelector("input").checked, "7b elegível vem marcado");
  ok(por("5562999990003").querySelector("input").disabled && !por("5562999990003").querySelector("input").checked && /Fica de fora: O lead escreveu algo além do texto do botão/.test(por("5562999990003").textContent), "7b quem escreveu algo real (Janaina) FICA DE FORA, com o motivo, e não dá para marcar");
  ok(por("5562999990004").querySelector("input").disabled && /Pausada por Robert/.test(por("5562999990004").textContent) && /só entra com a confirmação/.test(por("5562999990004").textContent), "7b pausada por padrão NÃO entra e mostra quem pausou");
  ok(/No Agendor: Ana SDR IA · Abertura enviada · negócio aberto · dono Ana/.test(por("5562999990001").textContent) && /Vai ficar: Perdido \(Cadência esgotada \/ sem resposta\)/.test(por("5562999990001").textContent), "7b mostra estado no Agendor (funil, etapa, dono) e o 'depois'");
  ok(/sem negócio da Ana/.test(por("5562999990002").textContent), "7b sem negócio dito claramente"); ok(/podem ser encerradas/.test(modal(m).querySelector("#feSimResumo").textContent) && /Nada foi alterado ainda/.test(modal(m).querySelector("#feSimResumo").textContent), "7b resumo: nada alterado ainda");
  ok(modal(m).querySelector("#feLoteEncerrar").textContent.startsWith("Encerrar 2 selecionadas"), "7b botão conta só as 2 marcadas: " + modal(m).querySelector("#feLoteEncerrar").textContent);
  // desmarcar uma
  por("5562999990001").querySelector("input").checked = false; por("5562999990001").querySelector("input").dispatchEvent(new m.win.Event("change")); ok(modal(m).querySelector("#feLoteEncerrar").textContent.startsWith("Encerrar 1 selecionada"), "7c desmarcar atualiza a contagem");
  m.doc.getElementById("feSelTodos").checked = true; m.doc.getElementById("feSelTodos").dispatchEvent(new m.win.Event("change")); ok(modal(m).querySelector("#feLoteEncerrar").textContent.startsWith("Encerrar 2 selecionadas"), "7c marcar todas marca só as que podem");
  ok(m.calls.length === 1, "7c nada de escrita até aqui"); }
{ const it = itensSim([{ fone: "5562999990009", nome: "Disse ok", estado: "ativa", estadoRotulo: "A Ana está atendendo", diasParada: 8, elegivel: false, motivo: "respondeu_depois_da_ana", rotulo: "x", dealId: 15, ultimaFalaLead: { texto: "ok", quando: 1796000000000 } }]);
  const m = await mundo({ resp: (me, c) => (/simular/.test(c) ? simOk(it) : null) }); m.D("feLoteAbrir()"); await tick(); clique(m.doc.getElementById("feSimular")); await tick(20); const lis = [...modal(m).querySelectorAll(".fli")]; const dk = lis.find((l) => l.dataset.fone === "5562999990009");
  ok(dk && /Última fala do lead: “ok” · \d\d\/\d\d\/\d{4}/.test(dk.textContent) && /Fica de fora: O lead respondeu depois da mensagem da Ana/.test(dk.textContent), "7m (M3) a simulação mostra a ÚLTIMA fala do lead (com data) e quem disse 'ok' fica de fora com o motivo: " + (dk && dk.textContent)); ok(lis.filter((l) => l.querySelector("[data-ultima]")).length === 1, "7m só aparece quando o servidor manda a fala"); }
// pausadas: opção + confirmação extra
{ const m = await mundo({ resp: (me, c) => (/simular/.test(c) ? simOk(itensSim()) : null) }); m.D("feLoteAbrir()"); await tick(); const cp = m.doc.getElementById("feInclPausadas"); cp.checked = true; cp.dispatchEvent(new m.win.Event("change")); ok(/pausadas por decisão da equipe/.test(modal(m).textContent) && m.doc.getElementById("feConfPausadas"), "7d opção de pausadas pede confirmação extra");
  clique(m.doc.getElementById("feSimular")); await tick(20); ok(/simular\?dias=5&incluirPausadas=1/.test(m.calls[0].caminho), "7d pede incluirPausadas=1");
  const li4 = () => [...modal(m).querySelectorAll(".fli")].find((l) => l.dataset.fone === "5562999990004"); ok(li4().querySelector("input").disabled, "7d sem confirmar: a pausada continua travada");
  const cc = m.doc.getElementById("feConfPausadas"); cc.checked = true; cc.dispatchEvent(new m.win.Event("change")); ok(!li4().querySelector("input").disabled, "7d confirmada: a pausada pode ser marcada"); }
// execução em blocos de 5 com pausa, relatório e desfazer
{ const muitos = Array.from({ length: 7 }, (_, i) => ({ fone: "556299999" + String(1100 + i), nome: "Lead " + i, estado: "ativa", estadoRotulo: "A Ana está atendendo", diasParada: 8, elegivel: true, motivo: "elegivel", rotulo: "x", dealId: 500 + i, agendor: { funil: "Ana SDR IA", etapa: "X", status: "aberto", dono: "Ana" }, depois: { status: "Perdido", motivo: "Cadência esgotada / sem resposta" } }));
  const m = await mundo({ resp: (me, c, corpo) => { if (/simular/.test(c)) return simOk(muitos); if (c === "/agentes/fechar/lote/executar") return { status: 200, j: { ok: true, resultados: corpo.fones.map((f, i) => (f.endsWith("1103") ? { fone: f, ok: false, pulado: true, motivo: "lead_respondeu" } : f.endsWith("1105") ? { fone: f, ok: true, agendor: "pendente" } : { fone: f, ok: true, agendor: "fechado" })) } }; if (c === "/agentes/fechar/lote/desfazer") return { status: 200, j: { ok: true, resultados: corpo.fones.map((f) => ({ fone: f, ok: true })) } }; return null; } });
  m.win.__FE_PAUSA_TESTE = 7; m.sb.window.__FE_PAUSA_TESTE = 7; m.D("window.__FE_PAUSA_TESTE=7");
  m.D("feLoteAbrir()"); await tick(); clique(m.doc.getElementById("feSimular")); await tick(20); clique(m.doc.getElementById("feLoteEncerrar")); await tick();
  ok(/Você vai encerrar 7 leads/.test(modal(m).querySelector("#feLoteConfirma").textContent) && /de 5 em 5/.test(modal(m).querySelector("#feLoteConfirma").textContent) && m.calls.filter((c) => /executar/.test(c.caminho)).length === 0, "7e confirmação dentro da página, nada executado ainda");
  clique(m.doc.getElementById("feLoteExecutar")); await tick(60);
  const ex = m.calls.filter((c) => /executar/.test(c.caminho)); ok(ex.length === 2 && ex[0].corpo.fones.length === 5 && ex[1].corpo.fones.length === 2, "7e execução em blocos de 5 e 2: " + ex.map((x) => x.corpo.fones.length));
  ok(ex.every((e) => e.corpo.dias === 5 && /^lote_\d+$/.test(e.corpo.lote) && e.corpo.incluirPausadas === false && e.corpo.confirmarPausadas === false) && ex[0].corpo.lote === ex[1].corpo.lote, "7e mesmo id de lote, dias e pausadas desligadas");
  ok(m.esperas.length === 1, "7e pausa entre os blocos (1 pausa para 2 blocos)"); const rel = modal(m).querySelector("#feResultado");
  ok(rel && /6 leads encerrados/.test(rel.textContent) && /1 de fora/.test(rel.textContent), "7f relatório: 6 encerrados, 1 de fora: " + (rel && rel.textContent)); ok(/Agendor pendente/.test(modal(m).querySelector("#feRelatorio").textContent) && /repete sozinha/.test(modal(m).querySelector("#feRelatorio").textContent), "7f relatório diz o que ficou pendente no Agendor");
  ok(/De fora \(nada foi feito neles\)/.test(modal(m).textContent) && /O lead escreveu algo além do texto do botão/.test(modal(m).textContent), "7f relatório lista quem ficou de fora e por quê");
  ok(m.sb.AT.par.itens.length === 2, "7f os fechados saem da lista (os 2 originais do mundo continuam; fechados eram outros)");
  clique(m.doc.getElementById("feLoteDesfazer")); await tick(60); const ds = m.calls.filter((c) => /lote\/desfazer/.test(c.caminho)); ok(ds.length === 2 && ds[0].corpo.fones.length === 5 && ds[1].corpo.fones.length === 1, "7g desfazer do lote: blocos 5+1 (só os 6 fechados): " + ds.map((d) => d.corpo.fones.length));
  ok(/6 leads reabertos/.test(modal(m).querySelector("#feLoteErro").textContent) && !m.doc.getElementById("feRelatorio"), "7g depois de desfazer: mensagem e relatório sai"); }
// falha no meio: não segue às cegas
{ const muitos = Array.from({ length: 7 }, (_, i) => ({ fone: "556299999" + String(1100 + i), nome: "Lead " + i, estado: "ativa", estadoRotulo: "x", diasParada: 8, elegivel: true, motivo: "elegivel", rotulo: "x", dealId: 500 + i, depois: { status: "Perdido", motivo: "m" } }));
  const m = await mundo({ resp: (me, c) => (/simular/.test(c) ? simOk(muitos) : c === "/agentes/fechar/lote/executar" ? { status: 502, j: { ok: false, mensagem: "Não consegui falar com a Ana agora. Confira a lista antes de repetir." } } : null) }); m.D("window.__FE_PAUSA_TESTE=7"); m.D("feLoteAbrir()"); await tick(); clique(m.doc.getElementById("feSimular")); await tick(20); clique(m.doc.getElementById("feLoteEncerrar")); clique(m.doc.getElementById("feLoteExecutar")); await tick(60);
  ok(m.calls.filter((c) => /executar/.test(c.caminho)).length === 1, "7h servidor falhou no 1º bloco: NÃO continua para o 2º"); ok(m.doc.getElementById("feInterrompido") && /NÃO foram feitos/.test(modal(m).textContent) && /0 leads encerrados/.test(modal(m).querySelector("#feResultado").textContent) && /Confira na lista antes de repetir/.test(modal(m).textContent), "7h relatório honesto: interrompido, 0 encerrados, 5 com problema"); }
// simulação com erro / Agendor falhando
{ const m = await mundo({ resp: (me, c) => (/simular/.test(c) ? { status: 502, j: { ok: false, mensagem: "Não consegui falar com a Ana agora. Nada foi feito." } } : null) }); m.D("feLoteAbrir()"); await tick(); clique(m.doc.getElementById("feSimular")); await tick(20); ok(/Nada foi feito/.test(modal(m).querySelector("#feLoteErro").textContent) && !m.doc.getElementById("feLoteEncerrar") && modal(m).querySelectorAll(".fli").length === 0, "7i simulação falhou: erro visível, nenhum botão de encerrar"); }
{ const m = await mundo({ resp: (me, c) => (/simular/.test(c) ? simOk(itensSim(), { crmFalhou: true }) : null) }); m.D("feLoteAbrir()"); await tick(); clique(m.doc.getElementById("feSimular")); await tick(20); ok(m.doc.getElementById("feCrmFalhou") && /não consegui ler o estado de alguns negócios/i.test(modal(m).querySelector("#feCrmFalhou").textContent), "7j Agendor falhou na leitura: aviso na simulação (nunca 'tudo certo')"); }
{ const m = await mundo(); m.D("feLoteAbrir()"); await tick(); for (const v of ["0", "61", "abc", ""]) { m.doc.getElementById("feDias").value = v; m.doc.getElementById("feDias").dispatchEvent(new m.win.Event("change")); clique(m.doc.getElementById("feSimular")); await tick(); } ok(m.calls.length === 0 && /Informe de 1 a 60 dias/.test(modal(m).querySelector("#feLoteErro").textContent), "7k dias inválidos (0, 61, texto, vazio): nada é pedido"); }
{ const m = await mundo({ resp: (me, c) => (/simular/.test(c) ? simOk(itensSim()) : null) }); m.D("feLoteAbrir()"); await tick(); m.doc.getElementById("feDias").value = "10"; m.doc.getElementById("feDias").dispatchEvent(new m.win.Event("change")); clique(m.doc.getElementById("feSimular")); await tick(20); ok(/simular\?dias=10/.test(m.calls[0].caminho), "7l N configurável (10)"); }
// órfãos
{ const m = await mundo({ resp: (me, c) => (c === "/agentes/crm/orfaos" ? { status: 200, j: { ok: true, abertos: 20, comConversaAtiva: 12, orfaos: 6, detalhe: { sem_vinculo: 2, sem_conversa: 1, encerrada: 3, repassada: 2, com_equipe: 0 }, incompleto: false } } : null) }); m.D("feLoteAbrir()"); await tick(); clique(m.doc.getElementById("feOrfaos")); await tick(20);
  const t = m.doc.getElementById("feOrfaosTxt").textContent; ok(/Abertos SEM conversa ativa: 6/.test(t) && /sem vínculo 2/.test(t) && /Só contagem: nada foi alterado/.test(t) && m.calls.every((c) => c.metodo === "GET"), "8 órfãos: só contagem, só leitura: " + t); }
{ const m = await mundo({ resp: (me, c) => (c === "/agentes/crm/orfaos" ? { status: 502, j: { ok: false, mensagem: "Não consegui ler os negócios abertos do Agendor agora; nenhum número foi calculado." } } : null) }); m.D("feLoteAbrir()"); await tick(); clique(m.doc.getElementById("feOrfaos")); await tick(20); ok(/nenhum número foi calculado/i.test(m.doc.getElementById("feOrfaosTxt").textContent) && !/Abertos SEM/.test(m.doc.getElementById("feOrfaosTxt").textContent), "8b órfãos com Agendor fora: erro, NUNCA zero"); }
// ===== 9. Texto e regras do projeto =====
ok(!/confirm\s*\(/.test(FECHAR.replace(/\/\*[\s\S]*?\*\//g, "")), "9 nada de confirm()"); ok(!/\brep\b/i.test(FECHAR.replace(/\/\*[\s\S]*?\*\//g, "")), "9 'representante' nunca 'rep' no texto da tela");
{ const t = FECHAR.replace(/\/\*[\s\S]*?\*\//g, ""); ok(!/toISOString\(\)|toLocaleDateString/.test(t) || /atDataHoraBR/.test(t), "9 datas via atDataHoraBR (dd/mm/aaaa)"); ok(!/\b(payload|endpoint|rollback|deploy|KV|D1|Worker|token)\b/i.test(t.replace(/'\/agentes[^']*'/g, "")), "9 sem jargão técnico nos textos"); }
ok(html.indexOf("feFichaCard(v)") > 0 && /f\.appendChild\(cw\);f\.appendChild\(feFichaCard\(v\)\);/.test(html), "9 o cartão está ligado à ficha"); ok(/\(feEstado\(v\)\.fechada\|\|!feGanhoLigado\(\)\?'-'/.test(html), "9 (A3) o menu do lead só oferece Marcar ganho com a flag ligada"); ok(/var FE_GANHO_LIGADO=false;/.test(html), "9 (A3) a flag nasce DESLIGADA"); ok(!/__FE_GANHO_TESTE/.test(html), "9 (N2) nenhum gancho de console para ligar o ganho"); { const m1 = await mundo(); m1.win.__FE_GANHO_TESTE = true; m1.win.FE_GANHO_LIGADO = true; ok(m1.D("feGanhoLigado()") === false, "9 (N2) tentar ligar pelo console (window.__FE_GANHO_TESTE / window.FE_GANHO_LIGADO) NÃO liga o botão"); }
ok(/Marcar como perdido…/.test(html) && /Marcar como ganho…/.test(html) && /id='feAbrirLote'/.test(html), "9 menu e botão do lote ligados");
console.log(`fechar_jsdom_30nov: ${n} verificações, ${falhas.length} falhas`); if (falhas.length) { falhas.slice(0, 40).forEach((f) => console.log(" FALHOU:", f)); process.exit(1); }
})().catch((e) => { console.log('ERRO', e && e.stack || e); process.exit(2); });
