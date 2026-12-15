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
// 08/12/2026 (Robert #5085): REGRA DO DONO. "O Paulo acabou de entrar, fez uma venda e trabalha só em Sucesso do Cliente; todo o resto histórico é do Felipe."
// A ligação por nome de 07/12 foi rejeitada ("tá maluquinho") e NÃO entra em conta nenhuma. Não existe "Sem SDR".
test("regra do dono: negócio do Paulo = Paulo; qualquer outro dono (representante, Felipe, Sistema) = Felipe; nunca null; o nome do negócio não importa", () => {
  assert.equal(CS.sdrDe(vendaA), F, "Reativação da Loja A com dono Natanael é do Felipe mesmo com nome igual ao qualificado do Paulo");
  assert.equal(CS.sdrDe(vendaB), F); assert.equal(CS.sdrDe(vendaC), F); assert.equal(CS.sdrDe(vendaAntiga), F);
  assert.equal(CS.sdrDe(vendaFelipeDono), F);
  assert.equal(CS.sdrDe(vd), P, "venda direta é do Paulo (dono Paulo)");
  assert.equal(CS.sdrDe(sdrA), P); assert.equal(CS.sdrDe(cad1), P); assert.equal(CS.sdrDe(perdido), P);
  assert.equal(CS.sdrDe(d({ title: "Loja A", funnel_id: "909368", owner_id: P, value: 3100 })), P, "Droga Silva: Reativação com dono Paulo é do Paulo");
  assert.equal(CS.sdrDe(d({ owner_id: 1007805 })), P, "id numérico"); assert.equal(CS.sdrDe(d({ owner_id: "973972", owner_name: "Sistema" })), F, "Grandes Contas é do Felipe");
  assert.equal(CS.sdrDe(d({ owner_id: null })), F); assert.equal(CS.sdrDe(null), F);
});
test("venda do Paulo como closer (fora do funil SDR, dono Paulo) entra em 'via' sem ligação por nome; venda de representante com o mesmo nome fica fora", () => {
  const v = d({ title: "Loja A", funnel_id: "909368", owner_id: P, owner_name: "Paulo Ricardo", value: 3100, created_at: "2026-12-04T19:50:00Z", end_time: "2026-12-05T15:00:00Z" });
  const r = CS.calc([sdrA, v, vendaA], per);
  assert.equal(r.via.n, 1); assert.equal(r.via.valor, 3100); assert.equal(r.via.porRep[0].rep, "Paulo Ricardo");
  assert.equal(r.conv.pct, null, "qualificado -> venda não é medido sem o registro de repasse");
  const h = CS.html(r, null, { rotulo: "x" });
  // 15/12 (#6352): o cartão "Vendas do Paulo como closer" foi FUNDIDO em "Vendas diretas" (senão o mesmo número aparecia duas vezes); o dado r.via segue igual (asserções acima intactas) e agora também está em r.vd
  assert.match(h, /Vendas diretas/); assert.match(h, /05\/12\/2026/); assert.ok(!/Vendas do Paulo como closer/.test(h), "sem o cartão repetido"); assert.equal(r.vd.n, 1); assert.equal(r.vd.valor, 3100);
  assert.ok(!/ligad[oa]s? por nome|Sem SDR|aproximado\)/.test(h), "nenhuma menção a ligação por nome");
  assert.deepEqual(CS.cobertura(todas, per), { ligados: 1, total: 1 }, "com a regra do dono todo ganho tem SDR");
});
test("filtro por SDR: 'todos' devolve o MESMO array; Felipe + Paulo = Todos (contagem e R$); 'outros' não existe (vazio)", () => {
  assert.equal(CS.filtraSdr(todas, "todos"), todas);
  const venda = (x) => ["890331", "907387", "909368"].includes(x.funnel_id) && x.status === "won";
  const soma = (rows) => rows.filter(venda).reduce((s, x) => s + x.value, 0);
  const f = CS.filtraSdr(todas, F), p = CS.filtraSdr(todas, P), o = CS.filtraSdr(todas, "outros");
  assert.equal(o.length, 0);
  assert.equal(soma(f) + soma(p), soma(todas));
  assert.equal(f.filter(venda).length + p.filter(venda).length, todas.filter(venda).length);
  assert.deepEqual(CS.contaPorSdr(todas, venda), { [F]: 5, [P]: 0 }, "nenhuma venda de representante é do Paulo pelo nome");
  assert.ok(p.includes(vd) && !f.includes(vd), "a venda direta fica no Paulo");
});
test("vendasPorSdr: linha 'Por SDR' do hero = Felipe + Paulo = total do cartão (Arena + Pós-venda + Reativação >= R$ 10 + venda direta), no período", () => {
  const closer = d({ title: "Droga Silva — Reativação 75+", funnel_id: "909368", owner_id: P, owner_name: "Paulo Ricardo", value: 3100, end_time: "2026-12-04T15:00:00Z" });
  const posv = d({ title: "Loja P — Reposição", funnel_id: "907387", value: 500, end_time: "2026-12-02T15:00:00Z" });
  const r = CS.vendasPorSdr(todas.concat([closer, posv]), per);
  assert.deepEqual(r[P], { valor: 3100 + 1500, n: 2 }, "Paulo: closer + venda direta de dezembro");
  assert.deepEqual(r[F], { valor: 3100 + 500, n: 2 }, "Felipe: Reativação do Natanael (vendaA, ganho 05/12) + reposição; vendaB/vendaC/vendaFelipeDono são de outros meses");
  assert.deepEqual(CS.vendasPorSdr([], per), { [F]: { valor: 0, n: 0 }, [P]: { valor: 0, n: 0 } });
  assert.deepEqual(CS.vendasPorSdr([d({ value: 5, end_time: "2026-12-03T10:00:00Z" })], per)[F], { valor: 0, n: 0 }, "simbólico (< R$ 10) fica fora");
});
test("calc: qualificados (R$ 0), venda direta, via representante, conversão, perdidos, cadência", () => {
  const r = CS.calc(todas, per);
  assert.equal(r.qualificados.n, 1); assert.equal(r.qualificados.valor, 0);
  assert.equal(r.vd.n, 1); assert.equal(r.vd.valor, 1500); assert.equal(r.vd.lista[0].data, "2026-12-06");
  assert.equal(r.via.n, 0, "08/12: a Reativação da Loja A é do Natanael (dono), não do Paulo: sem ligação por nome"); assert.equal(r.via.valor, 0); assert.deepEqual(r.via.porRep, []);
  assert.deepEqual(r.conv, { q: 1, comVenda: null, pct: null }, "qualificado -> venda não é medido");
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
  test(nome + ": aba ligada; cabeçalho SEM a linha de filtro por SDR nem a nota 'ligado pelo nome' (Robert 08/12); linha 'Por SDR' no hero", () => {
    assert.match(html, /cs\.js\?v=/); assert.match(html, /data-v="cs"/); assert.match(html, /id="cs-root"/);
    for (const s of ["todos", "976405", "1007805", "outros"]) assert.ok(!html.includes('data-s="' + s + '"'), "chip " + s + " não pode existir");
    assert.ok(!html.includes('id="sdr-seg"') && !html.includes('id="sdr-nota"') && !html.includes("ligado pelo nome do negócio"), "linha de SDR fora do cabeçalho");
    assert.match(html, /id="hero-sdr-item"/); assert.match(html, /id="hero-sdr-felipe"/); assert.match(html, /id="hero-sdr-paulo"/); assert.match(html, /CS\.vendasPorSdrItens\(/); /* 15/12: Por SDR passou a usar a base do Total (período + origem), ver tests/por_sdr_origem.test.mjs */
    assert.match(html, /id="hero-vd-val"/); assert.match(html, /\{ vd: true \}/);
    assert.match(html, /_csViewActive = view === 'cs'/);
  });
  test(nome + ": a venda direta NÃO entra nas somas puras (ranking, funil, rosca): hero soma só no Total", () => {
    assert.match(html, /vendasGanhoValor \+ repoValor \+ vdValor/);
    assert.match(html, /if \(w\.vd\) return;/, "rosca por ciclo pula venda direta");
  });
}

// ============================================================================================================================================
// 15/12/2026 (Robert #6281) REGRA NOVA: a venda que um REPRESENTANTE fecha num negócio que o Paulo PASSOU a ele também é do Sucesso do Cliente
// (não do Felipe), igual à do próprio Paulo. O total nunca muda. O vínculo vem do registro de repasse da Bia (KV sdr_repasse_feito_<negócio do Paulo> = id do
// negócio novo), gravado pelo sincronizador na coluna via_cs (1) do negócio do representante. NUNCA por nome de empresa.
// As asserções de 08/12 acima NÃO foram afrouxadas: negócio sem a marca via_cs continua do Felipe (venda de representante com o mesmo nome do qualificado do Paulo segue fora).
// ============================================================================================================================================
// Caso real: SDR 47451275 "DROGANOVA... (SDR)" do Paulo, ganho 10/12 (valor 0, "passou ao representante"); negócio 47647271 "DROGANOVA... — Reativação 75+",
// dono Washington, funil 909368, R$ 1.007,74, ganho 14/12; chave KV sdr_repasse_feito_47451275 = "47647271".
const droSdr = d({ id: 47451275, title: "DROGANOVA PRODUTOS FARMACEUTICOS LTDA (SDR)", funnel_id: "916712", owner_id: P, owner_name: "Paulo Ricardo", value: 0, end_time: "2026-12-10T14:00:00Z", created_at: "2026-11-20T10:00:00Z" });
const droRep = d({ id: 47647271, title: "DROGANOVA PRODUTOS FARMACEUTICOS LTDA — Reativação 75+", funnel_id: "909368", owner_id: "977506", owner_name: "Washington", value: 1007.74, end_time: "2026-12-14T23:04:19Z", created_at: "2026-12-10T17:32:02Z", via_cs: 1 });
const desce = (o) => d({ id: 9000000 + n, title: "Outra loja", funnel_id: "909368", value: 500, end_time: "2026-12-12T15:00:00Z", ...o });

test("15/12 Droganova: negócio do Washington com via_cs=1 é do Sucesso do Cliente (não do Felipe); sem a marca continua do Felipe", () => {
  assert.equal(CS.sdrDe(droRep), P);
  assert.equal(CS.sdrDe({ ...droRep, via_cs: null }), F, "sem a marca (KV de repasses ausente/falhou/sem registro) vale a regra de 08/12: Felipe");
  assert.equal(CS.sdrDe({ ...droRep, via_cs: undefined }), F, "linha antiga, D1 sem a coluna");
  assert.equal(CS.sdrDe(droSdr), P, "o próprio negócio do Paulo segue do Paulo");
});
test("15/12 via_cs: só 1/'1'/true valem; 0, '0', '', null, texto e false não", () => {
  for (const v of [1, "1", true]) assert.equal(CS.viaCs({ ...droRep, via_cs: v }), true, String(v));
  for (const v of [0, "0", "", null, undefined, false, "sim", 2]) assert.equal(CS.viaCs({ ...droRep, via_cs: v }), false, String(v));
  assert.equal(CS.viaCs(null), false);
  assert.equal(CS.viaCs({ ...droRep, owner_id: P }), false, "dono Paulo já é do Paulo pela regra do dono; a marca não é necessária");
});
test("15/12 vendasPorSdr: Droganova sai do Felipe e vai ao Sucesso do Cliente; Felipe + Sucesso = total antes e depois", () => {
  const rows = [droSdr, droRep, d({ title: "Loja Z", funnel_id: "890331", value: 2000, end_time: "2026-12-03T15:00:00Z" }), d({ title: "Paulo closer", funnel_id: "909368", owner_id: P, owner_name: "Paulo Ricardo", value: 3050.77, end_time: "2026-12-04T15:00:00Z" })];
  const depois = CS.vendasPorSdr(rows, per);
  const antes = CS.vendasPorSdr(rows.map((r) => ({ ...r, via_cs: null })), per);
  assert.deepEqual(antes[P], { valor: 3050.77, n: 1 }); assert.deepEqual(antes[F], { valor: 2000 + 1007.74, n: 2 });
  assert.equal(depois[P].valor, 3050.77 + 1007.74, "dezembro: Sucesso do Cliente R$ 3.050,77 + R$ 1.007,74 = R$ 4.058,51"); assert.equal(depois[P].n, 2);
  assert.equal(depois[F].valor, 2000, "Felipe perde exatamente R$ 1.007,74");
  assert.ok(Math.abs(depois[P].valor + depois[F].valor - (antes[P].valor + antes[F].valor)) < 1e-9, "total nunca muda");
  assert.equal(Math.round((depois[P].valor) * 100) / 100, 4058.51);
});
test("15/12 repasse do FELIPE (negócio passado pelo Felipe) NÃO é do Sucesso do Cliente: sem via_cs fica no Felipe", () => {
  const sdrFel = d({ title: "Loja do Felipe (SDR)", funnel_id: "916712", owner_id: F, owner_name: "Felipe", end_time: "2026-12-02T10:00:00Z" });
  const repFel = d({ title: "Loja do Felipe — Reativação 75+", funnel_id: "909368", value: 800, end_time: "2026-12-09T10:00:00Z" });   // o sincronizador não marca (chave do Felipe)
  const r = CS.vendasPorSdr([sdrFel, repFel], per);
  assert.deepEqual(r[F], { valor: 800, n: 1 }); assert.deepEqual(r[P], { valor: 0, n: 0 });
});
test("15/12 negócio passado pelo Paulo ainda ABERTO / perdido / valor 0 / abaixo de R$ 10: não é venda, não entra em nenhuma linha", () => {
  const rows = [droSdr, desce({ via_cs: 1, status: "ongoing", value: 900, end_time: null }), desce({ via_cs: 1, status: "lost", value: 900, lost_reason_name: "Sem interesse" }),
    desce({ via_cs: 1, value: 0 }), desce({ via_cs: 1, value: 9.99 })];
  assert.deepEqual(CS.vendasPorSdr(rows, per), { [F]: { valor: 0, n: 0 }, [P]: { valor: 0, n: 0 } });
  const r = CS.calc(rows, per); assert.equal(r.viaRep.n, 0); assert.equal(r.viaRep.valor, 0);
});
test("15/12 filtros de período: só entra na janela do ganho (data_real_evento, senão end_time; nunca won_at); fronteiras inclusivas", () => {
  const nov = desce({ via_cs: 1, value: 700, end_time: "2026-11-30T15:00:00Z" }), dez1 = desce({ via_cs: 1, value: 100, end_time: "2026-12-01T15:00:00Z" });
  const dez31 = desce({ via_cs: 1, value: 200, end_time: "2026-12-31T15:00:00Z" }), jan = desce({ via_cs: 1, value: 400, end_time: "2027-01-01T15:00:00Z" });
  const real = desce({ via_cs: 1, value: 50, end_time: "2026-11-02T10:00:00Z", data_real_evento: "2026-12-10", won_at: "2026-01-01T00:00:00Z" });
  const rows = [nov, dez1, dez31, jan, real];
  assert.equal(CS.vendasPorSdr(rows, per)[P].valor, 100 + 200 + 50);
  assert.equal(CS.vendasPorSdr(rows, { from: "2026-11-01", to: "2026-11-30" })[P].valor, 700);
  assert.equal(CS.vendasPorSdr(rows, { from: "2026-01-01", to: "2026-01-31" })[P].valor, 0);
  assert.equal(CS.calc(rows, per).viaRep.valor, 350);
});
test("15/12 duas chaves apontando para o MESMO negócio: o sincronizador grava uma marca só; no Dash a venda conta uma vez", () => {
  const x = desce({ via_cs: 1, value: 1000, end_time: "2026-12-10T10:00:00Z" });
  assert.equal(CS.vendasPorSdr([x], per)[P].n, 1);
  assert.equal(CS.viaCsIds([x, { ...x }]).size, 1);
});
test("15/12 viaCsIds: ids como texto, só marcados, vazio/nulo não quebram", () => {
  assert.deepEqual([...CS.viaCsIds([droRep, desce({ via_cs: null }), droSdr])], ["47647271"]);
  assert.equal(CS.viaCsIds(null).size, 0); assert.equal(CS.viaCsIds([]).size, 0);
});
test("15/12 filtro por SDR (se algum dia voltar): a venda passada pelo Paulo vai com o Paulo; 'todos' devolve o mesmo array; soma fecha", () => {
  const rows = [droSdr, droRep, desce({ value: 300 })];
  assert.equal(CS.filtraSdr(rows, "todos"), rows);
  assert.ok(CS.filtraSdr(rows, P).includes(droRep) && !CS.filtraSdr(rows, F).includes(droRep));
  assert.equal(CS.filtraSdr(rows, P).length + CS.filtraSdr(rows, F).length, rows.length);
  assert.deepEqual(CS.contaPorSdr(rows, (x) => x.status === "won" && x.funnel_id === "909368"), { [F]: 1, [P]: 1 });
});
test("15/12 aba Sucesso do Cliente: cartão 'Vendas dos representantes em lojas que o Paulo passou' com a Droganova, link do Agendor e período anterior", () => {
  const r = CS.calc([droSdr, droRep], per);
  assert.equal(r.viaRep.n, 1); assert.equal(r.viaRep.valor, 1007.74); assert.equal(r.viaRep.lista[0].rep, "Washington");
  const h = CS.html(r, CS.calc([droSdr, droRep], { from: "2026-11-01", to: "2026-11-30" }), { rotulo: "Dez" });
  assert.match(h, /Vendas dos representantes em lojas que o Paulo passou/); assert.match(h, /DROGANOVA/); assert.match(h, /id=47647271/); assert.match(h, /14\/12\/2026/);
  assert.match(CS.html(CS.calc([], per), null, {}), /Nenhuma venda de representante em loja passada pelo Paulo/);
});
test("15/12 a venda do representante NÃO entra em 'Vendas do Paulo como closer' (que é só dono Paulo) nem em Qualificados", () => {
  const r = CS.calc([droSdr, droRep], per);
  assert.equal(r.via.n, 0); assert.equal(r.qualificados.n, 1); assert.equal(r.qualificados.valor, 0);
});
for (const [nome, html] of [["celular/PC", htmlM], ["telão", htmlT]]) {
  test(nome + ": 15/12 (#6350) hero: a divisão Felipe x Sucesso do Cliente usa só cs.js vendasPorSdr (regra única, com via_cs); a linha de cima não separa mais; cs.js com versão nova no cache", () => {
    assert.match(html, /CS\.vendasPorSdrItens\(/); assert.ok(!/_viaCsIds/.test(html), "a cópia local da regra saiu do hero (#6350)");
    assert.match(html, /cs\.js\?v=20261215b/);
  });
}
test("15/12 sdr2.js (aba SDR) NÃO atribui venda a SDR: só negócios cujo DONO é SDR; nenhuma cópia da regra nova lá", () => {
  const src = readFileSync(new URL("../dash/geral/sdr2.js", import.meta.url), "utf8");
  assert.ok(!/via_cs|viaCs/.test(src));
});

// ===== 15/12/2026 (Robert #6352) aba Sucesso do Cliente: "Vendas diretas" = TODA venda do Paulo (dono 1007805) em Arena/Pós-venda/Reativação (>= R$ 10) + venda direta do funil SDR (> 0) =====
const droSilva = d({ id: 47513786, title: "DROGA SILVA — Reativação 75+", funnel_id: "909368", owner_id: P, owner_name: "Paulo Ricardo", value: 3050.77, end_time: "2026-12-04T19:54:17Z", created_at: "2026-12-01T10:00:00Z" });
test("15/12 #6352 Droga Silva (dono Paulo, Reativação) + Droganova (via_cs): Vendas diretas 1 · R$ 3.050,77; via representante 1 · R$ 1.007,74; total R$ 4.058,51 = Por SDR", () => {
  const rows = [droSilva, droSdr, droRep, d({ title: "Loja Z", funnel_id: "890331", value: 2000, end_time: "2026-12-03T15:00:00Z" })];
  const r = CS.calc(rows, per);
  assert.equal(r.vd.n, 1); assert.equal(r.vd.valor, 3050.77); assert.equal(r.vd.lista[0].id, 47513786);
  assert.equal(r.viaRep.n, 1); assert.equal(r.viaRep.valor, 1007.74);
  assert.equal(r.total.n, 2); assert.equal(Math.round(r.total.valor * 100) / 100, 4058.51);
  assert.ok(Math.abs(r.total.valor - CS.vendasPorSdr(rows, per)[P].valor) < 1e-9, "total da aba = Sucesso do Cliente do Por SDR");
  assert.equal(r.total.n, CS.vendasPorSdr(rows, per)[P].n);
  const h = CS.html(r, null, { rotulo: "Dez" });
  assert.match(h, /Total do Sucesso do Cliente/); assert.match(h, /R\$\s4\.058,51/); assert.match(h, /DROGA SILVA/); assert.match(h, /DROGANOVA/);
});
test("15/12 #6352 venda direta do funil SDR (valor > 0) e venda do Paulo em Pós-venda/Arena também entram; nenhum negócio em duas contas", () => {
  const sdrVd = d({ title: "Loja E", funnel_id: "916712", owner_id: P, value: 1500, end_time: "2026-12-06T15:00:00Z" });
  const posv = d({ title: "Loja P", funnel_id: "907387", owner_id: P, owner_name: "Paulo Ricardo", value: 500, end_time: "2026-12-02T15:00:00Z" });
  const arena = d({ title: "Loja A2", funnel_id: "890331", owner_id: P, owner_name: "Paulo Ricardo", value: 800, end_time: "2026-12-07T15:00:00Z" });
  const rows = [sdrVd, posv, arena, droRep];
  const r = CS.calc(rows, per);
  assert.equal(r.vd.n, 3); assert.equal(r.vd.valor, 2800); assert.equal(r.vdSdr.n, 1);
  assert.equal(r.total.valor, 2800 + 1007.74);
  const ids = r.vd.lista.map((x) => x.id).concat(r.viaRep.lista.map((x) => x.id)); assert.equal(new Set(ids).size, ids.length);
  assert.ok(Math.abs(r.total.valor - CS.vendasPorSdr(rows, per)[P].valor) < 1e-9);
});
test("15/12 #6352 fora das contas: aberto, perdido, valor 0, < R$ 10, outro dono sem via_cs, fora do período; 0 e null honestos", () => {
  const rows = [d({ funnel_id: "909368", owner_id: P, status: "ongoing", value: 900 }), d({ funnel_id: "909368", owner_id: P, status: "lost", value: 900, end_time: "2026-12-03T10:00:00Z" }),
    d({ funnel_id: "909368", owner_id: P, value: 0, end_time: "2026-12-03T10:00:00Z" }), d({ funnel_id: "909368", owner_id: P, value: 9.99, end_time: "2026-12-03T10:00:00Z" }),
    d({ funnel_id: "909368", value: 700, end_time: "2026-12-03T10:00:00Z" }), d({ funnel_id: "909368", owner_id: P, value: 700, end_time: "2026-11-30T10:00:00Z" })];
  const r = CS.calc(rows, per); assert.equal(r.vd.n, 0); assert.equal(r.total.n, 0); assert.equal(r.total.valor, 0);
  assert.equal(CS.vendasPorSdr(rows, per)[P].valor, 0);
  assert.equal(CS.calc(rows, { from: "2026-11-01", to: "2026-11-30" }).vd.valor, 700);
});
test("15/12 #6352 conferência dos outros cartões: Qualificados/Perdidos/Cadência só olham o funil SDR do Paulo (ganho com valor 0, perdido, em andamento); venda do Paulo no Arena não vira qualificado", () => {
  const rows = [droSilva, droSdr, droRep];
  const r = CS.calc(rows, per);
  assert.equal(r.qualificados.n, 1); assert.equal(r.perdidos.n, 0); assert.equal(r.cadencia.n, 0);
});
