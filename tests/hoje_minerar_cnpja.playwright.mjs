// Tela da mineração na Hoje com a ficha oficial (CNPJá) e os pedidos do Robert de 15/12/2026 (#6276 e #6279):
// telefone nunca escondido, selo ao lado do número, barra única de ações, número NOVO em destaque com o porquê, "já estava no cadastro", ficha na Receita (situação, MEI, dono, outras empresas do dono), sem e-mail.
// Confere em 1366, 1536 e 1920 de largura que nada corta nem se sobrepõe. Chrome headless, servidor simulado.
// Rodar: node tests/hoje_minerar_cnpja.playwright.mjs   (PAGINA, PW_DIR, CHROME e PRINTS opcionais; PRINT_NOME = prefixo dos prints)
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const PAGINA = process.env.PAGINA || new URL("../hoje/felipe/index.html", import.meta.url).pathname;
const PW_DIR = process.env.PW_DIR || os.homedir() + "/.npm/_npx/e41f203b7505f1fb";
const PRINTS = process.env.PRINTS || "/tmp/hoje_minerar_cnpja_prints"; fs.mkdirSync(PRINTS, { recursive: true }); const NOME = process.env.PRINT_NOME || "depois"; const SO_PRINT = process.env.SO_PRINT === "1";
const shellDir = path.join(os.homedir(), "Library/Caches/ms-playwright");
const achaChrome = () => { try { const d = fs.readdirSync(shellDir).filter((x) => x.startsWith("chromium_headless_shell")).sort().pop(); return d ? path.join(shellDir, d, "chrome-headless-shell-mac-arm64", "chrome-headless-shell") : ""; } catch (e) { return ""; } };
const CHROME = process.env.CHROME || achaChrome();
if (!fs.existsSync(CHROME)) { console.log("=== MINERAR CNPJá (página): chromium não encontrado, teste pulado ==="); process.exit(0); }
const { chromium } = createRequire(PW_DIR + "/")("playwright-core");
let ok = 0, falhas = 0; const t = (n, c, x = "") => { if (c) ok++; else { falhas++; console.log("  FALHOU:", n, typeof x === "string" ? x : JSON.stringify(x).slice(0, 500)); } };
const html = fs.readFileSync(PAGINA, "utf8");
const itens = [1001, 1002, 1003].map((id) => ({ dealId: id, funil: "outbound", empresa: "Baratão Shopping " + id, link: "https://beta.agendor.com.br/funnels/916712?dealId=" + id, feito: false, estado: "nao_iniciado", ultimoPasso: null, dia: 1 }));
const dados = { ok: true, dia: "2026-12-15", cota: 24, usadosHoje: 4, fila: 20, totalDia: 3, feitasDia: 0, truncado: false, liberadosHoje: [], atrasadas: { total: 0, itens: [] }, blocos: [{ id: "aberturas", titulo: "Aberturas novas", dica: "", total: 3, feitas: 0, pct: 0, itens, progresso: true }], controle: { ligada: true, auto: 0, extras: 24, efetiva: 24, teto: null, semTeto: true, salaTeto: null, usados: 4, vagas: 20, pendentes: 0, janelaAberta: true, janelaMsg: "", cadenciaLive: true, atrasoAviso: 20 }, historico: [], filaFunis: { outbound: 20, inbound: 0 } };
const leadDe = (pessoas, cnpj = "10456438000132") => ({ dealId: 1001, funil: "outbound", funilNome: "SDR · Outbound", etapa: "D1 · Abertura", status: "andamento", titulo: "Baratão Shopping", link: "https://beta.agendor.com.br/funnels/916712?dealId=1001", origemDeal: { id: 1, nome: "Outbound" }, empresa: { id: 500, nome: "Baratão Shopping", razaoSocial: "", cnpj, segmento: "Drogaria", campos: {}, cnpjsLojas: {}, endereco: {} }, pessoas, tarefas: [], notas: [], faltando: { empresa: [], negocio: [] }, faltandoChaves: [], completo: true, acoes: { campos: true, perdido: true, ganho: true, representante: false, tarefas: true, reabrir: false, nota: true } });
const P3 = [{ id: 700, nome: "Phablo Macedo", cargo: "Comprador", principal: true, whatsappPrincipal: "64999466825", telefones: [{ e164: "+5564999466825", bonito: "(64) 99946-6825", whatsapp: true, tipo: "whatsapp" }, { e164: "+556436221100", bonito: "(64) 3622-1100", tipo: "work" }, { e164: "+5564988887777", bonito: "(64) 98888-7777", tipo: "mobile" }] }];
const P2 = [P3[0], { id: 701, nome: "Maria Aparecida de Souza Albuquerque Cavalcanti", cargo: "Gerente", principal: false, telefones: [{ e164: "+5564977776666", bonito: "(64) 97777-6666", tipo: "mobile" }] }];
const OFICIAL = { fonte: "CNPJá", em: Date.now(), cnpj: "10456438000132", razao: "BARATAO SHOPPING LTDA", fantasia: "Baratão Shopping", matriz: true, situacao: "Ativa", ativa: true, situacaoDesde: "", abertura: "", mei: false, meiDesde: "", meiFonte: "Receita (base gratuita)", ramo: "", ramoTexto: "", endereco: { cidade: "Rio Verde", uf: "GO" },
  socios: [{ nome: "Leomar de Morais Filho", papel: "Sócio-Administrador", adm: true, outras: 2 }], lojas: [{ cnpj: "55555810000104", nome: "Service Morais Filho", razao: "SERVICE MORAIS FILHO LTDA", cidade: "Itaberaí", uf: "GO", situacao: "Ativa", ativa: true, ramo: "serviços", mesmoRamo: false, vinculo: "socio", socio: "Leomar de Morais Filho" }, { cnpj: "02100147000189", nome: "Drogaria Santa Luzia do Sudoeste Goiano", razao: "X", cidade: "Santa Helena de Goiás", uf: "GO", situacao: "Baixada", ativa: false, ramo: "farmácia", mesmoRamo: true, vinculo: "socio", socio: "Leomar de Morais Filho" }], lojasTotal: 2, avisos: [], atualizado: "02/12/2026" };
const PRONTO = { ok: true, estado: "pronto", completo: true, em: Date.now(), etapasFeitas: ["conferindo", "cnpja", "receita", "maps", "cnpjadono", "socios"], contatos: [
  { fone: "62998446670", tipo: "celular", de: "Outras empresas do sócio (pouco confiável)", fontes: ["Outras empresas do sócio"], confianca: "baixa", notas: ["cadastro da Service Morais Filho"], dono: true },
  { fone: "6436229999", tipo: "whatsapp", de: "loja", fontes: ["Google Maps", "fachada (foto)"], confianca: "alta" },
  { fone: "6233751234", tipo: "fixo", de: "Receita Federal (pode ser do contador)", fontes: ["Receita"], confianca: "baixa", contadorProvavel: true }],
  melhor: { fone: "6436229999", porque: "WhatsApp da loja confirmado no Google Maps e na foto da fachada." },
  porque: { "62998446670": "Pode ser o celular do dono: está no cadastro da Service Morais Filho, outra empresa do sócio Leomar de Morais Filho. Confirme antes.", "6436229999": "WhatsApp da loja confirmado no Google Maps e na foto da fachada.", "6233751234": "Telefone do cadastro na Receita; é provável que seja do contador." },
  oficial: OFICIAL, socios: ["Leomar de Morais Filho"], jaTinhamos: ["64999466825", "6436221100"], descartados: [{ fone: "2126354903", motivo: "telefone de outro estado (provável contador)" }], procurouEm: ["Receita (CNPJá)", "Receita", "Google Maps", "Outras empresas do sócio"], falhas: [] };
const J = (o, st = 200) => ({ status: st, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, contentType: "application/json", body: JSON.stringify(o) });
const mn = { get: null, lead: leadDe(P3) };
async function servidor(ctx) {
  await ctx.route("https://projetojlbv.com.br/**", (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html.replace('src="/logo-lifeb.png"', 'src="data:,"') }));
  await ctx.route("https://gs-agendor-worker.robert131196.workers.dev/**", async (r) => {
    const rq = r.request(); const u = new URL(rq.url()); const p = u.pathname.replace(/^\/sdr-hoje/, ""); const m = rq.method();
    if (m === "OPTIONS") return r.fulfill(J({}, 204));
    if (p === "/status") return r.fulfill(J({ ok: true, modo: "on", agora: Date.now() }));
    if (p === "/dados") return r.fulfill(J({ ...dados }));
    if (/^\/lead\/\d+$/.test(p) && m === "GET") return r.fulfill(J({ ok: true, lead: mn.lead, opcoes: {}, motivosPerda: [], responsaveis: [] }));
    if (p === "/minerar" && m === "GET" && u.searchParams.get("dealId") === "0") return r.fulfill(J({ modo: "live", ok: true, estado: "nenhum" }));
    if (p === "/minerar" && m === "GET") { const g = mn.get; if (g === "ERRO") return r.fulfill({ status: 500, contentType: "text/html", body: "<html>erro</html>" }); return r.fulfill(J({ modo: "live", ...(g || { ok: true, estado: "nenhum" }) })); }
    if (p === "/minerar" && m === "POST") return r.fulfill(J({ modo: "live", ok: true, estado: "fila", em: Date.now() }));
    if (p === "/aguardando") return r.fulfill(J({ ok: true, total: 0, itens: [], responsaveis: [] }));
    if (p === "/erro") return r.fulfill(J({ ok: true }));
    return r.fulfill(J({ ok: false, erro: "rota_desconhecida", p }, 404));
  });
}
const browser = await chromium.launch({ executablePath: CHROME });
async function abrir({ w = 1366, h = 900, get = null, lead = leadDe(P3), slug = "felipe" } = {}) {
  mn.get = get; mn.lead = lead;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await servidor(ctx);
  await ctx.addInitScript((k) => { try { localStorage.setItem(k, "token-do-felipe-0123456789"); } catch (e) {} }, slug === "felipe" ? "sh_tok" : "sh_" + slug + "_tok");
  await ctx.addInitScript(() => { window.__minCad = 150; window.__minIndMs = 300; });
  const pg = await ctx.newPage(); const erros = []; pg.on("pageerror", (e) => erros.push(String((e && e.message) || e))); pg.on("dialog", (d) => { erros.push("dialog:" + d.message()); d.accept(); });
  await pg.goto("https://projetojlbv.com.br/hoje/" + slug + "/"); await pg.waitForSelector("#blocos .col", { timeout: 8000 });
  await pg.evaluate(() => { __shTeste.abrirLead(1001, null, null); }); await pg.waitForSelector("#painelLead .secao-tarefas", { timeout: 8000 });
  await pg.waitForFunction(() => __shTeste.MIN.live || __shTeste.MIN.off, null, { timeout: 4000 }).catch(() => {}); await pg.waitForTimeout(500);
  return { ctx, pg, erros };
}
// Geometria: nada cortado (conteúdo maior que a caixa), nada fora do painel, nenhum botão/selo/número em cima de outro.
const geometria = (pg) => pg.evaluate(() => {
  const painel = document.querySelector("#painelLead"); const pr = painel.getBoundingClientRect(); const ruins = [];
  const secoes = [...painel.querySelectorAll(".secao")].filter((s) => /Pessoas e telefones|Contatos achados/.test((s.querySelector("h3") || {}).textContent || ""));
  for (const s of secoes) {
    const els = [...s.querySelectorAll("button, a, .fone-selo, .minchip, .mintipo, .minsel, .minfone, .minfone2, strong, h3, .sub, p, .minporque, .minof-r, .minof-v")].filter((e) => e.offsetParent !== null && e.getClientRects().length);
    for (const e of els) { const r = e.getBoundingClientRect(); const nome = (e.className || e.tagName) + ":" + (e.textContent || "").slice(0, 24);
      if (r.width < 1 || r.height < 1) continue;
      if (r.left < pr.left - 1 || r.right > pr.right + 1) ruins.push("fora do painel: " + nome);
      if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== "visible" && e.clientWidth > 0) ruins.push("cortado: " + nome);
      const sr = s.getBoundingClientRect(); if (r.right > sr.right + 1 || r.left < sr.left - 1) ruins.push("fora da seção: " + nome);
    }
    const folhas = els.filter((e) => /^(BUTTON|A)$/.test(e.tagName) || /fone-selo|minchip|mintipo|minsel|minfone/.test(String(e.className)));
    for (let i = 0; i < folhas.length; i++) for (let j = i + 1; j < folhas.length; j++) { const a = folhas[i], b = folhas[j]; if (a.contains(b) || b.contains(a)) continue; const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); const ix = Math.min(x.right, y.right) - Math.max(x.left, y.left), iy = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (ix > 2 && iy > 2) ruins.push("sobreposto: " + (a.textContent || "").slice(0, 18) + " x " + (b.textContent || "").slice(0, 18)); }
  }
  if (document.documentElement.scrollWidth > window.innerWidth + 1) ruins.push("página com rolagem horizontal");
  return ruins;
});
const print = async (pg, nome) => { const s4 = pg.locator("#painelLead .secao", { hasText: "Pessoas e telefones" }).first(); await s4.scrollIntoViewIfNeeded().catch(() => {}); await pg.locator("#painelLead").screenshot({ path: path.join(PRINTS, nome + ".png") }).catch(() => {}); const mb = pg.locator("#minBloco"); if (await mb.count()) { await mb.scrollIntoViewIfNeeded(); await pg.locator("#painelLead").screenshot({ path: path.join(PRINTS, nome + "-minerar.png") }); } };
const LARGURAS = process.env.ALTO === "1" ? [[1366, 2300]] : [[1366, 768], [1536, 864], [1920, 1080]];
const ESTADOS = {
  vazio: null,
  carregando: { ok: true, estado: "rodando", em: Date.now(), pedidoEm: Date.now(), etapa: "maps", etapasFeitas: ["conferindo", "cnpja", "receita"], contatos: [], oficial: OFICIAL, jaTinhamos: [], procurouEm: [], falhas: [] },
  pronto: PRONTO,
  nada: { ok: true, estado: "nada_novo", completo: true, em: Date.now(), contatos: [], oficial: OFICIAL, jaTinhamos: ["64999466825"], descartados: [], procurouEm: ["Receita (CNPJá)", "Google Maps"], falhas: [] },
  erro: { ok: true, estado: "erro", em: Date.now(), mensagem: "Não consegui terminar a mineração.", contatos: [], jaTinhamos: [], descartados: [], procurouEm: [], falhas: [{ fonte: "Google Maps", erro: "x" }] },
  baixadaMei: { ...PRONTO, contatos: [PRONTO.contatos[0]], melhor: { fone: "62998446670", porque: PRONTO.porque["62998446670"] }, oficial: { ...OFICIAL, situacao: "Baixada", ativa: false, situacaoDesde: "10/03/2026", mei: true, meiDesde: "25/05/2022", lojas: [], socios: [] } },
  cnpjInvalido: { ok: true, estado: "nada_novo", completo: true, em: Date.now(), contatos: [], oficial: { fonte: "CNPJá", cnpj: "1", cnpjInvalido: true, avisos: ["O CNPJ do cadastro não é válido (os dígitos não conferem). Corrija o CNPJ da empresa no sistema e peça de novo."] }, jaTinhamos: [], descartados: [], procurouEm: [], falhas: [] },
};
for (const [w, h] of LARGURAS) {
  for (const [nomeE, get] of Object.entries(ESTADOS)) {
    const { ctx, pg, erros } = await abrir({ w, h, get, lead: nomeE === "pronto" ? leadDe(P2) : leadDe(P3) });
    if (SO_PRINT) { if (nomeE === "vazio" || nomeE === "pronto") await print(pg, `${NOME}-${w}-${nomeE}`); await ctx.close(); continue; }
    const g = await geometria(pg); t(`G ${w} ${nomeE}: nada cortado, fora do painel ou sobreposto`, g.length === 0, g.slice(0, 6));
    t(`G ${w} ${nomeE}: sem erro de página`, erros.length === 0, erros);
    await print(pg, `${NOME}-${w}-${nomeE}`);
    const tx = await pg.locator("#painelLead").innerText();
    if (nomeE === "vazio" && w === 1366) {
      t("T1 nenhum telefone escondido: não existe <details> em 'Pessoas e telefones' e os 3 números estão visíveis", await pg.evaluate(() => { const s = [...document.querySelectorAll("#painelLead .secao")].find((x) => /Pessoas e telefones/.test(x.querySelector("h3").textContent)); const vis = (re) => [...s.querySelectorAll("a.wa")].some((a) => re.test(a.textContent) && a.offsetParent !== null && a.getBoundingClientRect().height > 0); return !s.querySelector("details") && vis(/99946-6825/) && vis(/3622-1100/) && vis(/98888-7777/); }));
      t("T2 'Outros números (2)' continua escrito, agora como título visível", /Outros números \(2\)/.test(tx));
      t("T3 o tipo é um selo NA MESMA LINHA do número (WhatsApp, comercial, celular)", await pg.evaluate(() => [...document.querySelectorAll("#painelLead .pessoa-tel")].filter((l) => l.querySelector(".fone-selo")).every((l) => { const a = l.querySelector("a.wa").getBoundingClientRect(), s = l.querySelector(".fone-selo").getBoundingClientRect(); return Math.abs((a.top + a.bottom) / 2 - (s.top + s.bottom) / 2) < 6 && s.left >= a.right; }) && [...document.querySelectorAll("#painelLead .fone-selo")].map((x) => x.textContent).join() === "WhatsApp,comercial,celular"));
      t("T4 não sobra a palavra 'whatsapp' solta", !/^\s*whatsapp\s*$/m.test(tx));
      t("T5 barra única de ações: Trocar contato e Adicionar contato lado a lado, mesma altura; CNPJ e Trocar CNPJ na linha de baixo, alinhados à esquerda com os de cima", await pg.evaluate(() => { const b = document.querySelector('#painelLead [data-fk="barra-contato"]'); if (!b) return false; const q = ["trocar-contato", "adicionar-contato", "trocar-cnpj"].map((k) => b.querySelector('[data-fk="' + k + '"]')); if (q.some((x) => !x)) return false; const r = q.map((x) => x.getBoundingClientRect()); const lc = b.querySelector(".linha-cnpj"); const rot = lc.querySelector("span").getBoundingClientRect(); return Math.abs(r[0].top - r[1].top) < 2 && Math.abs(r[0].height - r[1].height) < 2 && r[1].left > r[0].right && r[2].top > r[0].bottom && Math.abs(lc.getBoundingClientRect().left - r[0].left) < 2 && Math.abs((rot.top + rot.bottom) / 2 - (r[2].top + r[2].bottom) / 2) < 4 && /CNPJ 10\.456\.438\/0001-32/.test(b.textContent); }));
      t("T5b o número principal, o selo, Copiar e Ligar ficam na MESMA linha", await pg.evaluate(() => { const l = document.querySelector('#painelLead [data-fk="tel-principal"]'); const c = [l.querySelector("a.wa"), l.querySelector(".fone-selo"), l.querySelector("button.copiar"), l.querySelector('a[href^="tel:"]')].map((x) => { const r = x.getBoundingClientRect(); return (r.top + r.bottom) / 2; }); return Math.max(...c) - Math.min(...c) < 6; }));
      t("T6 cada número tem Copiar e Ligar", await pg.evaluate(() => [...document.querySelectorAll("#painelLead .pessoa-tel")].every((l) => l.querySelector("button.copiar") && l.querySelector('a[href^="tel:"]'))));
      t("T7 estado vazio da mineração: convite claro e botão Minerar", /Já tentou e não achou contato\?/.test(tx) && (await pg.locator('#minBloco [data-min="pedir"]').count()) === 1);
      await pg.locator('[data-fk="adicionar-contato"]').click(); await pg.waitForTimeout(200); t("T8 '+ Adicionar contato' continua abrindo o formulário", (await pg.locator("#painelLead .form-contato").count()) === 1 && erros.length === 0); t("T8b com o formulário aberto nada se sobrepõe", (await geometria(pg)).length === 0);
    }
    if (nomeE === "pronto") {
      const ordem = await pg.evaluate(() => [...document.querySelectorAll("#minBloco .mincont")].map((x) => x.getAttribute("data-min-fone")));
      t(`R1 ${w} os 3 números novos aparecem, todos com o selo NOVO, confiança e de onde veio`, ordem.length === 3 && await pg.evaluate(() => [...document.querySelectorAll("#minBloco .mincont")].every((x) => x.querySelector(".minchip.novo") && x.querySelector(".minsel") && /achei em:/.test(x.textContent))), ordem);
      t(`R2 ${w} o melhor número é o PRIMEIRO da lista (mesmo que o servidor mande em outra ordem), em destaque, com o porquê`, await pg.evaluate(() => { const m = document.querySelectorAll("#minBloco .mincont.minmelhor"); return m.length === 1 && m[0].getAttribute("data-min-fone") === "6436229999" && document.querySelector("#minBloco .mincont") === m[0] && /Melhor número para tentar agora/i.test(m[0].textContent) && /confirmado no Google Maps/.test(m[0].querySelector(".minporque").textContent); }));
      t(`R3 ${w} botões por número: Copiar e Ligar em todos; link do WhatsApp só no número que é WhatsApp`, await pg.evaluate(() => { const q = (f) => document.querySelector('#minBloco .mincont[data-min-fone="' + f + '"]'); return [...document.querySelectorAll("#minBloco .mincont")].every((x) => x.querySelector('[data-min="copiar"]') && x.querySelector('a[data-min="ligar"][href^="tel:+55"]')) && q("6436229999").querySelector("a.minwa").href === "https://wa.me/556436229999" && !q("62998446670").querySelector("a.minwa") && !q("6233751234").querySelector("a.minwa"); }));
      t(`R4 ${w} selos 'pode ser do dono' e 'provável contador' no número certo`, await pg.evaluate(() => /pode ser do dono/.test(document.querySelector('#minBloco .mincont[data-min-fone="62998446670"]').textContent) && /provável contador/.test(document.querySelector('#minBloco .mincont[data-min-fone="6233751234"]').textContent) && !/provável contador|pode ser do dono/.test(document.querySelector('#minBloco .mincont[data-min-fone="6436229999"] .mintopo').textContent)));
      t(`R5 ${w} os números que o SDR já tinha aparecem marcados 'já estava no cadastro', sem selo NOVO`, await pg.evaluate(() => { const l = [...document.querySelectorAll("#minBloco .minja")]; return l.length === 2 && l.every((x) => /já estava no cadastro/.test(x.textContent) && !x.querySelector(".minchip.novo") && x.offsetParent !== null); }));
      t(`R6 ${w} ficha na Receita: empresa ativa, Não é MEI, cidade, dono com 'mais 2 empresas', as 2 empresas do mesmo dono com a situação`, await pg.evaluate(() => { const o = document.querySelector('#minBloco [data-min="oficial"]'); const x = o ? o.textContent : ""; return /Na Receita Federal/.test(x) && /Empresa ativa/.test(x) && /Não é MEI/.test(x) && /Rio Verde\/GO/.test(x) && /Leomar de Morais Filho \(sócio-administrador\), com mais 2 empresas/.test(x) && /Service Morais Filho/.test(x) && /Drogaria Santa Luzia/.test(x) && /baixada/.test(x) && /mesmo ramo/.test(x) && /De onde veio: cadastro da Receita Federal/.test(x); }));
      t(`R7 ${w} número descartado visível (lista aberta), com o motivo`, await pg.evaluate(() => { const d = document.querySelector("#minBloco details.mindesc"); return !!d && d.open && /2635-4903/.test(d.textContent) && /outro estado/.test(d.textContent) && d.querySelector(".mindescl").getBoundingClientRect().height > 0; }));
      t(`R8 ${w} nada de e-mail nem capital social na mineração`, !/@|e-?mail|capital social/i.test(await pg.locator("#minBloco").innerText()));
      t(`R9 ${w} contato com nome muito comprido não quebra a tela e a lixeira não cobre nada`, /Maria Aparecida de Souza Albuquerque Cavalcanti/.test(tx));
      if (w === 1366) { await pg.locator('#minBloco .mincont[data-min-fone="6436229999"] [data-min="usar"]').click(); await pg.waitForTimeout(150); t("R10 'Usar este número' continua pedindo confirmação", /Gravar \(64\) 3622-9999 como telefone/.test(await pg.locator("#minBloco").innerText()) && (await geometria(pg)).length === 0); }
    }
    if (nomeE === "carregando") { t(`C1 ${w} carregando: barra, etapa 'Ficha na Receita' já feita, e a ficha oficial aparece antes de terminar`, await pg.evaluate(() => { const b = document.querySelector("#minBloco"); const f = [...b.querySelectorAll(".minetapas li.feita")].map((x) => x.textContent); return !!b.querySelector('[role="progressbar"]') && f.includes("Ficha na Receita") && !!b.querySelector('[data-min="oficial"]') && /Minerando/.test(b.textContent); })); }
    if (nomeE === "nada") t(`N1 ${w} nada novo: diz isso, mostra o que já tinha e a ficha na Receita`, /já estava no cadastro/.test(tx) && (await pg.locator('#minBloco [data-min="oficial"]').count()) === 1 && (await pg.locator("#minBloco .mincont").count()) === 0);
    if (nomeE === "erro") t(`E1 ${w} erro: frase clara, fonte que falhou e botão de minerar de novo`, /Não consegui terminar a mineração/.test(tx) && /Não consegui consultar: /.test(tx) && (await pg.locator('#minBloco [data-min="pedir"]').count()) === 1);
    if (nomeE === "baixadaMei") t(`B1 ${w} empresa baixada e MEI hoje: selos e alerta visíveis`, await pg.evaluate(() => { const x = document.querySelector('#minBloco [data-min="oficial"]').textContent; return /Empresa baixada desde 10\/03\/2026/.test(x) && /É MEI hoje \(desde 25\/05\/2022\)/.test(x) && /não está ativa/.test(x); }));
    if (nomeE === "cnpjInvalido") t(`I1 ${w} CNPJ inválido: aviso claro na ficha`, /O CNPJ do cadastro não é válido/.test(tx));
    await ctx.close();
  }
}
if (!SO_PRINT) {
  // etapas do CNPJá só aparecem quando o servidor passou por elas
  { const { ctx, pg } = await abrir({ get: { ok: true, estado: "rodando", em: Date.now(), pedidoEm: Date.now(), etapa: "maps", etapasFeitas: ["conferindo", "receita"], contatos: [], jaTinhamos: [], procurouEm: [], falhas: [] } }); const et = await pg.evaluate(() => [...document.querySelectorAll("#minBloco .minetapas li")].map((x) => x.textContent)); t("S1 sem o CNPJá no servidor: a lista de etapas é a de sempre (10)", et.length === 10 && !et.includes("Ficha na Receita") && !et.includes("Outras empresas do dono"), et); await ctx.close(); }
  // servidor antigo (sem oficial, sem porque, sem melhor): tela continua funcionando
  { const { ctx, pg, erros } = await abrir({ get: { ok: true, estado: "pronto", completo: true, em: Date.now(), contatos: [{ fone: "556233481722", tipo: "whatsapp", de: "loja", fontes: ["Google Maps"], confianca: "alta" }], socios: ["Carlos Lima"], jaTinhamos: ["5562999991111"], descartados: [], procurouEm: ["Receita"], falhas: [] } }); const tx = await pg.locator("#minBloco").innerText(); t("S2 resposta do servidor de hoje (sem ficha oficial): mostra o número, o sócio e nenhum erro", /3348-1722/.test(tx) && /Sócio: Carlos Lima/.test(tx) && erros.length === 0 && (await pg.locator('#minBloco [data-min="oficial"]').count()) === 0, tx); await ctx.close(); }
  // ficha oficial torta: nunca derruba a ficha do lead
  for (const torto of [{ oficial: "x" }, { oficial: { socios: "x", lojas: 7, avisos: {}, endereco: 3, situacao: 9 } }, { oficial: { socios: [null, 5, {}], lojas: [null, { nome: 3 }], avisos: [null, 4] } }, { oficial: [], porque: "x", melhor: 5 }, { porque: null, melhor: { fone: null } }]) { const { ctx, pg, erros } = await abrir({ get: { ...PRONTO, ...torto } }); t(`S3 dado torto do servidor (${JSON.stringify(torto).slice(0, 40)}): os números continuam na tela e nada quebra`, (await pg.locator("#minBloco .mincont").count()) === 3 && erros.length === 0 && (await pg.locator("#painelLead .secao-tarefas").count()) === 1, erros); await ctx.close(); }
  { const { ctx, pg, erros } = await abrir({ get: PRONTO, slug: "paulo" }).catch((e) => ({ erros: ["nao_abriu " + e.message] })); if (pg) { t("S4 mesma tela na Hoje do Paulo (cópia da mestra)", (await pg.locator("#minBloco .mincont").count()) === 3 && erros.length === 0, erros); await ctx.close(); } else t("S4 Hoje do Paulo abre", false, erros); }
  // HTML dentro de texto do servidor não vira HTML
  { const { ctx, pg, erros } = await abrir({ get: { ...PRONTO, porque: { "6436229999": "<img src=x onerror=alert(1)>" }, oficial: { ...OFICIAL, socios: [{ nome: "<b>x</b><script>alert(2)</script>", papel: "Sócio" }] } } }); t("S5 texto do servidor nunca vira HTML", (await pg.locator("#minBloco img, #minBloco b, #minBloco script").count()) === 0 && erros.length === 0, erros); await ctx.close(); }
}
await browser.close();
console.log(`\nhoje_minerar_cnpja (página): ${ok} ok, ${falhas} falhas · prints em ${PRINTS}`); process.exit(falhas ? 1 : 0);
