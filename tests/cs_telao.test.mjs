// 15/12/2026: aba SUCESSO no telão (htmlTv de dash/geral/cs.js). Roda com: TZ=UTC node --test tests/cs_telao.test.mjs. Sem rede.
// Garante: o telão mostra os MESMOS números e as MESMAS linhas do celular/PC (html), cabeçalho = quantidade de linhas, 2 páginas, nada de "Mostrando X de Y",
// e que o desenho do celular/PC (mode 'm') não foi tocado (html() continua sem data-pg e sem classes do telão).
import { test } from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module"; import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const CS = require("../dash/geral/cs.js");
const P = "1007805"; let n = 1;
const d = (o) => ({ id: n++, title: "x", value: 0, funnel_id: "890331", owner_id: "977506", owner_name: "Washington", status: "won", stage_id: "1", stage_name: "Negociação",
  created_at: "2026-12-01T12:00:00Z", end_time: null, closed_at: null, data_real_evento: null, lost_reason_name: null, frozen: 0, origin: "outbound", via_cs: null, ...o });
const rows = [];
for (let i = 0; i < 6; i++) rows.push(d({ title: "Rep venda " + i, value: 1200.58 + i, via_cs: 1, data_real_evento: "2026-12-0" + (1 + i) }));
for (let i = 0; i < 15; i++) rows.push(d({ title: "Qualificada " + i, funnel_id: "916712", owner_id: P, owner_name: "Paulo", data_real_evento: "2026-12-" + String(1 + i).padStart(2, "0") }));
for (let i = 0; i < 12; i++) rows.push(d({ title: "VD " + i, value: 500 + i, funnel_id: "916713", owner_id: P, owner_name: "Paulo", data_real_evento: "2026-12-" + String(1 + i).padStart(2, "0") }));
for (let i = 0; i < 4; i++) rows.push(d({ title: "Perdida " + i, status: "lost", funnel_id: "916712", owner_id: P, lost_reason_name: i % 2 ? "Cadência esgotada sem resposta do lead" : "Sem interesse", data_real_evento: "2026-12-05" }));
for (let i = 0; i < 5; i++) rows.push(d({ title: "Cad " + i, status: "ongoing", funnel_id: "916712", owner_id: P, stage_name: i % 2 ? "D5 · Ligação e follow-up por WhatsApp" : "D1 · Abertura" }));
const per = { from: "2026-12-01", to: "2026-12-15" };
const r = CS.calc(rows, per, null, CS.viaCsIds(rows));
const txt = (h) => h.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");

test("telão: mesmas lojas, valores e totais do celular/PC", () => {
  const m = txt(CS.html(r, null, { rotulo: "Este mês" })), t = txt(CS.htmlTv(r, null, { rotulo: "Este mês" }));
  const lojas = rows.filter((x) => /^(Rep venda|Qualificada|VD) /.test(x.title)).map((x) => x.title);
  assert.equal(lojas.length, 33);
  for (const l of lojas) { assert.ok(m.includes(l), "celular sem " + l); assert.ok(t.includes(l), "telão sem " + l); }
  assert.ok(m.includes("R$ 1.200,58") && t.includes("R$ 1.200,58"));
  assert.equal((t.match(/Mostrando \d+ de \d+/g) || []).length, 0);
  assert.ok(/Perdidos/.test(t) && /Em cadência agora/.test(t) && /Indisponível no Dash/.test(t));
});
test("telão: o número do cabeçalho de cada lista é a quantidade de linhas", () => {
  const h = CS.htmlTv(r, null, { rotulo: "x" });
  const bloco = (id) => { const i = h.indexOf('id="' + id + '"'); assert.ok(i > 0, id); return h.slice(i, h.indexOf("</div>", i)); };
  assert.equal((bloco("cs-sc-viarep").match(/<tr><td>/g) || []).length, r.viaRep.n);
  assert.equal(r.viaRep.n, 6);
  assert.match(h, /<b>6<\/b> vendas/);
  assert.equal((bloco("cs-sc-qual").match(/<tr><td>/g) || []).length, r.qualificados.n + r.vd.n);
  assert.match(h, new RegExp("<b>" + (r.qualificados.n + r.vd.n) + "</b> itens"));
});
test("telão: 2 páginas (data-pg) e KPIs fora das páginas; celular/PC sem data-pg nem classes do telão", () => {
  const h = CS.htmlTv(r, null, {});
  assert.equal((h.match(/data-pg="1"/g) || []).length, 1); assert.equal((h.match(/data-pg="2"/g) || []).length, 1);
  assert.ok(h.indexOf('class="cs-ks"') < h.indexOf('data-pg="1"'));
  const m = CS.html(r, null, {});
  assert.ok(!/data-pg|cs-pgs|cs-ks|cs-sc" id=/.test(m));
  assert.equal(CS.html(r, null, {}), CS.html(r, null, {}));
});
test("legivel.js conhece a aba cs (2 páginas) e os cartões do cs.js; cache-bust atualizado nas duas páginas", () => {
  const lj = readFileSync(new URL("../dash/geral/telao/legivel.js", import.meta.url), "utf8");
  assert.match(lj, /PAGES = \{[^}]*cs: 2/); assert.match(lj, /\.cs-card/); assert.match(lj, /\.cs-ch\[data-x\]/);
  const t = readFileSync(new URL("../dash/geral/telao/index.html", import.meta.url), "utf8"), m = readFileSync(new URL("../dash/geral/index.html", import.meta.url), "utf8");
  assert.match(t, /cs\.js\?v=20261215c/); assert.match(m, /cs\.js\?v=20261215c/); assert.match(t, /legivel\.js\?v=20261215c/); assert.match(t, /legivel\.css\?v=20261215d/);
});
