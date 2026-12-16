// 16/12/2026 (dono: "3 vendas sem origem identificada" no celular; "tem venda contada em dobro ou sem origem rastreada?").
// Causa provada: o chip do cartão "Conferência de origem" contava TODOS os ganhos do Arena de todos os tempos que a tabela de origem fixa ainda não confirmou (2 com origem só "gravada" + 1 ainda sem linha),
// com o texto "sem origem confirmada". Essas vendas TÊM origem e ESTÃO na rosca. Agora: o chip segue o período da rosca, o texto diz "origem a confirmar", e a rosca se confere sozinha (soma = total, nenhuma venda em 2 fatias).
// Também: venda SEM nenhuma origem (null) nunca fica escondida dentro de Outbound (bd.semOrigem + aviso no rodapé), igual no Dash e no telão.
// Roda sobre as funções REAIS extraídas do HTML e do origem_recon.js (vm). Sem navegador.
process.env.TZ = "America/Sao_Paulo";   // navegador do dono = Brasília (end_time só com a data = meia-noite UTC = dia anterior às 21h)
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import vm from "node:vm";
const require = createRequire(import.meta.url);
const CS = require("../dash/geral/cs.js");
const arqs = { dash: "../dash/geral/index.html", telao: "../dash/geral/telao/index.html" };
const HOJE = "2026-12-16";
const html = Object.fromEntries(Object.entries(arqs).map(([k, a]) => [k, readFileSync(new URL(a, import.meta.url), "utf8")]));
function carrega(h) {
  const ini = h.indexOf("const REPS = {"), fim = h.indexOf("// 🔴 FIX 17/11");   // inclui origemFootHTML_
  const efe = h.slice(h.indexOf("function _effectiveClosedAt"), h.indexOf("// ── Fetch incremental (07/09)"));
  return new Function("CS", "window", "document", h.slice(ini, fim) + "\n" + efe + "\n;return {computeDashboardData, computeLtvData, computeOrigemBreakdown, getPeriodDatesClient, origemFootHTML_, _effectiveClosedAt};")(CS, { addEventListener() {} }, { getElementById: () => null, addEventListener() {} });
}
import { fixtura } from "./origem_caso_dono_fixture.mjs";
function comEfetivo(E, rows) { return rows.map((d) => Object.assign({}, d, { closed_at: E._effectiveClosedAt(d) })); }

for (const [qual, h] of Object.entries(html)) {
  const E = carrega(h);
  test(qual + ": caso do dono reproduzido (dezembro: 23 vendas, 5 inbound, fatias somam o total, nenhuma venda em duas fatias)", () => {
    const rows = comEfetivo(E, fixtura()); const per = E.getPeriodDatesClient("month", null, null, HOJE);
    const bd = E.computeOrigemBreakdown(rows, per.from, per.to, HOJE);
    assert.equal(bd.totalCont, 23); const por = Object.fromEntries(bd.canais.map((c) => [c.key, c]));
    assert.equal(por.inbound.cont, 5, "as 2 vendas de 01/12 (end_time só com a data) entram em dezembro no fuso de Brasília"); assert.equal(por.cs.cont, 7); assert.equal(por.reposicao.cont, 8); assert.equal(por.reativacao.cont, 1);
    assert.ok(Math.abs(bd.canais.reduce((s, c) => s + c.valor, 0) - bd.totalValor) < 1e-6);
    const ids = bd.canais.flatMap((c) => c.wins.map((w) => String(w.id))); assert.equal(new Set(ids).size, ids.length, "nenhuma venda em duas fatias"); assert.equal(ids.length, 23);
    assert.equal(bd.semOrigem.cont, 0, "todas as vendas têm origem registrada");
    // rosca = ranking = cartão: Arena + LTV (com Reativação) = total da rosca
    const a = E.computeDashboardData(rows, "both", "month", null, null, HOJE), l = E.computeLtvData(rows, "both", "month", null, null, HOJE, undefined, { vd: true });
    assert.ok(Math.abs(a.kpis.ganhoValor + l.kpis.ganhoValor - bd.totalValor) < 1e-6);
  });
  test(qual + ": venda SEM origem (null) fica contada onde a regra manda, MAS aparece declarada (bd.semOrigem + aviso no rodapé), igual nos dois arquivos; total não muda", () => {
    const rows = comEfetivo(E, fixtura()); const per = E.getPeriodDatesClient("month", null, null, HOJE);
    const sem = rows.map((d) => ({ ...d })); const alvo = sem.find((d) => d.funnel_id === "890331" && d.value === 1050); alvo.origin = null; const alvo2 = sem.find((d) => d.funnel_id === "890331" && d.value === 2147.57); alvo2.origin = "";
    const a = E.computeOrigemBreakdown(rows, per.from, per.to, HOJE), b = E.computeOrigemBreakdown(sem, per.from, per.to, HOJE);
    assert.equal(b.semOrigem.cont, 2); assert.ok(Math.abs(b.semOrigem.valor - (1050 + 2147.57)) < 1e-6);
    assert.equal(b.totalCont, a.totalCont, "a rosca continua fechando com o hero"); assert.ok(Math.abs(b.totalValor - a.totalValor) < 1e-6);
    assert.match(E.origemFootHTML_(b), /2 vendas sem origem registrada .*contadas em Outbound/); assert.doesNotMatch(E.origemFootHTML_(a), /sem origem registrada/);
    const ids = b.canais.flatMap((c) => c.wins.map((w) => String(w.id))); assert.equal(new Set(ids).size, ids.length);
  });
}
for (const [qual, h] of Object.entries(html)) test(qual + ": venda sem origem que passou pelo Paulo vai para Sucesso do Cliente e NÃO entra no aviso 'contada em Outbound'", () => {
  const E = carrega(h); const rows = comEfetivo(E, fixtura()); const per = E.getPeriodDatesClient("month", null, null, HOJE);
  const sem = rows.map((d) => ({ ...d })); sem.find((d) => d.via_cs === 1).origin = null;
  const bd = E.computeOrigemBreakdown(sem, per.from, per.to, HOJE); assert.equal(bd.semOrigem.cont, 0); assert.equal(bd.canais.find((c) => c.key === "cs").cont, 7);
});
for (const [qual, h] of Object.entries(html)) test(qual + ": Reposição/Reativação com origem null NÃO gera 'contada em Outbound' (fatia não depende de origem)", () => {
  const E = carrega(h); const rows = comEfetivo(E, fixtura()); const per = E.getPeriodDatesClient("month", null, null, HOJE);
  const sem = rows.map((d) => ({ ...d })); sem.filter((d) => d.funnel_id === "907387").forEach((d) => { d.origin = null; }); sem.find((d) => d.funnel_id === "909368" && !d.via_cs).origin = "";
  const a = E.computeOrigemBreakdown(rows, per.from, per.to, HOJE), bd = E.computeOrigemBreakdown(sem, per.from, per.to, HOJE);
  assert.equal(bd.semOrigem.cont, 0); assert.doesNotMatch(E.origemFootHTML_(bd), /sem origem registrada|contada/);
  assert.equal(bd.canais.find((c) => c.key === "reposicao").cont, a.canais.find((c) => c.key === "reposicao").cont); assert.ok(Math.abs(bd.totalValor - a.totalValor) < 1e-6);
});
test("Dash e telão: o código de origem/rodapé é IDÊNTICO (mesmas categorias no celular, PC e TV)", () => {
  const f = (h, a, b) => h.slice(h.indexOf(a), h.indexOf(b, h.indexOf(a)));
  for (const [a, b] of [["function computeOrigemBreakdown", "function origemMoneyShort_"], ["function origemFootHTML_", "\n}\n"], ["const ORIGEM_CANAIS_ = [", "const ORIGEM_ESPECIAIS_"]])
    assert.equal(f(html.dash, a, b), f(html.telao, a, b), a);
});

// ── cartão "Conferência de origem" (origem_recon.js) ──
function recon(E) {
  const ctx = { window: {}, document: { readyState: "complete", getElementById: () => null, addEventListener() {}, hidden: false }, setTimeout: () => 0, setInterval: () => 0, console, Date, Math, Object, Array, Number, String, JSON, RegExp, isFinite, _effectiveClosedAt: E._effectiveClosedAt };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(readFileSync(new URL("../dash/geral/origem_recon.js", import.meta.url), "utf8"), ctx); return ctx.OrigemRecon_;
}
test("cartão Conferência: chip 'a confirmar' segue o PERÍODO; total de todos os tempos continua guardado; venda fora do período não infla", () => {
  const E = carrega(html.dash), R = recon(E);
  const ganhos = [
    { id: 1, title: "Antiga (outubro)", value: 22597.42, origin: "outbound", end_time: "2026-10-20T00:00:00.000Z", won_at: "2026-10-20T13:00:00.000Z" },
    { id: 2, title: "Dez A", value: 565.15, origin: "inbound", end_time: "2026-12-15T00:00:00.000Z", won_at: "2026-12-15T19:57:00.000Z" },
    { id: 3, title: "Dez B (sem linha de origem)", value: 2200, origin: "outbound", end_time: "2026-12-15T00:00:00.000Z", won_at: "2026-12-15T20:57:00.000Z" },
    { id: 4, title: "Confirmada", value: 900, origin: "inbound", end_time: "2026-12-10T00:00:00.000Z", won_at: "2026-12-10T12:00:00.000Z" }];
  const fixas = [{ deal_id: 1, origin: "outbound", fonte: "d1_gravada", confirmada: 0, pendente: 0 }, { deal_id: 2, origin: "inbound", fonte: "d1_gravada", confirmada: 0, pendente: 0 }, { deal_id: 4, origin: "inbound", fonte: "origem_deal", confirmada: 1, pendente: 0 }];
  const todos = R.calcular(ganhos, fixas, [], Date.now()), dez = R.calcular(ganhos, fixas, [], Date.now(), { from: "2026-12-01", to: "2026-12-16" });
  assert.equal(todos.semOrigem.length, 3, "sem período = comportamento antigo (os 3 do dono)"); assert.equal(dez.semOrigem.length, 2); assert.equal(JSON.stringify(dez.semOrigem.map((x) => x.id).sort()), "[2,3]"); assert.equal(dez.semOrigemTotal, 3);
  const out = R.calcular(ganhos, fixas, [], Date.now(), { from: "2026-11-01", to: "2026-11-30" }); assert.equal(out.semOrigem.length, 0);
  assert.match(dez.semOrigem.find((x) => x.id === 2).motivo, /ainda sem confirmação no campo do negócio/, "sem 'fonte fraca: d1_gravada' cru");
});
test("conferirRosca: acusa soma diferente e venda em duas fatias; fecha no caso normal", () => {
  const E = carrega(html.dash), R = recon(E);
  const rows = comEfetivo(E, fixtura()); const per = E.getPeriodDatesClient("month", null, null, HOJE); const bd = E.computeOrigemBreakdown(rows, per.from, per.to, HOJE);
  const ok = R.conferirRosca(bd); assert.equal(ok.ok, true); assert.equal(ok.cont, 23); assert.equal(ok.dups.length, 0);
  const ruim = JSON.parse(JSON.stringify(bd)); ruim.canais.find((c) => c.key === "outbound").wins.push(ruim.canais.find((c) => c.key === "inbound").wins[0]);
  const r2 = R.conferirRosca(ruim); assert.equal(r2.ok, false); assert.equal(r2.dups.length, 1);
  const r3 = R.conferirRosca(Object.assign(JSON.parse(JSON.stringify(bd)), { totalValor: bd.totalValor + 50 })); assert.equal(r3.ok, false); assert.equal(r3.fecha, false);
  assert.equal(R.conferirRosca(null), null);
});
