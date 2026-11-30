// Central 23/11: TESTE DE MUTAÇÃO dos testes novos (CEN-04, CEN-09, CEN-17, controles com motivo, links). Estraga de propósito UMA guarda por vez numa cópia da página (servida em memória, nunca gravada no repositório) e confirma que o teste correspondente FALHA. Sobrevivente = a guarda não está protegida.
// Rodar: node central/tests/mutacao_23nov.cjs <playwright-core> <chromium> [filtro]     (MUT_RAPIDO=1 é ligado aqui: só 1440 e os casos que decidem)
const fs = require("fs"); const path = require("path"); const http = require("http"); const os = require("os");
const RAIZ = path.join(__dirname, ".."); const ORIG = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8"); process.env.MUT_RAPIDO = "1";
const M = [
  // CEN-04 status da Meta
  ["entrega_meta_23nov.cjs", "entrega: contagem de 'sem aviso' inclui o que o lead respondeu", "var depois=function(m){return Number(m.ts)>ultLead;};", "var depois=function(m){return true;};"],
  ["entrega_meta_23nov.cjs", "entrega: faixa de entregue/enviada aparece logo (sem esperar 2 h)", "agoraSrv()-Number(ult.ts)>7200000", "agoraSrv()-Number(ult.ts)>-1"],
  ["entrega_meta_23nov.cjs", "entrega: falha não gera faixa na conversa", "_er.estado==='falhou'||((_er.estado==='entregue'", "false||((_er.estado==='entregue'"],
  ["entrega_meta_23nov.cjs", "entrega: mensagem não enviada deixa de contar como falha", "var est=function(m){return (m.naoEnviado||m.ent==='failed')?'falhou'", "var est=function(m){return (m.ent==='failed')?'falhou'"],
  ["entrega_meta_23nov.cjs", "entrega: tocar no tique não explica", "s.onclick=_ex;s.onkeydown", "s.onkeydown"],
  ["entrega_meta_23nov.cjs", "entrega: some a explicação da confirmação de leitura", "Se o lead desligou a confirmação de leitura, a Meta nunca avisa.", "Entregue."],
  ["entrega_meta_23nov.cjs", "entrega: cartão da ficha não aparece", "var er=entregaResumo(v&&v.hist,agoraSrv(),!!(en&&en.estado!=='numero_invalido'));if(er){", "var er=entregaResumo(v&&v.hist,agoraSrv(),!!(en&&en.estado!=='numero_invalido'));if(false){"],
  // CEN-09 orientação sem efeito
  ["instrucao_efeito_23nov.cjs", "efeito: equipe atendendo não é 'sem efeito'", "if(v.humano)return {k:'sem_efeito'", "if(false)return {k:'sem_efeito'"],
  ["instrucao_efeito_23nov.cjs", "efeito: instrução resolvida não aparece como aplicada", "if(q.resolvida)return {k:'aplicada'", "if(false)return {k:'aplicada'"],
  ["instrucao_efeito_23nov.cjs", "efeito: 'não entendida' é ignorada", "if(q.naoEntendida)return", "if(false)return"],
  ["instrucao_efeito_23nov.cjs", "efeito: encerrada só vale com true (formato real é objeto)", "var enc=!!v.encerrado||", "var enc=v.encerrado===true||"],
  ["instrucao_efeito_23nov.cjs", "efeito: 'agora' sem ação nunca vira sem efeito", "agora-Number(q.ts)>600000", "agora-Number(q.ts)>6e12"],
  ["instrucao_efeito_23nov.cjs", "efeito: o cartão Orientação sem efeito nunca aparece", "if(_sem.length){var cs=", "if(false){var cs="],
  ["instrucao_efeito_23nov.cjs", "efeito: 'Escrever de novo' não abre o formulário", "rb.onclick=function(){axInstruir();};", "rb.onclick=function(){};"],
  // CEN-17 cancelar toques
  ["cancelar_toques_23nov.cjs", "toques: não relê a conversa quando a resposta se perde", "conferir:async function(){var rr=", "conferir:async function(){return null;var rr="],
  ["cancelar_toques_23nov.cjs", "toques: leitura de volta sempre diz que cancelou", "lido=pend.length?'ainda':'saiu';return pend.length===0;", "lido='saiu';return true;"],
  ["cancelar_toques_23nov.cjs", "toques: volta a afirmar 'Nada foi cancelado' sem conferir", "Sem conexão. Conferi e nada foi cancelado (", "Sem conexão. Nada foi cancelado ("],
  ["cancelar_toques_23nov.cjs", "toques: motivo curto passa", "if(enviando)return;var m=mo.value.trim().replace(/\\s+/g,' ');if(m.length<5)", "if(enviando)return;var m=mo.value.trim().replace(/\\s+/g,' ');if(m.length<0)"],
  ["cancelar_toques_23nov.cjs", "toques: clique duplo manda 2 pedidos (3 travas removidas: enviando, ACAO_VOO e botão desligado)", "if(enviando)return;var m=mo.value.trim()", "var m=mo.value.trim()", [["if(ACAO_VOO[chave])return {ok:false,ocupado:true,status:0,j:{}};ACAO_VOO[chave]=1;", "ACAO_VOO[chave]=1;"], ["enviando=true;btn.disabled=true;var q,lido='nulo';", "enviando=true;var q,lido='nulo';"]]],
  // controles com motivo
  ["controles_painel_23nov.cjs", "painel: resposta perdida não avisa que pode ter sido aplicada", "(_perdida?' A resposta se perdeu", "(false?' A resposta se perdeu"],
  ["controles_painel_23nov.cjs", "painel: resposta perdida não relê o estado", "if(_perdida){Promise.resolve()", "if(false){Promise.resolve()"],
  ["controles_painel_23nov.cjs", "painel: risco alto sem CONFIRMO passa", "if(ic&&ic.value.trim().toUpperCase()!=='CONFIRMO')", "if(false)"],
  ["controles_painel_23nov.cjs", "painel: motivo curto passa", "if(motivo.length<5){er.textContent", "if(motivo.length<0){er.textContent"],
  ["controles_painel_23nov.cjs", "painel: botão fica travado depois do erro", "ok.disabled=false;cx.disabled=false;ok.textContent=textoBtn;var _perdida", "cx.disabled=false;var _perdida"],
  ["controles_painel_23nov.cjs", "painel: clique duplo manda 2 pedidos", "ok.disabled=true;cx.disabled=true;ok.textContent='Aplicando...'", "ok.textContent='Aplicando...'"],
  // CEN-26 tela cheia
  ["tela_cheia_fica_23nov.cjs", "tela cheia: o redesenho da tela tira o modo", "a.classList.toggle('tc',!!AT.tc);document.documentElement.classList.toggle('tcOn',!!AT.tc);", "a.classList.toggle('tc',false);document.documentElement.classList.toggle('tcOn',false);"],
  // visual (matriz): estraga a correção e a matriz tem de acusar
  ["central_matriz_visual.cjs", "visual: tabela volta a passar do cartão (Todas as chaves a 1024 px)", ".tw table{width:100%}.tw td{overflow-wrap:anywhere}", ".tw td{overflow-wrap:normal}.tw table{width:1052px}", null, { MATRIZ_CENARIOS: "aba_leitura", MATRIZ_LARGURAS: "1024" }],
  ["central_matriz_visual.cjs", "visual: pílula verde volta a 4,31 de contraste (Bia e automações, claro 390)", ".pill.on{background:var(--ok-bg);color:var(--ok-d)}", ".pill.on{background:var(--ok-bg);color:var(--ok)}", null, { MATRIZ_CENARIOS: "aba_estado", MATRIZ_LARGURAS: "390" }],
  ["central_matriz_visual.cjs", "visual: cartão Orientação sem efeito volta a espremer o texto em 54 px", "var li=el('li');li.style.display='block';li.appendChild(el('span',null,'\"'+String(e.q.texto)", "var li=el('li');li.appendChild(el('span',null,'\"'+String(e.q.texto)", null, { MATRIZ_CENARIOS: "ficha_normal", MATRIZ_LARGURAS: "390" }],
  ["central_matriz_visual.cjs", "visual: placeholder do Início volta a passar do campo (390)", "inp.placeholder='Buscar atalho';inp.title='Ex.: dash, hoje, instagram, apresentação';", "inp.placeholder='Buscar atalho: dash, hoje, instagram, apresentação...';", null, { MATRIZ_CENARIOS: "aba_inicio", MATRIZ_LARGURAS: "390" }],
  // do parecer do auditor (T1-T5) e das correções A1-A4
  ["controles_painel_23nov.cjs", "painel: 200 com ok:false vira sucesso (T1)", "if(r.status===200&&r.j.ok){fecharModal();toast('Mudança aplicada e registrada');", "if(r.status===200){fecharModal();toast('Mudança aplicada e registrada');"],
  ["entrega_meta_23nov.cjs", "entrega: frase de 'entregue' passa a dizer 'Lida' (T2)", "return 'Entregue: chegou ao celular do lead, mas a Meta ainda não avisou que ele viu.", "return 'Lida: chegou ao celular do lead, mas a Meta ainda não avisou que ele viu."],
  ["entrega_meta_23nov.cjs", "entrega: tom da mensagem 'lida' vira vermelho (T2)", "tom=eu==='falhou'?'pr':eu==='lida'?'ok':'aviso';}", "tom=eu==='falhou'?'pr':eu==='lida'?'pr':'aviso';}"],
  ["cancelar_toques_23nov.cjs", "toques: a leitura de volta ignora os ids pedidos (T3)", "return x.status==='pendente'&&ids.indexOf(x.id)>=0;", "return x.status==='pendente';"],
  ["entrega_meta_23nov.cjs", "entrega: o tique da Ana perde o role=button (T4)", "s.setAttribute('role','button');s.tabIndex=0;var _ex", "var _ex"],
  ["entrega_meta_23nov.cjs", "entrega: resposta do lead depois não prova que viu (A1)", "var respondeu=ultLead>Number(u.ts||0)&&eu!=='falhou';", "var respondeu=false;"],
  ["entrega_meta_23nov.cjs", "entrega: 'enviada' volta a contar como entregue (A2)", "(m.ent==='sent'||m.wid)?'enviada':''", "(m.ent==='sent'||m.wid)?'entregue':''"],
  ["entrega_meta_23nov.cjs", "entrega: aponta para cartão que não existe (A3)", "t+=temCartao?' O que a Ana vai fazer", "t+=true?' O que a Ana vai fazer"],
  ["entrega_meta_23nov.cjs", "entrega: volta a prometer reenvio automático (R1)", "'. A Meta recusou a entrega.';   // 23/11 (reauditoria R1)", "'. A Meta recusou a entrega. A Ana tenta UMA vez reenviar automático.';   // 23/11 (reauditoria R1)"],
  ["entrega_meta_23nov.cjs", "entrega: título volta a prometer reenvio (R1)", "(cod?' (a Meta recusou, código '+cod+')':'')", "(cod?' (a Meta recusou, código '+cod+'; há reenvio automático)':'')"],
  ["controles_painel_23nov.cjs", "painel: erro de escrita volta a dizer 'Tentar de novo' (R2)", "return 'Não consegui salvar: o servidor falhou (erro '+st+'). Confira a conexão e tente de novo pelo botão da ação.';", "return 'Não consegui carregar agora: o servidor falhou (erro '+st+'). Toque em Tentar de novo.';"],
  ["controles_painel_23nov.cjs", "painel: queda em escrita volta a 'Tentar de novo' (R2)", "'Sem conexão com o servidor. Confira a internet e tente de novo pelo botão da ação.'", "'Sem conexão. Toque em Tentar de novo.'"],
  ["hub_jsdom.cjs", "erroTxt: o 429 de carga é removido (N8 do auditor)", "if(st===429)return 'Muitos pedidos seguidos. Espere alguns segundos e tente de novo.';", ""],
  ["hub_jsdom.cjs", "erroEscrita: o 429 de escrita é removido", "if(st===429)return 'Muitos pedidos seguidos. Espere alguns segundos e tente de novo pelo botão da ação.';", ""],
  ["central_matriz_visual.cjs", "visual: tag Janela fechando volta a 4,43 de contraste (lista, 1280 claro)", ".ax .ri .tg.jan.fch,.ax .selosHd .tg.jan.fch{color:var(--warn-t);box-shadow:inset 0 0 0 1px var(--warn-t)}", ".ax .ri .tg.jan.fch,.ax .selosHd .tg.jan.fch{color:var(--warn);box-shadow:inset 0 0 0 1px var(--warn)}", null, { MATRIZ_CENARIOS: "atend_fechando", MATRIZ_LARGURAS: "1280" }],
  ["central_matriz_visual.cjs", "visual: a mensagem 'entregue' volta a 4,43 de contraste", ".ax .smeta.aviso{color:var(--warn-t)}", ".ax .smeta.aviso{color:var(--warn)}", null, { MATRIZ_CENARIOS: "ficha_entregue", MATRIZ_LARGURAS: "390" }],
  ["central_matriz_visual.cjs", "visual: tabela de Usuários volta a ser cortada a 768 px (cartões empilhados removidos)", "@media (min-width:621px) and (max-width:780px){", "@media (min-width:9999px){", null, { MATRIZ_CENARIOS: "aba_usuarios", MATRIZ_LARGURAS: "768" }],
  ["central_matriz_visual.cjs", "visual: botão Mostrar senha volta a 40 px no celular", "min-width:72px;min-height:44px;padding:0 10px;border:0;border-radius:9px;", "min-width:72px;min-height:40px;padding:0 10px;border:0;border-radius:9px;", null, { MATRIZ_CENARIOS: "login", MATRIZ_LARGURAS: "390" }],
  ["controles_painel_23nov.cjs", "painel: a parada de emergência manda o valor trocado", "api('POST','/agentes/kill',{ligar:!sa.killSwitch,motivo:motivo})", "api('POST','/agentes/kill',{ligar:sa.killSwitch,motivo:motivo})"],
];
const filtro = process.argv[4]; const vivos = []; let SRC = ORIG;
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split("?")[0]); if (u === "/central/_mut.html") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(SRC); }
  const f = path.join(RAIZ, u.replace(/^\/central\//, "")); if (!f.startsWith(RAIZ) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); } const ext = path.extname(f); res.writeHead(200, { "content-type": ext === ".json" ? "application/json" : ext === ".png" ? "image/png" : "text/plain" }); res.end(fs.readFileSync(f)); });
const rodar = (teste, url, env = {}) => new Promise((ok) => { let args = [process.argv[2], process.argv[3]]; if (/_jsdom\.cjs$/.test(teste)) { const tmpH = path.join(os.tmpdir(), "mut_jsdom_" + process.pid + ".html"); fs.writeFileSync(tmpH, SRC); env = { ...env, CENTRAL_HTML: tmpH }; args = []; } const c = require("child_process").spawn("nice", ["-n", "19", "node", path.join(__dirname, teste), ...args], { env: { ...process.env, TZ: "UTC", CENTRAL_URL: url, ...env }, stdio: "ignore" }); const tm = setTimeout(() => c.kill(), 420000); c.on("close", (code) => { clearTimeout(tm); ok(code); }); });
(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const url = "http://127.0.0.1:" + srv.address().port + "/central/_mut.html"; let n = 0;
  for (const [teste, nome, de, para, extra, env] of M) {
    if (filtro && !(teste + nome).includes(filtro)) continue; n++;
    if (!ORIG.includes(de)) { console.log(`?? trecho não encontrado: ${nome}`); vivos.push(`${nome} (trecho não achado)`); continue; }
    SRC = ORIG.replace(de, para); if (extra) { let falta = false; for (const par of Array.isArray(extra[0]) ? extra : [extra]) { if (!SRC.includes(par[0])) { falta = true; break; } SRC = SRC.replace(par[0], par[1]); } if (falta) { console.log(`?? trecho extra não encontrado: ${nome}`); vivos.push(`${nome} (extra não achado)`); continue; } }
    const falhou = (await rodar(teste, url, { ...(env || {}), ...(teste === "central_matriz_visual.cjs" ? { MATRIZ_PRINTS: path.join(os.tmpdir(), "mut_prints"), MATRIZ_MD: path.join(os.tmpdir(), "mut_matriz.md") } : {}) })) !== 0; console.log(`${falhou ? "MORTA " : "VIVA  "} [${teste}] ${nome}`); if (!falhou) vivos.push(`${teste}: ${nome}`);
  }
  // links: copias em /tmp com o defeito (a página e o cards.json do repositório NUNCA são tocados)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mut_links_")); const cards = JSON.parse(fs.readFileSync(path.join(RAIZ, "cards.json"), "utf8"));
  const L = [["links: atalho para domínio de fora da lista", (c) => { c.cards[0].url = "https://exemplo-externo.com.br/x"; }], ["links: atalho para página que não existe", (c) => { c.cards[0].url = "/pagina-que-nao-existe/"; }], ["links: atalho para artefato do claude.ai", (c) => { c.cards[0].url = "https://claude.ai/artifact/abc"; }], ["links: id repetido", (c) => { c.cards[1].id = c.cards[0].id; }]];
  for (const [nome, fn] of L) { if (filtro && !("links_dominio_23nov.cjs" + nome).includes(filtro)) continue; n++; const c2 = JSON.parse(JSON.stringify(cards)); fn(c2); const f = path.join(tmp, "cards.json"); fs.writeFileSync(f, JSON.stringify(c2)); const code = await rodar("links_dominio_23nov.cjs", url, { LINKS_CARDS: f }); console.log(`${code !== 0 ? "MORTA " : "VIVA  "} [links_dominio_23nov.cjs] ${nome}`); if (code === 0) vivos.push("links_dominio_23nov.cjs: " + nome); }
  { if (!filtro || "links_dominio_23nov.cjs".includes(filtro)) { n++; const h = path.join(tmp, "index.html"); fs.writeFileSync(h, ORIG.replace("var API='https://gs-agendor-worker.robert131196.workers.dev/central';", "var API='https://gs-agendor-worker.robert131196.workers.dev/central';var X1='https://servidor-novo.exemplo.com/a';")); const code = await rodar("links_dominio_23nov.cjs", url, { LINKS_HTML: h }); console.log(`${code !== 0 ? "MORTA " : "VIVA  "} [links_dominio_23nov.cjs] links: endereço novo no código da página`); if (code === 0) vivos.push("links: endereço novo no código da página"); } }
  srv.close(); console.log(`mutações: ${n}; sobreviventes: ${vivos.length}`); vivos.forEach((v) => console.log(" - " + v)); process.exit(vivos.length ? 1 : 0);
})();
