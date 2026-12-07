// 06/12/2026: venda direta do Paulo no Dash Geral. Roda com: TZ=UTC node --test tests/venda_direta.test.mjs
// Sem rede. Extrai a regra e o computeLtvData do próprio index.html (não há harness de navegador para a página).
import { test } from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const htmlM = readFileSync(new URL("../dash/geral/index.html", import.meta.url), "utf8");
const htmlT = readFileSync(new URL("../dash/geral/telao/index.html", import.meta.url), "utf8");
let html = htmlM;
const SDR2 = require("../dash/geral/sdr2.js");
const bloco = html.match(/\/\/ >>> VENDA_DIRETA_REGRA[\s\S]*?\/\/ <<< VENDA_DIRETA_REGRA/)[0];
const ehVD_pag = new Function(bloco + "\n; return ehVendaDireta;")();
const ehVD_sdr = SDR2._core.ehVendaDireta;
const base = { funnel_id: "916712", status: "won", owner_id: 1007805, value: 1500 };
const casos = [
  [base, true], [{ ...base, funnel_id: 916713 }, true], [{ ...base, value: "820.5", owner_id: "1007805" }, true],
  [{ ...base, value: 0 }, false], [{ ...base, value: null }, false], [{ ...base, value: -3 }, false],
  [{ ...base, owner_id: 976405 }, false], [{ ...base, funnel_id: "890331" }, false], [{ ...base, funnel_id: "907387" }, false],
  [{ ...base, status: "lost" }, false], [{ ...base, status: "ongoing" }, false], [null, false], [{}, false]
];
test("regra igual na página e no sdr2.js, com os mesmos casos do sincronizador", () => {
  casos.forEach(([row, esperado], i) => { assert.equal(ehVD_pag(row), esperado, "página caso " + i); assert.equal(ehVD_sdr(row), esperado, "sdr2 caso " + i); });
});

// computeLtvData: extrai a função e as dependências mínimas
function carregaLtv(html) {
  const ini = html.indexOf("function computeLtvData(");
  const fim = html.indexOf("// ── ORIGEM DAS VENDAS", ini);
  const corpo = html.slice(ini, fim);
  const periodo = (t, f, to) => ({ type: t, from: f, to: to });
  const aggregateClient = (on, won, lost, period) => ({
    kpis: { ativos: on.length, pipelineTotal: 0, ganhoValor: won.reduce((s, d) => s + (parseFloat(d.value) || 0), 0), ganhoCont: won.length, perdidoCont: lost.length },
    funnel: [], reps: [], deals: [],
    recentWon: won.map(d => ({ id: d.id, title: d.title, value: parseFloat(d.value) || 0, closedAt: (d.closed_at || "").substring(0, 10), _origin: d.origin })), recentLost: []
  });
  return new Function("POSVENDA_STAGE_IDS", "LTV_STAGES", "getPeriodDatesClient", "aggregateClient", "ehVendaDireta", corpo + "\n; return computeLtvData;")(
    new Set(["3861835"]), {}, (t, f, to) => periodo(t, f, to), aggregateClient, ehVD_pag);
}
const ltvM = carregaLtv(htmlM), ltvT = carregaLtv(htmlT);
let ltv = ltvM;
const posv = { id: 1, title: "Reposição #2", value: 1000, stage_id: "3861835", status: "won", owner_id: 977506, origin: "outbound", closed_at: "2026-12-03T12:00:00Z", created_at: "2026-11-01T00:00:00Z" };
const vd = { id: 2, title: "Loja Y", value: 2300, stage_id: "999", funnel_id: "916712", status: "won", owner_id: 1007805, owner_name: "Paulo", origin: "outbound", end_time: "2026-12-05T15:00:00Z", closed_at: "2026-12-05T15:00:00Z", data_real_evento: null };
const dia = (rows, op) => ltv(rows, "both", "custom", "2026-12-01", "2026-12-31", "2026-12-06", undefined, op);
for (const [pag, fn] of [["celular/PC", ltvM], ["telão", ltvT]]) {
ltv = fn;
test(pag + ": sem opts.vd (Vendas, rosca, ranking): venda direta NÃO entra", () => {
  const r = dia([posv, vd]); assert.equal(r.kpis.ganhoValor, 1000); assert.equal(r.kpis.ganhoCont, 1); assert.equal(r.vd.cont, 0); assert.equal(r.kpis.ganhoValorTotal, 1000);
});
test(pag + ": com opts.vd (aba LTV): soma ao total, discriminada, com a data do evento", () => {
  const r = dia([posv, vd], { vd: true });
  assert.equal(r.kpis.ganhoValorTotal, 3300); assert.equal(r.kpis.ganhoContTotal, 2); assert.equal(r.kpis.ganhoValor, 1000); assert.equal(r.kpis.ganhoCont, 1); assert.equal(r.kpis.vdCont, 1); assert.equal(r.kpis.vdValor, 2300);
  assert.equal(r.vd.lista[0].closedAt, "2026-12-05"); assert.equal(r.recentWon[0].vd, true); assert.equal(r.recentWon[0].id, 2);
});
test(pag + ": data_real_evento manda sobre end_time", () => {
  const r = dia([{ ...vd, data_real_evento: "2026-12-02" }], { vd: true }); assert.equal(r.vd.lista[0].closedAt, "2026-12-02");
});
test(pag + ": fora do período, valor 0, perdido e filtro de origem: não contam", () => {
  assert.equal(dia([{ ...vd, end_time: "2026-11-20T10:00:00Z", closed_at: "2026-11-20T10:00:00Z" }], { vd: true }).vd.cont, 0);
  assert.equal(dia([{ ...vd, value: 0 }, { ...vd, id: 3, status: "lost" }], { vd: true }).vd.cont, 0);
  assert.equal(ltv([vd], "inbound", "custom", "2026-12-01", "2026-12-31", "2026-12-06", undefined, { vd: true }).vd.cont, 0);
});
test(pag + ": sem nenhuma venda direta: zero, sem quebrar", () => {
  const r = dia([posv], { vd: true }); assert.equal(r.kpis.vdCont, 0); assert.equal(r.kpis.vdValor, 0); assert.deepEqual(r.vd.lista, []); assert.equal(r.kpis.ganhoValorTotal, 1000);
  assert.equal(dia([], { vd: true }).vd.cont, 0);
});
}

// SDR: qualificado do Paulo com o detalhe
test("SDR: venda direta do Paulo conta como 1 qualificado e traz valor; sem o resto da base dele", () => {
  const rows = [
    { id: 10, funnel_id: "916712", owner_id: 976405, status: "won", end_time: "2026-12-04T15:00:00Z", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: "Q", stage_id: 1, value: 0 },
    { id: 11, funnel_id: "916712", owner_id: 1007805, status: "won", end_time: "2026-12-05T15:00:00Z", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: "Q", stage_id: 2, value: 2300 },
    { id: 12, funnel_id: "916712", owner_id: 1007805, status: "won", end_time: "2026-12-05T15:00:00Z", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: "Q", stage_id: 2, value: 0 },
    { id: 13, funnel_id: "916712", owner_id: 1007805, status: "ongoing", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: "D1", stage_id: 3, value: 0 }
  ];
  const linhas = SDR2._core.prep(rows, {}); assert.deepEqual(linhas.map(l => l.id).sort(), [10, 11]);
  const a = SDR2._core.agrega(linhas, "2026-12-01", "2026-12-31");
  assert.equal(a.q, 2); assert.equal(a.vdN, 1); assert.equal(a.vdValor, 2300); assert.equal(a.diasN, 1);
  const b = SDR2._core.agrega(SDR2._core.prep([rows[0]], {}), "2026-12-01", "2026-12-31"); assert.equal(b.vdN, 0); assert.equal(b.vdValor, 0);
});

test("SDR: venda direta fica FORA da conversão (principal e geral) e da conta de etapas; só entra em Qualificados", () => {
  const mk = (id, dono, st, valor, motivo) => ({ id, funnel_id: "916712", owner_id: dono, status: st, end_time: "2026-12-04T15:00:00Z", lost_at: "2026-12-04T15:00:00Z", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: st === "won" ? "Ganho" : "D1", stage_id: 1, value: valor, lost_reason_name: motivo });
  const comum = [mk(1, 976405, "won", 0), mk(2, 976405, "lost", 0, "Fora do perfil ICP"), mk(3, 976405, "lost", 0, "Cadência esgotada")];
  const sem = SDR2._core.agrega(SDR2._core.prep(comum, {}), "2026-12-01", "2026-12-31");
  const com = SDR2._core.agrega(SDR2._core.prep(comum.concat([mk(4, 1007805, "won", 2300)]), {}), "2026-12-01", "2026-12-31");
  assert.equal(com.q, sem.q + 1); assert.equal(com.vdN, 1);
  assert.equal(com.conv, sem.conv); assert.equal(com.convGeral, sem.convGeral); assert.equal(com.pm, sem.pm); assert.equal(com.ps, sem.ps);
  assert.equal(com.qc, sem.q);
  const e1 = SDR2._core.agrega(SDR2._core.prep(comum, {}), "2026-12-01", "2026-12-31");
  assert.equal(e1.conv, 0.5);
});

test("SDR: venda direta fica FORA de Finalizados e Iniciados (cartão, conferência e série)", () => {
  const mk = (id, dono, st, valor) => ({ id, funnel_id: "916713", owner_id: dono, status: st, end_time: "2026-12-04T15:00:00Z", lost_at: "2026-12-04T15:00:00Z", created_at: "2026-12-02T15:00:00Z", origin: "inbound", stage_name: "Q", stage_id: 1, value: valor });
  const per = { from: "2026-12-01", to: "2026-12-31" };
  const sem = SDR2._core.prep([mk(1, 976405, "won", 0), mk(2, 976405, "lost", 0)], {});
  const com = SDR2._core.prep([mk(1, 976405, "won", 0), mk(2, 976405, "lost", 0), mk(3, 1007805, "won", 2300)], {});
  const cSem = SDR2._core.conferir(sem, null, per).fin, cCom = SDR2._core.conferir(com, null, per).fin;
  assert.equal(cCom.cartao, cSem.cartao); assert.equal(cCom.partes, cSem.partes); assert.equal(cCom.direto, cSem.direto);
  assert.equal(SDR2._core.iniDia(com.find(l => l.id === 3), {}), null);
  const f = r => SDR2._core.serieIniFin(r, {}, per.from, per.to, "d").baldes.reduce((s, b) => s + b.f, 0);
  assert.equal(f(com), f(sem));
});
