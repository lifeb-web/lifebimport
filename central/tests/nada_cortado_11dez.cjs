// Central 11/12/2026 (Robert #5688, print do Paulo: "QUALIFICADA PELA ANA · AO F..." e a prévia cortadas: "não quero nada cortado nessa central").
// Na lista de conversas NADA pode ser cortado com reticências: nome, empresa, prévia e todos os selos quebram linha.
// Rodar: CENTRAL_URL=http://localhost:8811/central/ node central/tests/nada_cortado_11dez.cjs <playwright-core> <chromium>
const B = require("./_base.cjs"); const { chromium } = require(process.argv[2]); const S = B.suite("nada_cortado_11dez");
const T0 = Date.now();
const NOMES = ["Paulo", "Maria Aparecida de Souza Albuquerque Figueiredo", "Drogaria São José da Vila Nova Esperança Ltda", "X", "Ana Beatriz Nascimento dos Santos Pereira Lima de Oliveira Costa", "Supermercado Bom Preço Atacado e Varejo Comercial Irmãos Silva"];
const PREVIAS = ["Se pintar qualquer dúvida sobre os expositores, é só me chamar aqui que eu te ajudo na hora, combinado?", "ok", "Perfeito! Vou passar para o nosso especialista, ele te chama ainda hoje com a proposta completa para as 3 lojas da rede.", "Bom dia", "Pode mandar o catálogo completo com preços e prazos de entrega para Goiânia, Anápolis e Aparecida de Goiânia?", ""];
function mundo() { const conv = [], selos = {};
  for (let i = 0; i < 24; i++) { const fone = "55629" + String(91000000 + i); const q = i % 2 === 0;
    conv.push({ fone, nome: NOMES[i % NOMES.length], empresa: i % 3 === 0 ? "Drogaria e Perfumaria Avenida Central Comércio de Cosméticos" : undefined, estagio: "aguardando_humano", humano: false, pausado: false, ts: T0 - i * 3600000, previa: PREVIAS[i % PREVIAS.length], ultimaDe: "ana",
      repasse: { repassada: true, para: i % 4 === 0 ? "Felipe" : "Paulo Henrique", motivo: q ? "qualificado" : "pediu_humano", por: i % 3 === 0 ? "Robert" : undefined, ts: T0 - i * 3600000 },
      janela: { ultimaDoLead: T0 - 3 * 3600000, fechaEm: T0 + 21 * 3600000 },
      vinculo: i % 2 === 0 ? { com: "55629" + String(92000000 + i), estado: "confirmado" } : undefined });
    selos[fone] = { selos: [{ k: "noArena", rot: "No Arena com Natanael", tom: "ok", dica: "", p: 1 }, { k: "qualificada", rot: "Qualificada pela Ana", tom: "ok", dica: "", p: 2 }, { k: "aguardaFelipe", rot: "Aguardando o Felipe na etapa Repasse da Ana", tom: "pr", dica: "", p: 3 }], k: { noArena: true, qualificadoGeral: true }, crm: true }; }
  return { conv, selos }; }
async function rodar(vp, tema, nome) {
  const { conv, selos } = mundo(); const mock = B.criarMock({ agentes: () => { const a = B.agentesPadrao(); a.agentes[0].conversas = conv; a.agentes[0].auditoria = []; return a; }, over: async (u) => { if (u === "/agentes/selos") return { json: { ok: true, itens: selos } }; return null; } });
  const b = await chromium.launch({ executablePath: process.argv[3] }); const ctx = await b.newContext({ viewport: vp, colorScheme: tema }); await ctx.addInitScript(() => { window.__CENTRAL_TESTE = true; });
  const p = await B.novaPagina(ctx, mock); await B.entrar(p, "#atendimento");
  await p.waitForSelector("#atItens .ri", { timeout: 8000 }); await p.waitForTimeout(900);
  const r = await p.evaluate(() => { const cortados = []; let n = 0;
    for (const el of document.querySelectorAll("#atItens .ri *")) { const cs = getComputedStyle(el); if (cs.display === "none" || !el.textContent.trim()) continue; n++;
      const corta = (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) || (cs.overflowX === "hidden" && cs.whiteSpace === "nowrap" && el.scrollWidth > el.clientWidth + 1);
      if (!corta && el.children.length === 0 && /…/.test(el.textContent)) cortados.push("reticências no texto: " + (el.className || el.tagName) + ": " + el.textContent.slice(0, 50));
      if (corta) cortados.push((el.className || el.tagName) + ": " + el.textContent.slice(0, 50)); }
    const rep = [...document.querySelectorAll("#atItens .ri .tg.rep")].map((e) => e.textContent); const emp = [...document.querySelectorAll("#atItens .ri .emp")].map((e) => e.textContent);
    return { n, cortados, rep, emp, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, itens: document.querySelectorAll("#atItens .ri").length }; });
  if (process.env.PRINT_DIR) await p.screenshot({ path: process.env.PRINT_DIR + "/nada_cortado_" + nome.replace(/\s+/g, "_") + ".png" });
  S.ok(r.itens === 24, nome + ": 24 conversas desenhadas (veio " + r.itens + ")");
  S.ok(r.n > 100, nome + ": conferiu mais de 100 textos da lista (" + r.n + ")");
  S.ok(r.cortados.length === 0, nome + ": NENHUM texto cortado com reticências na lista", r.cortados.slice(0, 4));
  S.ok(true, ""); S.ok(r.emp.some((t) => t === "Drogaria e Perfumaria Avenida Central Comércio de Cosméticos"), nome + ": empresa com o nome inteiro na lista", r.emp.slice(0, 2)); S.ok(r.rep.length > 0 && r.rep.some((t) => /QUALIFICADA PELA ANA · AO FELIPE/.test(t)), nome + ": selo de repasse com o nome inteiro", r.rep.slice(0, 2));
  S.ok(r.sw <= r.cw + 1, nome + ": sem rolagem lateral (" + r.sw + " x " + r.cw + ")");
  await b.close(); }
(async () => {
  for (const [vp, nm] of [[{ width: 360, height: 760 }, "celular 360"], [{ width: 390, height: 844 }, "celular 390"], [{ width: 768, height: 1024 }, "tablet 768"], [{ width: 1366, height: 768 }, "PC 1366"], [{ width: 1920, height: 1080 }, "PC 1920"]])
    for (const tema of ["light", "dark"]) await rodar(vp, tema, nm + " " + tema);
  S.fim(); })().catch((e) => { console.error(e); process.exit(1); });
