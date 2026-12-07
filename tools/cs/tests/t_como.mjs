// Painel "Como é calculado" (07/12/2026). Uso: CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_como.mjs
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const req = createRequire((process.env.CS_JSDOM || '/tmp/jsd/node_modules') + '/x.js'); const { JSDOM } = req('jsdom');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
let ok = 0, bad = 0; const t = (n, c, x = '') => { if (c) ok++; else { bad++; console.log('FALHOU:', n, x); } };
const dom = new JSDOM(fs.readFileSync(ROOT + '/dash/cs/index.html', 'utf8'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/' });
const w = dom.window, d = w.document, R = w.CS.DATA.rfm;
const P = d.getElementById('cs-como');
t('painel existe, fechado e acessivel', !!P && P.hidden && P.getAttribute('role') === 'dialog' && P.getAttribute('aria-labelledby') === 'cs-como-t');
const btns = [...d.querySelectorAll('button.como')];
t('botao no KPI e no bloco de ondas', btns.length >= 2 && !!d.querySelector('#cs-kpis button.como') && !!d.querySelector('#cs-ondas button.como'), btns.length);
t('tooltip aponta para o painel', /Como é calculado/.test([...d.querySelectorAll('#cs-kpis .tip')].map(e=>e.dataset.tip).find(x=>/Referência conservadora/.test(x))));
// abre
const kb = d.querySelector('#cs-kpis button.como'); kb.click();
t('abre', !P.hidden);
const linhas = [...P.querySelectorAll('#cs-como-taxas tbody tr')];
const nSeg = Object.keys(R.taxas).length;
t('7 linhas na tabela = taxas do JSON', linhas.length === 7 && linhas.length === nSeg, linhas.length);
const fmtP = x => (x * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
for (const tr of linhas) {
  const x = R.taxas[tr.dataset.seg]; const td = [...tr.cells].map(c => c.textContent.trim());
  t('linha ' + tr.dataset.seg, !!x && td[1] === x.voltaram.toLocaleString('pt-BR') && td[2] === x.n.toLocaleString('pt-BR') && td[3] === fmtP(x.taxa_bruta) && td[4] === fmtP(x.taxa_usada), td.join('|'));
}
const txt = P.textContent;
t('base lida do JSON (fonte + dd/mm/aaaa)', txt.includes(R.fonte.replace(/(\d{4})-(\d{2})-(\d{2})/g, '$3/$2/$1')) && txt.includes('30/11/2026') && !/2026-\d\d-\d\d/.test(txt));
t('regra 3 ou mais clientes', /3 ou mais clientes/.test(txt));
t('piso, nao meta; formula', /piso/.test(txt) && /clientes × taxa de volta × valor médio por pedido/.test(txt));
t('nunca "rep" abreviado', !/\brep\b/i.test(txt));
t('conta do filtro presente', !!P.querySelector('#cs-como-conta') && /Central R\$/.test(txt));
t('tabelas dentro de .tw com rolagem propria', P.querySelectorAll('table').length === 2 && [...P.querySelectorAll('table')].every(x => x.parentElement.classList.contains('tw')));
// nenhum numero de taxa escrito a mao: o template nao contem os valores do JSON
const tpl = fs.readFileSync(ROOT + '/tools/cs/template.html', 'utf8');
t('template sem taxas escritas a mao', Object.values(R.taxas).every(x => !tpl.includes(String(x.taxa_usada).replace('.', ',')) && !tpl.includes('"voltaram":' + x.voltaram)));
// teclado: foco no fechar, Esc fecha e devolve foco
t('foco no botao fechar', d.activeElement && d.activeElement.id === 'cs-como-fechar');
d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
t('Esc fecha', P.hidden && P.innerHTML === ''); t('foco volta ao botao de origem', d.activeElement === kb);
d.querySelector('#cs-ondas button.como').click(); t('abre de novo pelo bloco de ondas', !P.hidden);
d.getElementById('cs-como-fechar').click(); t('botao Fechar fecha', P.hidden);
// filtro com menos de 3 clientes: aviso, sem R$
d.getElementById('cs-como-fechar')?.click();
{ const dom2 = new JSDOM(fs.readFileSync(ROOT + '/dash/cs/index.html', 'utf8'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/' });
  const w2 = dom2.window, d2 = w2.document;
  const C = w2.CS; let cid = null; const cu = C.DATA.rfm.cubo;
  outer: for (const r of cu.reps) for (const c of cu.cidades) { C.filtrar({ rep: [r.k], cidade: [c.k] }, true); const l = C.total().l; if (l >= 1 && l < 3) { cid = r.k + "|" + c.k; break outer; } }
  t('achou cidade com 1-2 clientes na lista', !!cid);
  d2.querySelector('#cs-kpis button.como').click(); const P2 = d2.getElementById('cs-como');
  t('filtro sem lista: aviso e sem conta em R$', /menos de 3 clientes/.test(P2.textContent) && !P2.querySelector('#cs-como-conta') && !/Central R\$/.test(P2.textContent), P2.textContent.slice(-200)); }
console.log(`t_como: ${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
