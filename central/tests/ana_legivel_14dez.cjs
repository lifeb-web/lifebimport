// Central, aba "Controles da Ana" legível (14/12, Robert #6116): rótulos humanos, valores com unidade, padrão, telefone com máscara, datas relativas, Esc nos modais, ordem no celular, jargão.
// Rodar: CENTRAL_URL=http://127.0.0.1:8811/central/ node central/tests/ana_legivel_14dez.cjs <playwright-core> <chromium> [pasta-dos-prints]
process.env.CENTRAL_URL = process.env.CENTRAL_URL || "http://127.0.0.1:8811/central/";
const B = require("./_base.cjs");
const { chromium } = require(process.argv[2] || "/Users/robertmarques/.npm/_npx/257a462f87570f9c/node_modules/playwright-core");
const exe = process.argv[3] || "/Users/robertmarques/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const prints = process.argv[4] || "";
const S = B.suite("ana_legivel_14dez"); const ok = S.ok;
const AGORA = Date.now();
const hhmm = (ms) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
function rico(cfgExtra, conv) {
  return () => { const r = B.agentesPadrao(); const a = r.agentes[0];
    a.config = { ...a.config, liberados: ["5562999990000", "62988887777", "123"], voz: { ligada: false, voz: "pt-BR-Chirp3-HD-Kore", taxa: 1.1 }, ...(cfgExtra || {}) };
    if (conv) a.conversas = conv; return r; };
}
const METR = { json: { ok: true, dias: [
  { dia: "2026-12-14", mensagens: 1234567, turnos: 50, qualificados: 3, escalados: 1, pararam: 2, videos: 0, midia_nao_entendida: 1, turnos_ia: 40, turnos_padrao: 10 },
  { dia: "2026-12-13", mensagens: 2200, turnos: 1500, qualificados: 0, escalados: 0, pararam: 0, videos: 4, midia_nao_entendida: 0, turnos_ia: 0, turnos_padrao: 0 }] } };
const AUD = { json: { ok: true, itens: [
  { quem: "robert@lifeb.com", para: { "qualificacao.perguntarFaturamento": true, "ritmo.teto": 1500, "humano.debounceMs": 4000, "qualificacao.minimoFarmacia": 100000 }, ts: AGORA - 3600e3, motivo: "teste" },
  { quem: "maria.silva@x.com", para: { modo: "sombra", "voz.taxa": 1.05, liberados: ["5562999990000"], "voz.voz": "pt-BR-Chirp3-HD-Aoede", "voz.ligada": false }, ts: AGORA - 26 * 3600e3, motivo: "" },
  { quem: "Paulo Souza", para: null, ts: AGORA - 40 * 86400e3, motivo: "x" },
  { quem: "", para: "texto", ts: 0 },
  { quem: null, para: { "campo.novo": null, "ritmo.inicial": -5, "ritmo.teto": 1e21, "cadencia.horaIni": "8", "identidade.janelaH": "abc", "humano.debounceMs": 0 }, ts: "ontem" }] } };
const CHIPS = (u) => { if (u === "/agentes/metricas") return METR; if (u === "/agentes/auditoria") return AUD; return null; };

(async () => {
  const b = await chromium.launch({ executablePath: exe });
  // ===== 1) funções puras (valores absurdos) =====
  { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const mock = B.criarMock({ over: async (u) => CHIPS(u) }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; }); const p = await B.novaPagina(ctx, mock); await B.entrar(p, "#ana"); await p.waitForTimeout(1200);
    const f = (fn, ...a) => p.evaluate(([n, a]) => window.__centralTeste.ag[n](...a), [fn, a]);
    // telefone
    ok(await f("agFone", "5562999990000") === "+55 (62) 99999-0000", "fone 13 dígitos");
    ok(await f("agFone", "62999990000") === "+55 (62) 99999-0000", "fone 11 dígitos");
    ok(await f("agFone", "556233334444") === "+55 (62) 3333-4444", "fone fixo com 55");
    ok(await f("agFone", "6233334444") === "+55 (62) 3333-4444", "fone fixo");
    ok(await f("agFone", "+55 (62) 99999-0000") === "+55 (62) 99999-0000", "fone já formatado");
    ok(await f("agFone", 5562999990000) === "+55 (62) 99999-0000", "fone número");
    ok(/123.*incompleto/.test(await f("agFone", "123")), "fone curto avisa incompleto");
    ok(await f("agFone", "") === "sem número", "fone vazio");
    ok(await f("agFone", null) === "sem número", "fone null");
    ok(await f("agFone", undefined) === "sem número", "fone undefined");
    ok(/incompleto/.test(await f("agFone", "55629999900001234567")), "fone comprido demais");
    ok(!/undefined|null|NaN/.test(await f("agFone", {})), "fone objeto sem lixo");
    ok(await f("agFones", []) === "todos os telefones (sem restrição)", "liberados vazio");
    ok(await f("agFones", null) === "todos os telefones (sem restrição)", "liberados null");
    ok(await f("agFones", "5562999990000, 62988887777") === "+55 (62) 99999-0000, +55 (62) 98888-7777", "liberados string");
    ok(await f("agFones", ["5562999990000"]) === "+55 (62) 99999-0000", "liberados 1");
    // números por unidade
    ok(await f("agValTxt", "qualificacao.minimoFarmacia", 100000) === "R$ 100.000", "R$ 100.000");
    ok(await f("agValTxt", "qualificacao.minimoSupermercado", 300000) === "R$ 300.000", "R$ 300.000");
    ok(await f("agValTxt", "qualificacao.minimoFarmacia", 0) === "R$ 0", "R$ 0 (zero não vira traço)");
    ok(await f("agValTxt", "qualificacao.minimoFarmacia", -50) === "-R$ 50", "R$ negativo");
    ok(await f("agValTxt", "qualificacao.minimoFarmacia", 1e12) === "R$ 1.000.000.000.000", "R$ enorme");
    ok(/R\$ 1\.000\.000\.000\.000\.000\.000\.000/.test(await f("agValTxt", "qualificacao.minimoFarmacia", 1e21)), "R$ 1e21 com milhar");
    ok(await f("agValTxt", "qualificacao.minimoFarmacia", "250000") === "R$ 250.000", "R$ string numérica");
    ok(await f("agValTxt", "qualificacao.minimoFarmacia", "muito") === "muito", "R$ string não numérica fica como veio");
    ok(await f("agValTxt", "qualificacao.minimoFarmacia", Infinity) === "valor inválido", "Infinity");
    ok(await f("agValTxt", "qualificacao.minimoFarmacia", NaN) === "valor inválido", "NaN");
    ok(await f("agValTxt", "humano.debounceMs", 4000) === "4 segundos", "4000 ms = 4 segundos");
    ok(await f("agValTxt", "humano.debounceMs", 1000) === "1 segundo", "1 segundo singular");
    ok(await f("agValTxt", "humano.debounceMs", 1500) === "1,5 segundos", "1,5 segundos");
    ok(await f("agValTxt", "humano.debounceMs", 0) === "0 segundos", "0 ms");
    ok(await f("agValTxt", "humano.debounceMs", -2000) === "-2 segundos", "ms negativo");
    ok(/^3\.600\.000 segundos$/.test(await f("agValTxt", "humano.debounceMs", 3.6e9)), "ms enorme");
    ok(await f("agValTxt", "ritmo.teto", 1500) === "1.500", "1.500 contatos");
    ok(await f("agValTxt", "ritmo.teto", 0) === "0", "teto 0");
    ok(await f("agValTxt", "ritmo.teto", -3) === "-3", "teto negativo");
    ok(await f("agValTxt", "ritmo.teto", 123456789) === "123.456.789", "teto enorme");
    ok(await f("agValTxt", "cadencia.janelaDias", 1) === "1 dia", "1 dia");
    ok(await f("agValTxt", "cadencia.janelaDias", 6) === "6 dias", "6 dias");
    ok(await f("agValTxt", "cadencia.horaIni", 8) === "8h", "8h");
    ok(await f("agValTxt", "identidade.janelaH", 1) === "1 hora", "1 hora");
    ok(await f("agValTxt", "identidade.ativoH", 48) === "48 horas", "48 horas");
    ok(await f("agValTxt", "ritmo.teto", "abc") === "abc", "string solta no número");
    ok(await f("agValTxt", "ritmo.teto", {}) === "não definido (usa o padrão do sistema)", "objeto no número");
    ok(await f("agValTxt", "ritmo.teto", null) === "não definido (usa o padrão do sistema)", "null sem padrão conhecido");
    ok(await f("agValTxt", "voz.taxa", null) === "padrão (1,05)", "taxa null mostra padrão 1,05");
    ok(await f("agValTxt", "voz.voz", null) === "padrão (Aoede)", "voz null mostra padrão Aoede");
    ok(await f("agValTxt", "voz.ligada", null) === "padrão (Ligada)", "áudio null mostra padrão");
    ok(await f("agValTxt", "voz.taxa", 1.05) === "1,05", "taxa 1,05");
    ok(await f("agValTxt", "voz.taxa", "x") === "x", "taxa string");
    ok(await f("agValTxt", "voz.voz", "pt-BR-Chirp3-HD-Kore") === "Kore", "voz sem prefixo técnico");
    ok(await f("agValTxt", "voz.voz", "") === "—" || /^—$/.test(await f("agValTxt", "voz.voz", "")), "voz vazia");
    ok(await f("agValTxt", "voz.ligada", false) === "Desligada", "áudio desligado");
    ok(await f("agValTxt", "qualificacao.perguntarFaturamento", true) === "Ligado", "bool ligado");
    ok(await f("agValTxt", "qualificacao.perguntarFaturamento", false) === "Desligado", "bool desligado");
    ok(await f("agValTxt", "modo", "sombra") === "Ensaio", "modo sombra vira Ensaio");
    ok(await f("agValTxt", "modo", "ao_vivo") === "Ao vivo", "modo ao vivo");
    ok(await f("agValTxt", "modo", "xyz") === "xyz", "modo desconhecido");
    ok(await f("agValTxt", "modo", null) === "não definido (usa o padrão do sistema)", "modo null");
    // rótulos
    ok(await f("agRotHum", "humano.debounceMs") === "Espera para juntar mensagens", "rótulo sem (ms)");
    ok(!/\(ms\)/.test(await f("agRotHum", "humano.debounceMs")), "nenhum (ms)");
    ok(await f("agRotHum", "ritmo.teto") === "Máximo de contatos novos por dia", "teto em linguagem simples");
    ok(await f("agRotHum", "voz.taxa") === "Velocidade da voz", "rótulo velocidade");
    ok(await f("agRotHum", "liberados") === "Telefones liberados para resposta ao vivo", "rótulo liberados");
    ok(await f("agRotHum", "campo.novo") === "campo novo", "rótulo desconhecido sem ponto");
    ok(await f("agRotHum", "qualificacao.minimoFarmacia") === "Público ideal: farmácia (R$)", "rótulo R$ mantido");
    // autor
    ok(await f("agQuem", "robert@lifeb.com") === "Robert", "autor do email");
    ok(await f("agQuem", "maria.silva@x.com") === "Maria Silva", "autor com ponto");
    ok(await f("agQuem", "Paulo Souza") === "Paulo Souza", "autor com nome");
    ok(await f("agQuem", "") === "Alguém", "autor vazio");
    ok(await f("agQuem", null) === "Alguém", "autor null");
    ok(await f("agQuem", "@x.com") === "Alguém", "autor só domínio");
    ok(await f("agQuem", 123) === "123", "autor número");
    // datas
    ok(await f("agData", AGORA - 60000) === "hoje " + hhmm(AGORA - 60000), "data hoje");
    ok(/^ontem \d\d:\d\d$/.test(await f("agData", AGORA - 26 * 3600e3)) || /^hoje/.test(await f("agData", AGORA - 26 * 3600e3)), "data ontem (ou hoje por fuso)");
    ok(/^\d\d\/\d\d\/\d{4} \d\d:\d\d$/.test(await f("agData", AGORA - 40 * 86400e3)), "data antiga com ano");
    ok(await f("agData", 0) === "sem data", "data 0");
    ok(await f("agData", null) === "sem data", "data null");
    ok(await f("agData", "abc") === "sem data", "data lixo");
    ok(await f("agData", -5) === "sem data", "data negativa");
    ok(await f("agDiaTxt", "2026-12-14") === "14/12/2026", "dia com ano");
    ok(await f("agDiaTxt", null) === "—", "dia null");
    ok(await f("agDiaTxt", "lixo") === "lixo", "dia lixo");
    // mudança
    const mud = (para) => f("agMudancaTxt", { para });
    ok(await mud(null) === "mudou uma configuração", "mudança sem campos null");
    ok(await mud("texto") === "mudou uma configuração", "mudança string");
    ok(await mud({}) === "mudou uma configuração", "mudança vazia");
    ok(await mud([1]) === "mudou uma configuração", "mudança array");
    ok(await mud({ "ritmo.teto": 1500 }) === "mudou Máximo de contatos novos por dia para 1.500", "mudança teto");
    ok(await f("agMudancaTxt", null) === "mudou uma configuração", "mudança null");
    await ctx.close(); }

  // ===== 2) tela com dados =====
  for (const [w, h, tema] of [[1440, 900, "claro"], [390, 844, "claro"], [1440, 900, "escuro"]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema === "escuro" ? "dark" : "light" });
    await ctx.addInitScript((t) => { try { localStorage.setItem("tema", t); localStorage.setItem("central_tema", t); } catch (e) {} }, tema === "escuro" ? "dark" : "light");
    const conv = [{ fone: B.FONE, nome: "Carlos da Drogaria Central", estagio: "perguntou_cnpj", humano: false, pausado: false, ts: AGORA - 6e4 }, { fone: "5562988880000", nome: "Mariana", estagio: "aguardando_humano", humano: true, pausado: true, ts: AGORA - 26 * 36e5 }, { fone: "12", nome: "", estagio: "etapa_nova", ts: AGORA - 40 * 864e5 }];
    const mock = B.criarMock({ agentes: rico({}, conv), over: async (u) => CHIPS(u) }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; }); const p = await B.novaPagina(ctx, mock); await B.entrar(p, "#ana"); await p.waitForTimeout(1500);
    const T = await p.evaluate(() => document.querySelector("#conteudo").innerText); const tag = w + "_" + tema; const mob = w <= 700;
    ok(await p.evaluate(() => document.getElementById("titulo").firstChild.nodeValue.trim()) === "Controles da Ana", "M1 título " + tag);
    ok((await p.$$eval("#nav a", (x) => x.map((e) => e.textContent.trim()))).some((t) => /Controles da Ana/.test(t)), "M1 menu igual " + tag);
    // G2/G3
    ok(/R\$ 100\.000/.test(T), "G2 R$ 100.000 " + tag); ok(/R\$ 300\.000/.test(T), "G2 R$ 300.000 " + tag);
    ok(/Espera para juntar mensagens/.test(T) && !/\(ms\)/.test(T), "G2 rótulo sem (ms) " + tag); ok(/4 segundos/.test(T), "G2 4 segundos " + tag);
    ok(/1\.000/.test(T), "G2 milhar no teto " + tag); ok(/1\.234\.567/.test(T), "G2 milhar na análise (mensagens) " + tag); ok(/2\.200/.test(T), "G2 milhar na tabela " + tag);
    ok(/6 dias/.test(T), "G2 6 dias " + tag); ok(/8h/.test(T), "G2 8h " + tag);
    ok(!/Janela da cadência|Teto de contatos|debounce|\btoken\b/i.test(T), "M7 sem jargão " + tag);
    ok(!/^—$/m.test(T), "G3 nenhum travessão solto " + tag); ok(!/undefined|NaN|\[object|null/.test(T), "sem lixo de código " + tag);
    // G4
    ok(/Resposta ao vivo e voz/.test(T), "G4 grupo " + tag); ok(/Telefones liberados para resposta ao vivo/.test(T), "G4 rótulo liberados " + tag);
    ok(/\+55 \(62\) 99999-0000/.test(T), "G4/M2 telefone mascarado " + tag); ok(/\+55 \(62\) 98888-7777/.test(T), "G4 segundo telefone " + tag); ok(/123 \(incompleto\)/.test(T), "G4 telefone curto avisa " + tag);
    ok(!/5562999990000/.test(T), "M2 sem telefone cru " + tag);
    ok(/Resposta em áudio\s*\n?\s*Desligada/.test(T), "G4 áudio " + tag); ok(/Voz da Ana\s*\n?\s*Kore/.test(T), "G4 voz " + tag); ok(/Velocidade da voz\s*\n?\s*1,1\b/.test(T), "G4 velocidade " + tag);
    // M7
    ok(/Ensaio: a Ana pensa mas não envia|Ensaio \(a Ana pensa mas não envia\)/.test(T), "M7 Ensaio explicado " + tag); ok(!/Sombra/.test(T), "M7 sem Sombra " + tag);
    ok(/falta a ligação com a Meta|sem a ligação com a Meta/.test(T), "M7 ligação com a Meta " + tag);
    const topo = await p.$eval('[data-sep="ana"] + .card', (e) => e.querySelector("p.hint").textContent).catch(() => ""); ok(!/Claude|OpenRouter|versão/.test(topo), "M7 fornecedor fora da frase principal " + tag);
    ok(/Detalhe técnico: Claude \+ reserva OpenRouter · versão 0\.3\.0/.test(T), "M7 detalhe pequeno " + tag);
    ok(/Depois da última mensagem do lead, a Ana espera/.test(T), "M7 debounce explicado " + tag); ok(/Quantos contatos novos a Ana pode fazer por dia, no máximo/.test(T), "M7 teto explicado " + tag); ok(/Em quantos dias a Ana tenta falar/.test(T), "M7 janela explicada " + tag);
    // m1 sem repetir
    ok(!/(Ligado|Desligado) \(de fábrica\)/.test(T), "m1 sem repetir Ligado/Desligado " + tag);
    ok(/Perguntar o faturamento ao lead\s*\n?\s*Desligado \(padrão\)\s*\n?\s*A Ana não pergunta/.test(T), "m1 faturamento: estado uma vez + explicação " + tag);
    ok(!/(Ligado|Desligado)\s*\n\s*(Ligado|Desligado)\b/.test(T), "m1 estado não vem duas vezes seguidas " + tag);
    // G1
    ok(/Robert mudou/.test(T), "G1 autor pelo nome " + tag); ok(!/robert@/.test(T.split("Últimas mudanças")[1] || ""), "G1 sem email " + tag); ok(/Maria Silva mudou/.test(T), "G1 Maria Silva " + tag);
    ok(/Perguntar o faturamento ao lead para Ligado/.test(T), "G1 rótulo+valor bool " + tag); ok(/Máximo de contatos novos por dia para 1\.500/.test(T), "G1 teto 1.500 " + tag);
    ok(/Espera para juntar mensagens para 4 segundos/.test(T), "G1 segundos " + tag); ok(/Público ideal: farmácia \(R\$\) para R\$ 100\.000/.test(T), "G1 R$ " + tag);
    ok(/Modo da Ana para Ensaio/.test(T), "G1 modo " + tag); ok(/Velocidade da voz para 1,05/.test(T), "G1 velocidade " + tag); ok(/Resposta em áudio para Desligada/.test(T), "G1 áudio " + tag);
    ok(/Voz da Ana para Aoede/.test(T), "G1 voz " + tag); ok(/Telefones liberados para resposta ao vivo para \+55 \(62\) 99999-0000/.test(T), "G1 liberados " + tag);
    ok(!/qualificacao\.|ritmo\.|humano\.debounceMs|identidade\./.test((T.split("Últimas mudanças")[1] || "")), "G1 nenhuma chave técnica " + tag);
    ok(/campo novo para não definido \(usa o padrão do sistema\)/.test(T), "G3 null em mudança " + tag); ok(/Prazo|-5/.test(T) && /Contatos novos por dia \(início\) para -5/.test(T), "G1 negativo " + tag);
    ok(/Máximo de contatos novos por dia para 1\.000\.000\.000/.test(T), "G1 enorme " + tag); ok(/Acompanhamento: a partir de \(hora\) para 8h/.test(T), "G1 string numérica " + tag);
    ok(/Mesma pessoa em dois números: janela de comparação \(horas\) para abc/.test(T), "G1 string lixo " + tag); ok(/Espera para juntar mensagens para 0 segundos/.test(T), "G1 zero " + tag);
    ok(/mudou uma configuração/.test(T), "G1 para=null não quebra " + tag); ok(/Alguém mudou/.test(T), "G1 autor vazio " + tag);
    // M3
    ok(new RegExp("hoje " + "\\d\\d:\\d\\d").test(T), "M3 hoje HH:MM " + tag); ok(/\d\d\/\d\d\/\d{4} \d\d:\d\d/.test(T), "M3 data com ano " + tag); ok(/sem data/.test(T), "M3 data inválida " + tag);
    ok(/(ontem|hoje) \d\d:\d\d/.test(T), "M3 ontem/hoje " + tag);
    // M2 conversas
    ok(/Carlos da Drogaria Central · \+55 \(62\) 9/.test(T) || /Carlos da Drogaria Central · \+55/.test(T), "M2 conversa com máscara " + tag); ok(/Mariana · \+55 \(62\) 98888-0000/.test(T), "M2 Mariana " + tag); ok(/Sem nome · 12 \(incompleto\)/.test(T), "M2 telefone curto na conversa " + tag);
    // M4
    const th = await p.$$eval("table.agtab th", (x) => x.map((e) => e.textContent)); ok(th[0] === "Dia" && th.length === 9, "M4 cabeçalhos " + tag);
    const dia = await p.$eval("table.agtab td.agdia", (e) => ({ t: e.textContent, ws: getComputedStyle(e).whiteSpace, h: e.getBoundingClientRect().height })); ok(dia.t === "14/12/2026", "M4 dia com ano " + tag); ok(dia.ws === "nowrap", "M4 dia nowrap " + tag); ok(dia.h < 60, "M4 dia numa linha só " + tag);
    const larg = await p.evaluate(() => { const w = document.querySelector("table.agtab").parentElement; const r = w.getBoundingClientRect(); return { w: r.width, sw: w.scrollWidth, cw: w.clientWidth, ov: getComputedStyle(w).overflowX, vw: innerWidth }; });
    ok(larg.ov === "auto", "M4 rolagem lateral só se precisar " + tag); if (!mob) ok(larg.sw <= larg.cw + 1, "M4 tabela cabe sem rolar no computador (" + larg.sw + ">" + larg.cw + ") " + tag); else ok(larg.w <= larg.vw, "M4 tabela dentro da tela " + tag);
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), "sem rolagem horizontal da página " + tag);
    const pos = await p.evaluate(() => { const g = (s) => { const e = [...document.querySelectorAll("#conteudo h3")].find((x) => x.textContent.trim() === s); return e ? e.getBoundingClientRect().top + scrollY : null; }; return { c: g("Controles da Ana"), cv: g("Conversas"), um: g("Últimas mudanças"), an: g("Análise dos últimos 7 dias") }; });
    ok(pos.c !== null && pos.cv !== null && pos.um !== null, "M6 achou as seções " + tag);
    if (mob) { ok(pos.c < pos.cv && pos.c < pos.um, "M6 celular: controles antes de Conversas e Últimas mudanças " + tag + JSON.stringify(pos)); ok(pos.an > pos.um, "M6 análise por último " + tag); }
    else ok(Math.abs(pos.c - pos.cv) < 80, "M6 computador: duas colunas lado a lado " + tag);
    ok(!(p._erros || []).length, "sem erros de página " + tag + " " + JSON.stringify(p._erros || []));
    if (prints) await p.screenshot({ path: `${prints}/ana_rico_${tag}_depois.png`, fullPage: true });
    // M5 Esc
    if (w === 1440 && tema === "claro") {
      for (const [bt, ident] of [["Aprendizado", "Aprendizado"], ["Base de conhecimento", "Base de conhecimento"], ["Parada de emergência", "Parada"], ["Mudar modo", "modo"], ["Editar configuração", "Editar"], ["Simulador", "Simulador"]]) {
        await p.locator(`button:has-text("${bt}")`).first().click(); await p.waitForTimeout(700);
        ok(!(await p.evaluate(() => document.getElementById("modal").classList.contains("hide"))), "M5 abriu " + bt);
        await p.keyboard.press("Escape"); await p.waitForTimeout(250);
        ok(await p.evaluate(() => document.getElementById("modal").classList.contains("hide")), "M5 Esc fecha " + bt);
        if (!await p.evaluate(() => document.getElementById("modal").classList.contains("hide"))) await p.evaluate(() => __centralTeste.ag.fecharModal()); }
      // Esc com foco no corpo da página também fecha
      await p.locator('button:has-text("Aprendizado")').first().click(); await p.waitForTimeout(600); await p.evaluate(() => { document.activeElement && document.activeElement.blur(); }); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.getElementById("modal").classList.contains("hide")), "M5 Esc sem foco no modal");
      // Esc sem modal aberto não quebra nada
      await p.keyboard.press("Escape"); ok(!(p._erros || []).length, "M5 Esc sem modal não gera erro");
      // Esc fora da aba Ana não mexe em modal de outra aba: abre painel em outra aba? basta conferir a aba
      // editor: voz e telefones legíveis
      await p.locator('button:has-text("Editar configuração")').first().click(); await p.waitForTimeout(500); const ed = await p.evaluate(() => document.getElementById("modal").innerText);
      ok(!/Google Chirp 3 HD, vozes/.test(ed) && /Vozes femininas do Google \(Chirp 3 HD\)/.test(ed), "M7 fornecedor em frase pequena no editor"); ok(/Espera para juntar mensagens \(ms\)/.test(ed), "editor mantém a unidade (ms) no campo");
      ok(!/(Ligado|Desligado) \(de fábrica\)/.test(ed), "m1 editor sem repetir"); ok(/Telefones liberados para resposta ao vivo/.test(ed), "G4 editor liberados"); await p.keyboard.press("Escape");
      // M5/m5/m6: abrir a conversa pelo atendimento não é desta aba; testa o modal de conversa direto
      await p.evaluate((f) => __centralTeste.ag.verConversa({ fone: f, nome: "Carlos" }), B.FONE); await p.waitForTimeout(700);
      const vc = await p.evaluate(() => document.getElementById("modal").innerText);
      ok(/etapa: Perguntou o CNPJ/.test(vc) && !/perguntou_cnpj/.test(vc), "m5 etapa por extenso"); ok(/\+55 \(62\)/.test(vc), "M2 modal da conversa com máscara"); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.getElementById("modal").classList.contains("hide")), "M5 Esc fecha o modal da conversa (continua funcionando)");
      // m6 toast nomeia o lead
      const bp = p.locator('button:has-text("Pausar")').first(); await bp.click(); await p.waitForTimeout(1500);
      const ts = await p.evaluate(() => document.getElementById("toast").textContent); ok(/Carlos da Drogaria Central/.test(ts) && !/^Feito$/.test(ts), "m6 toast nomeia o lead: " + ts); ok(/Ana pausada|Ana voltou/.test(ts), "m6 toast diz o que aconteceu: " + ts);
    }
    await ctx.close(); }

  // ===== 3) tela com dados ausentes/absurdos =====
  { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const mock = B.criarMock({ agentes: () => { const r = B.agentesPadrao(); const a = r.agentes[0]; a.config = { modo: "sombra", qualificacao: { minimoFarmacia: null, minimoSupermercado: "abc" }, ritmo: { inicial: -1, teto: 1e15 }, cadencia: {}, humano: { debounceMs: 0 }, liberados: "lixo", voz: null, destino: {} }; a.conversas = []; a.auditoria = []; return r; }, over: async (u) => (u === "/agentes/metricas" ? { json: { ok: true, dias: [] } } : u === "/agentes/auditoria" ? { json: { ok: true, itens: [] } } : null) });
    await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; }); const p = await B.novaPagina(ctx, mock); await B.entrar(p, "#ana"); await p.waitForTimeout(1200); const T = await p.evaluate(() => document.querySelector("#conteudo").innerText);
    ok(/não definido \(usa o padrão do sistema\)/.test(T), "G3 sem valor: frase clara"); ok(!/^—$/m.test(T), "G3 nunca só travessão"); ok(/Velocidade da voz\s*\n?\s*padrão: 1,05/.test(T), "G3 velocidade padrão"); ok(/Voz da Ana\s*\n?\s*padrão: Aoede/.test(T), "G3 voz padrão");
    ok(/Resposta em áudio\s*\n?\s*Ligada \(padrão\)/.test(T), "G3 áudio padrão"); ok(/R\$ 100\.000|Público ideal: farmácia \(R\$\)\s*\n?\s*não definido/.test(T), "G3 R$ null"); ok(/Público ideal: supermercado \(R\$\)\s*\n?\s*abc/.test(T), "G2 R$ texto solto como veio");
    ok(/-1/.test(T) && /1\.000\.000\.000\.000\.000/.test(T), "G2 negativo e enorme na leitura"); ok(/0 segundos/.test(T), "G2 zero segundos"); ok(/todos os telefones \(sem restrição\)|lixo/.test(T), "G4 liberados lixo não quebra");
    ok(/Sem nome definido · telefone não definido/.test(T), "G3 destino vazio"); ok(/Nenhuma mudança registrada/.test(T) && /Ainda sem números/.test(T), "estados vazios"); ok(!/undefined|NaN|\[object/.test(T), "sem lixo de código");
    ok(!(p._erros || []).length, "sem erros de página (dados ausentes) " + JSON.stringify(p._erros || [])); await ctx.close(); }
  await b.close(); S.fim();
})().catch((e) => { console.error("ERRO", e); process.exit(1); });
