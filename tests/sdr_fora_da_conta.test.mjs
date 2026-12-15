// 15/12/2026 (Robert #6425): motivo "Reposição feita antes da qualificação" = como "Duplicado" na aba SDR (fora da conta, conta como finalizado).
import { test } from "node:test"; import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const C = require("../dash/geral/sdr2.js")._core;
let id = 1;
const mk = (o) => Object.assign({ id: id++, title: "N" + id, stage_id: 1, stage_name: "D1 · Primeiro contato", funnel_id: "916712", owner_id: "976405", origin: "outbound", origem_especial: null, status: "ongoing", created_at: "2026-10-21T13:00:00Z", end_time: null, lost_reason_name: null, synced_at: "2026-10-29T14:00:00Z" }, o || {});
const perdido = (m) => mk({ status: "lost", data_real_evento: "2026-10-27", end_time: "2026-10-27T15:00:00Z", lost_reason_name: m });
const ganho = () => mk({ status: "won", data_real_evento: "2026-10-27", end_time: "2026-10-27T15:00:00Z" });
const per = { from: "2026-10-20", to: "2026-10-29", label: "t" };
const calc = (brutas) => C.calcular(C.prep(brutas, {}), per, { sdr: "", funil: "", origem: "", glob: "both" }, "d", {});

test("reconhecimento: exato, caixa, sem acento, espaços, complemento; outros motivos não", () => {
  for (const m of ["Duplicado", " duplicado ", "DUPLICADO", "Reposição feita antes da qualificação", "reposicao FEITA antes da qualificacao", "  REPOSIÇÃO FEITA ANTES DA QUALIFICAÇÃO ", "Reposição feita antes da qualificação (Paulo)"])
    assert.equal(C.ehDuplicado(m), true, m);
  for (const m of ["Sem interesse", "Cadência esgotada", "Reposição feita", "Feita antes da qualificação", "Duplicados x", "", null, undefined])
    assert.equal(C.ehDuplicado(m), false, String(m));
});

test("novo motivo: fora de perdidos e conversão, conta em finalizados, invariante fecha", () => {
  const base = [ganho(), ganho(), perdido("Sem interesse"), perdido("Cadência esgotada"), perdido("Duplicado")];
  const a0 = calc(base).ag;
  const a1 = calc(base.concat([perdido("Reposição feita antes da qualificação"), perdido("reposicao feita antes da qualificacao")])).ag;
  assert.equal(a1.pm, a0.pm); assert.equal(a1.ps, a0.ps);
  assert.equal(a1.pd, a0.pd + 2);
  assert.equal(a1.qc, a0.qc);
  assert.equal(a1.conv, a0.conv); assert.equal(a1.convGeral, a0.convGeral);
  assert.equal(a1.lostD.length, a0.lostD.length + 2);
  assert.equal(a1.pm + a1.ps + a1.pd, 1 + 1 + 3);
  const f = C.conferir(C.prep(base.concat([perdido("Reposição feita antes da qualificação")]), {}), null, per).fin;
  assert.equal(f.cartao, 2 + 1 + 1 + 2, "finalizados incluem os dois fora da conta");
  assert.equal(f.cartao, f.partes); assert.equal(f.cartao, f.direto);
  assert.equal(f.perdasTab, f.lDir, "perdidos + esgotados + fora da conta = total fechado como perdido");
});

test("Duplicado continua igual", () => {
  const a = calc([ganho(), perdido("Duplicado"), perdido("Sem perfil")]).ag;
  assert.equal(a.pd, 1); assert.equal(a.pm, 1); assert.equal(a.qc, 1);
});
