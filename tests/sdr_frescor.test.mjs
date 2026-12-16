// 16/12/2026: o "sincronizado em ... (atrasado)" do cabecalho da aba SDR vem do carimbo GLOBAL da sincronizacao (nao so dos negocios do funil SDR).
import { test } from "node:test"; import assert from "node:assert/strict";
import { createRequire } from "node:module"; import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const C = require("../dash/geral/sdr2.js")._core;
const agora = Date.parse("2026-12-16T05:53:00Z");           // 02:53 BRT
const velhas = [{ synced: "2026-12-16T03:55:00Z" }];        // ultimo negocio do SDR mexido as 00:55 BRT (2 h atras)
const fresco = "2026-12-16T05:50:00Z";                       // carimbo global: 3 min atras

test("negocios do SDR parados de madrugada + carimbo global fresco: sem alerta", () => {
  const r = C.frescorDe(velhas, fresco, null, agora);
  assert.equal(r.warn, false); assert.match(r.txt, /sincronizado em/); assert.ok(!/atrasado/.test(r.txt));
});
test("carimbo global velho e negocios velhos: alerta", () => {
  assert.equal(C.frescorDe(velhas, "2026-12-16T03:00:00Z", null, agora).warn, true);
});
test("sem carimbo global: mantem a regra antiga (so os negocios do SDR)", () => {
  assert.equal(C.frescorDe(velhas, null, null, agora).warn, true);
  assert.equal(C.frescorDe([{ synced: "2026-12-16T05:40:00Z" }], null, null, agora).warn, false);
});
test("carimbo global invalido e ignorado; sem nada lido avisa; leitura que falhou avisa", () => {
  assert.equal(C.frescorDe(velhas, "lixo", null, agora).warn, true);
  assert.equal(C.frescorDe([], null, null, agora).warn, true);
  const f = C.frescorDe(velhas, fresco, new Error("x"), agora); assert.equal(f.warn, true); assert.equal(f.falha, true);
});
test("os dois HTML passam getSyncStamp ao SDR2.init e o cache-bust do sdr2.js foi atualizado", () => {
  for (const f of ["../dash/geral/index.html", "../dash/geral/telao/index.html"]) {
    const h = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(h, /SDR2\.init\(\{[^}]*getSyncStamp:/s, f);
    assert.match(h, /sdr2\.js\?v=20261216b/, f);
  }
});
