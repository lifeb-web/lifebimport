// MATRIZ VISUAL DA CENTRAL (Robert #3917, 23/11; CEN-37, CEN-38, CEN-56, CEN-07): cenários x larguras x temas no Chromium headless, com a auditoria automática da Hoje (tests/_auditoria_visual.cjs) em cada combinação.
// Cenários: login, as 15 abas, lista do Atendimento, conversa, FICHA aberta (janela e entrada, formulário, repasse, entrega, instruções), modal de instrução, modal de cancelar toques, filtro "Sem próximo toque", erro 500, sem rede, sessão expirada.
// Rodar (UMA vez, sob /tmp/chromium.lock, nice 19, TZ=UTC): CENTRAL_URL=http://127.0.0.1:8812/central/ node central/tests/central_matriz_visual.cjs <playwright-core> <chromium>
// Variáveis: MATRIZ_LARGURAS=390,1440  MATRIZ_CENARIOS=ficha_normal,login  MATRIZ_PRINTS=/tmp/central_fim_prints  MATRIZ_MD=/tmp/central_fim/MATRIZ-VISUAL-CENTRAL-23nov.md
// Regra de falha: rolagem lateral, controle fora da tela, sobreposição, contraste AA, texto cortado sem reticências, placeholder cortado, texto esmagado, foco invisível, erro de JavaScript. Alvo de toque < 44 px (até 768) é contado à parte (coluna "alvos") porque os controles densos da lista são decisão de desenho (reportado, não reprovado).
const B = require("./_base.cjs"); const { chromium } = require(process.argv[2]); const fs = require("fs"); const path = require("path");
const AUDIT = require("./_auditoria_visual.cjs"); const X = require("./_fixture_atend.cjs");
const PR = process.env.MATRIZ_PRINTS || "/tmp/central_fim_prints"; fs.mkdirSync(PR, { recursive: true });
const MD = process.env.MATRIZ_MD || "/tmp/central_fim/MATRIZ-VISUAL-CENTRAL-23nov.md";
const LARGURAS = (process.env.MATRIZ_LARGURAS || "320,360,390,430,768,1024,1280,1440,1920").split(",").map(Number);
const TEMAS = ["light", "dark"];
const ABAS = ["inicio", "visao", "estado", "leitura", "filas", "cal", "atend", "agentes", "hist", "instagram", "eco", "playbook", "financeiro", "usuarios", "conta"];
const NOW = X.NOW, H = X.H, D = X.D;
// fixture rico da ficha: instruções (aplicada, guardada, sem efeito), retornos pendentes, entrega, mensagens com os 4 estados de entrega
const fichaRica = (f) => { const v = X.fichaDe(f); if (f === X.F.LONGO) { v.instrucoes = [{ ts: NOW - 5 * H, quem: "Robert", texto: "Oferecer o projeto de comodato com calma", resolvida: true, consumidaEm: NOW - 4 * H }, { ts: NOW - 3 * H, quem: "Bruno", texto: "Pergunte quantas lojas ele tem, mas sem pressa e sem falar de preço", agora: true, naoEntendida: true }, { ts: NOW - 1 * H, quem: "Luiz", texto: "Segue o roteiro normal" }];
    v.retornos = [{ id: 11, quando: NOW + D, motivo: "abandono|3", etapa: 3, status: "pendente" }, { id: 12, quando: NOW - 2 * D, motivo: "abertura", etapa: 1, status: "pendente" }];
    v.hist = [{ de: "lead", ts: NOW - 30 * H, texto: "Oi, quero saber do projeto" }, { de: "ana", ts: NOW - 29 * H, texto: "Oi! Aqui é a Ana, da Life B.", wid: "w1", ent: "read" }, { de: "ana", ts: NOW - 28 * H, texto: "Você tem farmácia ou supermercado?", wid: "w2", ent: "delivered" }, { de: "ana", ts: NOW - 27 * H, texto: "Posso te explicar o projeto?", wid: "w3", ent: "sent" }, { de: "ana", ts: NOW - 26 * H, texto: "Mensagem que falhou", wid: "w4", ent: "failed", entErro: { codigo: 131049 } }, { de: "humano", quem: "Felipe Cassiano", ts: NOW - 19 * H, texto: "Olá! Vou te ajudar com isso agora mesmo." }];
    v.entrega = { estado: "nao_entregue", codigo: 131049, texto: "A Meta não entregou a última mensagem (limite de mensagens de marketing para este número)", fase: "reenviando", tentativas: 2, ts: NOW - 26 * H }; }
  if (f === X.F.SEM) v.hist = [{ de: "ana", ts: NOW - 5 * H, texto: "Oi, tudo bem?", wid: "wS", ent: "delivered" }];   // status 'entregue sem aviso de leitura' (tom aviso): onde o auditor achou contraste 4,43
  return v; };
const mk = (extra = {}) => B.criarMock({ expiraEm: Date.now() + 30 * D, agentes: () => { const a = B.agentesPadrao(); a.agentes[0].conversas = X.conv.map((x) => Object.assign({}, x)); a.agentes[0].auditoria = []; return a; }, conversa: (url) => fichaRica(url.searchParams.get("fone")), ...extra });
const CEN = {};
CEN.login = { hash: "", semLogin: true };
ABAS.forEach((a) => { CEN["aba_" + a] = { hash: "#" + a }; });
CEN.atend_conversa = { hash: "#atendimento-" + X.F.LONGO, espera: "#atMsgs .bb" };
CEN.ficha_normal = { hash: "#atendimento-" + X.F.LONGO, espera: "#atMsgs .bb", ficha: true };
CEN.ficha_formulario = { hash: "#atendimento-" + X.F.NAT, espera: "#atMsgs .bb", ficha: true };
CEN.ficha_repasse = { hash: "#atendimento-" + X.F.REP, espera: "#atMsgs .bb", ficha: true };
CEN.ficha_entrega_meta = { hash: "#atendimento-" + X.F.MET, espera: "#atMsgs .bb", ficha: true };
CEN.atend_fechando = { hash: "#atendimento-" + X.F.ABERTA, espera: "#atMsgs .bb", fechando: true, ficha: true };   // janela fechando (<2 h): tag laranja, onde achou contraste 4,36 o auditor da Central
CEN.ficha_entregue = { hash: "#atendimento-" + X.F.SEM, espera: "#atMsgs .bb", ficha: true };
CEN.modal_instrucao = { hash: "#atendimento-" + X.F.LONGO, espera: "#atMsgs .bb", modal: "instrucao" };
CEN.modal_cancelar_toques = { hash: "#atendimento-" + X.F.LONGO, espera: "#atMsgs .bb", modal: "toques" };
CEN.lista_paradas = { hash: "#atendimento-paradas", over: (u) => (u === "/agentes/paradas" ? { json: { ok: true, itens: Array.from({ length: 9 }, (_, i) => ({ fone: "55629" + String(71000000 + i), nome: i % 2 ? "" : "Lead Parado " + i, empresa: i === 3 ? X.LONGO : "", motivo: i % 3 ? "sem_retorno" : "retorno_atrasado", diasParado: 3 + i })), total: 9, proximoCursor: null } } : null) };
CEN.erro500 = { hash: "#visao", over: (u) => (u === "/estado" || u === "/agentes" ? { status: 500, json: { ok: false, erro: "falha_interna", mensagem: "Erro simulado" } } : null), semEspera: true };
CEN.sem_rede = { hash: "#atend", over: (u) => (u === "/agentes" || u === "/estado" ? { abort: true } : null), semEspera: true };
CEN.sessao_expirada = { hash: "#visao", over: (u) => (u === "/estado" ? { status: 401, json: { ok: false, erro: "nao_autorizado" } } : null), semEspera: true, esperaMs: 4000 };   // o servidor derruba a sessão na 1ª leitura: a página tem de voltar ao login com a frase, sem travar
const ESCOLHA = (process.env.MATRIZ_CENARIOS || Object.keys(CEN).join(",")).split(",");
const linhas = []; let ok = 0, falhas = 0, alvosTot = 0; const t0 = Date.now();
(async () => {
  const nav = await chromium.launch({ executablePath: process.argv[3] });
  async function roda(cen, w, tema) {
    const c = CEN[cen]; const h = w <= 430 ? 844 : w <= 1024 ? 900 : 1000;
    const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, timezoneId: "America/Sao_Paulo", colorScheme: tema, hasTouch: w <= 768 });
    await ctx.addInitScript((tm) => { try { localStorage.setItem("central_tema", tm); } catch (e) { /* sem storage */ } window.__simRapido = true; window.__CENTRAL_TESTE = true; window.__cls = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch (e) { /* sem observer */ } }, tema);
    const itAb = X.conv.find((x) => x.fone === X.F.ABERTA), jan0 = itAb.janela; if (c.fechando) itAb.janela = { aberta: true, fechaEm: NOW + 1.2 * H, fechouEm: null, ultimaDoLead: NOW - 22.8 * H };
    const m = mk(c.over ? { over: c.over } : {}); const p = await B.novaPagina(ctx, m); const motivos = [];
    try {
      if (c.semLogin) { await p.goto(B.BASE); await p.waitForSelector("#usuario", { state: "visible", timeout: 8000 }); await p.waitForTimeout(300); }
      else if (c.semEspera) { await p.goto(B.BASE + c.hash); await p.waitForSelector("#usuario", { state: "visible", timeout: 8000 }); await p.fill("#usuario", "robert@x.com"); await p.fill("#senha", "x"); await p.click("#btnEntrar"); await p.waitForTimeout(c.esperaMs || 3500); }
      else { await B.entrar(p, c.hash); if (c.espera) await p.waitForSelector(c.espera, { timeout: 8000 }).catch(() => motivos.push("montagem: " + c.espera + " não apareceu")); await p.waitForTimeout(500); }
      if (c.ficha) { await p.evaluate(() => { const a = document.querySelector(".ax"); if (a) a.classList.add("fichaOn"); }); await p.waitForTimeout(400); const ok1 = await p.$(".ax .fc"); if (!ok1) motivos.push("montagem: ficha sem cartões"); }
      if (c.modal === "instrucao") { const b = await p.$("button:has-text('Orientar a Ana'), button[title*='Orientar' i], button:has-text('Instruir')"); if (b) await b.click().catch(() => motivos.push("montagem: clique em orientar falhou")); else { await p.evaluate(() => { const a = document.querySelector(".ax"); if (a) a.classList.add("fichaOn"); }); const b2 = await p.$("button:has-text('Orientar')"); if (b2) await b2.click().catch(() => {}); else motivos.push("montagem: botão de orientar não achado"); } await p.waitForTimeout(400); }
      if (c.modal === "toques") { await p.evaluate(() => { const a = document.querySelector(".ax"); if (a) a.classList.add("fichaOn"); }); const b = await p.$("button:has-text('Cancelar toques')"); if (b) await b.click().catch(() => motivos.push("montagem: clique em cancelar toques falhou")); else { const mais = await p.$(".ax .mn button"); if (mais) { await mais.click(); await p.waitForTimeout(200); const it = await p.$("[role=menuitem]:has-text('toques')"); if (it) await it.click(); else motivos.push("montagem: item de toques não achado"); } else motivos.push("montagem: botão de toques não achado"); } await p.waitForTimeout(500); }
    } catch (e) { motivos.push("exceção ao montar: " + String(e.message).slice(0, 90)); }
    const comp = await p.evaluate(AUDIT, { w }); const cls = await p.evaluate(() => window.__cls || 0);
    let foco = null; try { await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }); for (let i = 0; i < 3; i++) await p.keyboard.press("Tab"); foco = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); const st = e.matches(":focus-visible"); const ol = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0; const sh = cs.boxShadow && cs.boxShadow !== "none"; return { ok: st && (ol || sh), el: (e.id || e.className || e.tagName) + "" }; }); } catch (e) { /* sem foco */ }
    const nome = `${cen}_${w}_${tema}`; await p.screenshot({ path: path.join(PR, nome + ".png") });
    // CEN-37 (ficha cortada): rola a ficha até o fim; o último cartão tem de caber inteiro na janela da ficha, e nenhum cartão pode passar das laterais
    if (c.ficha) { const fr = await p.evaluate(() => { const f = document.getElementById("atFicha"); if (!f) return { erro: "sem #atFicha" }; f.scrollTop = f.scrollHeight; const cards = [...f.querySelectorAll(".fc")]; const last = cards[cards.length - 1]; const R = f.getBoundingClientRect(), L = last ? last.getBoundingClientRect() : null; return { n: cards.length, fimOk: !L || (L.bottom <= R.bottom + 1.5), laterais: cards.filter((x) => { const q = x.getBoundingClientRect(); return q.right > R.right + 1.5 || q.left < R.left - 1.5; }).length, alcance: f.scrollTop + f.clientHeight >= f.scrollHeight - 2 }; }); await p.waitForTimeout(150); await p.screenshot({ path: path.join(PR, nome + "_fim.png") });
      if (fr.erro) motivos.push("ficha: " + fr.erro); else { if (!fr.fimOk) motivos.push("ficha cortada no fim: o último cartão não cabe na janela da ficha"); if (fr.laterais) motivos.push("ficha: " + fr.laterais + " cartão(ões) passam da lateral"); if (!fr.alcance) motivos.push("ficha: não dá para rolar até o fim"); if (fr.n < 3) motivos.push("ficha: só " + fr.n + " cartões"); } }
    const alvos = comp.filter((x) => x.tipo === "alvo_pequeno"); alvosTot += alvos.length;
    const probs = comp.filter((x) => x.tipo !== "alvo_pequeno").map((x) => x.tipo + ": " + JSON.stringify({ ...x, tipo: undefined }));
    if (foco && !foco.ok) probs.push("foco_invisivel " + foco.el); (p._erros || []).forEach((e) => probs.push("erro_js " + String(e).slice(0, 140))); motivos.forEach((x) => probs.push(x));
    itAb.janela = jan0; if (w <= 430 && alvos.length) probs.push("alvo_pequeno_celular: " + alvos.map((x) => x.el + " " + x.w + "x" + x.h).join(" ; ")); await ctx.close(); return { nome, probs, cls, alvos: alvos.length };
  }
  let COMBOS = []; for (const cen of ESCOLHA) for (const tema of TEMAS) for (const w of LARGURAS) COMBOS.push([cen, w, tema]);
  if (process.env.MATRIZ_AMOSTRA) { let sd = Number(process.env.MATRIZ_SEMENTE || 20261123); const rnd = () => ((sd = (sd * 1664525 + 1013904223) % 4294967296) / 4294967296); for (let i = COMBOS.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [COMBOS[i], COMBOS[j]] = [COMBOS[j], COMBOS[i]]; } COMBOS = COMBOS.slice(0, Number(process.env.MATRIZ_AMOSTRA)); }   // amostra aleatória (semente fixa, reproduzível)
  for (const [cen, w, tema] of COMBOS) {
    const r = await roda(cen, w, tema);
    if (r.probs.length) { falhas++; linhas.push(`| ${r.nome} | FALHA | ${r.alvos} | ${r.probs.join(" ; ").replace(/\|/g, "/").slice(0, 700)} |`); } else { ok++; linhas.push(`| ${r.nome} | ok | ${r.alvos} | CLS ${r.cls.toFixed(3)} |`); }
  }
  await nav.close();
  const topo = `# MATRIZ VISUAL DA CENTRAL (23/11/2026)\n\nGerada por central/tests/central_matriz_visual.cjs (Chromium headless, servidor da Bia e da Ana SIMULADOS pelo contrato). ${ok + falhas} combinações: ${ok} ok, ${falhas} com falha. Tempo ${Math.round((Date.now() - t0) / 1000)} s. Prints em ${PR}. Alvos de toque menores que 44 px (até 768 px): ${alvosTot} ocorrências no total, listadas por combinação na coluna "alvos" (decisão de desenho da lista densa; não reprova).\n\nVerificações em cada combinação: rolagem lateral, controle fora da tela, sobreposição, contraste AA calculado, texto cortado sem reticências, placeholder cortado, texto esmagado, foco visível com Tab, erro de JavaScript.\nLarguras: ${LARGURAS.join(", ")}. Temas: claro e escuro.\n\n| combinação (cenário_largura_tema) | resultado | alvos | motivo |\n|---|---|---|---|\n`;
  fs.writeFileSync(MD, topo + linhas.join("\n") + "\n"); console.log(`=== MATRIZ VISUAL DA CENTRAL: ${ok} ok / ${falhas} falha de ${ok + falhas}. ${MD} ===`); process.exitCode = falhas ? 1 : 0;
})();
