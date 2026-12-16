// 15/12/2026 (Robert #6450): "% da carteira ativa" (Dash RFM + LTV + telão). ATIVO = comprou nos últimos CFG.ativoDias (90) dias, dia de Brasília.
// Roda sobre o MESMO núcleo (dash/geral/rfm.js, ativaResumo/textoAtiva) usado pelas duas telas. Sem navegador.
import { test } from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module";
const R = createRequire(import.meta.url)("../dash/geral/rfm.js");
const C = R._core, CFG = R.CFG;
const HOJE = "2026-12-15";
const add = (ymd, n) => new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) + n * 86400000).toISOString().slice(0, 10);
let id = 100;
const mk = (o) => Object.assign({ id: ++id, title: "", value: 500, funnel_id: "890331", owner_id: "976406", origin: "outbound", origem_especial: null, status: "won", data_real_evento: null, end_time: null, won_at: null, description: null, lost_reason_name: null, synced_at: "2026-12-15T12:00:00Z" }, o);
const compra = (titulo, dias, extra = {}) => mk(Object.assign({ title: titulo, data_real_evento: add(HOJE, -dias), end_time: add(HOJE, -dias) + "T00:00:00.000Z" }, extra));
const resumo = (rows, o) => C.ativaResumo(R._core.computeRfm(rows, { asOf: HOJE, origem: "both" }), o);

test("a regra tem UMA constante nomeada: 90 dias", () => { assert.equal(CFG.ativoDias, 90); });
test("fronteira: 90 dias = ativo; 91 dias = inativo (e 0 dias = ativo)", () => {
  const r = resumo([compra("Loja A", 90), compra("Loja B", 91), compra("Loja C", 0), compra("Loja D", 150)]);
  assert.equal(r.n, 4); assert.equal(r.ativos, 2);
  assert.deepEqual(r.ativosLista.map((c) => c.nome).sort(), ["Loja A", "Loja C"]);
  assert.deepEqual(r.inativosLista.map((c) => c.nome).sort(), ["Loja B", "Loja D"]);
  assert.equal(r.pct, 0.5);
});
test("a fronteira usa o dia de Brasília: compra 22:30 de BRT (01:30Z do dia seguinte) conta no dia de BRT", () => {
  // end_time 2026-09-16T01:30Z = 15/09 22:30 BRT = 91 dias antes de 15/12 => inativo; 2026-09-17T01:30Z = 16/09 BRT = 90 dias => ativo
  const a = mk({ title: "Noite 91", end_time: "2026-09-16T01:30:00.000Z" }), b = mk({ title: "Noite 90", end_time: "2026-09-17T01:30:00.000Z" });
  const r = resumo([a, b]);
  assert.deepEqual(r.ativosLista.map((c) => c.nome), ["Noite 90"]); assert.deepEqual(r.inativosLista.map((c) => c.nome), ["Noite 91"]);
});
test("cliente sem data de compra não entra na carteira (nem no total nem nos ativos); ganho simbólico (< R$ 10) também não", () => {
  const rows = [compra("Com data", 10), mk({ title: "Sem data", end_time: null, data_real_evento: null, won_at: "2026-12-14T10:00:00Z" }), compra("Simbólico", 5, { value: 5 })];
  const r = resumo(rows);
  assert.equal(r.n, 1); assert.equal(r.ativos, 1);
});
test("mesmo cliente (cadeia de reposições) = 1 cliente; várias compras no mesmo dia = 1 compra; vale a última compra", () => {
  const a = compra("Loja Dupla", 300);
  const b = compra("Loja Dupla — Reposição #1", 40, { funnel_id: "907387", description: "Negócio anterior: https://web.agendor.com.br/sistema/negocios/historico.php?id=" + a.id });
  const c = compra("Loja Dupla — Reposição #2", 40, { funnel_id: "907387", description: "Negócio anterior: https://web.agendor.com.br/sistema/negocios/historico.php?id=" + b.id });
  const r = resumo([a, b, c]);
  assert.equal(r.n, 1); assert.equal(r.ativos, 1); assert.equal(r.lista[0].n, 2);
});
test("reativação com o mesmo nome de um único cliente do Arena = o mesmo cliente (não conta 2)", () => {
  const a = compra("Mercado Sol", 200), b = compra("Mercado Sol — Reativação 75+", 20, { funnel_id: "909368" });
  const r = resumo([a, b]); assert.equal(r.n, 1); assert.equal(r.ativos, 1);
});
test("SDR e perdidos ficam fora da base", () => {
  const r = resumo([compra("Loja Real", 5), compra("Lead SDR", 5, { funnel_id: "916712" }), mk({ title: "Perdida", status: "lost", data_real_evento: add(HOJE, -3) })]);
  assert.equal(r.n, 1);
});
test("filtro de origem do topo vale; filtro por representante vale; sem cliente = pct nulo, sem divisão por zero", () => {
  const rows = [compra("Out 1", 10), compra("In 1", 200, { origin: "inbound" }), compra("Rep 2", 10, { owner_id: "977506" })];
  const out = C.ativaResumo(C.computeRfm(rows, { asOf: HOJE, origem: "inbound" }), {});
  assert.equal(out.n, 1); assert.equal(out.ativos, 0); assert.equal(out.pct, 0);
  const res = C.computeRfm(rows, { asOf: HOJE, origem: "both" });
  assert.equal(C.ativaResumo(res, { rep: "977506" }).n, 1);
  const vazio = C.ativaResumo(res, { rep: "999999" });
  assert.equal(vazio.n, 0); assert.equal(vazio.pct, null); assert.equal(C.textoAtiva(vazio).valor, "—");
});
test("comparativo de 30 dias: mesma conta sobre a carteira de 30 dias atrás; sem carteira antes = sem seta", () => {
  // Loja X: comprou há 100 dias (inativa hoje) e 10 dias; há 30 dias a última compra era a de 100-30=70 dias antes => estava ativa.
  // Loja Y: só comprou há 120 dias (inativa hoje, e há 30 dias estava com 90 dias => ativa). Loja Z: comprou há 20 dias (nova nos últimos 30 dias, não existia).
  const rows = [compra("Loja X", 130), compra("Loja X — Reposição #1", 10, { funnel_id: "907387" }), compra("Loja Y", 120), compra("Loja Z", 20)];
  rows[1].description = "Negócio anterior: https://web.agendor.com.br/sistema/negocios/historico.php?id=" + rows[0].id;
  const r = resumo(rows);
  assert.equal(r.n, 3); assert.equal(r.ativos, 2);                    // X (10d) e Z (20d) ativas; Y (120d) não
  assert.equal(r.ant.n, 2);                                            // há 30 dias só X (última compra 100 d) e Y (90 d) existiam
  assert.equal(r.ant.ativos, 1); assert.equal(r.ant.pct, 0.5);        // Y com 90 d = ativa; X com 100 d = inativa
  assert.ok(Math.abs(r.delta - (2 / 3 - 0.5) * 100) < 1e-9);
  const t = C.textoAtiva(r);
  assert.equal(t.sub, "2 de 3 clientes"); assert.equal(t.valor, "67%"); assert.equal(t.delta.cls, "up"); assert.match(t.delta.txt, /▲ \+16,7 pp/);
  assert.match(t.delta.title, /^30 dias atrás \(15\/11\/2026\): 50% \(1 de 2\)$/);
  const so = resumo([compra("Só hoje", 3)]);                           // nenhuma carteira há 30 dias
  assert.equal(so.ant, null); assert.equal(so.delta, null); assert.equal(C.textoAtiva(so).delta, null);
  assert.equal(resumo(rows, { seg: "novos" }).ant, null);              // com filtro de segmento não há seta (o segmento de antes é outro)
});
test("por representante: ordenado do mais saudável ao menos; Grandes Contas e outros por último; soma bate com o total", () => {
  const rows = [compra("A1", 10, { owner_id: "976406" }), compra("A2", 200, { owner_id: "976406" }), compra("B1", 10, { owner_id: "977506" }),
    compra("GC1", 400, { owner_id: "973972" }), compra("F1", 5, { owner_id: "976405" })];
  const r = resumo(rows);
  assert.deepEqual(r.porRep.map((x) => x.id), ["977506", "976406", "973972", "outros"]);
  assert.equal(r.porRep.reduce((s, x) => s + x.n, 0), r.n); assert.equal(r.porRep.reduce((s, x) => s + x.ativos, 0), r.ativos);
});
test("trocar a constante para 75 muda tudo junto (cartão, listas, textos)", () => {
  const rows = [compra("L80", 80), compra("L70", 70)];
  const antes = CFG.ativoDias; CFG.ativoDias = 75;
  try { const r = resumo(rows); assert.equal(r.ativos, 1); assert.match(C.textoAtiva(r).info, /últimos 75 dias/); } finally { CFG.ativoDias = antes; }
  assert.match(C.textoAtiva(resumo(rows)).info, /Ativo = comprou nos últimos 90 dias/);
});
