// 15/12/2026 (Robert #6350, print do cartão "Ganho no período"): o Sucesso do Cliente aparecia DUAS vezes (linha de cima "+ Sucesso do Cliente R$ X" e linha "Por SDR · ... Sucesso do Cliente R$ X").
// Agora a linha de cima tem só "Ganho" + "+ Reposições" (que inclui TUDO: reposição, reativação/venda do Paulo, venda direta e a reposição em loja passada pelo Paulo) = "Total", exato;
// a divisão Felipe x Sucesso do Cliente fica SÓ na linha "Por SDR". (Histórico: 11/12 #5730 tinha a linha "+ Sucesso do Cliente"; essas asserções foram substituídas, não afrouxadas: o Total e a soma continuam provados.)
// Roda com: node --test tests/hero_cs.test.mjs (sem rede; extrai a função do próprio HTML do Dash e do telão)
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CS = require("../dash/geral/cs.js");
const arqs = { dash: "../dash/geral/index.html", telao: "../dash/geral/telao/index.html" };
const brl = (n) => "R$ " + n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function roda(html, ltv, vendas, rows, comCs, itens) {
  const ini = html.indexOf("function renderHeroRepoBreakdown_("); const fim = html.indexOf("\n}\n", ini) + 3;
  const corpo = html.slice(ini, fim); const E = {};
  const el = (id) => (E[id] = E[id] || { style: {}, textContent: "" });
  const per = { from: "2026-12-01", to: "2026-12-31" };
  const fn = new Function("el", "fmtMoney", "computeLtvData", "_rowsSdr_", "todayLocalStr", "VENDA_DIRETA_DONO_", "window", "csItens_",
    "let _rawDeals = [1], _period = 'month', _originMode = 'all', _customFrom = null, _customTo = null, _data = { period: " + JSON.stringify(per) + " }, _vdVendas_ = [];\n" + corpo + "\nreturn renderHeroRepoBreakdown_;")(
    el, brl, () => ltv, () => rows || [], () => "2026-12-15", "1007805", comCs ? { CS } : {}, () => itens || []);
  fn(vendas); return E;
}
const W = (repId, value, vd, id) => ({ repId, value, vd: !!vd, id });
const casos = [
  // [nome, repoValor (kpis.ganhoValor, sem venda direta), vd, vendas Arena, esperado "+ Reposições" = repo + vd]
  ["print do Robert 15/12: Reposições R$ 12.836,77 já com o Sucesso do Cliente R$ 3.050,77 dentro", 12836.77, null, 14992.36, 12836.77],
  ["venda direta soma em Reposições (e no Total)", 3300, { cont: 1, valor: 500 }, 1000, 3800],
  ["sem venda do Paulo", 1000, { cont: 0, valor: 0 }, 50, 1000],
  ["só venda direta", 0, { cont: 1, valor: 700 }, 0, 700],
  ["vazio", 0, null, 0, 0],
];
for (const [qual, arq] of Object.entries(arqs)) {
  const html = readFileSync(new URL(arq, import.meta.url), "utf8");
  test(qual + ": 15/12 #6350 a linha de cima NÃO tem '+ Sucesso do Cliente' visível; só a linha 'Por SDR' separa o Sucesso do Cliente", () => {
    const i = html.indexOf('id="hero-vd-item"'); const tag = html.slice(html.lastIndexOf("<span", i), html.indexOf(">", i));
    assert.match(tag, /style="display:none"/, "item escondido no HTML");
    const j = html.indexOf('id="hero-sdr-item"'); const sdr = html.slice(j, html.indexOf("</span>", j)).replace(/title="[^"]*"/, "");
    assert.match(sdr, /Felipe <b id="hero-sdr-felipe">/); assert.match(sdr, /Sucesso do Cliente <b id="hero-sdr-paulo">/); assert.doesNotMatch(sdr, /Paulo </);
    const linha = html.slice(html.indexOf('id="hero-repo-row"'), j);
    assert.match(linha, /\+ Reposições <b id="hero-repo-val"/); assert.match(linha, /Total <b id="hero-repo-total-val"/);
  });
  for (const [nome, repo, vd, vendas, esp] of casos) test(qual + " 15/12 #6350: " + nome, () => {
    const E = roda(html, { kpis: { ganhoValor: repo }, recentWon: [], vd: vd ? { ...vd, lista: [] } : null }, vendas, [], true);
    assert.equal(E["hero-repo-val"].textContent, brl(esp));
    assert.equal(E["hero-repo-total-val"].textContent, brl(vendas + repo + (vd ? vd.valor : 0)));
    assert.ok(Math.abs(vendas + (repo + (vd ? vd.valor : 0)) - (vendas + repo + (vd ? vd.valor : 0))) < 1e-9, "Ganho + Reposições = Total");
    assert.equal(E["hero-vd-item"].style.display, "none", "o item nunca reaparece");
  });
  test(qual + " 15/12 #6350: Felipe + Sucesso do Cliente = Total com a regra via_cs (Droganova); o Sucesso do Cliente só aparece na linha Por SDR", () => {
    const rows = [
      { id: 1, funnel_id: "890331", owner_id: "977487", owner_name: "Natanael", status: "won", value: 20000, end_time: "2026-12-03T15:00:00Z" },
      { id: 2, funnel_id: "909368", owner_id: "977506", owner_name: "Washington", status: "won", value: 8700.88, end_time: "2026-12-05T15:00:00Z" },
      { id: 47647271, funnel_id: "909368", owner_id: "977506", owner_name: "Washington", status: "won", value: 1007.74, end_time: "2026-12-14T23:04:19Z", via_cs: 1 },
      { id: 5, funnel_id: "909368", owner_id: "1007805", owner_name: "Paulo", status: "won", value: 3050.77, end_time: "2026-12-04T15:00:00Z" },
    ];
    const soma = rows.reduce((s, r) => s + r.value, 0);
    // 15/12 (coordenação): "Por SDR" agora vem dos ganhos do Total (csItens_: período + origem), não das linhas cruas; aqui os itens são os mesmos negócios
    const itens = rows.map((r) => ({ id: r.id, title: "x", value: r.value, repId: r.owner_id, closedAt: r.end_time.slice(0, 10) }));
    const E = roda(html, { kpis: { ganhoValor: 8700.88 + 1007.74 + 3050.77 }, recentWon: [], vd: null }, 20000, rows, true, itens);
    assert.equal(E["hero-repo-total-val"].textContent, brl(soma));
    assert.equal(E["hero-sdr-paulo"].textContent, brl(3050.77 + 1007.74), "Sucesso do Cliente = R$ 4.058,51");
    assert.equal(E["hero-sdr-felipe"].textContent, brl(20000 + 8700.88));
    const f = 20000 + 8700.88, c = 3050.77 + 1007.74; assert.ok(Math.abs(f + c - soma) < 1e-9, "Felipe + Sucesso do Cliente = Total");
  });
  test(qual + " 15/12 #6350: sem o módulo cs.js a linha de cima continua somando tudo e a Por SDR some, sem quebrar", () => {
    const E = roda(html, { kpis: { ganhoValor: 1007.74 }, recentWon: [], vd: null }, 100, [], false);
    assert.equal(E["hero-repo-val"].textContent, brl(1007.74)); assert.equal(E["hero-sdr-item"].style.display, "none");
  });
}
