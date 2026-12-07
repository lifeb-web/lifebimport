// 07/12/2026: aba Sucesso do Cliente + filtro de vendas por SDR (dash/geral/cs.js). Roda com: TZ=UTC node --test tests/cs.test.mjs
// Sem rede. Dados sintéticos no formato REAL do D1 (dash_geral_deals): funnel_id string, status won/lost/ongoing, value número ou string.
import { test } from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CS = require("../dash/geral/cs.js");
const SDR2 = require("../dash/geral/sdr2.js");
const htmlM = readFileSync(new URL("../dash/geral/index.html", import.meta.url), "utf8");
const htmlT = readFileSync(new URL("../dash/geral/telao/index.html", import.meta.url), "utf8");
const P = "1007805", F = "976405";
let n = 1;
const d = (o) => ({ id: n++, title: "x", value: 0, funnel_id: "890331", owner_id: "977506", owner_name: "Washington", status: "won", stage_id: "1", stage_name: "Negociação",
  created_at: "2026-11-01T12:00:00Z", end_time: null, closed_at: null, data_real_evento: null, lost_reason_name: null, frozen: 0, origin: "outbound", ...o });
// SDR: Paulo qualificou "Loja A" em 04/12; Felipe qualificou "Loja B" em 20/10
const sdrA = d({ title: "Loja A (SDR)", funnel_id: "916712", owner_id: P, owner_name: "Paulo Ricardo", end_time: "2026-12-04T19:41:18Z", created_at: "2026-11-13T14:20:00Z" });
const sdrB = d({ title: "Loja B (SDR)", funnel_id: "916712", owner_id: F, owner_name: "Felipe", end_time: "2026-10-20T00:00:00Z", created_at: "2026-10-01T10:00:00Z" });
const vendaA = d({ title: "Loja A — Reativação 75+", funnel_id: "909368", value: 3100, created_at: "2026-12-04T19:50:00Z", end_time: "2026-12-05T15:00:00Z", owner_name: "Natanael", owner_id: "977487" });
const vendaB = d({ title: "Loja B", value: 5000, created_at: "2026-10-21T10:00:00Z", end_time: "2026-10-30T00:00:00Z" });
const vendaC = d({ title: "Loja C", value: 700, created_at: "2026-11-02T10:00:00Z", end_time: "2026-11-10T00:00:00Z" }); // sem SDR
const vendaAntiga = d({ title: "Loja A", value: 900, created_at: "2026-06-02T10:00:00Z", end_time: "2026-06-17T00:00:00Z" }); // criada ANTES da qualificação: não liga
const vendaFelipeDono = d({ title: "Loja D", value: 400, owner_id: F, owner_name: "Felipe", end_time: "2026-11-11T00:00:00Z" });
const vd = d({ title: "Loja E", funnel_id: "916712", owner_id: P, owner_name: "Paulo Ricardo", value: 1500, end_time: "2026-12-06T15:00:00Z" });
const perdido = d({ title: "Loja F", funnel_id: "916712", owner_id: P, status: "lost", lost_reason_name: "Já está sendo atendido(a)", end_time: "2026-12-05T10:00:00Z" });
const cad1 = d({ title: "Loja G", funnel_id: "916712", owner_id: P, status: "ongoing", stage_name: "D3 · Follow-up" });
const cad2 = d({ title: "Loja H", funnel_id: "916712", owner_id: P, status: "ongoing", stage_name: "D1 · Abertura" });
const cadCong = d({ title: "Loja I", funnel_id: "916712", owner_id: P, status: "ongoing", stage_name: "D1 · Abertura", frozen: 1 });
const todas = [sdrA, sdrB, vendaA, vendaB, vendaC, vendaAntiga, vendaFelipeDono, vd, perdido, cad1, cad2, cadCong];
const per = { from: "2026-12-01", to: "2026-12-31" };

test("regra de venda direta igual no cs.js e no sdr2.js (mesmos casos do sincronizador)", () => {
  const base = { funnel_id: "916712", status: "won", owner_id: 1007805, value: 1500 };
  [[base, true], [{ ...base, value: 0 }, false], [{ ...base, owner_id: 976405 }, false], [{ ...base, funnel_id: "890331" }, false], [{ ...base, status: "lost" }, false], [null, false]]
    .forEach(([r, e], i) => { assert.equal(CS.ehVendaDireta(r), e, "cs " + i); assert.equal(SDR2._core.ehVendaDireta(r), e, "sdr2 " + i); });
});
test("norm: sem acento, sem (SDR), sem sufixo Reposição/Reativação", () => {
  assert.equal(CS.norm("DROGA SILVA — Reativação 75+"), "droga silva");
  assert.equal(CS.norm("Droga Silva (SDR)"), "droga silva");
  assert.equal(CS.norm("Farmácia  São-João – Reposição #2"), "farmacia sao joao");
});
test("ligação por nome: respeita a data (venda criada antes da qualificação não liga) e a tolerância de 1 dia", () => {
  const idx = CS.indice(todas);
  assert.equal(CS.sdrDe(vendaA, idx), P);
  assert.equal(CS.sdrDe(vendaB, idx), F);
  assert.equal(CS.sdrDe(vendaAntiga, idx), null, "criada em junho, qualificada em dezembro");
  assert.equal(CS.sdrDe(vendaC, idx), null);
  assert.equal(CS.sdrDe(vendaFelipeDono, idx), F, "sem ligação, dono SDR vale o dono");
  assert.equal(CS.sdrDe(vd, idx), P, "venda direta é do Paulo");
  const noDia = d({ title: "Loja A", created_at: "2026-12-03T10:00:00Z" }); assert.equal(CS.sdrDe(noDia, idx), P, "1 dia antes ainda liga");
  const doisDias = d({ title: "Loja A", created_at: "2026-12-02T10:00:00Z" }); assert.equal(CS.sdrDe(doisDias, idx), null);
});
test("ligação: janela de 90 dias após a qualificação; datas em dd/mm/aaaa; dono SDR rotulado", () => {
  const idx = CS.indice(todas);
  assert.equal(CS.sdrDe(d({ title: "Loja A", created_at: "2027-03-01T10:00:00Z" }), idx), P, "dentro dos 90 dias");
  assert.equal(CS.sdrDe(d({ title: "Loja A", created_at: "2027-03-05T10:00:00Z" }), idx), null, "criada mais de 90 dias depois");
  assert.equal(CS.sdrDe(d({ title: "Loja A", created_at: "2027-03-05T10:00:00Z", owner_id: F }), idx), F, "sem ligação vale o dono SDR");
  assert.equal(CS.sdrDe(d({ title: "Loja A", created_at: "2026-12-30T10:00:00Z" }), idx), P);
  const v = d({ title: "Loja A", funnel_id: "909368", owner_id: P, owner_name: "Paulo Ricardo", value: 3100, created_at: "2026-12-04T19:50:00Z", end_time: "2026-12-05T15:00:00Z" });
  const r = CS.calc([sdrA, v], per); assert.equal(r.via.porRep[0].rep, "Paulo Ricardo (SDR, dono do negócio)");
  const h = CS.html(r, null, { rotulo: "x" }); assert.match(h, /fora do funil dele; conta como reposição/); assert.match(h, /05\/12\/2026/);
  assert.deepEqual(CS.cobertura(todas, per), { ligados: 1, total: 1 });
});
test("ligação usa o qualificado mais recente antes da criação quando há dois SDRs com o mesmo nome", () => {
  const a = d({ title: "Loja Z", funnel_id: "916712", owner_id: F, end_time: "2026-09-01T00:00:00Z" });
  const b = d({ title: "Loja Z", funnel_id: "916712", owner_id: P, end_time: "2026-11-01T00:00:00Z" });
  const v = d({ title: "Loja Z", created_at: "2026-11-05T10:00:00Z" });
  assert.equal(CS.sdrDe(v, CS.indice([a, b, v])), P);
  const v2 = d({ title: "Loja Z", created_at: "2026-09-10T10:00:00Z" });
  assert.equal(CS.sdrDe(v2, CS.indice([a, b, v2])), F);
});
test("filtro por SDR: 'todos' devolve o MESMO array; Felipe + Paulo + Sem SDR = Todos (contagem e R$)", () => {
  assert.equal(CS.filtraSdr(todas, "todos"), todas);
  const venda = (x) => ["890331", "907387", "909368"].includes(x.funnel_id) && x.status === "won";
  const soma = (rows) => rows.filter(venda).reduce((s, x) => s + x.value, 0);
  const f = CS.filtraSdr(todas, F), p = CS.filtraSdr(todas, P), o = CS.filtraSdr(todas, "outros");
  assert.equal(soma(f) + soma(p) + soma(o), soma(todas));
  assert.equal(f.filter(venda).length + p.filter(venda).length + o.filter(venda).length, todas.filter(venda).length);
  assert.deepEqual(CS.contaPorSdr(todas, venda), { [F]: 2, [P]: 1, outros: 2 });
  assert.equal(soma(p), 3100, "Paulo: só a Loja A via Reativação");
  assert.ok(p.includes(vd) && !f.includes(vd) && !o.includes(vd));
});
test("calc: qualificados (R$ 0), venda direta, via representante, conversão, perdidos, cadência", () => {
  const r = CS.calc(todas, per);
  assert.equal(r.qualificados.n, 1); assert.equal(r.qualificados.valor, 0);
  assert.equal(r.vd.n, 1); assert.equal(r.vd.valor, 1500); assert.equal(r.vd.lista[0].data, "2026-12-06");
  assert.equal(r.via.n, 1); assert.equal(r.via.valor, 3100); assert.deepEqual(r.via.porRep, [{ rep: "Natanael", n: 1, valor: 3100 }]);
  assert.deepEqual(r.conv, { q: 1, comVenda: 1, pct: 100 });
  assert.equal(r.tempo.n, 1); assert.equal(r.tempo.media, 21); // 13/11 -> 04/12
  assert.deepEqual(r.perdidos.porMotivo, [{ motivo: "Já está sendo atendido(a)", n: 1 }]);
  assert.deepEqual(r.cadencia.porEtapa, [{ etapa: "D1 · Abertura", n: 1 }, { etapa: "D3 · Follow-up", n: 1 }], "congelado fora; D1 antes de D3");
  assert.equal(r.cadencia.n, 2);
});
test("calc: vazio mostra 0 e null (nada inventado)", () => {
  const r = CS.calc([], per);
  assert.equal(r.qualificados.n, 0); assert.equal(r.vd.n, 0); assert.equal(r.via.n, 0); assert.equal(r.conv.pct, null); assert.equal(r.tempo.media, null); assert.equal(r.perdidos.n, 0); assert.equal(r.cadencia.n, 0);
  assert.equal(CS.calc(todas, { from: "2026-01-01", to: "2026-01-31" }).qualificados.n, 0, "fora do período");
});
test("calc: data = data_real_evento, senão end_time; won_at é ignorado; venda < R$ 10 não conta", () => {
  const q = d({ title: "Loja Q", funnel_id: "916712", owner_id: P, end_time: "2026-11-02T10:00:00Z", data_real_evento: "2026-12-10", won_at: "2026-01-01T00:00:00Z" });
  assert.equal(CS.calc([q], per).qualificados.n, 1);
  const q2 = d({ title: "Loja Q2", funnel_id: "916712", owner_id: P, end_time: "2026-12-10T10:00:00Z", won_at: "2026-01-01T00:00:00Z" });
  assert.equal(CS.calc([q2], per).qualificados.n, 1);
  const v = d({ title: "Loja A", funnel_id: "909368", value: 5, created_at: "2026-12-04T19:50:00Z", end_time: "2026-12-05T15:00:00Z" });
  assert.equal(CS.calc([sdrA, v], per).via.n, 0);
});
test("html: mostra o aviso 'indisponível no Dash' e o link da página CS; escapa texto", () => {
  const x = d({ title: "<img onerror=1>", funnel_id: "916712", owner_id: P, end_time: "2026-12-04T10:00:00Z" });
  const h = CS.html(CS.calc([x], per), null, { rotulo: "Este mês" });
  assert.match(h, /Indisponível no Dash/); assert.match(h, /dash\/cs\//); assert.ok(!h.includes("<img onerror"));
  assert.match(CS.html(CS.calc([], per), null, {}), /Nenhum perdido no período/);
});
for (const [nome, html] of [["celular/PC", htmlM], ["telão", htmlT]]) {
  test(nome + ": aba, filtro por SDR e venda direta no cartão estão ligados; Todos = mesmo array", () => {
    assert.match(html, /cs\.js\?v=/); assert.match(html, /data-v="cs"/); assert.match(html, /id="cs-root"/);
    for (const s of ["todos", "976405", "1007805", "outros"]) assert.ok(html.includes('data-s="' + s + '"'), s);
    assert.ok((html.match(/_rowsSdr_\(\)/g) || []).length >= 12, "cálculos de Vendas/LTV/rosca/ranking usam as linhas filtradas");
    assert.match(html, /id="hero-vd-val"/); assert.match(html, /\{ vd: true \}/);
    assert.match(html, /_csViewActive = view === 'cs'/);
  });
  test(nome + ": a venda direta NÃO entra nas somas puras (ranking, funil, rosca): hero soma só no Total", () => {
    assert.match(html, /vendasGanhoValor \+ repoValor \+ vdValor/);
    assert.match(html, /if \(w\.vd\) return;/, "rosca por ciclo pula venda direta");
  });
}
