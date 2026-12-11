// 11/12/2026 (Robert #5730): cartão "Ganho no período" mostra "+ Sucesso do Cliente" (nunca o nome do SDR) com TODAS as vendas
// do SDR de Sucesso do Cliente (dono 1007805): reativação/reposição que ele fechou + venda direta. Sai de Reposições; Total igual.
// Roda com: node --test tests/hero_cs.test.mjs (sem rede; extrai a função do próprio HTML do Dash e do telão)
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const arqs = { dash: "../dash/geral/index.html", telao: "../dash/geral/telao/index.html" };
const brl = (n) => "R$ " + n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function roda(html, ltv, vendas) {
  const ini = html.indexOf("function renderHeroRepoBreakdown_("); const fim = html.indexOf("\n}\n", ini) + 3;
  const corpo = html.slice(ini, fim); const E = {};
  const el = (id) => (E[id] = E[id] || { style: {}, textContent: "" });
  const fn = new Function("el", "fmtMoney", "computeLtvData", "_rowsSdr_", "todayLocalStr", "VENDA_DIRETA_DONO_", "window",
    "let _rawDeals = [1], _period = 'month', _originMode = 'all', _customFrom = null, _customTo = null, _data = null, _vdVendas_ = [];\n" + corpo + "\nreturn renderHeroRepoBreakdown_;")(
    el, brl, () => ltv, () => [], () => "2026-12-11", "1007805", {});
  fn(vendas); return E;
}
const W = (repId, value, vd) => ({ repId, value, vd: !!vd });
const casos = [
  // [nome, recentWon, repoValor (kpis.ganhoValor, sem venda direta), vd, vendas Arena, esperado {repo, cs, n}]
  ["print do Robert 11/12 (Droga Silva R$ 3.100 do Paulo dentro de Reposições)", [W(977506, 8700.88), W(1007805, 3100)], 11800.88, null, 14314.37, { repo: 8700.88, cs: 3100, n: 1 }],
  ["venda direta + reativação do Paulo", [W(1007805, 3100), W(1007805, 500, true), W(977487, 200)], 3300, { cont: 1, valor: 500 }, 1000, { repo: 200, cs: 3600, n: 2 }],
  ["sem venda do Paulo", [W(977506, 900), W(976405, 100)], 1000, { cont: 0, valor: 0 }, 50, { repo: 1000, cs: 0, n: 0 }],
  ["só venda direta", [W(1007805, 700, true)], 0, { cont: 1, valor: 700 }, 0, { repo: 0, cs: 700, n: 1 }],
  ["repId como texto e nulo", [W("1007805", 10), W(null, 5)], 15, null, 0, { repo: 5, cs: 10, n: 1 }],
  ["vazio", [], 0, null, 0, { repo: 0, cs: 0, n: 0 }],
];
for (const [qual, arq] of Object.entries(arqs)) {
  const html = readFileSync(new URL(arq, import.meta.url), "utf8");
  test(qual + ": rótulo 'Sucesso do Cliente', sem nome do SDR no cartão", () => {
    const i = html.indexOf('id="hero-vd-item"'); const lin = html.slice(html.lastIndexOf("<span", i), html.indexOf("</span>", html.indexOf('id="hero-vd-n"', i)));
    assert.match(lin, /\+ Sucesso do Cliente/); assert.doesNotMatch(lin.replace(/title="[^"]*"/, ""), /Paulo/);
    const j = html.indexOf('id="hero-sdr-item"'); const sdr = html.slice(j, html.indexOf("</span>", j)).replace(/title="[^"]*"/, "");
    assert.match(sdr, /Sucesso do Cliente <b id="hero-sdr-paulo">/); assert.doesNotMatch(sdr, /Paulo </);
  });
  for (const [nome, won, repo, vd, vendas, esp] of casos) test(qual + ": " + nome, () => {
    const E = roda(html, { kpis: { ganhoValor: repo }, recentWon: won, vd: vd ? { ...vd, lista: [] } : null }, vendas);
    assert.equal(E["hero-repo-val"].textContent, brl(esp.repo)); assert.equal(E["hero-vd-val"].textContent, brl(esp.cs));
    assert.equal(E["hero-vd-n"].textContent, esp.n + (esp.n === 1 ? " venda" : " vendas"));
    assert.equal(E["hero-repo-total-val"].textContent, brl(vendas + repo + (vd ? vd.valor : 0)), "Total não muda");
  });
}
