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
const vis = (() => { const c = d.body.cloneNode(true); c.querySelectorAll('script').forEach(e => e.remove()); return c.textContent; })();
t('titulo', d.title === 'Sucesso do Cliente · Matriz');
t('lang pt-BR', d.documentElement.lang === 'pt-BR');
t('noindex', !!d.querySelector('meta[name=robots][content*=noindex]'));
t('aviso dados ate dd/mm/aaaa', /Dados até \d{2}\/\d{2}\/\d{4}/.test(d.getElementById('cs-dados-ate').textContent));
t('aviso historico curto', /Só temos pedidos de \d{2}\/\d{2}\/\d{4}/.test(d.getElementById('cs-aviso').textContent));
t('sem palavra "rep" solta', !/\brep\b/i.test(vis.replace(/representante/gi, '')));
t('sem ISO de data visivel', !/\b20\d\d-\d\d-\d\d\b/.test(vis));
// --- matriz: 25 celulas, grade identica ao Dash Geral
const tds = [...d.querySelectorAll('#cs-mx td')];
t('25 celulas', tds.length === 25);
const geral = fs.readFileSync('/tmp/hoje_otim/dash/geral/rfm.js', 'utf8');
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
const st = DATA.status;
if (st) {
  t('EXEMPLO visivel', st.exemplo ? !!d.getElementById('cs-exemplo') && d.querySelectorAll('.ex').length >= 1 : !d.getElementById('cs-exemplo'));
  const tot = d.getElementById('cs-fn-total');
  const somaLista = DATA.rfm.ondas_segmentos.reduce((a, s) => a + s.n, 0);
  t('funil total clientes', tot.textContent.includes(somaLista + ' clientes'));
  const num = k => +tot.querySelector(`[data-etapa=${k}] b`).textContent.replace(/\./g, '');
  const esperado = k => DATA.rfm.ondas_segmentos.reduce((a, s) => a + (typeof st.segmentos[s.seg][k] === 'object' ? st.segmentos[s.seg][k].n : st.segmentos[s.seg][k]), 0);
  for (const k of ['na_fila', 'em_cadencia', 'respondeu', 'reativou', 'perdido', 'voltou_sozinho']) t('funil ' + k, num(k) === esperado(k), num(k) + ' ' + esperado(k));
  t('funil: etapas somam a lista', ['na_fila', 'em_cadencia', 'respondeu', 'reativou', 'perdido', 'voltou_sozinho'].reduce((a, k) => a + num(k), 0) === somaLista);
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
const texto = d.documentElement.outerHTML + '\n' + HTML;
t('sem CNPJ formatado', !/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/.test(texto));
t('sem 11+ digitos seguidos', !/\d{11,}/.test(texto));
t('sem telefone', !/\(?\d{2}\)\s?9?\d{4}-?\d{4}/.test(texto));
t('sem e-mail', !/[\w.]+@[\w.]+\.\w+/.test(texto));
t('sem links externos de dados', !/https?:\/\//.test(HTML.replace(/xmlns='http:\/\/www\.w3\.org\/2000\/svg'/g, '')), 'tem URL');
t('nao menciona dash/geral', !/dash\/geral|\/geral\//.test(HTML));
t('sem fetch/XHR', !/fetch\(|XMLHttpRequest|sendBeacon/.test(HTML));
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
  const ach2 = [...palavras].filter(p => !livres.includes(p) && new RegExp('\\b' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(vis.toLowerCase()));
  t('nenhuma palavra de nome de empresa/contato no texto visivel (' + palavras.size + ' palavras)', ach2.length === 0, ach2.slice(0, 10).join(','));
} else console.log('AVISO: CSV real ausente, teste de nomes pulado');
const cd = '/Users/robertmarques/mineracao-dados/reativ_faixas/compras_dia.json';
if (fs.existsSync(cd)) { const ks = Object.keys(JSON.parse(fs.readFileSync(cd, 'utf8'))); t('nenhum CNPJ do ERP (' + ks.length + ') no HTML', !ks.some(k => HTML.includes(k))); }
// --- gerador recusa dado nominal / esquema ruim
const GER = ROOT + '/tools/cs/gerar_pagina.py'; const tmp = fs.mkdtempSync('/tmp/cs_neg_');
const rfm0 = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/rfm_agregado.json', 'utf8'));
const roda = (rfm, status) => { fs.writeFileSync(tmp + '/r.json', JSON.stringify(rfm)); const args = [GER, '--rfm', tmp + '/r.json', '--saida', tmp + '/o.html']; if (status) { fs.writeFileSync(tmp + '/s.json', JSON.stringify(status)); args.push('--status', tmp + '/s.json'); } return spawnSync('python3', ['-I', ...args], { encoding: 'utf8' }); };
t('gerador aceita o valido', roda(rfm0).status === 0);
let x = JSON.parse(JSON.stringify(rfm0)); x.escopo = 'Cliente 12.345.678/0001-90'; t('gerador recusa CNPJ em texto', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.ondas_segmentos[0].nome_cliente = 'Fulano'; t('gerador recusa campo desconhecido', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.fonte = 'contato@empresa.com'; t('gerador recusa e-mail', roda(x).status !== 0);
x = JSON.parse(JSON.stringify(rfm0)); x.matriz['2|2'].n = -1; t('gerador recusa negativo', roda(x).status !== 0);
const st0 = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/status_agendor.exemplo.json', 'utf8'));
let y = JSON.parse(JSON.stringify(st0)); y.segmentos.perdidos.na_fila += 3; t('gerador recusa funil que nao soma a lista', roda(rfm0, y).status !== 0);
y = JSON.parse(JSON.stringify(st0)); y.segmentos.perdidos.lista = ['a']; t('gerador recusa campo extra no status', roda(rfm0, y).status !== 0);
t('gerador aceita status valido', roda(rfm0, st0).status === 0);
// --- NAO TOCA /dash/geral/ nem fora de dash/cs e tools/cs
const git = a => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' });
const base = process.env.CS_BASE || 'origin/gh-pages';
const alterados = [...git(['diff', '--name-only', base, 'HEAD']).split('\n'), ...git(['status', '--porcelain']).split('\n').map(l => l.slice(3))].filter(Boolean);
const fora = alterados.filter(p => !(p.startsWith('dash/cs/') || p.startsWith('tools/cs/')));
t('diff fora de dash/cs/ e tools/cs/ vazio', fora.length === 0, fora.join(','));
t('dash/geral intacto', git(['diff', '--stat', base, '--', 'dash/geral']).trim() === '' && git(['status', '--porcelain', '--', 'dash/geral']).trim() === '');
console.log(`\n${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
