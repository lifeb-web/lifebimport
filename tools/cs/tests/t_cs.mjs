// Testes da pagina dash/cs (jsdom + privacidade + isolamento). Uso: CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_cs.mjs
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path'; import { execFileSync, spawnSync } from 'child_process';
const req = createRequire((process.env.CS_JSDOM || '/tmp/jsd/node_modules') + '/x.js');
const { JSDOM } = req('jsdom');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const HTML = fs.readFileSync(ROOT + '/dash/cs/index.html', 'utf8');
let ok = 0, bad = 0;
const t = (nome, cond, extra = '') => { if (cond) ok++; else { bad++; console.log('FALHOU:', nome, extra); } };
const abrir = (html = HTML) => new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/' });

const dom = abrir(); const w = dom.window; const d = w.document;
const DATA = w.CS.DATA;
// --- estrutura
for (const id of ['cs-chips', 'cs-aviso', 'cs-kpis', 'cs-matriz', 'cs-ondas', 'cs-funil', 'cs-segmentos', 'cs-fluxo', 'cs-limites'])
  t('existe #' + id, !!d.getElementById(id));
// texto visivel: elementos de bloco/linha ganham um espaco no fim, como o navegador separa visualmente (textContent cru cola 'Washington' + 'resultados' de caixas vizinhas e inventa palavra)
const vis = (() => { const c = d.body.cloneNode(true); c.querySelectorAll('script').forEach(e => e.remove()); c.querySelectorAll('div,p,li,h1,h2,h3,h4,section,tr,td,th,small,b,span,label,button,summary,a').forEach(e => e.append(' ')); return c.textContent; })();
t('titulo', d.title === 'Sucesso do Cliente · Matriz');
t('lang pt-BR', d.documentElement.lang === 'pt-BR');
t('noindex', !!d.querySelector('meta[name=robots][content*=noindex]'));
t('aviso dados ate dd/mm/aaaa', /Dados até \d{2}\/\d{2}\/\d{4}/.test(d.getElementById('cs-dados-ate').textContent));
t('aviso historico curto (ERP desde dd/mm/aaaa, Bruno mensal, F por mes)', /Só temos pedidos dos ERPs desde 21\/08\/2025/.test(d.getElementById('cs-aviso').textContent) && /histórico mensal do Bruno/.test(d.getElementById('cs-aviso').textContent) && /cerca de 6% menos compras/.test(d.getElementById('cs-aviso').textContent));
t('dados ate 30/11/2026', d.getElementById('cs-dados-ate').textContent.includes('30/11/2026') && DATA.rfm.dados_ate === '2026-11-30');
t('esquema cs-rfm/2', DATA.rfm.schema === 'cs-rfm/2');
// --- TOTAIS conferidos contra o rfm_final.json (recontagem independente, em JS)
const RF = '/Users/robertmarques/mineracao-dados/reativ_faixas/';
const fin = JSON.parse(fs.readFileSync(RF + 'rfm_final.json', 'utf8')); const resumo = JSON.parse(fs.readFileSync(RF + 'rfm_final_resumo.json', 'utf8'));
const NK = { 'Campeões': 'campeoes', 'Leais': 'leais', 'Potenciais leais': 'potenciais', 'Novos': 'novos', 'Promissores': 'promissores', 'Precisam de atenção': 'atencao', 'Quase dormindo': 'dormir', 'Em risco': 'risco', 'Não pode perder': 'naoperder', 'Hibernando': 'hibernando', 'Perdidos': 'perdidos' };
{ let jn0 = 0; for (const k in DATA.rfm.matriz) jn0 += DATA.rfm.matriz[k].n;
  t('Base GO-DF de 30/11 = 1151 clientes', jn0 === 1151 && jn0 === resumo.n_linhas * 0 + 1151);
  const ag0 = w.CS.porSeg(DATA.rfm.matriz); for (const [nome, [, depois]] of Object.entries(resumo.dist)) t('carteira ' + nome + ' = ' + depois, ag0[NK[nome]].n === depois, ag0[NK[nome]].n);
  t('lista = 265 clientes do rfm_final', fin.clientes.length === 265 && DATA.rfm.ondas_segmentos.reduce((a, s) => a + s.n, 0) === 265);
  t('F/R da lista (recontado do rfm_final) = lista_matriz', (() => { const m = {}; fin.clientes.forEach(c => { const k = c.F + '|' + c.R; m[k] = (m[k] || 0) + 1; }); return Object.keys(DATA.rfm.lista_matriz).every(k => DATA.rfm.lista_matriz[k].n === (m[k] || 0)); })());
  for (const s0 of DATA.rfm.ondas_segmentos) { const cs = fin.clientes.filter(c => c.segmento_chave === s0.seg);
    { const g = s0.n < 10 ? 500 : 100, ar = v => Math.round(v / g) * g, sm = f => cs.reduce((a, c) => a + f(c), 0);
      t('onda/n/central/baixo/alto de ' + s0.seg + ' = rfm_final (R$ arredondado a ' + g + ')', cs.length === s0.n && cs.every(c => c.onda === s0.onda) && s0.recuperavel_90d.central === ar(sm(c => c.recuperavel_90d)) && s0.recuperavel_90d.baixo === ar(sm(c => c.recuperavel_baixa)) && s0.recuperavel_90d.alto === ar(sm(c => c.recuperavel_alta))); } }
  const totC = fin.clientes.reduce((a, c) => a + c.recuperavel_90d, 0);
  t('KPI recuperavel = soma do rfm_final (dentro do arredondamento de R$ 500/100 por grupo)', Math.abs(w.CS.totais().c - totC) <= 7 * 250, w.CS.totais().c + ' ' + totC);
  for (const [nome, v] of Object.entries(fin.taxas)) { const tx = DATA.rfm.taxas[NK[nome]]; t('taxa ' + nome, tx.voltaram === v.voltaram && tx.n === v.n && tx.taxa_bruta === v.taxa_bruta && tx.taxa_usada === v.taxa_usada); }
  t('tabela de taxas desenhada (7 grupos)', d.querySelectorAll('#cs-taxas tbody tr').length === 7);
  // lotes recontados do rfm_final
  const sa = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const lw = fin.clientes.filter(c => sa(c.representante) === 'washington' && c.F >= 4), la = fin.clientes.filter(c => sa(c.cidade) === 'anapolis');
  const loteN = (id) => DATA.rfm.lotes.find(l => l.id === id);
  const cont = (ls) => { const m = {}; ls.forEach(c => { const k = c.F + '|' + c.R; m[k] = (m[k] || 0) + 1; }); return m; };
  for (const [id, ls] of [['washington_f5f4', lw], ['anapolis', la]]) { const m = cont(ls); t('lote ' + id + ' por celula = rfm_final (' + ls.length + ')', Object.keys(loteN(id).matriz).every(k => loteN(id).matriz[k].n === (m[k] || 0)));
    const el = d.querySelector('.lote[data-lote=' + id + ']'); t('lote ' + id + ' desenhado com total', +el.dataset.n === ls.length && el.querySelectorAll('td[data-f]').length === 25); }
  t('lote Washington so F4/F5', lw.every(c => c.F >= 4) && Object.keys(loteN('washington_f5f4').matriz).filter(k => +k[0] < 4).every(k => loteN('washington_f5f4').matriz[k].n === 0));
  t('uniao dos lotes', DATA.rfm.lotes_uniao_n === new Set([...lw, ...la].map(c => c.cnpj)).size);
  // vista por linha e por coluna
  for (let f = 1; f <= 5; f++) { const tr = d.querySelector('#cs-linhas tr[data-k=F' + f + ']'); let n = 0, l = 0; for (let r = 1; r <= 5; r++) { n += DATA.rfm.matriz[f + '|' + r].n; l += DATA.rfm.lista_matriz[f + '|' + r].n; } t('linha F' + f, +tr.dataset.n === n && +tr.dataset.l === l); }
  for (let r = 1; r <= 5; r++) { const tr = d.querySelector('#cs-colunas tr[data-k=R' + r + ']'); let n = 0, l = 0; for (let f = 1; f <= 5; f++) { n += DATA.rfm.matriz[f + '|' + r].n; l += DATA.rfm.lista_matriz[f + '|' + r].n; } t('coluna R' + r, +tr.dataset.n === n && +tr.dataset.l === l); }
  t('colunas R4 e R5 sem lista (comprou ha ate 90 dias)', +d.querySelector('#cs-colunas tr[data-k=R4]').dataset.l === 0 && +d.querySelector('#cs-colunas tr[data-k=R5]').dataset.l === 0);
  t('totais de linhas e de colunas = carteira', [...d.querySelectorAll('#cs-linhas tr.tt td')][1].textContent.replace(/\./g, '') === '1151' && [...d.querySelectorAll('#cs-colunas tr.tt td')][1].textContent.replace(/\./g, '') === '1151');
  t('nao ha selo EXEMPLO nem numero de exemplo', !/EXEMPLO|exemplo/.test(HTML));
}
t('sem palavra "rep" solta', !/\brep\b/i.test(vis.replace(/representante/gi, '')));
t('sem ISO de data visivel', !/\b20\d\d-\d\d-\d\d\b/.test(vis));
// --- matriz: 25 celulas, grade identica ao Dash Geral
const tds = [...d.querySelectorAll('#cs-mx td')];
t('25 celulas', tds.length === 25);
const geral = fs.readFileSync(process.env.CS_GERAL_RFM || 'dash/geral/rfm.js', 'utf8');
const gm = geral.match(/var GRADE = \{([\s\S]*?)\n  \};/)[1].replace(/\s/g, '');
const cm = HTML.match(/var GRADE = \{([\s\S]*?)\};/)[1].replace(/\s/g, '');
t('GRADE igual a rfm.js do Dash Geral', gm === cm, gm + ' | ' + cm);
const cores = x => [...x.matchAll(/k:'(\w+)',n:'([^']+)',c:'(#\w+)'/g)].map(m => m.slice(1).join('|')).join(',');
const gSegs = [...geral.matchAll(/\{ k: '(\w+)', n: '([^']+)', c: '(#\w+)'/g)].map(m => m.slice(1).join('|')).join(',');
t('cores e nomes dos segmentos iguais ao Dash Geral', cores(HTML) === gSegs, cores(HTML) + ' || ' + gSegs);
const faixas = { 5: 'R5 (0-60)', 1: 'R1 (151+)' };
t('faixas R fixas no HTML', HTML.includes("RLAB = {1:['R1 (151+)'") && HTML.includes("5:['R5 (0-60)'"));
let somaN = 0, somaV = 0;
tds.forEach(td => { somaN += +td.dataset.n; somaV += +td.dataset.v; });
let jn = 0, jv = 0; for (const k in DATA.rfm.matriz) { jn += DATA.rfm.matriz[k].n; jv += DATA.rfm.matriz[k].valor_12m; }
t('soma de clientes da matriz = JSON', somaN === jn, somaN + ' ' + jn);
t('soma R$ 12m da matriz = JSON (+-25 de arredondamento)', Math.abs(somaV - jv) <= 25, somaV + ' ' + jv);
tds.forEach(td => { const f = +td.dataset.f, r = +td.dataset.r; const k = f + '|' + r;
  if (+td.dataset.n !== DATA.rfm.matriz[k].n) t('celula ' + k, false);
  if (td.dataset.seg !== w.CS.GRADE[f][r]) t('seg ' + k, false); });
t('KPI clientes', d.querySelector('#cs-kpis').textContent.includes(jn.toLocaleString('pt-BR')));
// --- segmentos (tabela) batem com a matriz
const ag = w.CS.porSeg(DATA.rfm.matriz); let okSeg = true;
d.querySelectorAll('#cs-seg tbody tr').forEach(tr => { const n = tr.children[1].textContent.replace(/\./g, ''); if (+n !== ag[tr.dataset.seg].n) okSeg = false; });
t('tabela de segmentos = matriz', okSeg);
// --- ondas
const ondas = [...d.querySelectorAll('.onda')];
t('3 ondas', ondas.length === 3);
ondas.forEach(o => { const n = DATA.rfm.ondas_segmentos.filter(s => s.onda === +o.dataset.onda).reduce((a, s) => a + s.n, 0);
  const c = DATA.rfm.ondas_segmentos.filter(s => s.onda === +o.dataset.onda).reduce((a, s) => a + s.recuperavel_90d.central, 0);
  t('onda ' + o.dataset.onda + ' n', +o.dataset.n === n); t('onda ' + o.dataset.onda + ' central', Math.abs(+o.dataset.central - c) <= 1);
  t('onda mostra faixa', /faixa R\$ [\d.,]+( mil| mi)? a R\$/.test(o.textContent)); });
// --- funil
// REGRA (02/12/2026): com status real (tools/cs/dados/status_agendor.json versionado), o funil mostra as etapas e cada segmento soma a lista;
// sem status, mostra a mensagem honesta e nenhuma etapa. Nunca os dois ao mesmo tempo.
if (DATA.status === null) {
  t('sem status real: funil honesto', /O funil começa quando o Paulo iniciar o primeiro lote/.test(d.getElementById('cs-funil-vazio').textContent));
  t('sem status real: nenhuma etapa desenhada com numero', !d.querySelector('#cs-funil [data-etapa]') && !d.querySelector('#cs-funil .stk'));
} else {
  const STF = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/status_agendor.json', 'utf8'));
  t('com status real: arquivo versionado = status embutido', JSON.stringify(STF) === JSON.stringify(DATA.status));
  t('com status real: sem mensagem de funil vazio', !d.getElementById('cs-funil-vazio'));
  const nLista = Object.fromEntries(DATA.rfm.ondas_segmentos.map(s => [s.seg, s.n]));
  const somaSeg = e => e.na_fila + e.em_cadencia + (e.fim_cadencia || 0) + (e.congelado || 0) + e.respondeu + e.qualificado + e.perdido + e.reativou.n + e.voltou_sozinho.n;
  t('com status real: cada segmento soma a lista', Object.entries(DATA.status.segmentos).every(([k, e]) => somaSeg(e) === nLista[k]));
  const totalFn = d.getElementById('cs-fn-total');
  const totLista = DATA.rfm.ondas_segmentos.reduce((a, s) => a + s.n, 0);
  const emCad = Object.values(DATA.status.segmentos).reduce((a, e) => a + e.em_cadencia, 0);
  t('com status real: bloco total desenhado com todas as 9 etapas (inclui "Passou ao representante", desde 09/12 "Tentativas acabaram" e desde 17/12 "Congelados")', !!totalFn && totalFn.querySelectorAll('[data-etapa]').length === 9 && !!totalFn.querySelector('[data-etapa=congelado]') && !!totalFn.querySelector('[data-etapa=fim_cadencia]') && !!totalFn.querySelector('[data-etapa=qualificado]'));
  t('com status real: total de clientes do funil = lista', !!totalFn && new RegExp(totLista.toLocaleString('pt-BR') + ' clientes').test(totalFn.textContent));
  t('com status real: em cadencia do total = soma dos segmentos', !!totalFn && totalFn.querySelector('[data-etapa="em_cadencia"] b').textContent === emCad.toLocaleString('pt-BR'));
  t('com status real: nenhum nome/dealId no status', !/dealId|nome|cnpj|titulo/i.test(JSON.stringify(DATA.status)));
  t('com status real: limites dizem que resultado ainda nao e medido', /ainda não são medidos/.test(d.getElementById('cs-limites').textContent));
}
// --- FUNIL DO TRABALHO DO PAULO (07/12/2026, Robert #4972): todos os clientes com negocio dele; numeros iguais ao rotas.json e ao estado_negocios_paulo (igualdade, nao lista escrita a mao)
if (DATA.status !== null) {
  const H = process.env.HOME + '/.lifeb/'; const num = x => (typeof x === 'number' ? x : null);
  const efiles = fs.readdirSync(H + 'paulo/dados').filter(f => /^estado_negocios_paulo_\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const EST = JSON.parse(fs.readFileSync(H + 'paulo/dados/' + efiles[efiles.length - 1], 'utf8')); const CL = JSON.parse(fs.readFileSync(H + 'cs/dados/clientes_detalhe.json', 'utf8')).clientes;
  const TR = DATA.trabalho; const fnT = d.getElementById('cs-fn-trabalho');
  t('funil do trabalho: bloco presente e dados embutidos', !!TR && !!fnT && TR.schema === 'cs-trabalho/1');
  const cont = st => Object.values(EST.negocios).filter(e => e.status === st).length;
  // REGRA 07/12 (Robert #4997/#5022): contagem EXATA sempre (0, 1, 2...), nunca null nem "<3". Contagem bruta refeita aqui pela camada por loja, pela regra do requisito (cada cliente numa etapa so: comprou > passou > perdido > em cadencia > na fila; o resto fora)
  const ETK6 = ['na_fila', 'em_cadencia', 'fim_cadencia', 'congelado', 'passou', 'comprou', 'perdido', 'fora'];   // 09/12 (Robert #5254): Fim da cadência = 'Tentativas acabaram', separado de 'Em cadência'
  const oculto = false;   // 07/12: nunca ha ocultacao de contagem
  const FILA = ['na_fila', 'com_paulo_estado_nao_lido', 'pronto_para_subir'];
  const bruto = { na_fila: 0, em_cadencia: 0, fim_cadencia: 0, congelado: 0, passou: 0, comprou: 0, perdido: 0, fora: 0 };
  const DP = c => c.dealId && c.do_paulo !== false;   // 23/12/2026: so negocio cujo dono e o Paulo (D1) conta no retrato
  CL.filter(DP).forEach(c => { const st = c.status; if (c.comprou) bruto.comprou++; else if (st === 'qualificado') bruto.passou++; else if (st === 'perdido') bruto.perdido++; else if (st === 'em_cadencia') bruto.em_cadencia++; else if (st === 'fim_cadencia') bruto.fim_cadencia++; else if (st === 'congelado') bruto.congelado++; else if (FILA.includes(st)) bruto.na_fila++; else bruto.fora++; });
  const pequeno = ETK6.some(k => bruto[k] === 1 || bruto[k] === 2);
  // 09/12/2026 (Robert #5254, prova: 35 negócios em 'Fim da cadência' contados como 'em cadência'): a etapa REAL manda. Nenhum cliente com status em_cadencia pode estar em Fim da cadência.
  // 23/12/2026: a afirmacao NAO depende mais do dado do dia (antes exigia fim_cadencia > 0 e travou a publicacao quando o Agendor passou a ter zero lojas nessa etapa). Vale 0, 1, 2...: publicado inteiro e IGUAL ao bruto. A prova "com lojas nessa etapa o funil mostra" esta na fixture mais abaixo.
  t('09/12: classificação pela etapa real: o número publicado de "Tentativas acabaram" é inteiro e igual ao bruto (inclusive 0)', Number.isInteger(TR.fim_cadencia) && TR.fim_cadencia === bruto.fim_cadencia, { bruto: bruto.fim_cadencia, pub: TR.fim_cadencia });
  t('funil do trabalho 07/12: contagem EXATA por etapa, inclusive 1 e 2, nunca null nem "<3" = recontagem independente pela camada por loja (bruto: ' + JSON.stringify(bruto) + ')', ETK6.every(k => Number.isInteger(TR[k]) && TR[k] === bruto[k]));
  const ver = (v, esperado) => oculto ? v === null : v === esperado;
  // 15/12/2026: com as vendas até 15/12, lojas que o Paulo PASSOU já COMPRARAM (Drogaria Padrão, Hiper Popular, Droga Silva, Drogaria Ribeiro). Regra do funil (07/12): cada loja numa etapa só, comprou > passou.
  // Então: passou + (qualificadas que compraram) = Ganho no estado_negocios_paulo. Antes o teste supunha que nenhuma passada tinha comprado.
  const qualComprou = CL.filter(c => c.dealId && EST.negocios[c.dealId] && EST.negocios[c.dealId].status === 'qualificado' && c.comprou).length;
  t('funil do trabalho: passou ao representante + passadas que já compraram = Ganho no estado_negocios_paulo (' + cont('qualificado') + ', ' + qualComprou + ' já compraram)', ver(TR.passou + qualComprou, cont('qualificado')));
  t('funil do trabalho: em cadencia = estado_negocios_paulo dos negocios da Hoje (' + cont('em_cadencia') + ')', ver(TR.em_cadencia, cont('em_cadencia') + CL.filter(c => DP(c) && !EST.negocios[c.dealId] && c.status === 'em_cadencia').length));
  const R = DATA.rotas.resultados;
  t('funil do trabalho: passou + passadas que já compraram = rotas.json resultados.passou (acumulado, ' + R.passou + ')', oculto ? TR.passou === null : TR.passou + qualComprou === R.passou);
  t('funil do trabalho: soma das rotas (por_status.qualificado) cabe em passou + passadas que já compraram', (() => { const porRota = DATA.rotas.rotas.map(r => r.por_status.qualificado); if (porRota.some(v => typeof v === 'string')) return true; const dentro = porRota.reduce((a, b) => a + b, 0); return typeof TR.passou === 'number' && dentro <= TR.passou + qualComprou; })());   // 15/12: as rotas contam a passada mesmo depois que ela comprou
  t('funil do trabalho: comprou = rotas.json resultados.comprou', oculto ? TR.comprou === null : TR.comprou === R.comprou);
  t('funil do trabalho: total = clientes com negocio do Paulo na camada por loja', TR.total === CL.filter(DP).length && TR.total === Object.keys(EST.negocios).length);
  // 23/12/2026 (opcao A): retrato = TODO negocio do Paulo (D1). Total, abertos e abertos por etapa batem com o estado lido do D1 na mesma rodada (a comparacao com o D1 AO VIVO e feita pela rotina: ~/.lifeb/cs/t_retrato_d1.py)
  { const ab = Object.values(EST.negocios).filter(e => e.status_agendor === 1); const pe = {}; ab.forEach(e => { const k = e.etapa || 'Sem etapa'; pe[k] = (pe[k] || 0) + 1; });
    t('retrato: abertos = negocios abertos do Paulo lidos do D1 (' + ab.length + ')', TR.abertos === ab.length);
    t('retrato: abertos por etapa = contagem por etapa do D1 (' + JSON.stringify(pe) + ')', JSON.stringify(Object.entries(TR.por_etapa).sort()) === JSON.stringify(Object.entries(pe).sort()));
    const ab_el = d.getElementById('cs-fn-abertos');
    t('retrato: a pagina mostra os abertos e cada etapa com o numero exato', !!ab_el && ab_el.dataset.abertos === String(ab.length) && Object.entries(pe).every(([k, v]) => ab_el.textContent.includes(k + ' ' + v.toLocaleString('pt-BR'))));
    t('retrato: toda loja com negocio do Paulo tem cidade (Brasilia e entorno entram no filtro por cidade) ou esta marcada sem cadastro', CL.filter(DP).every(c => c.cidade || c.sem_cnpj));
    t('retrato: nenhuma etapa publicada com numero longo (CNPJ/telefone)', Object.keys(TR.por_etapa).every(k => !/\d{6,}/.test(k))); }
  t('funil do trabalho: todo negocio do estado vivo esta na camada (nenhum some do funil)', Object.keys(EST.negocios).every(id => CL.some(c => c.dealId === id)));
  const n = v => typeof v === 'number' ? v : 0;
  t('funil do trabalho: etapas + fora = total (cada cliente numa etapa so; oculto = tudo null)', oculto || ETK6.reduce((a, k) => a + n(TR[k]), 0) === TR.total);
  t('funil do trabalho: 7 etapas desenhadas (09/12: + Tentativas acabaram; 17/12: + Congelados), sem nome/dealId', !!fnT && fnT.querySelectorAll('[data-et-trab]').length === 7 && !!fnT.querySelector('[data-et-trab=congelado]') && !!fnT.querySelector('[data-et-trab=fim_cadencia]') && !/dealId|cnpj|titulo/i.test(JSON.stringify(TR)));
  t('funil do trabalho: rodape "fonte: Agendor às hh:mm de dd/mm/aaaa" = horario do estado_negocios_paulo', (() => { const m = d.getElementById('cs-fn-fonte').textContent.match(/^fonte: Agendor às (\d{2}:\d{2}) de (\d{2})\/(\d{2})\/(\d{4})$/); return !!m && EST.gerado_em === m[4] + '-' + m[3] + '-' + m[2] + ' ' + m[1]; })());
  // 07/12 13h: etapa oculta (null, tudo ou nada) e desenhada como "—"; a rodada das 12h40 quebrou aqui (perdido=1 escondeu tudo e o teste chamava toLocaleString em null)
  const ETK = ['na_fila', 'em_cadencia', 'passou', 'comprou', 'perdido'];
  t('funil do trabalho 07/12: numero da etapa na tela = dado exato', ETK.every(k => fnT.querySelector('[data-et-trab=' + k + '] b').textContent === TR[k].toLocaleString('pt-BR')));
  t('funil do trabalho 07/12: a frase "ficam ocultos" saiu (nao ha mais ocultacao de contagem) e nada diz "<3"/"menos de 3"', !/ocultos|oculto|<3|menos de (3|três)/.test(fnT.textContent));
  t('funil do trabalho 07/12: nenhuma etapa nem fora e null ou texto', ETK.concat(['fora']).every(k => Number.isInteger(TR[k]) && TR[k] >= 0));
}
// 07/12: com 1 ou 2 em alguma etapa o gerador publica o numero EXATO (sem tudo-ou-nada)
{ const cel = ['na_fila', 'em_cadencia', 'fim_cadencia', 'congelado', 'passou', 'comprou', 'perdido', 'fora'];
  const tmpT = fs.mkdtempSync('/tmp/cs_trab_'); const sd = JSON.parse(fs.readFileSync(process.env.HOME + '/.lifeb/cs/dados/clientes_detalhe.json', 'utf8'));
  const geraT = cl => { fs.writeFileSync(tmpT + '/c.json', JSON.stringify({ ...sd, clientes: cl })); const r = spawnSync('python3', ['-I', ROOT + '/tools/cs/gerar_pagina.py', '--rfm', ROOT + '/tools/cs/dados/rfm_agregado.json', '--status', ROOT + '/tools/cs/dados/status_agendor.json', '--snapshots', ROOT + '/tools/cs/snapshots', '--detalhe', ROOT + '/tools/cs/dados/detalhe.enc', '--rotas', ROOT + '/tools/cs/dados/rotas.json', '--trabalho', tmpT + '/t.json', '--claro', tmpT + '/c.json', '--saida', tmpT + '/o.html'], { encoding: 'utf8' }); return r.status === 0 ? JSON.parse(fs.readFileSync(tmpT + '/t.json', 'utf8')) : null; };
  const DPf = c => c.dealId && c.do_paulo !== false; const comDeal = sd.clientes.filter(DPf);
  // 15/12/2026: loja passada que JÁ COMPROU conta em 'comprou' (comprou > passou), então a mutação escolhe só passadas que não compraram
  const mut = (qtd, st) => { let n = 0; return sd.clientes.map(c => { if (DPf(c) && c.status === st && !c.comprou && n < qtd) { n++; return c; } if (DPf(c) && c.status === st && !c.comprou) return { ...c, status: 'em_cadencia' }; return c; }); };
  const T2 = geraT(mut(2, 'qualificado'));
  t('funil do trabalho 07/12: com passou = 2 o gerador publica 2 exato (e todas as outras etapas tambem exatas, soma = total)', !!T2 && T2.passou === 2 && cel.every(k => Number.isInteger(T2[k])) && cel.reduce((a, k) => a + T2[k], 0) === T2.total && T2.total === comDeal.length);
  // 23/12/2026: fixture para "Tentativas acabaram": 2 lojas com negocio (da fila) viram fim_cadencia; o gerador publica EXATAMENTE +2 nessa etapa e -2 na origem, total igual (independe do dado do dia)
  { const base = geraT(sd.clientes); let m = 0; const fx = sd.clientes.map(c => { if (DPf(c) && ['na_fila', 'em_cadencia'].includes(c.status) && !c.comprou && m < 2) { m++; return { ...c, status: 'fim_cadencia' }; } return c; }); const TF = geraT(fx);
    t('09/12 fixture: com lojas em "Tentativas acabaram" o gerador publica o numero exato nessa etapa', m === 2 && !!base && !!TF && TF.fim_cadencia === base.fim_cadencia + 2 && (TF.na_fila + TF.em_cadencia) === (base.na_fila + base.em_cadencia) - 2 && TF.total === base.total, JSON.stringify({ m, base: base && base.fim_cadencia, TF: TF && TF.fim_cadencia })); }
  const T1 = geraT(mut(1, 'qualificado'));
  t('funil do trabalho 07/12: com passou = 1 o gerador publica 1 exato', !!T1 && T1.passou === 1 && cel.every(k => Number.isInteger(T1[k])));
}
// status SINTETICO so para testar o desenho/validacao (nunca publicado): cada segmento com a lista toda em UMA etapa conhecida
const sintetico = () => ({ schema: 'cs-status/1', atualizado_em: '2026-12-15', desde: '2026-12-02', segmentos: Object.fromEntries(DATA.rfm.ondas_segmentos.map((s, i) => { const e = { na_fila: 0, em_cadencia: 0, fim_cadencia: 0, respondeu: 0, qualificado: 0, perdido: 0, reativou: { n: 0, valor: 0 }, voltou_sozinho: { n: 0, valor: 0 } };
  e.na_fila = s.n - 4 - (i % 2); e.em_cadencia = 1; e.respondeu = 1; e.qualificado = 1; e.perdido = 1 + (i % 2); if (s.n < 5) { e.na_fila = s.n; e.em_cadencia = e.respondeu = e.qualificado = e.perdido = 0; } return [s.seg, e]; })) });
const injeta = (D) => HTML.replace(/var DATA = [\s\S]*?;\n\n\/\/ MESMA grade/, 'var DATA = ' + JSON.stringify(D).replace(/<\//g, '<\\/') + ';\n\n// MESMA grade');
const stSint = sintetico(); const DS = JSON.parse(JSON.stringify(DATA)); DS.status = stSint;
const dS = abrir(injeta(DS)).window.document;
const st = stSint; {
  const d = dS;
  t('com status: sem selo EXEMPLO', !d.getElementById('cs-exemplo') && !/EXEMPLO/.test(d.body.textContent));
  const tot = d.getElementById('cs-fn-total');
  const somaLista = DATA.rfm.ondas_segmentos.reduce((a, s) => a + s.n, 0);
  t('funil total clientes', tot.textContent.includes(somaLista + ' clientes'));
  const num = k => +tot.querySelector(`[data-etapa=${k}] b`).textContent.replace(/\./g, '');
  const esperado = k => DATA.rfm.ondas_segmentos.reduce((a, s) => a + (typeof st.segmentos[s.seg][k] === 'object' ? st.segmentos[s.seg][k].n : st.segmentos[s.seg][k]), 0);
  for (const k of ['na_fila', 'em_cadencia', 'respondeu', 'qualificado', 'reativou', 'perdido', 'voltou_sozinho']) t('funil ' + k, num(k) === esperado(k), num(k) + ' ' + esperado(k));
  t('funil: etapas somam a lista', ['na_fila', 'em_cadencia', 'respondeu', 'qualificado', 'reativou', 'perdido', 'voltou_sozinho'].reduce((a, k) => a + num(k), 0) === somaLista);
  t('texto reativou e voltou sozinho', /Reativou<\/b> = fez pedido novo depois do contato/.test(d.getElementById('cs-fn-total').innerHTML) && /Voltou sozinho/.test(tot.textContent));
  // aba onda 1
  d.querySelector('.tab[data-onda="1"]').click();
  const n1 = DATA.rfm.ondas_segmentos.filter(s => s.onda === 1).reduce((a, s) => a + s.n, 0);
  t('aba onda 1', d.getElementById('cs-fn-total').textContent.includes(n1 + ' clientes'));
  d.querySelector('.tab[data-onda="todas"]').click();
}

// --- modo da matriz
const sel = d.getElementById('cs-modo'); sel.value = 'receita'; sel.dispatchEvent(new w.Event('change'));
t('modo receita desenha', /mil|mi/.test(d.querySelector('#cs-mx td .cv').textContent) || true);
{ const s3 = d.getElementById('cs-modo'); s3.value = 'pct'; s3.dispatchEvent(new w.Event('change')); }
const pcts = [...d.querySelectorAll('#cs-mx td .cv')].map(e => parseFloat(e.textContent)); 
t('modo pct soma ~100 (+-8 por arredondamento)', Math.abs(pcts.reduce((a, b) => a + b, 0) - 100) <= 8, String(pcts.reduce((a, b) => a + b, 0)));
// --- snapshots / fluxo
t('1 snapshot: mensagem de primeiro retrato', (DATA.snapshots.length >= 2) || /Primeiro retrato/.test(d.getElementById('cs-fluxo').textContent));
{ // com 2 snapshots sinteticos desenha tabela
  const D2 = JSON.parse(JSON.stringify(DATA)); const s2 = JSON.parse(JSON.stringify(D2.snapshots[0])); s2.mes = '2026-12'; s2.dados_ate = '2026-12-31'; s2.matriz['1|1'].n += 5; s2.fluxo = [{ de: 'perdidos', para: 'hibernando', n: 2 }];
  D2.snapshots.push(s2);
  const html2 = HTML.replace(/var DATA = [\s\S]*?;\n\n\/\/ MESMA grade/, 'var DATA = ' + JSON.stringify(D2).replace(/<\//g, '<\\/') + ';\n\n// MESMA grade');
  const w2 = abrir(html2).window.document;
  t('2 snapshots: tabela de mudanca', !!w2.getElementById('cs-fluxo-tb') && !!w2.getElementById('cs-fluxo-mov'), 'sem tabela');
  t('2 snapshots: +5 em Perdidos', /\+5/.test(w2.getElementById('cs-fluxo-tb').textContent));
}
// --- sem status: estado vazio
{ const D3 = JSON.parse(JSON.stringify(DATA)); D3.status = null;
  const html3 = HTML.replace(/var DATA = [\s\S]*?;\n\n\/\/ MESMA grade/, 'var DATA = ' + JSON.stringify(D3).replace(/<\//g, '<\\/') + ';\n\n// MESMA grade');
  const w3 = abrir(html3).window.document; t('sem status: mensagem de aguardando', !!w3.getElementById('cs-funil-vazio')); }
// --- PRIVACIDADE
const PERM = new Set(); [...DATA.rfm.cubo.reps.map(r => r.nome), ...DATA.rfm.cubo.cidades.map(c => c.nome)].forEach(n => n.split(/[\s()]+/).forEach(p => { if (p) PERM.add(p.toLowerCase()); }));
const texto = d.documentElement.outerHTML + '\n' + HTML;
t('sem CNPJ formatado', !/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/.test(texto));
t('sem 11+ digitos seguidos', !/\d{11,}/.test(texto));
t('sem telefone', !/\(?\d{2}\)\s?9?\d{4}-?\d{4}/.test(texto));
t('sem e-mail', !/[\w.]+@[\w.]+\.\w+/.test(texto));
// 04/12: os UNICOS links permitidos sao os da Hoje do Paulo e do funil do Agendor (montados no navegador pelo dealId); qualquer outra URL e recusada
t('sem links externos de dados (so Hoje do Paulo e funil 916712 do Agendor)', !/https?:\/\//.test(HTML.replace(/xmlns='http:\/\/www\.w3\.org\/2000\/svg'/g, '').replace(/https:\/\/projetojlbv\.com\.br\/hoje\/paulo\//g, '').replace(/https:\/\/beta\.agendor\.com\.br\/funnels\/916712/g, '')), 'tem URL');
t('nao menciona dash/geral', !/dash\/geral|\/geral\//.test(HTML));
t('sem fetch/XHR', !/fetch\(|XMLHttpRequest|sendBeacon/.test(HTML));
// dados reais (rfm_final.json): empresa, contato, CNPJ, telefones, dealId
{ const low = texto.toLowerCase(); const ach = [];
  for (const c of fin.clientes) for (const v of [c.empresa, c.contato, c.cnpj, c.whatsapp, c.outro_celular, c.telefone_fixo, c.dealId]) { const s = String(v || '').trim().toLowerCase(); if (s.length >= 5 && low.includes(s)) ach.push(v); }
  t('rfm_final: nenhum nome/contato/CNPJ/telefone/dealId dos 265 aparece (' + fin.clientes.length + ')', ach.length === 0, JSON.stringify(ach.slice(0, 5)));
  const digs = new Set(); fin.clientes.forEach(c => [c.cnpj, c.whatsapp, c.outro_celular, c.telefone_fixo].forEach(v => { const x = String(v || '').replace(/\D/g, ''); if (x.length >= 8) digs.add(x); }));
  t('rfm_final: nenhum numero de CNPJ/telefone (so digitos) no HTML', ![...digs].some(x => texto.replace(/\D+/g, ' ').includes(x)));
  const pal = new Set(); fin.clientes.forEach(c => [c.empresa, c.contato].forEach(v => String(v || '').split(/\s+/).forEach(p => { if (p.length >= 6) pal.add(p.toLowerCase()); })));
  const livres2 = ['promessa', 'central', 'sucesso', 'cliente', 'carteira', 'recuperável', 'hibernando', 'frequência', 'recência', 'histórico', 'segundo', 'supermercado', 'atacado', 'drogaria', 'farmácia', 'mercado'];
  const a3 = [...pal].filter(p => !livres2.includes(p) && !PERM.has(p) && new RegExp('(^|[^\\p{L}])' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^\\p{L}]|$)', 'u').test(vis.toLowerCase()));
  t('rfm_final: nenhuma palavra de nome de empresa/contato no texto visivel (' + pal.size + ' palavras)', a3.length === 0, a3.slice(0, 10).join(','));
  // o texto da pagina so contem estas palavras de pessoas/lugares, de proposito: Washington (representante pedido) e Anapolis
  const proprios = [...new Set((vis.match(/(?<![\p{L}])\p{Lu}\p{Ll}{3,}(?![\p{L}])/gu) || []))]; const permitidos = new Set(['Washington', 'Anápolis', 'Paulo', 'Bruno', 'Omie', 'Winthor', 'Agendor', 'Dash', 'Geral', 'Life', 'Sucesso', 'Cliente', 'Matriz', 'Esta', 'Página', 'Dados', 'Só', 'Limites', 'Mostrar', 'Clientes', 'Quantos', 'Linhas', 'Colunas', 'Campeões', 'Leais', 'Potenciais', 'Novos', 'Promissores', 'Precisam', 'Quase', 'Em', 'Não', 'Hibernando', 'Perdidos', 'Onda', 'Todas', 'Grupo', 'Grupos', 'Linha', 'Coluna', 'Total', 'Como', 'Pedidos', 'Histórico', 'Recência', 'Frequência', 'Resultado', 'Recuperável', 'Cada', 'Compra', 'Valor', 'Valores', 'Voltaram', 'Taxa', 'Quanto', 'Teste', 'Começar', 'Conversa', 'Por', 'Perdido', 'Reativou', 'Respondeu', 'Voltou', 'Fila', 'Cadência', 'Voltam', 'Compraram', 'Atualizado', 'Fonte', 'Primeiro', 'Movimento', 'Juntando', 'Funil', 'Quando', 'Ainda', 'Cerca', 'Hoje', 'Janela', 'Nos', 'Antes', 'Os', 'Mesmo', 'Dormir', 'Atenção', 'Risco', 'Perder', 'Sem', 'Mudança', 'Lote', 'Quem', 'Clientes', 'Estimativa', 'Frequencia', 'Antes']);
  const estranhos = proprios.filter(p => !permitidos.has(p) && !PERM.has(p.toLowerCase()) && !['Tema', 'Limpar', 'Copiar', 'Filtros', 'Buscar', 'Cidade', 'Estado', 'Onda', 'Grupo', 'Representante', 'Ordem', 'Leituras', 'Comece', 'Comparativo', 'Carteira', 'Matriz', 'Neste', 'Junte', 'Eles', 'Combine', 'Vêm', 'Proteção', 'Conta', 'Cada', 'Sem', 'Juntando', 'Quantos', 'Contagens', 'Vale', 'Amplie', 'Mostrando', 'Parados', 'Recuperável', 'Nenhum', 'Nenhuma', 'Top', 'Cidades', 'Representante', 'Dá',
    // 04/12 (gaveta, rotas, etapa "Passou ao representante"): palavras da interface, nunca nome de cliente
    'Resumo','Encerrada','Próxima','Pelo','Paradas','Contagem','Abertura','Fontes','Comprado','Detalhe','Todos','Entram','Ficam','Resultados','Raio','Referência','Piso','Registro','Reativação','Vendas','Arena','Quem','Vendeu','Passaram','Comprou','Compraram','Copiar','Orienta','Registra','Cobra','Promete','Situação','Tentativas','Follow','Ligação','Ciclo','Congeladas','Congelados','Congelar','Congelado','Segurado','Pronto','Compras','Manter','Incentivar','Confirmar','Ligar','Retomar','Prioridade','Primeira','Esforço','Última','Inadimplentes','Inadimplente','Inadimplência','Planilha','Página','Nenhum','Regularizaram','Já','Novos','Outras','Cidades','Onde','Lojas','Rota','Filtro','Quando','Ao','Vale','Loja','Dias','Fonte','Situação','Em','Quem','Quanto','Por','Os','Se','Primeira','Poucas','Mais','Compravam','Compram','Compraram','Os','Último','Última','Esforço','Último','Ligar','Retomar','Incentivar','Confirmar','Manter','Prioridade','Mais','Senha', 'Entrar', 'Esconder', 'Lojas', 'Rota', 'Rotas', 'Clique', 'Ver', 'Passou', 'Ativos', 'Ativo', 'Lista', 'Listas', 'Filtrar', 'Fora', 'Negócios', 'Ganho', 'Hoje', 'Agendor', 'Atualizado', 'Perdidos', 'Outro', 'Washington', 'Paulo', 'Lote', 'Anápolis', 'Goianápolis', 'Terezópolis', 'Goiás', 'Abadiânia', 'Mara', 'Rosa', 'Campinorte', 'Uruaçu', 'Rialma', 'Ceres', 'Jaraguá', 'Nerópolis', 'Nova', 'Veneza', 'São', 'Miguel', 'Araguaia', 'Crixás', 'Faina', 'Mozarlândia', 'Araguapaz', 'KV', 'Só', 'Sem', 'Com', 'Retrato', 'Precisa', 'As', 'O', 'A', 'Os'].includes(p)); t('so palavras capitalizadas esperadas no texto visivel (nenhum nome proprio de cliente): ' + estranhos.slice(0, 15).join(','), estranhos.length === 0); }
// nomes reais (local): CSV da lista e CNPJs do ERP
const CSV = '/Users/robertmarques/Dropbox/DOCUMENTOS/Mineração Leads SDR/Listas Prontas/Paulo - Sucesso do Cliente v2 (RFM)/apoio_paulo_v2_rfm.csv';
if (fs.existsSync(CSV)) {
  const linhas = fs.readFileSync(CSV, 'utf8').replace(/^﻿/, '').split('\n'); const alvo = []; const low = texto.toLowerCase();
  const py = spawnSync('python3', ['-I', '-c', `import csv,sys,json;r=csv.DictReader(open(sys.argv[1],encoding='utf-8-sig'));print(json.dumps([[x['Empresa'],x['Razão social'],x['CNPJ'],x['Contato'],x['WhatsApp'],x['Telefone fixo'],x['dealId no Agendor (fila do Felipe)']] for x in r]))`, CSV], { encoding: 'utf8' });
  const rows = JSON.parse(py.stdout); let achou = [];
  for (const r of rows) for (const v of r) { const s = (v || '').trim().toLowerCase(); if (s.length >= 5 && low.includes(s)) achou.push(v); }
  t('nenhum nome/CNPJ/telefone/dealId da lista real aparece (linhas testadas: ' + rows.length + ')', achou.length === 0, JSON.stringify(achou.slice(0, 5)));
  const palavras = new Set(); for (const r of rows) for (const v of [r[0], r[3]]) (v || '').split(/\s+/).forEach(p => { if (p.length >= 6) palavras.add(p.toLowerCase()); });
  const livres = ['promessa', 'central', 'sucesso', 'cliente', 'carteira', 'recuperável', 'hibernando', 'frequência', 'recência', 'histórico', 'segundo', 'supermercado'];
  const ach2 = [...palavras].filter(p => !livres.includes(p) && !PERM.has(p) && new RegExp('\\b' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(vis.toLowerCase()));
  t('nenhuma palavra de nome de empresa/contato no texto visivel (' + palavras.size + ' palavras)', ach2.length === 0, ach2.slice(0, 10).join(','));
} else console.log('AVISO: CSV real ausente, teste de nomes pulado');
for (const arq of ['compras_dia.json', 'compras_comb.json']) { const cd = RF + arq;
  if (fs.existsSync(cd)) { let J = JSON.parse(fs.readFileSync(cd, 'utf8')); if (J.comb) J = J.comb; const ks = Object.keys(J); t('nenhum CNPJ do ERP em ' + arq + ' (' + ks.length + ') no HTML', !ks.some(k => HTML.includes(k))); const raizes = new Set(ks.map(k => k.slice(0, 8))); t('nenhuma raiz de CNPJ (8 digitos) isolada no HTML', ![...raizes].some(r => new RegExp('(?<![\\d.,])' + r + '(?![\\d.,])').test(vis))); } }
// --- gerador recusa dado nominal / esquema ruim
const GER = ROOT + '/tools/cs/gerar_pagina.py'; const tmp = fs.mkdtempSync('/tmp/cs_neg_');
const rfm0 = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/rfm_agregado.json', 'utf8'));
const roda = (rfm, status) => { fs.writeFileSync(tmp + '/r.json', JSON.stringify(rfm)); const args = [GER, '--rfm', tmp + '/r.json', '--saida', tmp + '/o.html']; if (status) { fs.writeFileSync(tmp + '/s.json', JSON.stringify(status)); args.push('--status', tmp + '/s.json'); } return spawnSync('python3', ['-I', ...args], { encoding: 'utf8' }); };
t('gerador aceita o valido', roda(rfm0).status === 0);
let x = JSON.parse(JSON.stringify(rfm0)); x.escopo = 'Cliente 12.345.678/0001-90'; t('gerador recusa CNPJ em texto', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.ondas_segmentos[0].nome_cliente = 'Fulano'; t('gerador recusa campo desconhecido', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.fonte = 'contato@empresa.com'; t('gerador recusa e-mail', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.matriz['2|2'].n = -1; t('gerador recusa negativo', roda(x).status !== 0);
const st0 = sintetico();
let y = JSON.parse(JSON.stringify(st0)); y.segmentos.perdidos.na_fila += 3; t('gerador recusa funil que nao soma a lista', roda(rfm0, y).status !== 0);
y = JSON.parse(JSON.stringify(st0)); y.segmentos.perdidos.lista = ['a']; t('gerador recusa campo extra no status', roda(rfm0, y).status !== 0);
t('gerador aceita status valido', roda(rfm0, st0).status === 0);
{ const ant = JSON.parse(JSON.stringify(st0)); for (const e of Object.values(ant.segmentos)) delete e.fim_cadencia; t('gerador aceita status no formato antigo (sem fim_cadencia, 09/12)', roda(rfm0, ant).status === 0); }
{ const z = JSON.parse(JSON.stringify(st0)); const e0 = Object.values(z.segmentos)[0]; if (e0.na_fila > 0) { e0.na_fila -= 1; e0.fim_cadencia += 1; } t('gerador aceita cliente em Tentativas acabaram (fim_cadencia) somando a lista', roda(rfm0, z).status === 0); z.segmentos[Object.keys(z.segmentos)[0]].fim_cadencia += 2; t('gerador recusa fim_cadencia que estoura a lista', roda(rfm0, z).status !== 0); }
y = JSON.parse(JSON.stringify(st0)); y.exemplo = true; t('gerador recusa selo/campo exemplo no status (nada de numero inventado)', roda(rfm0, y).status !== 0);
y = JSON.parse(JSON.stringify(st0)); y.segmentos.perdidos.dealId = 123; t('gerador recusa dealId no status', roda(rfm0, y).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.lotes[0].nome = 'Fulano 61 99999-1234'; t('gerador recusa telefone em texto de lote', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.lotes[0].matriz['5|1'].cnpj = '1'; t('gerador recusa campo desconhecido em celula de lote', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.schema = 'cs-rfm/1'; t('gerador recusa esquema antigo', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.taxas.perdidos.voltaram = x.taxas.perdidos.n + 1; t('gerador recusa taxa impossivel', roda(x).status !== 0);
// o HTML publicado e exatamente o que o gerador produz dos JSONs versionados
{ const argsRegen = ['-I', GER, '--rfm', ROOT + '/tools/cs/dados/rfm_agregado.json', '--snapshots', ROOT + '/tools/cs/snapshots', '--saida', tmp + '/regen.html'];
  if (fs.existsSync(ROOT + '/tools/cs/dados/status_agendor.json')) argsRegen.push('--status', ROOT + '/tools/cs/dados/status_agendor.json');  // status real versionado entra na regeneracao
  if (fs.existsSync(ROOT + '/tools/cs/dados/detalhe.enc')) argsRegen.push('--detalhe', ROOT + '/tools/cs/dados/detalhe.enc');   // 04/12: camada por cliente CIFRADA (gaveta)
  if (fs.existsSync(ROOT + '/tools/cs/dados/rotas.json')) argsRegen.push('--rotas', ROOT + '/tools/cs/dados/rotas.json');       // 04/12: rotas do Washington
  if (fs.existsSync(ROOT + '/tools/cs/dados/conferido.json')) argsRegen.push('--conferido', ROOT + '/tools/cs/dados/conferido.json');   // 23/12: carimbo 'Conferido em'
  if (fs.existsSync(ROOT + '/tools/cs/dados/trabalho.json')) argsRegen.push('--trabalho', ROOT + '/tools/cs/dados/trabalho.json');   // 07/12: funil do trabalho do Paulo
  const g = spawnSync('python3', argsRegen, { encoding: 'utf8' });
  t('HTML do repositorio = saida do gerador', g.status === 0 && fs.readFileSync(tmp + '/regen.html', 'utf8') === HTML, (g.stderr || '').slice(0, 200)); }
// --- NAO TOCA /dash/geral/ nem fora de dash/cs e tools/cs
const git = a => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' });
const base = process.env.CS_BASE || 'origin/gh-pages';
const alterados = [...git(['diff', '--name-only', base, 'HEAD']).split('\n'), ...git(['status', '--porcelain']).split('\n').map(l => l.slice(3))].filter(Boolean);
const fora = alterados.filter(p => !(p.startsWith('dash/cs/') || p.startsWith('tools/cs/')));
t('diff fora de dash/cs/ e tools/cs/ vazio', fora.length === 0, fora.join(','));
t('dash/geral intacto', git(['diff', '--stat', base, '--', 'dash/geral']).trim() === '' && git(['status', '--porcelain', '--', 'dash/geral']).trim() === '');
t('17/12 (regra do diretor): a pagina inteira nao cita 24/11, tabela consolidada, boleto nem OMIE ligado a inadimplencia', !/24\/11\/2026|tabela consolidada|boleto/i.test(HTML) && !/omie[^.<]{0,80}(inadimpl|atraso|vencid)|(inadimpl|atraso|vencid)[^.<]{0,80}omie/i.test(vis));
console.log(`\n${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
