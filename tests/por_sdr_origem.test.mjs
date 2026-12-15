// 15/12/2026 (coordenação, auditor): "Por SDR" (Felipe + Sucesso do Cliente) e a aba Sucesso do Cliente usam EXATAMENTE os ganhos que formam o Total do cartão "Ganho no período",
// sob QUALQUER período x filtro de origem (Outbound/Inbound/Ambos). Antes (08/12) usavam só período, então com Outbound/Inbound o Felipe + Sucesso do Cliente podia diferir do Total.
// Escolha: a aba Sucesso do Cliente SEGUE o filtro de origem nas cartas de VENDAS (vendas diretas, representantes, total); qualificados/perdidos/cadência (funil SDR) não têm origem na página e seguem sem ela.
// Propriedade testada sobre as funções REAIS extraídas do HTML (computeDashboardData/computeLtvData), em Dash e telão, com dados sintéticos variados (inclui < R$ 10, sem origem, via_cs, venda direta).
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CS = require("../dash/geral/cs.js");
const arqs = { dash: "../dash/geral/index.html", telao: "../dash/geral/telao/index.html" };
function carrega(html) {
  const ini = html.indexOf("const REPS = {"); const fim = html.indexOf("// ── ORIGEM DAS VENDAS", html.indexOf("function computeLtvData("));
  return new Function(html.slice(ini, fim) + "\n;return {computeDashboardData, computeLtvData};")();
}
let seed = 20261215; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; const pick = (a) => a[Math.floor(rnd() * a.length)];
const HOJE = "2026-12-15";
function gera(n) {
  const rows = []; let id = 1000;
  const dias = ["2026-12-15", "2026-12-14", "2026-12-12", "2026-12-08", "2026-12-01", "2026-11-20", "2026-11-05", "2026-10-10", "2026-09-01"];
  for (let i = 0; i < n; i++) {
    const tipo = pick(["arena", "posv", "reat", "reat", "sdr", "sdrvd", "arena"]);
    const dono = pick(["977506", "977487", "976405", "1007805", "973972"]);
    const dia = pick(dias);
    const base = { id: id++, title: "Loja " + id, owner_id: tipo.startsWith("sdr") ? pick(["976405", "1007805"]) : dono, owner_name: "X", status: pick(["won", "won", "won", "lost", "ongoing"]), origin: pick(["outbound", "inbound", "outbound"]), frozen: 0,
      value: pick([0, 5, 9.99, 10, 300, 1007.74, 3050.77, 15000]), created_at: "2026-10-01T10:00:00Z", end_time: dia + "T15:00:00Z", closed_at: dia + "T15:00:00Z", data_real_evento: rnd() < 0.2 ? pick(dias) : null, via_cs: rnd() < 0.25 ? 1 : null };
    if (tipo === "arena") Object.assign(base, { funnel_id: "890331", stage_id: pick(["3771722", "3771723", "3771725"]) });
    else if (tipo === "posv") Object.assign(base, { funnel_id: "907387", stage_id: pick(["3861835", "3861836"]) });
    else if (tipo === "reat") Object.assign(base, { funnel_id: "909368", stage_id: "3872291" });
    else Object.assign(base, { funnel_id: pick(["916712", "916713"]), stage_id: "3910408", value: tipo === "sdrvd" ? pick([0, 820, 2300]) : 0 });
    rows.push(base);
  }
  return rows;
}
const PERIODOS = [["today"], ["yesterday"], ["week"], ["month"], ["prev_month"], ["30d"], ["60d"], ["90d"], ["total"], ["custom", "2026-12-01", "2026-12-14"], ["custom", "2026-11-01", "2026-11-30"]];
for (const [qual, arq] of Object.entries(arqs)) {
  const html = readFileSync(new URL(arq, import.meta.url), "utf8");
  const E = carrega(html);
  test(qual + ": o código da página monta Por SDR e a aba com a MESMA base do Total (csItens_), sem cópia da regra de origem", () => {
    assert.match(html, /function csItens_\(intervalo\)/); assert.match(html, /computeDashboardData\(rows, _originMode, eff, f, t, today\)/); assert.match(html, /computeLtvData\(rows, _originMode, eff, f, t, today, undefined, \{ vd: true \}\)/);
    assert.match(html, /CS\.vendasPorSdrItens\(csItens_\(null\), CS\.viaCsIds\(_rowsSdr_\(\)\)\)/); assert.match(html, /getItens: \(pp\) => csItens_\(pp\)/);
  });
  test(qual + ": propriedade - para todo período x origem, Felipe + Sucesso do Cliente = Total do hero e total da aba = Sucesso do Cliente do Por SDR (3 sementes, 400 negócios)", () => {
    let combos = 0, comCs = 0;
    for (let rodada = 0; rodada < 3; rodada++) {
      const rows = gera(400); const via = CS.viaCsIds(rows);
      for (const [tipo, f, t] of PERIODOS) for (const origem of ["both", "outbound", "inbound"]) {
        const a = E.computeDashboardData(rows, origem, tipo, f, t, HOJE), l = E.computeLtvData(rows, origem, tipo, f, t, HOJE, undefined, { vd: true });
        const total = a.kpis.ganhoValor + l.kpis.ganhoValor + l.vd.valor;   // = vendasGanhoValor + repoValor + vdValor do hero
        const itens = (a.recentWon || []).concat(l.recentWon || []);
        const p = CS.vendasPorSdrItens(itens, via);
        assert.ok(Math.abs(p["976405"].valor + p["1007805"].valor - total) < 1e-6, `Felipe + CS != Total em ${tipo}/${origem}: ${p["976405"].valor} + ${p["1007805"].valor} vs ${total}`);
        assert.equal(p["976405"].n + p["1007805"].n, a.kpis.ganhoCont + l.kpis.ganhoCont + l.vd.cont);
        const r = CS.calc(rows, a.period, itens, via);
        assert.ok(Math.abs(r.total.valor - p["1007805"].valor) < 1e-6, `aba != Por SDR CS em ${tipo}/${origem}: ${r.total.valor} (${r.total.n}) vs ${p['1007805'].valor} (${p['1007805'].n}); vd ${r.vd.n} via ${r.viaRep.n}`); assert.equal(r.total.n, p["1007805"].n);
        const ids = r.vd.lista.map((x) => x.id).concat(r.viaRep.lista.map((x) => x.id)); assert.equal(new Set(ids).size, ids.length, "nenhum negócio nas duas contas");
        combos++; if (p["1007805"].n) comCs++;
      }
    }
    assert.equal(combos, 3 * PERIODOS.length * 3); assert.ok(comCs > 20, "a amostra exercita o Sucesso do Cliente (" + comCs + ")");
  });
  test(qual + ": origem muda o Por SDR (Outbound + Inbound = Ambos) e ambos continuam fechando com o Total", () => {
    const rows = gera(400), via = CS.viaCsIds(rows);
    const soma = (o) => { const a = E.computeDashboardData(rows, o, "total", null, null, HOJE), l = E.computeLtvData(rows, o, "total", null, null, HOJE, undefined, { vd: true }); return CS.vendasPorSdrItens((a.recentWon || []).concat(l.recentWon || []), via); };
    const o = soma("outbound"), i = soma("inbound"), b = soma("both");
    for (const k of ["976405", "1007805"]) assert.ok(Math.abs(o[k].valor + i[k].valor - b[k].valor) < 1e-6, k);
    assert.ok(o["976405"].valor !== b["976405"].valor, "o filtro de origem realmente altera a conta");
  });
}
