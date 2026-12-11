// TESTE · regra do dono (10/12): repasse NÃO é qualificação. Só a etapa 'Qualificado' da Ana conta como qualificado; 'Repassado' (mesmo won) fica de fora.
// Roda só a lógica de agentes.js (usada pelo Dash e pelo telão, mesmo arquivo), sem navegador.  uso: node t_ana_qualif.mjs
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url)); const A = createRequire(import.meta.url)('../../agentes.js'); const C = A._core;
let falhas = 0, total = 0; const ok = (c, m) => { total++; if (!c) { falhas++; console.log('  FALHOU: ' + m); } };
const FUNIL = '919856';
const row = (id, etapa, status) => ({ id, funnel_id: FUNIL, stage_name: etapa, status, created_at: '2026-11-12T12:00:00Z', end_time: '2026-11-14T12:00:00Z' });
const d = C.prepDeals([row(1, 'Qualificado', 'won'), row(2, 'Repassado', 'won'), row(3, 'Repassado', 'ongoing'), row(4, 'Em conversa', 'won'), row(5, 'Qualificado', 'ongoing'), row(6, 'Encerrado', 'lost')]);
ok(d.length === 6, 'prepDeals leu os 6 negócios (funil da Ana = ' + FUNIL + ')');
const q = d.filter(C.ehQualificado).map(x => x.id), r = d.filter(C.ehRepassado).map(x => x.id);
ok(q.join() === '1,5', 'qualificados = só etapa Qualificado: ' + q);
ok(!d.find(x => x.id === 2 && C.ehQualificado(x)), 'negócio won em Repassado NÃO entra nos qualificados');
ok(C.ehQualificado(d.find(x => x.id === 1)), 'negócio em Qualificado entra');
ok(!C.ehQualificado(d.find(x => x.id === 4)), 'status won em outra etapa não qualifica');
ok(r.join() === '2,3', 'repassados contados à parte: ' + r);
// texto: nenhum lugar chama repasse/handoff de qualificado
const src = fs.readFileSync(path.join(AQUI, '../../agentes.js'), 'utf8');
ok(!/handoff/i.test(src.replace(/\/\/.*$/gm, '')), 'sem a palavra handoff nos textos');
ok(src.includes('qualificou o lead e passou ao especialista. Repasses sem qualificar não contam.') && !/com CNPJ/.test(src), 'texto novo da ajuda e do ⓘ, sem afirmar CNPJ');
ok(src.includes("O número vem do registro da Ana; \\'no Agendor\\' conta os negócios na etapa Qualificado."), 'ⓘ explica a diferença entre o número da Ana e o Agendor');
for (const f of ['../../index.html', '../index.html']) ok(fs.readFileSync(path.join(AQUI, f), 'utf8').includes('agentes.js?v=20261210a'), f + ': cache do agentes.js renovado');
console.log(falhas ? `\n${falhas} FALHA(S) de ${total}` : `\n${total}/${total}: ANA QUALIFICADO: TODOS OS TESTES PASSARAM`); process.exit(falhas ? 1 : 0);
