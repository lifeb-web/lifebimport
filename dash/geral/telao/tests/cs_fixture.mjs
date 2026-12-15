// Fixture SINTETICO da aba Sucesso do Cliente (nenhum dado real). Datas dentro do mes corrente (BRT). Devolve { deals, esperado }.
import { hoje } from './rfm_fixture.mjs';
export function fixtureCs(opts = {}) {
  const T = hoje(), mes = T.slice(0, 7), diaMax = +T.slice(8, 10);
  const dia = i => mes + '-' + String(1 + (i % diaMax)).padStart(2, '0');
  const sync = new Date().toISOString(); let id = 70000000; const deals = [];
  const mk = o => { deals.push(Object.assign({ id: ++id, title: '', value: 0, stage_id: '1', stage_name: 'x', funnel_id: '890331', owner_id: 976406, owner_name: 'Rep', origin: 'outbound', status: 'won', created_at: mes + '-01T12:00:00.000Z', updated_at: sync, via_cs: null }, o)); };
  const ev = i => ({ data_real_evento: dia(i), end_time: dia(i) + 'T15:00:00.000Z' });
  const nViaRep = opts.viaRep == null ? 6 : opts.viaRep, nQ = opts.q == null ? 15 : opts.q, nVd = opts.vd == null ? 12 : opts.vd, nP = opts.perd == null ? 6 : opts.perd;
  for (let i = 0; i < nViaRep; i++) mk({ title: i === 0 ? 'Supermercado Popular' : 'Loja Repasse ' + i + ' Nome Comprido Ltda', value: i === 0 ? 1200.58 : 800 + i * 37.5, owner_id: [976406, 977487, 977488][i % 3], owner_name: ['Washington', 'Iramar', 'Flavia'][i % 3], via_cs: 1, stage_id: '3771722', closed_at: dia(i + 7) + 'T15:00:00.000Z', ...ev(i + 7) });
  for (let i = 0; i < nQ; i++) mk({ title: 'Qualificada ' + i + ' Drogaria Exemplo', value: 0, funnel_id: '916712', owner_id: 1007805, owner_name: 'Paulo', ...ev(i) });
  for (let i = 0; i < nVd; i++) mk({ title: 'Venda direta ' + i + ' Farmacia', value: 500 + i * 11.11, funnel_id: '916713', owner_id: 1007805, owner_name: 'Paulo', ...ev(i + 3) });
  const motivos = ['Cadência esgotada sem resposta do lead depois de todas as tentativas', 'Sem interesse no momento', 'Loja fechou', 'Fora do perfil'];
  for (let i = 0; i < nP; i++) mk({ title: 'Perdida ' + i, status: 'lost', funnel_id: '916712', owner_id: 1007805, owner_name: 'Paulo', lost_reason_name: motivos[i % motivos.length], data_real_evento: dia(i), end_time: dia(i) + 'T12:00:00.000Z' });
  const etapas = ['D1 · Primeiro contato', 'D5 · Ligação e follow-up por WhatsApp com a loja', 'D9 · Última tentativa antes de encerrar a cadência'];
  for (let i = 0; i < 9; i++) mk({ title: 'Em cadência ' + i, status: 'ongoing', funnel_id: '916712', owner_id: 1007805, owner_name: 'Paulo', stage_name: etapas[i % 3] });
  return { deals, esperado: { viaRep: nViaRep, qualificados: nQ, vd: nVd, perdidos: nP, cadencia: 9 } };
}
