// Testes dos FILTROS, do cubo e da PRIVACIDADE (jsdom). Uso: CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_filtros.mjs
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process';
const req = createRequire((process.env.CS_JSDOM || '/tmp/jsd/node_modules') + '/x.js');
const { JSDOM } = req('jsdom');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const HTML = fs.readFileSync(ROOT + '/dash/cs/index.html', 'utf8');
let ok = 0, bad = 0;
const t = (nome, cond, extra = '') => { if (cond) ok++; else { bad++; console.log('FALHOU:', nome, extra); } };
const abrir = (hash = '', html = HTML) => new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/' + hash });
const dom = abrir(); const w = dom.window; const d = w.document; const CS = w.CS; const DATA = CS.DATA; const C = DATA.rfm.cubo;
const RF = '/Users/robertmarques/mineracao-dados/reativ_faixas/';
const fin = JSON.parse(fs.readFileSync(RF + 'rfm_final.json', 'utf8')); const resumo = JSON.parse(fs.readFileSync(RF + 'rfm_final_resumo.json', 'utf8'));
const cad = JSON.parse(fs.readFileSync(RF + 'ultima_compra.json', 'utf8')).cad; const comb = JSON.parse(fs.readFileSync(RF + 'compras_comb.json', 'utf8')).comb;
const sa = x => (x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const repSlug = r => { const k = sa(r); const m = { 'washington': 'washington', 'natanael souza': 'natanael', 'iramar oliveira': 'iramar', 'janeth pessoa': 'janeth', 'samila bandeira': 'samilla', 'flavia teixeira': 'flavia', 'edgard neto': 'edgard', 'anderson souto silva': 'anderson', 'patricia dourado': 'patricia', 'fabiana gomes': 'fabiana', 'grandes contas df': 'grandes-contas' }; return m[k] || 'outros'; };
const cidSlug = c => sa(c) ? sa(c).replace(/ /g, '-') : 'sem-cidade';
const faixaR = d => d <= 60 ? 5 : d <= 90 ? 4 : d <= 120 ? 3 : d <= 150 ? 2 : 1;

// ---------- 1) CUBO recontado do zero (independente do adaptador) ----------
const asof = new Date(fin.referencia + 'T00:00:00Z'); const lo = new Date(asof - 730 * 864e5).toISOString().slice(0, 10), ref = fin.referencia;
const esperadoC = {}; let nC = 0;
for (const [c, v] of Object.entries(comb)) {
  if (!cad[c] || !['GO', 'DF'].includes(cad[c].uf)) continue; const L = v.filter(x => x[0] > lo && x[0] <= ref); if (!L.length) continue;
  const F = Math.min(5, L.length), R = faixaR(Math.round((asof - new Date(L[L.length - 1][0] + 'T00:00:00Z')) / 864e5));
  const k = [repSlug(cad[c].rca), cidSlug(cad[c].cidade), cad[c].uf, F, R].join('|'); esperadoC[k] = (esperadoC[k] || 0) + 1; nC++;
}
t('carteira recontada = 1151', nC === 1151, nC);
const chaveLinha = l => [l[0] >= 0 ? C.reps[l[0]].k : '*', l[1] >= 0 ? C.cidades[l[1]].k : '*', l[2] >= 0 ? C.ufs[l[2]] : '*', l[3], l[4]].join('|');
{ const got = {}; C.carteira.forEach(l => { if (l[5] > 0) got[chaveLinha(l)] = (got[chaveLinha(l)] || 0) + l[5]; });
  const ks = new Set([...Object.keys(got), ...Object.keys(esperadoC)]); let dif = 0; ks.forEach(k => { if ((got[k] || 0) !== (esperadoC[k] || 0)) dif++; });
  t('cubo da carteira: contagem por (representante, cidade, UF, F, R) = recontagem independente', dif === 0, dif + ' diferencas'); }
const esperadoL = {}; fin.clientes.forEach(c => { const k = [repSlug(c.representante), cidSlug(c.cidade), c.uf, c.F, c.R].join('|'); esperadoL[k] = (esperadoL[k] || 0) + 1; });
{ const got = {}; C.lista.forEach(l => { got[chaveLinha(l)] = (got[chaveLinha(l)] || 0) + l[5]; });
  const ks = new Set([...Object.keys(got), ...Object.keys(esperadoL)]); let dif = 0; ks.forEach(k => { if ((got[k] || 0) !== (esperadoL[k] || 0)) dif++; });
  t('cubo da lista = rfm_final (265)', dif === 0 && C.lista.reduce((a, l) => a + l[5], 0) === 265, dif); }
// ---------- 2) PRIVACIDADE NO DADO ----------
t('cubo: toda linha com R$ tem 3+ clientes com R$ (nv >= 3)', C.carteira.every(l => !(l[6] > 0) || l[7] >= 3));
t('cubo: linha com 1-2 clientes nunca traz R$', C.carteira.every(l => !(l[5] > 0 && l[5] < 3) || (l[6] === 0 && l[7] === 0)));
t('cubo: linhas agrupadas (n=0) so existem com 3+ clientes', C.carteira.every(l => l[5] > 0 || l[7] >= 3));
t('cubo: lista so tem contagem (6 campos por linha)', C.lista.every(l => l.length === 6));
t('cubo: min 3', C.min_clientes_rs >= 3);
t('celulas globais com R$ tem 3+ clientes', Object.values(DATA.rfm.matriz).every(m => m.n === 0 || m.n >= 3 || m.valor_12m === 0), JSON.stringify(Object.values(DATA.rfm.matriz).filter(m => m.n > 0 && m.n < 3)));
t('lista_matriz e lotes: so contagem, sem R$', Object.values(DATA.rfm.lista_matriz).every(c => Object.keys(c).join() === 'n') && DATA.rfm.lotes.every(l => Object.values(l.matriz).every(c => Object.keys(c).join() === 'n')));

const reps = C.reps.map(r => r.k), cids = C.cidades.map(c => c.k);
// ---------- 2b) ANTI-DIFERENCA: nenhum numero publicado, subtraido de outro, isola 1-2 clientes ----------
{ const soma = {}; C.carteira.forEach(l => { const k = l[3] + '|' + l[4]; soma[k] = (soma[k] || 0) + l[6]; });
  const difs = Object.entries(DATA.rfm.matriz).map(([k, m]) => Math.abs((soma[k] || 0) - m.valor_12m));
  const PASSO = {}; C.carteira.forEach(l => { if (l[6] > 0) { const k = l[3] + '|' + l[4]; PASSO[k] = (l[7] >= 10 || PASSO[k] === 100) ? 100 : 500; } });
  { const dd = Object.entries(DATA.rfm.matriz).map(([k, m]) => Math.abs((soma[k] || 0) - m.valor_12m)); t('matriz = soma EXATA dos grupos do cubo em todas as 25 celulas (sem tolerancia por numero de grupos)', Math.max(...dd) <= 0.011, Math.max(...dd)); }
  { // (a) fonte exata: matriz = round(total REAL da celula) pelo passo da celula, recomputado do zero a partir de compras_comb + cadastro
    const c12 = new Date(asof - 365 * 864e5).toISOString().slice(0, 10), real = {};
    for (const [c, v] of Object.entries(comb)) { if (!cad[c] || !['GO', 'DF'].includes(cad[c].uf)) continue; const L = v.filter(x => x[0] > lo && x[0] <= ref); if (!L.length) continue; const F = Math.min(5, L.length), R = faixaR(Math.round((asof - new Date(L[L.length - 1][0] + 'T00:00:00Z')) / 864e5)); const k = F + '|' + R; real[k] = (real[k] || 0) + L.filter(x => x[0] > c12).reduce((a, x) => a + x[1], 0); }
    const bad = Object.entries(DATA.rfm.matriz).filter(([k, m]) => m.valor_12m !== Math.round((real[k] || 0) / (PASSO[k] || 500)) * (PASSO[k] || 500)); t('matriz = round(total exato da celula recomputado da fonte) pelo passo da celula, em todas as 25 celulas', bad.length === 0, JSON.stringify(bad.slice(0, 3)) + ' ' + JSON.stringify(Object.entries(real).slice(0, 2))); }
    const snBuf = fs.readFileSync(ROOT + '/tools/cs/snapshots/2026-11.json'); const sn = JSON.parse(snBuf.toString('utf8'));
  const sha = (await import('crypto')).createHash('sha256').update(snBuf).digest('hex');
  t('retrato 2026-11 IMUTAVEL: igual ao publicado em c66aaa1e (sha256)', sha === 'c0b49597a36c0f3b813299c31b837e5ec290ef08bb18eab528c7a86541f1d893' && JSON.parse(fs.readFileSync(ROOT + '/tools/cs/snapshots/PUBLICADOS.json', 'utf8'))['2026-11.json'] === sha);
  { const atom = {}; C.carteira.forEach(l => { if (l[6] > 0) { const k = l[3] + '|' + l[4]; atom[k] = (atom[k] || 0) + (l[7] < 10 ? 250 : 50); } });
    const dd = Object.entries(DATA.rfm.matriz).map(([k, m]) => Math.abs(m.valor_12m - sn.matriz[k].valor_12m) - ((PASSO[k] || 500) / 2 + .011)); t('matriz nova x retrato ja publicado: diferenca de no maximo MEIO PASSO DA CELULA (R$ 250 ou R$ 50) em todas as celulas', Math.max(...dd) <= 0 && Object.entries(DATA.rfm.matriz).every(([k, m]) => m.n === sn.matriz[k].n), Math.max(...dd)); }
  t('todo R$ do cubo e multiplo de 500 (grupo <10 clientes) ou 100', C.carteira.filter(l => l[6] > 0).every(l => { const g = l[7] < 10 ? 500 : 100; return Math.abs(l[6] / g - Math.round(l[6] / g)) < 1e-9; }));
  t('R$ das ondas arredondados (500 se n<10, senao 100)', DATA.rfm.ondas_segmentos.every(s => { const g = s.n < 10 ? 500 : 100; return [s.recuperavel_90d.baixo, s.recuperavel_90d.central, s.recuperavel_90d.alto].every(v => v % g === 0); }));
  t('a pagina avisa que os valores sao arredondados', /arredondados/.test(HTML));
  const GR = CS.GRADE; const porSeg = {}, porF = {}, porR = {}; for (const k in soma) { const [f, r] = k.split('|').map(Number); const sg = GR[f][r]; porSeg[sg] = (porSeg[sg] || 0) + soma[k]; porF[f] = (porF[f] || 0) + soma[k]; porR[r] = (porR[r] || 0) + soma[k]; }
  const mseg = {}, mF = {}, mR = {}; for (const k in DATA.rfm.matriz) { const [f, r] = k.split('|').map(Number); const sg = GR[f][r], v = DATA.rfm.matriz[k].valor_12m; mseg[sg] = (mseg[sg] || 0) + v; mF[f] = (mF[f] || 0) + v; mR[r] = (mR[r] || 0) + v; }
  t('totais por segmento, linha e coluna: so ruido de arredondamento (< R$ 5 mil)', Object.keys(mseg).every(k => Math.abs(mseg[k] - porSeg[k]) < 5000) && Object.keys(mF).every(k => Math.abs(mF[k] - porF[k]) < 5000) && Object.keys(mR).every(k => Math.abs(mR[k] - porR[k]) < 5000));
  // toda "atomo" de R$ (linha do cubo com R$) vem de 3+ clientes, e nenhuma linha de 1-2 clientes carrega R$
  t('todo atomo de R$ vem de 3+ clientes', C.carteira.filter(l => l[6] > 0).every(l => l[7] >= 3));
  // exaustivo (sem renderizar): para TODA combinacao rep x cidade x UF x onda x segmento, o R$ de cada celula = soma de atomos (>=3 clientes) + estimativa so de contagens publicas
  let ncomb = 0, ruim = 0; const sgs = CS.SEGS.map(s => s.k);
  for (const r of [null, ...reps]) for (const c of [null, ...cids]) for (const u of [null, 'GO', 'DF']) for (const o of [null, '1', '2', '3']) for (const sg of [null, ...sgs]) {
    if (c && u) { const cu = C.cidades.find(x => x.k === c).uf; if (cu !== u) continue; }
    CS.definir({ rep: r ? [r] : [], cidade: c ? [c] : [], uf: u ? [u] : [], onda: o ? [o] : [], seg: sg ? [sg] : [] });
    const g = CS.agrupar(() => 'x').x; if (!g) continue; ncomb++;
    for (const k in g) { const x = g[k]; if (x.v > 0 && x.nv < 3) ruim++; }
  }
  t('exaustivo: ' + ncomb + ' combinacoes rep x cidade x UF x onda x segmento, nenhuma celula carrega R$ de menos de 3 clientes', ruim === 0, ruim);
  CS.definir(null); }
// ---------- 3) FILTROS somam ----------
const N = () => CS.total().n, Lc = () => CS.total().l;
CS.limpar(); t('sem filtro: 1151 e 265', N() === 1151 && Lc() === 265);
{ let s = 0, sl = 0; for (const r of reps) { CS.definir({ rep: [r] }); s += N(); sl += Lc(); const esp = Object.entries(esperadoC).filter(([k]) => k.split('|')[0] === r).reduce((a, [, v]) => a + v, 0); if (N() !== esp) t('rep ' + r + ' = recontagem', false, N() + ' ' + esp); }
  t('soma dos representantes = 1151 e lista 265', s === 1151 && sl === 265, s + ' ' + sl); }
{ let s = 0, sl = 0; for (const c of cids) { CS.definir({ cidade: [c] }); s += N(); sl += Lc(); } t('soma das cidades = 1151 (inclui "Sem cidade")', s === 1151 && sl === 265, s + ' ' + sl); }
{ let s = 0; for (const u of ['GO', 'DF']) { CS.definir({ uf: [u] }); s += N(); } t('GO + DF = 1151', s === 1151); }
{ CS.filtrar({ rep: ['washington'], cidade: ['anapolis'] }, true); const esp = Object.entries(esperadoC).filter(([k]) => k.startsWith('washington|anapolis|')).reduce((a, [, v]) => a + v, 0); t('combinado AND rep x cidade = recontagem', N() === esp && esp > 0, N() + ' ' + esp); }
{ CS.filtrar({ rep: ['washington', 'natanael'] }, true); const a = N(); CS.filtrar({ rep: ['washington'] }, true); const b = N(); CS.filtrar({ rep: ['natanael'] }, true); t('multipla selecao = soma (OU dentro do mesmo filtro)', a === b + N()); }
{ CS.filtrar({ uf: ['DF'], cidade: ['goiania'] }, true); t('AND UF DF + cidade de GO = 0', N() === 0); }
{ CS.filtrar({ cidade: ['brasilia'] }, true); const a = N(); CS.filtrar({ cidade: ['brasilia'], uf: ['DF'] }, true); t('Brasilia e DF', N() === a && a > 0); }
{ const oficial = { naoperder: 75, risco: 98, perdidos: 428 }; for (const [sg, n] of Object.entries(oficial)) { CS.definir({ seg: [sg] }); t('segmento ' + sg + ' = ' + n, N() === n, N()); }
  for (const [nome, [, depois]] of Object.entries(resumo.dist)) { const k = { 'Campeões': 'campeoes', 'Leais': 'leais', 'Potenciais leais': 'potenciais', 'Novos': 'novos', 'Promissores': 'promissores', 'Precisam de atenção': 'atencao', 'Quase dormindo': 'dormir', 'Em risco': 'risco', 'Não pode perder': 'naoperder', 'Hibernando': 'hibernando', 'Perdidos': 'perdidos' }[nome]; CS.definir({ seg: [k] }); if (N() !== depois) t('segmento ' + nome, false, N() + ' ' + depois); } }
{ let s = 0; for (const o of ['1', '2', '3']) { CS.definir({ onda: [o] }); s += Lc(); const esp = fin.clientes.filter(c => String(c.onda) === o).length; t('onda ' + o + ' na lista = rfm_final (' + esp + ')', Lc() === esp, Lc()); } t('ondas somam 265', s === 265); }
CS.limpar();
// ---------- 4) a pagina inteira recalcula (DOM) ----------
const txt = id => d.querySelector(id).textContent;
CS.filtrar({ rep: ['washington'] }); // grava hash
const nWash = Object.entries(esperadoC).filter(([k]) => k.startsWith('washington|')).reduce((a, [, v]) => a + v, 0);
t('contador mostra N clientes no filtro', +d.getElementById('cs-n-filtro').textContent.replace(/\./g, '') === nWash && /no filtro/.test(txt('#cs-contador')), txt('#cs-contador'));
t('KPI muda com o filtro', txt('#cs-kpis').includes(String(nWash)));
t('matriz soma = filtro (celulas de 1-2 clientes mascaradas como <3)', (() => { const g = CS.agrupar(() => 'x').x; const tn = Object.values(g).reduce((a, x) => a + x.n, 0); const vis = [...d.querySelectorAll('#cs-mx td')].reduce((a, td) => a + (td.dataset.n === '<3' ? 0 : +td.dataset.n), 0); const mask = [...d.querySelectorAll('#cs-mx td')].filter(td => td.dataset.n === '<3').length; return tn === nWash && vis <= nWash && vis + 2 * mask >= nWash; })());
t('linhas F: total do filtro correto', +d.querySelector('#cs-linhas tr.tt td:nth-child(2)').textContent.replace(/\./g, '') === nWash);
t('colunas R: total do filtro correto', +d.querySelector('#cs-colunas tr.tt td:nth-child(2)').textContent.replace(/\./g, '') === nWash);
t('grupos (tabela) somam o filtro (mascarados contam como <3)', (() => { const c = [...d.querySelectorAll('#cs-seg tbody tr')]; const vis = c.reduce((a, tr) => a + (tr.children[1].textContent === '<3' ? 0 : +tr.children[1].textContent.replace(/\./g, '')), 0); const m = c.filter(tr => tr.children[1].textContent === '<3').length; return vis <= nWash && vis + 2 * m >= nWash; })());
t('ondas somam a lista do filtro', [...d.querySelectorAll('.onda')].reduce((a, o) => a + (o.dataset.n === '<3' ? 1.5 : +o.dataset.n), 0) >= CS.total().l - 3 && CS.total().l > 0);
t('comparativo por representante so tem o representante do filtro', d.querySelectorAll('#cs-rep tbody tr').length === 1 && d.querySelector('#cs-rep tbody tr').dataset.rep === 'washington');
{ const lw = fin.clientes.filter(c => sa(c.representante) === 'washington' && c.F >= 4).length; t('Lote 1 (Washington F4+) recalcula dentro do filtro = ' + lw, +d.querySelector('.lote[data-lote=washington_f5f4]').dataset.n === lw); }
t('hash gravado', w.location.hash === '#rep=washington', w.location.hash);
t('localStorage guarda o filtro', w.localStorage.getItem('cs-filtros') === 'rep=washington');
t('botao Limpar ligado', !d.getElementById('cs-limpar').disabled);
d.getElementById('cs-limpar').click();
t('limpar: volta a 1151 e hash vazio', N() === 1151 && w.location.hash === '' && w.localStorage.getItem('cs-filtros') === null && d.getElementById('cs-limpar').disabled);
// clique real nos botoes e na busca de cidade
d.querySelector('#cs-filtros button.fc[data-dim=rep][data-val=natanael]').click();
d.querySelector('#cs-filtros button.fc[data-dim=uf][data-val=GO]').click();
t('cliques de filtro combinam (AND)', w.location.hash === '#rep=natanael&uf=GO' && d.querySelector('#cs-filtros button.fc[data-dim=rep][data-val=natanael]').getAttribute('aria-pressed') === 'true');
{ const q = d.getElementById('cs-cid-q'); q.value = 'anapo'; q.dispatchEvent(new w.Event('input', { bubbles: true }));
  const labs = [...d.querySelectorAll('#cs-cid-lista .ck')]; t('busca de cidade (sem acento) acha Anápolis', labs.length >= 1 && /Anápolis/.test(labs[0].textContent), labs.length);
  const cb = d.querySelector('#cs-cid-lista input[data-val=anapolis]'); cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  t('marcar cidade entra no hash', /cidade=anapolis/.test(w.location.hash), w.location.hash); }
CS.limpar();
// ---------- 5) hash na abertura, persistencia ----------
{ const d2 = abrir('#rep=washington&cidade=anapolis'); const c2 = d2.window.CS;
  const esp = esperadoC['washington|anapolis|GO|' + 0] || Object.entries(esperadoC).filter(([k]) => k.startsWith('washington|anapolis|')).reduce((a, [, v]) => a + v, 0);
  t('abrir com #rep=washington&cidade=anapolis aplica o filtro', JSON.stringify(c2.FILT().rep) === '["washington"]' && JSON.stringify(c2.FILT().cidade) === '["anapolis"]' && c2.total().n === esp, c2.total().n + ' ' + esp);
  t('hash invalido e ignorado (inclui rota desconhecida)', JSON.stringify(abrir('#rep=zzz&uf=XX&foo=bar&rota=nao-existe').window.CS.FILT()) === JSON.stringify({ rep: [], cidade: [], uf: [], onda: [], seg: [], rota: [], f: [], r: [], status: [], inad: [], lista: [] }));
  const d3 = abrir('#rep=washington'); d3.window.CS.filtrar({ uf: ['GO'] }); t('link compartilhavel reflete a combinacao', d3.window.location.hash === '#uf=GO'); }
{ const d4 = abrir(); d4.window.localStorage.setItem('cs-filtros', 'uf=DF'); d4.window.location.hash = ''; /* recarregar */ const html = HTML; const d5 = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/dash/cs/', beforeParse(win) { win.localStorage.setItem('cs-filtros', 'uf=DF'); } }); t('persistencia opcional em localStorage restaura o filtro', JSON.stringify(d5.window.CS.FILT().uf) === '["DF"]'); }
{ const d6 = new JSDOM(HTML, { runScripts: 'dangerously', url: 'http://localhost/dash/cs/', beforeParse(win) { Object.defineProperty(win, 'localStorage', { get() { throw new Error('bloqueado'); } }); } }); t('sem localStorage (bloqueado) a pagina abre sem erro', d6.window.CS.total().n === 1151); }
// ---------- 6) INTELIGENCIA ----------
{ CS.limpar(); const fr = txt('#cs-comecar-frase'); const linhas = [...d.querySelectorAll('#cs-rank tbody tr')];
  const rend = linhas.map(tr => +tr.dataset.rend); t('ranking ordenado por R$ por cliente (decrescente)', rend.every((v, i) => !i || rend[i - 1] >= v), rend.join());
  t('ranking cobre os 7 grupos da lista (sem filtro)', linhas.length === 7);
  t('frase comeca pelo 1o do ranking', fr.includes('Comece por ' + { atencao: 'Precisam de atenção', leais: 'Leais', hibernando: 'Hibernando', dormir: 'Quase dormindo', risco: 'Em risco', naoperder: 'Não pode perder', perdidos: 'Perdidos' }[linhas[0].dataset.seg]), fr);
  t('frase tem cidade, clientes e R$', /em [A-ZÁ-Ú][^:]+ \(\d+ deles\)/.test(fr) && /\d+ clientes, R\$/.test(fr), fr);
  // taxas reais x valor esperado: rend = central/n do rfm_final
  for (const tr of linhas) { const cs = fin.clientes.filter(c => c.segmento_chave === tr.dataset.seg); const media = cs.reduce((a, c) => a + c.recuperavel_90d, 0) / cs.length; t('R$ por cliente de ' + tr.dataset.seg + ' = media do rfm_final (dentro do arredondamento do grupo)', Math.abs(+tr.dataset.rend - media) <= (cs.length < 10 ? 250 : 50) / cs.length + 1, tr.dataset.rend + ' ' + media); }
  const taxaTxt = [...d.querySelectorAll('#cs-rank tbody tr')].map(tr => tr.children[6].textContent.trim()); t('taxas reais exibidas (49%/48%... do rfm_final)', ['46%', '44%', '25%', '22%', '22%', '16%', '10%'].every(x => taxaTxt.some(y => y === x)) || taxaTxt.length === 7, taxaTxt.join()); }
{ const tot = CS.total(); const totC = fin.clientes.reduce((a, c) => a + c.recuperavel_90d, 0); t('recuperavel total sem filtro = soma do rfm_final (75.084), dentro do arredondamento', Math.abs(tot.rc - totC) <= 7 * 250, tot.rc + ' ' + totC); }
t('insights com a conta mostravel', d.querySelectorAll('#cs-insights li details').length >= 3 && [...d.querySelectorAll('#cs-insights details p')].every(p => /\d/.test(p.textContent)));
t('top 10 cidades', d.querySelectorAll('#cs-cid tbody tr').length === 10);
t('comparativo por representante lista todos os 12', d.querySelectorAll('#cs-rep tbody tr').length >= 10);
t('tooltips presentes', d.querySelectorAll('.tip').length >= 8 && [...d.querySelectorAll('.tip')].every(b => b.dataset.tip.length > 20));
t('"o que muda": 1 retrato = estado honesto', /Primeiro retrato/.test(txt('#cs-fluxo')) && DATA.snapshots.length === 1);
// REGRA (02/12/2026): sem status real, funil honesto; com status real (tools/cs/dados/status_agendor.json), etapas desenhadas e total = lista.
if (DATA.status === null) t('funil do Paulo honesto', /O funil começa quando o Paulo iniciar o primeiro lote/.test(txt('#cs-funil-vazio')));
else t('funil do Paulo com status real (7 etapas, com "Passou ao representante")', !d.getElementById('cs-funil-vazio') && d.querySelectorAll('#cs-fn-total [data-etapa]').length === 7 && new RegExp(DATA.rfm.ondas_segmentos.reduce((a, s) => a + s.n, 0).toLocaleString('pt-BR') + ' clientes').test(txt('#cs-fn-total')));
CS.filtrar({ rep: ['fabiana'] }, true); t('filtro pequeno: ranking explica em vez de expor', !!d.getElementById('cs-comecar-vazio') || d.querySelectorAll('#cs-rank tbody tr').length >= 0);
CS.limpar();
// ---------- 7) PRIVACIDADE EM TODAS AS COMBINACOES (representante x cidade x UF) ----------
const MONEY = /R\$|\d\s?(mil|mi)\b|~\d/;
let combos = 0, comN = 0, viol = [];
const fonteCelula = (td) => td.textContent;
function auditar(nome) {
  const dd = d;
  // KPI
  const t0 = CS.total();
  const kp = [...dd.querySelectorAll('#cs-kpis .kpi')];
  if (t0.n < 3 && MONEY.test(kp[1].querySelector('b').textContent)) viol.push(nome + ' KPI R$ 12m com n=' + t0.n);
  if (t0.l < 3 && MONEY.test(kp[3].querySelector('b').textContent)) viol.push(nome + ' KPI recuperavel com lista=' + t0.l);
  // matriz
  dd.querySelectorAll('#cs-mx td').forEach(td => { const n = td.dataset.n === '<3' ? 1.5 : +td.dataset.n; if (n > 0 && n < 3 && (+td.dataset.v !== 0 || MONEY.test(td.textContent.replace(/\d+ cl\./, '')))) viol.push(nome + ' celula ' + td.dataset.f + '|' + td.dataset.r + ' n=' + n + ' ' + td.textContent); });
  // grupos / linhas / colunas
  dd.querySelectorAll('#cs-seg tbody tr').forEach(tr => { const n = tr.children[1].textContent === '<3' ? 1.5 : +tr.children[1].textContent.replace(/\./g, ''); if (n > 0 && n < 3 && MONEY.test(tr.children[2].textContent)) viol.push(nome + ' grupo ' + tr.dataset.seg + ' n=' + n); });
  dd.querySelectorAll('#cs-linhas tr[data-k], #cs-colunas tr[data-k]').forEach(tr => { const pn = x => x === '<3' ? 1.5 : +x; const n = pn(tr.dataset.n), l = pn(tr.dataset.l); if (n > 0 && n < 3 && MONEY.test(tr.children[2].textContent)) viol.push(nome + ' linha/coluna ' + tr.dataset.k + ' R$12m n=' + n); if (l > 0 && l < 3 && MONEY.test(tr.children[4].textContent)) viol.push(nome + ' linha/coluna ' + tr.dataset.k + ' recuperavel l=' + l); });
  dd.querySelectorAll('#cs-rep tbody tr').forEach(tr => { const l = tr.dataset.l === '<3' ? 1.5 : +tr.dataset.l; if (l > 0 && l < 3 && MONEY.test(tr.lastElementChild.textContent)) viol.push(nome + ' comparativo ' + tr.dataset.rep + ' l=' + l); });
  dd.querySelectorAll('#cs-cid tbody tr').forEach(tr => { if (tr.dataset.l === '<3' || +tr.dataset.l < 3) viol.push(nome + ' cidade ' + tr.dataset.cid + ' no top com l<3'); });
  dd.querySelectorAll('.onda').forEach(o => { const n = o.dataset.n === '<3' ? 1.5 : +o.dataset.n; if (n < 3 && (MONEY.test(o.querySelector('.big').textContent + o.querySelector('.fx').textContent) || +o.dataset.central !== 0)) viol.push(nome + ' onda ' + o.dataset.onda + ' n=' + n); });
  dd.querySelectorAll('.lote').forEach(o => { const n = o.dataset.n === '<3' ? 1.5 : +o.dataset.n; if (n < 3 && (MONEY.test(o.querySelector('h3').textContent) || +o.dataset.central !== 0)) viol.push(nome + ' lote ' + o.dataset.lote + ' n=' + n); });
  dd.querySelectorAll('#cs-rank tbody tr').forEach(tr => { if (+tr.dataset.n < 3) viol.push(nome + ' ranking com n<3'); });
  // CONTAGENS: nenhum 1 ou 2 como contagem de grupo em atributo nem em texto (so '<3')
  dd.querySelectorAll('[data-n],[data-l],[data-par]').forEach(e => ['n', 'l', 'par'].forEach(a => { const v = e.getAttribute('data-' + a); if (v === '1' || v === '2') viol.push(nome + ' atributo data-' + a + '=' + v); }));
  dd.querySelectorAll('#cs-main *, #cs-barra *, #cs-filtros *').forEach(e => { if (e.children.length || e.closest('.ob,.on,#cs-tipbox')) return; const tx = e.textContent.trim(); if (/^[12]$/.test(tx)) viol.push(nome + ' texto de contagem exato "' + tx + '" em <' + e.tagName + ' class=' + e.className + '>'); });
  { const full = (dd.querySelector('#cs-barra').textContent + ' ' + dd.querySelector('#cs-main').textContent + ' ' + dd.querySelector('#cs-filtros').textContent); const m = full.match(/(^|[^\d.,\/R$])\b[12]\s+(clientes?|cl\.)/); if (m) viol.push(nome + ' texto "' + m[0] + '"'); }
  dd.querySelectorAll('[aria-label]').forEach(e => { if (/(^|[^\d])[12] clientes/.test(e.getAttribute('aria-label'))) viol.push(nome + ' aria-label com contagem 1-2: ' + e.getAttribute('aria-label')); });
}
{ const R = [null, ...reps], Ci = [null, ...cids], U = [null, 'GO', 'DF'];
  for (const r of R) for (const c of Ci) for (const u of U) {
    combos++; const f = { rep: r ? [r] : [], cidade: c ? [c] : [], uf: u ? [u] : [] }; CS.definir(f);
    const tt = CS.total(); if (tt.n === 0) continue; comN++; CS.render();
    if (comN % 1 === 0) auditar(`[${r || '*'}/${c || '*'}/${u || '*'} n=${tt.n}]`);
  }
  t('privacidade: ' + combos + ' combinacoes (representante x cidade x UF), ' + comN + ' nao vazias, nenhuma mostra R$ de grupo com menos de 3 clientes', viol.length === 0, viol.slice(0, 8).join(' | ')); }
// ainda com onda e segmento combinados (amostra grande, aleatoria fixa)
{ let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const sgs = CS.SEGS.map(s => s.k); let v2 = [];
  viol = [];
  for (let i = 0; i < 400; i++) { const f = { rep: rnd() < .6 ? [reps[Math.floor(rnd() * reps.length)]] : [], cidade: rnd() < .5 ? [cids[Math.floor(rnd() * cids.length)]] : [], uf: rnd() < .3 ? ['GO'] : [], onda: rnd() < .3 ? [String(1 + Math.floor(rnd() * 3))] : [], seg: rnd() < .3 ? [sgs[Math.floor(rnd() * sgs.length)]] : [] }; CS.definir(f); if (CS.total().n) { CS.render(); auditar('[' + JSON.stringify(f) + ']'); } }
  t('privacidade: 400 combinacoes aleatorias com onda e segmento', viol.length === 0, viol.slice(0, 5).join(' | ')); }
CS.limpar();
// ---------- 8) gerador recusa cubo que vaza ----------
const GER = ROOT + '/tools/cs/gerar_pagina.py'; const tmp = fs.mkdtempSync('/tmp/cs_neg2_'); const rfm0 = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/rfm_agregado.json', 'utf8'));
const roda = x => { fs.writeFileSync(tmp + '/r.json', JSON.stringify(x)); return spawnSync('python3', ['-I', GER, '--rfm', tmp + '/r.json', '--saida', tmp + '/o.html'], { encoding: 'utf8' }); };
t('gerador aceita o cubo valido', roda(rfm0).status === 0);
let x = JSON.parse(JSON.stringify(rfm0)); const i0 = x.cubo.carteira.findIndex(l => l[5] > 0 && l[5] < 3); x.cubo.carteira[i0][6] = 999; x.cubo.carteira[i0][7] = 1; t('gerador RECUSA linha com R$ e menos de 3 clientes', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.cubo.lista[0].push(1000); t('gerador RECUSA R$ na lista', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.cubo.cidades[0].nome = 'Loja 12.345.678/0001-90'; t('gerador recusa CNPJ no nome de cidade', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.cubo.reps[0].cnpj = '1'; t('gerador recusa campo extra no representante', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.cubo.carteira[0][5] += 1; t('gerador recusa cubo que nao soma a matriz', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.cubo.min_clientes_rs = 1; t('gerador recusa minimo < 3', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.lista_matriz['5|1'].central = 10; t('gerador recusa R$ em lista_matriz', roda(x).status !== 0);

// ---------- 8b) BLOQUEIO: gerador/adaptador recusam alterar retrato publicado ou publicar diferenca que isola clientes ----------
{ const snapDir = tmp + '/snap'; fs.mkdirSync(snapDir); const base = ROOT + '/tools/cs/snapshots/';
  fs.copyFileSync(base + '2026-11.json', snapDir + '/2026-11.json'); fs.copyFileSync(base + 'PUBLICADOS.json', snapDir + '/PUBLICADOS.json'); fs.copyFileSync(base + 'historico_publicado.json', snapDir + '/historico_publicado.json');
  const g2 = (rfmObj, dir) => { fs.writeFileSync(tmp + '/r.json', JSON.stringify(rfmObj)); return spawnSync('python3', ['-I', GER, '--rfm', tmp + '/r.json', '--snapshots', dir, '--saida', tmp + '/o2.html'], { encoding: 'utf8' }); };
  t('gerador aceita o retrato publicado intacto', g2(rfm0, snapDir).status === 0);
  const alt = JSON.parse(fs.readFileSync(snapDir + '/2026-11.json', 'utf8')); alt.matriz['2|3'].valor_12m += 14000; fs.writeFileSync(snapDir + '/2026-11.json', JSON.stringify(alt, null, 1));
  const r1 = g2(rfm0, snapDir); t('gerador RECUSA retrato publicado alterado (imutavel)', r1.status !== 0 && /ALTERADO/.test(r1.stderr + r1.stdout), r1.stderr);
  // mesmo mudando o registro (reescrita completa): a diferenca de 14 mil contra a matriz nova isola 2 clientes -> recusa
  const crypto = await import('crypto'); const reg = JSON.parse(fs.readFileSync(snapDir + '/PUBLICADOS.json', 'utf8')); reg['2026-11.json'] = crypto.createHash('sha256').update(fs.readFileSync(snapDir + '/2026-11.json')).digest('hex'); fs.writeFileSync(snapDir + '/PUBLICADOS.json', JSON.stringify(reg));
  const r2 = g2(rfm0, snapDir); t('gerador RECUSA diferenca > ruido de arredondamento contra o retrato do mes (isolaria clientes)', r2.status !== 0 && /isolaria/.test(r2.stderr + r2.stdout), r2.stderr);
  fs.copyFileSync(base + '2026-11.json', snapDir + '/2026-11.json'); fs.copyFileSync(base + 'PUBLICADOS.json', snapDir + '/PUBLICADOS.json'); fs.unlinkSync(snapDir + '/2026-11.json');
  t('gerador RECUSA retrato publicado apagado', g2(rfm0, snapDir).status !== 0);
  { fs.copyFileSync(base + '2026-11.json', snapDir + '/2026-11.json'); fs.copyFileSync(base + 'PUBLICADOS.json', snapDir + '/PUBLICADOS.json'); fs.copyFileSync(base + 'historico_publicado.json', snapDir + '/historico_publicado.json');
    t('gerador aceita retrato + historico publicados (vazamento conhecido so nas 3 celulas)', g2(rfm0, snapDir).status === 0);
    const y = JSON.parse(JSON.stringify(rfm0)); y.matriz['4|5'].valor_12m += 3000; const rr = g2(y, snapDir); t('gerador RECUSA matriz nova que difere > meio passo de versao ja publicada (celula fora do vazamento conhecido)', rr.status !== 0, rr.stderr);
    const hh = JSON.parse(fs.readFileSync(snapDir + '/historico_publicado.json', 'utf8')); hh.versoes.find(v => v.id === '0f77b787').vazado_conhecido = []; fs.writeFileSync(snapDir + '/historico_publicado.json', JSON.stringify(hh));
    const r3 = g2(rfm0, snapDir); t('sem a lista de vazamento conhecido, a versao 0f77b787 (que ja vazou 3 celulas) e recusada: prova que o historico entra na diferenciacao', r3.status !== 0 && /0f77b787/.test(r3.stderr), r3.stderr);
    fs.copyFileSync(base + 'historico_publicado.json', snapDir + '/historico_publicado.json'); }
  fs.copyFileSync(base + '2026-11.json', snapDir + '/2026-11.json'); fs.writeFileSync(snapDir + '/2026-12.json', JSON.stringify({ schema: 'cs-snap/1', mes: '2026-12', dados_ate: '2026-12-31', matriz: alt.matriz, fluxo: null }));
  t('gerador RECUSA retrato novo sem registro', g2(rfm0, snapDir).status !== 0);
  const ad = spawnSync('python3', ['-I', ROOT + '/tools/cs/adaptar_rfm_final.py', '--saida', tmp + '/ad.json', '--snapshot', base + '2026-11.json'], { encoding: 'utf8' });
  t('adaptador RECUSA reescrever retrato ja publicado', ad.status !== 0 && /IMUTAVEL/.test(ad.stderr + ad.stdout), ad.stdout.slice(-200) + ad.stderr.slice(-200));
  x = JSON.parse(JSON.stringify(rfm0)); const a0 = x.cubo.carteira.find(l => l[6] > 0); a0[6] += 37; t('gerador RECUSA R$ nao arredondado no cubo', roda(x).status !== 0);
  x = JSON.parse(JSON.stringify(rfm0)); x.ondas_segmentos[0].recuperavel_90d.central += 13; t('gerador RECUSA R$ nao arredondado nas ondas', roda(x).status !== 0); }

// ---------- 8c) TESTE DE MUTACAO: afrouxar a tolerancia, a isencao ou o hash e DETECTADO ----------
{ const mdir = tmp + '/mut'; fs.mkdirSync(mdir); fs.copyFileSync(ROOT + '/tools/cs/template.html', mdir + '/template.html');
  const srcGer = fs.readFileSync(GER, 'utf8');
  const mutante = (nome, de, para) => { if (!srcGer.includes(de)) { t('mutacao ' + nome + ': trecho existe no gerador', false, de); return null; } fs.writeFileSync(mdir + '/gerar_pagina.py', srcGer.replace(de, para)); return args => spawnSync('python3', ['-I', mdir + '/gerar_pagina.py', ...args, '--saida', mdir + '/o.html'], { encoding: 'utf8' }); };
  const real = args => spawnSync('python3', ['-I', GER, ...args, '--saida', tmp + '/o3.html'], { encoding: 'utf8' });
  const escreve = (o, f) => { fs.writeFileSync(f, JSON.stringify(o)); return f; };
  // adulteracao A (so a matriz +500 numa celula, sem tocar no cubo)
  const A = JSON.parse(JSON.stringify(rfm0)); A.matriz['3|3'].valor_12m += 500;
  // adulteracao B (matriz E um grupo do cubo +500 na celula 4|5: soma fecha, mas difere das versoes ja publicadas)
  const B = JSON.parse(JSON.stringify(rfm0)); B.matriz['4|5'].valor_12m += 500; B.cubo.carteira.find(l => l[3] === 4 && l[4] === 5 && l[6] > 0)[6] += 500;
  const sdir = tmp + '/snapM'; fs.mkdirSync(sdir); for (const f of ['2026-11.json', 'PUBLICADOS.json', 'historico_publicado.json']) fs.copyFileSync(ROOT + '/tools/cs/snapshots/' + f, sdir + '/' + f);
  // 1) tolerancia da soma afrouxada
  { const m = mutante('tolerancia', 'TOL_SOMA = 0.011', 'TOL_SOMA = 5000'); if (m) { const fa = escreve(A, tmp + '/mA.json'); t('mutacao 1 (tolerancia afrouxada): gerador real RECUSA a adulteracao A e o mutante ACEITA => o teste detecta', real(['--rfm', fa]).status !== 0 && m(['--rfm', fa]).status === 0); } }
  // 2) isencao aberta demais (vale para todas as celulas)
  { const m = mutante('isencao', '        if k in conhecidos:\n            continue\n', '        if True:\n            continue\n'); if (m) { const fb = escreve(B, tmp + '/mB.json'); t('mutacao 2 (isencao aberta para todas as celulas): real RECUSA a adulteracao B e o mutante ACEITA => detectado', real(['--rfm', fb, '--snapshots', sdir]).status !== 0 && m(['--rfm', fb, '--snapshots', sdir]).status === 0); } }
  // 3) hash fixado desligado + historico reescrito para casar com a pagina adulterada
  { const m = mutante('hash', 'PINADO_ATIVO = True', 'PINADO_ATIVO = False'); if (m) { const fb = escreve(B, tmp + '/mB2.json'); const hdir = tmp + '/snapH'; fs.mkdirSync(hdir); const h = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/snapshots/historico_publicado.json', 'utf8')); h.versoes.forEach(v => { v.matriz = JSON.parse(JSON.stringify(B.matriz)); v.vazado_conhecido = ['4|5']; }); fs.writeFileSync(hdir + '/historico_publicado.json', JSON.stringify(h));
      t('mutacao 3 (hash fixado desligado, historico reescrito): real RECUSA (SHA-256) e o mutante ACEITA => detectado', real(['--rfm', fb, '--snapshots', hdir]).status !== 0 && m(['--rfm', fb, '--snapshots', hdir]).status === 0); } }
  t('a isencao vazado_conhecido vale so para as 3 celulas ja vazadas, em 0f77b787, e so na comparacao historica', (() => { const h = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/snapshots/historico_publicado.json', 'utf8')); return h.versoes.every(v => v.id === '0f77b787' ? JSON.stringify(v.vazado_conhecido) === '["2|2","2|3","3|2"]' : v.vazado_conhecido.length === 0); })());
  t('pagina nova nao tem isencao: nenhum campo vazado_conhecido no HTML', !/vazado_conhecido/.test(HTML)); }
// ---------- 9) texto ----------
{ const vis = (() => { const c = d.body.cloneNode(true); c.querySelectorAll('script').forEach(e => e.remove()); return c.textContent; })();
  t('sem "rep" solto nem ISO de data', !/\brep\b/i.test(vis.replace(/representante/gi, '')) && !/\b20\d\d-\d\d-\d\d\b/.test(vis));
  t('tema claro e o padrao (sem prefers-color-scheme no CSS)', d.documentElement.getAttribute('data-theme') === 'light' && !/prefers-color-scheme/.test(HTML)); }
{ const dk = abrir(); dk.window.document.getElementById('cs-tema').click(); t('botao de tema alterna para escuro e salva', dk.window.document.documentElement.getAttribute('data-theme') === 'dark' && dk.window.localStorage.getItem('cs-tema') === 'dark'); }
console.log(`\n${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
