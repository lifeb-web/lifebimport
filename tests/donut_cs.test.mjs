// 15/12/2026 (Robert #6452): fatia "Sucesso do Cliente" na rosca "Por origem" (Dash e telão, bloco idêntico).
// Regra: venda que passou pelo Paulo (marca via_cs do D1, ou dono Paulo) SAI da fatia onde estava e entra na fatia nova; o TOTAL da rosca não muda.
// A venda direta do funil SDR nunca entrou na rosca (06/12) e continua fora; a fatia = "Por SDR · Sucesso do Cliente" do cartão Ganho MENOS a venda direta do período.
// Roda sobre as funções REAIS extraídas do HTML. Usa a fixture congelada se existir (FIXTURE_DEALS ou o caminho da sessão) + dados sintéticos.
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync, existsSync } from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CS = require("../dash/geral/cs.js");
const arqs = { dash: "../dash/geral/index.html", telao: "../dash/geral/telao/index.html" };
const FIXTURE = process.env.FIXTURE_DEALS || "/private/tmp/claude-501/-Users-robertmarques/caa61015-874a-43e4-8803-4fdc09f15302/scratchpad/cmp/fixture.json";
function carrega(html, cs) {
  const ini = html.indexOf("const REPS = {"), fim = html.indexOf("function origemMoneyShort_");
  return new Function("CS", html.slice(ini, fim) + "\n;return {computeDashboardData, computeLtvData, computeOrigemBreakdown, getPeriodDatesClient, ORIGEM_CANAIS_};")(cs);
}
let seed = 77151226; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; const pick = (a) => a[Math.floor(rnd() * a.length)];
const HOJE = "2026-12-15";
function gera(n) {
  const rows = []; let id = 5000;
  const dias = ["2026-12-15", "2026-12-14", "2026-12-12", "2026-12-08", "2026-12-01", "2026-11-20", "2026-11-05", "2026-10-10", "2026-09-01"];
  for (let i = 0; i < n; i++) {
    const tipo = pick(["arena", "posv", "reat", "reat", "sdr", "sdrvd", "arena"]);
    const dia = pick(dias);
    const base = { id: id++, title: "Loja " + id, owner_id: tipo.startsWith("sdr") ? pick(["976405", "1007805"]) : pick(["977506", "977487", "976405", "1007805", "973972"]), owner_name: "X", status: pick(["won", "won", "won", "lost", "ongoing"]),
      origin: pick(["outbound", "inbound", "outbound", null]), origem_especial: pick([null, null, null, "superagos", "recuperacao"]), frozen: 0,
      value: pick([0, 5, 9.99, 10, 300, 1007.74, 3050.77, 15000]), created_at: "2026-10-01T10:00:00Z", end_time: dia + "T15:00:00Z", closed_at: dia + "T15:00:00Z", data_real_evento: rnd() < 0.2 ? pick(dias) : null, via_cs: rnd() < 0.25 ? 1 : null };
    if (tipo === "arena") Object.assign(base, { funnel_id: "890331", stage_id: pick(["3771722", "3771723", "3771725"]) });
    else if (tipo === "posv") Object.assign(base, { funnel_id: "907387", stage_id: pick(["3861835", "3861836"]) });
    else if (tipo === "reat") Object.assign(base, { funnel_id: "909368", stage_id: pick(["3872291", "3872292"]) });
    else Object.assign(base, { funnel_id: pick(["916712", "916713"]), stage_id: "3910408", value: tipo === "sdrvd" ? pick([0, 820, 2300]) : 0 });
    rows.push(base);
  }
  return rows;
}
function fixtureRows() {
  if (!existsSync(FIXTURE)) return null;
  const fx = JSON.parse(readFileSync(FIXTURE, "utf8")); const k = Object.keys(fx).find((u) => u.endsWith("dash_geral_deals?select=*")); if (!k) return null;
  let r = fx[k].rows; if (typeof r === "string") r = JSON.parse(r); return Array.isArray(r) ? r : null;
}
const PERIODOS = [["today"], ["yesterday"], ["week"], ["month"], ["prev_month"], ["30d"], ["60d"], ["90d"], ["total"], ["custom", "2026-12-01", "2026-12-14"], ["custom", "2026-11-01", "2026-11-30"], ["custom", "2026-12-15", "2026-12-15"]];
const soma = (a, k) => a.reduce((s, x) => s + x[k], 0);
for (const [qual, arq] of Object.entries(arqs)) {
  const html = readFileSync(new URL(arq, import.meta.url), "utf8");
  const E = carrega(html, CS), E0 = carrega(html, null);   // E0 = rosca de antes (sem cs.js = sem a fatia)
  const brk = (X, rows, p) => { const per = X.getPeriodDatesClient(p[0], p[1], p[2], HOJE); return { per, bd: X.computeOrigemBreakdown(rows, per.from, per.to, HOJE) }; };
  const conjuntos = () => { const c = [["sintético 1", gera(400)], ["sintético 2", gera(400)], ["sintético 3", gera(400)]]; const f = fixtureRows(); if (f) c.push(["fixture congelada (" + f.length + ")", f]); return c; };

  test(qual + ": existe a fatia 'Sucesso do Cliente' (cor própria e estável, filtra o painel) e o código é o mesmo do outro arquivo", () => {
    const c = E.ORIGEM_CANAIS_.find((x) => x.key === "cs"); assert.ok(c); assert.equal(c.label, "Sucesso do Cliente");
    const outras = E.ORIGEM_CANAIS_.filter((x) => x.key !== "cs").map((x) => x.color.toLowerCase()); assert.ok(!outras.includes(c.color.toLowerCase()), "cor distinta das outras fatias");
    assert.match(c.color, /^#[0-9a-f]{6}$/i); assert.match(html, /const ehFiltro_ = k => k === 'outbound' \|\| k === 'inbound' \|\| k === 'cs'/);
    assert.match(html, /if \(key === 'cs'\) \{ origemCsFiltrar_\(\); return; \}/); assert.match(html, /if \(_sdrFiltro === CS_PAULO_\) return 'cs'/);
    assert.match(html, /function setOrigin\(btn\) \{\n  if \(_sdrFiltro === CS_PAULO_\)/);
  });
  test(qual + ": total da rosca NÃO muda (12 períodos x 4 conjuntos) e as vendas só trocam de fatia", () => {
    let combos = 0, comCs = 0;
    for (const [nome, rows] of conjuntos()) for (const p of PERIODOS) {
      const n = brk(E, rows, p).bd, o = brk(E0, rows, p).bd; combos++;
      assert.ok(Math.abs(n.totalValor - o.totalValor) < 1e-6, `${nome} ${p}: total ${n.totalValor} != ${o.totalValor}`); assert.equal(n.totalCont, o.totalCont, `${nome} ${p}: contagem`);
      const cs = n.canais.find((c) => c.key === "cs"), cs0 = o.canais.find((c) => c.key === "cs"); assert.equal(cs0.cont, 0, "sem cs.js a fatia fica vazia");
      let perdido = 0; for (const c of n.canais) { if (c.key === "cs") continue; const a = o.canais.find((x) => x.key === c.key); assert.ok(c.valor <= a.valor + 1e-9 && c.cont <= a.cont, `${nome} ${p}: ${c.key} só pode perder`); perdido += a.valor - c.valor; }
      assert.ok(Math.abs(perdido - cs.valor) < 1e-6, `${nome} ${p}: o que as outras perderam (${perdido}) = fatia (${cs.valor})`);
      assert.ok(Math.abs(soma(cs.wins, "value") - cs.valor) < 1e-6 && cs.wins.length === cs.cont);
      for (const c of n.canais) assert.ok(Math.abs(soma(c.wins, "value") - c.valor) < 1e-6 && c.wins.length === c.cont, `${nome} ${p}: ${c.key} valor = soma das vendas listadas`);
      if (cs.cont) comCs++;
    }
    assert.ok(comCs >= 10, "a amostra exercita a fatia (" + comCs + " de " + combos + ")");
  });
  test(qual + ": fatia = 'Por SDR · Sucesso do Cliente' do cartão MENOS a venda direta (que a rosca nunca contou); Reativação perde exatamente o via_cs/dono Paulo dela", () => {
    let n = 0;
    for (const [nome, rows] of conjuntos()) { const via = CS.viaCsIds(rows); for (const p of PERIODOS) {
      const { per, bd } = brk(E, rows, p), bd0 = brk(E0, rows, p).bd; const cs = bd.canais.find((c) => c.key === "cs");
      const a = E.computeDashboardData(rows, "both", p[0], p[1], p[2], HOJE), l = E.computeLtvData(rows, "both", p[0], p[1], p[2], HOJE, undefined, { vd: true });
      const ps = CS.vendasPorSdrItens((a.recentWon || []).concat(l.recentWon || []), via)["1007805"];
      assert.ok(Math.abs(cs.valor + l.vd.valor - ps.valor) < 1e-6, `${nome} ${p}: fatia ${cs.valor} + venda direta ${l.vd.valor} != Por SDR CS ${ps.valor}`); assert.equal(cs.cont + l.vd.cont, ps.n);
      // quem saiu de cada fatia = as vendas da fatia que vieram dela
      const ids = new Set(cs.wins.map((w) => String(w.id))); assert.equal(ids.size, cs.wins.length, "nenhuma venda duas vezes");
      for (const c of bd.canais) { if (c.key === "cs") continue; const a0 = bd0.canais.find((x) => x.key === c.key); const sai = a0.wins.filter((w) => ids.has(String(w.id))); assert.ok(Math.abs((a0.valor - c.valor) - soma(sai, "value")) < 1e-6, `${nome} ${p}: ${c.key} perdeu o que saiu`); assert.ok(c.wins.every((w) => !ids.has(String(w.id)))); }
      const rea = bd.canais.find((c) => c.key === "reativacao"), rea0 = bd0.canais.find((c) => c.key === "reativacao");
      assert.ok(Math.abs((rea0.valor - rea.valor) - soma(rea0.wins.filter((w) => viaOuPaulo(w, via)), "value")) < 1e-6, `${nome} ${p}: Reativação perdeu exatamente via_cs/dono Paulo`); n++;
    } }
    assert.equal(n, conjuntos().length * PERIODOS.length);
  });
  test(qual + ": filtro do painel pela fatia (= filtraSdr do Paulo): só via_cs ou dono Paulo; a rosca filtrada só tem a fatia, com o mesmo valor", () => {
    for (const [nome, rows] of conjuntos()) { const f = CS.filtraSdr(rows, "1007805"); assert.ok(f.every((d) => String(d.owner_id) === "1007805" || CS.viaCs(d)), nome);
      for (const p of PERIODOS) { const cheio = brk(E, rows, p).bd, filt = brk(E, f, p).bd; const cs = filt.canais.find((c) => c.key === "cs");
        assert.ok(Math.abs(cs.valor - cheio.canais.find((c) => c.key === "cs").valor) < 1e-6, `${nome} ${p}`); assert.ok(Math.abs(filt.totalValor - cs.valor) < 1e-6, `${nome} ${p}: só a fatia sobra`); } }
  });
  test(qual + ": falha fechada (sem cs.js ou sem marca via_cs): rosca idêntica à de antes, fatia vazia", () => {
    const rows = gera(300).map((d) => Object.assign({}, d, { via_cs: null, owner_id: d.owner_id === "1007805" ? "976405" : d.owner_id }));
    for (const p of PERIODOS) { const n = brk(E, rows, p).bd, o = brk(E0, rows, p).bd; assert.equal(n.canais.find((c) => c.key === "cs").cont, 0); for (const c of o.canais) { const x = n.canais.find((y) => y.key === c.key); assert.ok(Math.abs(x.valor - c.valor) < 1e-9 && x.cont === c.cont); } }
  });
}
function viaOuPaulo(w, via) { return String(w.repId) === "1007805" || via.has(String(w.id)); }
test("bloco novo idêntico no Dash e no telão", () => {
  const pega = (f) => { const h = readFileSync(new URL(f, import.meta.url), "utf8"); const a = h.indexOf("const csMod_ ="), b = h.indexOf("return {\n    from, to, canais,", a); const c = h.indexOf("const CS_PAULO_"), d = h.indexOf("function origemLimparFiltro_") ; return h.slice(a, b) + "|" + h.slice(c, h.indexOf("// Canal selecionado", c) > c ? h.indexOf("\n}\n", c) : c + 900); };
  assert.equal(pega(arqs.dash), pega(arqs.telao));
});
// números reais do dia 15/12/2026 (fixture congelada): a fatia vale R$ 9.159,62 (6 vendas de representante via_cs R$ 6.108,85 + Droga Silva R$ 3.050,77), igual ao Por SDR do cartão; total R$ 30.293,21 antes e depois
test("fixture congelada: R$ 9.159,62 na fatia, total igual ao de antes (em BRT dez/2026: R$ 30.293,21; Reativação 10.795,43 -> 1.635,81)", { skip: !existsSync(FIXTURE) }, () => {
  const html = readFileSync(new URL(arqs.dash, import.meta.url), "utf8"), E = carrega(html, CS), E0 = carrega(html, null), rows = fixtureRows();
  for (const p of [["month"], ["custom", "2026-12-01", "2026-12-15"], ["total"]]) {
    const per = E.getPeriodDatesClient(p[0], p[1], p[2], HOJE), n = E.computeOrigemBreakdown(rows, per.from, per.to, HOJE), o = E0.computeOrigemBreakdown(rows, per.from, per.to, HOJE);
    const g = (b, k) => b.canais.find((c) => c.key === k);
    assert.equal(Math.round(g(n, "cs").valor * 100), 915962); assert.equal(g(n, "cs").cont, 7); assert.equal(Math.round(n.totalValor * 100), Math.round(o.totalValor * 100));
    const l = E.computeLtvData(rows, "both", p[0], p[1], p[2], HOJE, undefined, { vd: true }); assert.equal(l.vd.valor, 0, "hoje não há venda direta do funil SDR: fatia = Por SDR exato");
  }
});
// 15/12 auditoria: o filtro da fatia (_sdrFiltro) não pode ficar ligado e invisível depois de sair de "Por origem" ou da aba Vendas
for (const [qual, arq] of Object.entries(arqs)) {
  const html = readFileSync(new URL(arq, import.meta.url), "utf8");
  const corpo = (nome) => { const i = html.indexOf("function " + nome + "("); return html.slice(i, html.indexOf("\n}\n", i) + 3); };
  test(qual + ": sair da visão 'Por origem' ou da aba Vendas limpa o filtro da fatia Sucesso do Cliente (como o ✕)", () => {
    assert.match(corpo("pzSetVis_"), /origemCsSair_\(\)/); assert.match(corpo("pzMover_"), /if \(view !== 'vendas'\) origemCsSair_\(\)/);
    const mk = (filtro) => { const est = { _sdrFiltro: filtro, cargas: 0 }; const fn = new Function("est", "const CS_PAULO_='1007805'; const _rawDeals=[1]; function loadData(){est.cargas++} let _sdrFiltro=est._sdrFiltro;" + corpo("origemCsSair_").replace(/_sdrFiltro =/g, "_sdrFiltro =") + "; const r=origemCsSair_(); est._sdrFiltro=_sdrFiltro; return r;"); est.r = fn(est); return est; };
    const a = mk("1007805"); assert.equal(a.r, true); assert.equal(a._sdrFiltro, "todos"); assert.equal(a.cargas, 1, "recalcula o painel");
    const b = mk("todos"); assert.equal(b.r, false); assert.equal(b.cargas, 0, "sem filtro: não mexe em nada");
    assert.match(html, /function origemLbNome_\(/); assert.match(html, /origemLbNome_\(c\.label, tx, /);
  });
}
