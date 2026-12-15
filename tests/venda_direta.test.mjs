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
test("SDR: venda direta do Paulo conta como 1 qualificado e traz valor; 07/12 (Robert #5065): o Paulo É SDR da aba (CFG.sdrs), então TODOS os negócios dele entram (qualificados sem valor, em cadência)", () => {
  const rows = [
    { id: 10, funnel_id: "916712", owner_id: 976405, status: "won", end_time: "2026-12-04T15:00:00Z", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: "Q", stage_id: 1, value: 0 },
    { id: 11, funnel_id: "916712", owner_id: 1007805, status: "won", end_time: "2026-12-05T15:00:00Z", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: "Q", stage_id: 2, value: 2300 },
    { id: 12, funnel_id: "916712", owner_id: 1007805, status: "won", end_time: "2026-12-05T15:00:00Z", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: "Q", stage_id: 2, value: 0 },
    { id: 13, funnel_id: "916712", owner_id: 1007805, status: "ongoing", created_at: "2026-11-20T15:00:00Z", origin: "outbound", stage_name: "D1", stage_id: 3, value: 0 }
  ];
  const linhas = SDR2._core.prep(rows, {}); assert.deepEqual(linhas.map(l => l.id).sort(), [10, 11, 12, 13]);
  assert.deepEqual(linhas.filter(l => l.sdr === "1007805").map(l => l.id).sort(), [11, 12, 13], "os 3 negócios do Paulo entram na aba (antes só a venda direta)");
  const a = SDR2._core.agrega(linhas, "2026-12-01", "2026-12-31");
  assert.equal(a.q, 3, "qualificados: Felipe 10 + Paulo 11 (venda direta) + Paulo 12"); assert.equal(a.vdN, 1); assert.equal(a.vdValor, 2300); assert.equal(a.diasN, 2, "tempo até qualificar: 10 e 12; a venda direta fica fora");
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

// 07/12/2026 (Robert #5065 "colocar o Paulo no ranking"): o Paulo entra no ranking de vendedores com as vendas diretas dele (como reposição, discriminada).
// Função pura extraída da página e do telão (blocos idênticos).
function carregaRanking(src) {
  const m = src.match(/\/\/ >>> RANKING_VENDA_DIRETA[\s\S]*?\/\/ <<< RANKING_VENDA_DIRETA/);
  assert.ok(m, "bloco RANKING_VENDA_DIRETA presente");
  return new Function(m[0] + "\n; return rankingComVendaDireta_;")();
}
const telaoHtml = readFileSync(new URL("../dash/geral/telao/index.html", import.meta.url), "utf8");
const rkPag = carregaRanking(htmlM), rkTel = carregaRanking(telaoHtml);
test("bloco do ranking com venda direta é idêntico na página e no telão", () => {
  const a = htmlM.match(/\/\/ >>> RANKING_VENDA_DIRETA[\s\S]*?\/\/ <<< RANKING_VENDA_DIRETA/)[0], b = telaoHtml.match(/\/\/ >>> RANKING_VENDA_DIRETA[\s\S]*?\/\/ <<< RANKING_VENDA_DIRETA/)[0];
  assert.equal(a, b);
});
const lista0 = [
  { id: 977506, name: "Washington", novaValor: 5000, novaCont: 2, reposValor: 1000, reposCont: 1, totalValor: 6000, totalCont: 3, ativos: 4 },
  { id: 976405, name: "Felipe", novaValor: 800, novaCont: 1, reposValor: 0, reposCont: 0, totalValor: 800, totalCont: 1, ativos: 0 }
];
for (const [nome, rk] of [["página", rkPag], ["telão", rkTel]]) {
  test(nome + ": sem venda direta no período, a lista volta igual (nada muda para os outros)", () => {
    assert.deepEqual(rk(lista0, null), lista0); assert.deepEqual(rk(lista0, { cont: 0, valor: 0 }), lista0); assert.deepEqual(rk(lista0, { cont: NaN, valor: 10 }), lista0);
  });
  test(nome + ": com venda direta, o Paulo aparece como vendedor, com a venda direta como reposição e discriminada", () => {
    const r = rk(lista0, { cont: 2, valor: 3100 });
    assert.equal(r.length, 3);
    const p = r.find(x => String(x.id) === "1007805");
    assert.ok(p && p.vd === true, "linha do Paulo com marca vd");
    assert.equal(p.name, "Paulo (SDR · venda direta)");
    assert.equal(p.novaValor, 0); assert.equal(p.novaCont, 0);
    assert.equal(p.reposValor, 3100); assert.equal(p.reposCont, 2);
    assert.equal(p.totalValor, 3100); assert.equal(p.totalCont, 2);
    assert.equal(p.vdValor, 3100); assert.equal(p.vdCont, 2);
    assert.deepEqual(p.dealsByStage, {}); assert.equal(p.conversao, null); assert.equal(p.ativos, 0);
    assert.deepEqual(r.filter(x => String(x.id) !== "1007805"), lista0, "os outros vendedores ficam intactos");
    assert.deepEqual(lista0.map(x => x.totalValor), [6000, 800], "a lista original não é mutada");
  });
  test(nome + ": se o Paulo já estiver na lista (vendeu no Arena), a venda direta soma na reposição dele", () => {
    const comPaulo = lista0.concat([{ id: "1007805", name: "Paulo Ricardo", novaValor: 2000, novaCont: 1, reposValor: 0, reposCont: 0, totalValor: 2000, totalCont: 1, ativos: 1 }]);
    const r = rk(comPaulo, { cont: 1, valor: 500 });
    assert.equal(r.length, 3);
    const p = r.find(x => String(x.id) === "1007805");
    assert.equal(p.name, "Paulo Ricardo"); assert.equal(p.novaValor, 2000); assert.equal(p.reposValor, 500); assert.equal(p.totalValor, 2500); assert.equal(p.totalCont, 2); assert.equal(p.vd, true);
  });
}

// 08/12/2026: o Paulo (1007805) está na lista fixa de vendedores (REPS) do Dash e do telão, igual ao Felipe: sem isso o motor não cria a linha dele
// e a venda dele por Reativação/Pós-venda (achado real: Droga Silva, R$ 3.100, 04/12) soma no total do hero sem aparecer no ranking.
test("REPS do Dash e do telão incluem o Paulo (1007805) e os dois mapas são iguais", () => {
  const pega = src => { const m = src.match(/const REPS = \{([\s\S]*?)\};/); assert.ok(m, "const REPS presente"); return new Function("return {" + m[1] + "};")(); };
  const a = pega(htmlM), b = pega(telaoHtml);
  assert.equal(a["1007805"], "Paulo"); assert.equal(a["976405"], "Felipe"); assert.equal(a["973972"], "Grandes Contas");
  assert.deepEqual(a, b, "Dash e telão com a mesma lista de vendedores");
  assert.equal(Object.keys(a).length, 11, "8 representantes + Felipe + Grandes Contas + Paulo");
});

// 15/12/2026 (Robert #6281): a marca via_cs (negócio de representante passado pelo Paulo) NÃO cria venda direta nem muda a regra das 3 cópias.
// A venda direta continua exigindo dono Paulo + funil SDR + ganho + valor > 0; a nova regra (Sucesso do Cliente via repasse) mora só em cs.js e é testada em tests/cs.test.mjs e tests/hero_cs.test.mjs.
test("15/12: via_cs não é venda direta (página, sdr2): as 3 cópias seguem iguais e ignoram a marca", () => {
  const viaRep = { funnel_id: "909368", status: "won", owner_id: 977506, value: 1007.74, via_cs: 1 };
  assert.equal(ehVD_pag(viaRep), false); assert.equal(ehVD_sdr(viaRep), false);
  assert.equal(ehVD_pag({ ...base, via_cs: 1 }), true, "dono Paulo no funil SDR continua venda direta com ou sem a marca");
  assert.equal(ehVD_pag({ ...base, value: 0, via_cs: 1 }), false);
  const telao = htmlT.match(/\/\/ >>> VENDA_DIRETA_REGRA[\s\S]*?\/\/ <<< VENDA_DIRETA_REGRA/)[0];
  assert.equal(telao, bloco, "bloco VENDA_DIRETA_REGRA idêntico no Dash e no telão");
});
