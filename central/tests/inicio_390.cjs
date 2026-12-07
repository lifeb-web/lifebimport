// Central 07/12/2026: layout REAL (Chromium) do Início e da conversa em 390 px (iPhone 13) e 1440 px: sem rolagem lateral, nada cortado.
// Rodar: CENTRAL_URL=http://localhost:8802/central/ node central/tests/inicio_390.cjs <caminho do playwright-core>
const { chromium } = require(process.argv[2] || "/Users/robertmarques/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core");
const B = require("./_base.cjs"); const S = B.suite("inicio_390");
const NOW = Date.now(), H = 3600000, FONE = "5562999990000";
const URL_LONGA = "https://www.exemplo.com.br/campanha/rede-farma/formulario?utm_source=whatsapp&utm_campaign=mega_vision_usa_goiania_regiao_2026&fbclid=IwAR0abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const hist = [{ de: "ana", ts: NOW - 5 * H, texto: "Oi, Carlos! Aqui é a Ana, da Life B. Posso te fazer duas perguntas rápidas para o time comercial te atender melhor?", tipo: "ia", ent: "read" }, { de: "lead", ts: NOW - 4 * H, texto: "Minha rede é a Farmácias Bem Estar Popular de Goiás e Região Metropolitana Ltda, e-mail carlos.alberto.farmacias.bem.estar.popular@exemplo-redefarma.com.br site " + URL_LONGA }, { de: "ana", ts: NOW - 3 * H, texto: "A".repeat(160), tipo: "ia", ent: "delivered" }, { de: "humano", quem: "Felipe Cassiano", ts: NOW - 2 * H, texto: "Olá!\n• Item 1\n• Item 2 com um texto bem comprido que precisa quebrar linha direitinho sem cortar nada na tela do celular" }];
const inicio = (papel) => papel === "sdr" ? { ok: true, dia: "07/12/2026", meus: { leadsHoje: 3 } } : { ok: true, dia: "07/12/2026", leads: { total: 5, reativacoes: 2, porRepresentante: [{ nome: "Washington da Silva Albuquerque Cavalcanti", n: 3 }, { nome: "Felipe Cassiano", n: 2 }] }, vendas: { indisponivel: true, motivo: "As vendas do dia ficam no Dash Geral." } };
(async () => {
  const exe = process.env.HOME + "/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell";
  const b = await chromium.launch({ executablePath: require("fs").existsSync(exe) ? exe : undefined });
  for (const [papel, slug] of [["robert", null], ["sdr", "felipe"], ["sdr", "paulo"], ["sdr", null]]) for (const [nome, vp, mob] of [["1440", { width: 1440, height: 900 }, false], ["390", { width: 390, height: 844 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob });
    const mock = B.criarMock({ papel, over: async (u) => { if (u === "/acesso/entrar") return { json: { ok: true, token: "t", usuario: "u@x", nome: papel, papel, slug, trocarSenha: false, expiraEm: Date.now() + 36e5 } }; if (u === "/eu") return { json: { ok: true, usuario: "u@x", nome: papel, papel, slug, trocarSenha: false } }; if (u === "/inicio") return { json: inicio(papel) }; if (u === "/agentes/conversa") return { json: { ok: true, humano: false, pausado: false, estagio: "perguntou_cnpj", pendentes: 0, hist, nome: "Carlos", notas: [], log: [], dados: {} } }; return null; } });
    const p = await B.novaPagina(ctx, mock); await B.entrar(p, ""); await p.waitForTimeout(1200);
    const id = `${papel}/${slug || "sem"}/${nome}`;
    const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, fora: [...document.querySelectorAll("#conteudo *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => (e.className || e.tagName)).slice(0, 5) }));
    const vis = await p.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === "Atualizar" && b.offsetParent !== null).length); if (papel !== "sdr" || slug) S.ok(vis === 1, `${id}: um só "Atualizar" visível (${vis})`);
    if (papel === "sdr") S.ok(await p.evaluate(() => !document.querySelector(".strip") || getComputedStyle(document.querySelector(".strip")).display === "none"), `${id}: SDR sem faixa técnica do worker`);
    S.ok(m.sw <= m.iw, `${id}: início sem rolagem lateral (scrollWidth ${m.sw} <= ${m.iw})`); S.ok(m.fora.length === 0, `${id}: nada do início fora da tela | ${m.fora}`);
    if (papel === "sdr" && slug) { const h = await p.$eval("#mesaHoje", (e) => e.href); S.ok(h === `https://projetojlbv.com.br/hoje/${slug}/`, `${id}: card da Hoje dele`); }
    if (papel === "sdr" && !slug) S.ok(/Defina o SDR deste usuário/.test(await p.$eval("#mesaBox", (e) => e.textContent)), `${id}: pede definição`);
    if (papel === "robert") { const t = await p.$$eval("#mesaBox a.mAt", (l) => l.map((e) => e.getAttribute("data-atalho"))); S.ok(["hoje-felipe", "hoje-paulo", "dash", "cs", "eco"].every((x) => t.includes(x)), `${id}: 5 atalhos | ${t}`); const alvo = await p.$eval("#mesaBox a.mAt", (e) => Math.round(e.getBoundingClientRect().height)); S.ok(alvo >= 44, `${id}: alvo de toque >= 44 px (${alvo})`); }
    if (papel === "robert" || slug === "felipe") { await p.goto(B.BASE + "#atendimento-" + B.FONE); await p.waitForTimeout(1500);
      const c = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, bal: document.querySelectorAll(".ax .bb").length, fora: [...document.querySelectorAll(".ax .bb, .ax .bb *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length, cort: [...document.querySelectorAll(".ax .bb")].filter((e) => e.scrollWidth > e.clientWidth + 1).length }));
      S.ok(c.sw <= c.iw, `${id}: conversa sem rolagem lateral (${c.sw} <= ${c.iw})`); S.ok(c.bal >= 4, `${id}: balões desenhados (${c.bal})`); S.ok(c.fora === 0 && c.cort === 0, `${id}: balões inteiros na tela, texto não cortado (fora ${c.fora}, cortados ${c.cort})`); }
    S.ok(!(p._erros || []).length, `${id}: sem erro de script | ${(p._erros || []).slice(0, 2)}`);
    await ctx.close();
  }
  await b.close(); S.fim();
})();
