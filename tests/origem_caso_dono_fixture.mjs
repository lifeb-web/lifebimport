// Fixture ANÔNIMA do caso do dono (16/12/2026): mesma forma do mês de dezembro, nomes e valores inventados. Usada por tests/origem_recon.test.mjs e telao/tests/t_origem_caso_dono.mjs.
// ── fixture anônima com a MESMA forma do caso do dono (dezembro, 23 vendas): 5 inbound do Arena (2 com end_time só com a data do dia 01 = meia-noite UTC), 1 outbound, 1 SuperAgos,
// 8 reposições, 1 reativação do representante, 7 reativações via Paulo (Sucesso do Cliente). Nomes/valores são inventados.
let nid = 100; const stAr = "3771722", stPv = "3861835", stRe = "3872291";
const base = (o) => Object.assign({ id: nid++, title: "Negócio " + nid, owner_id: "977506", owner_name: "X", status: "won", origin: "outbound", origem_especial: null, frozen: 0, created_at: "2026-11-01T10:00:00Z", data_real_evento: null, via_cs: null, value: 1000 }, o);
const dia = (d, hh) => `2026-12-${d}T${hh || "00:00:00"}.000Z`;
export function fixtura() {
  const r = [];
  const arena = (origin, v, d, esp, opt) => { const o = base(Object.assign({ funnel_id: "890331", stage_id: stAr, origin, origem_especial: esp || null, value: v, end_time: dia(d), closed_at: dia(d), won_at: dia(d, "14:00:00") }, opt)); r.push(o); return o; };
  arena("inbound", 1050, "14"); arena("inbound", 2147.57, "07"); arena("inbound", 2361.48, "01"); arena("inbound", 2934.66, "01"); arena("inbound", 565.15, "15");
  arena("outbound", 2200, "15"); arena("outbound", 6498.65, "03", "superagos");
  const pv = (origin, v, d, esp) => r.push(base({ funnel_id: "907387", stage_id: stPv, origin, origem_especial: esp || null, value: v, end_time: dia(d), closed_at: dia(d), won_at: dia(d, "15:00:00") }));
  pv("inbound", 1076.4, "15"); pv("outbound", 1495.74, "16"); pv("outbound", 2985.48, "16"); pv("outbound", 821.09, "07"); pv("outbound", 1592.83, "11", "superagos"); pv("inbound", 3511.79, "16"); pv("inbound", 1565.37, "15"); pv("outbound", 1980.72, "15");
  r.push(base({ funnel_id: "909368", stage_id: stRe, value: 1635.81, end_time: dia("07"), closed_at: dia("07"), won_at: dia("15", "19:00:00") }));
  for (let i = 0; i < 7; i++) r.push(base({ funnel_id: "909368", stage_id: stRe, value: 1000 + i, via_cs: 1, end_time: dia("08"), closed_at: dia("08"), won_at: dia("15", "19:30:00") }));
  // ruído que NÃO é venda do período: SDR (qualificação, valor 0), perdido, aberto, venda de outubro
  r.push(base({ funnel_id: "916713", stage_id: "3910408", value: 0, end_time: dia("10"), closed_at: dia("10") }));
  r.push(base({ funnel_id: "890331", stage_id: stAr, status: "lost", end_time: dia("10"), closed_at: dia("10") }));
  r.push(base({ funnel_id: "890331", stage_id: stAr, status: "won", value: 22597.42, end_time: "2026-10-20T00:00:00.000Z", closed_at: "2026-10-20T00:00:00.000Z", won_at: "2026-10-20T13:00:00.000Z" }));
  return r;
}
