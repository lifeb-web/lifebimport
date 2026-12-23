// Pagina: coluna "Em negociação com o Sucesso do Cliente" e congelados "por nós" x "pelo SDR" (fatia 3, 23/12/2026). Pagina SINTETICA (fixture_negociando.py), dados FICTICIOS.
// Uso: CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_negociando.mjs     Saida final: "N ok, M falhas"
import { createRequire } from 'module';
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process'; import { webcrypto } from 'node:crypto';
const req = createRequire((process.env.CS_JSDOM || '/tmp/jsd/node_modules') + '/x.js');
const { JSDOM } = req('jsdom');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const SENHA = 'senha-de-teste-negociando-23dez-ok';
const fakeIDB = (store = new Map()) => ({ open(nome) { const q = {}; setTimeout(() => { if (!store.has(nome)) { store.set(nome, new Map()); q.result = { createObjectStore() {} }; q.onupgradeneeded && q.onupgradeneeded(); }
  const m = store.get(nome); q.result = { createObjectStore() {}, close() {}, transaction() { const tx = {}; tx.objectStore = () => ({ get(k) { return { result: m.get(k) }; }, put(v, k) { m.set(k, v); return {}; }, delete(k) { m.delete(k); return {}; } }); setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); return tx; } }; q.onsuccess && q.onsuccess(); }, 0); return q; } });
let ok = 0, bad = 0;
const t = (nome, cond, extra = '') => { if (cond) ok++; else { bad++; console.log('FALHOU:', nome, extra); } };
const abrir = (html = HTML) => new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/', beforeParse(w) {
  Object.defineProperty(w, 'crypto', { value: webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.indexedDB = fakeIDB(new Map()); } });
const gera = (...extra) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ng-')); execFileSync('python3', ['-I', ROOT + '/tools/cs/tests/fixture_negociando.py', d, SENHA, ...extra]); return d; };
const txt = (d, sel) => { const e = d.querySelector(sel); return e ? e.textContent : null; };
const D1 = gera(); const HTML = fs.readFileSync(D1 + '/index.html', 'utf8'); const CLARO = JSON.parse(fs.readFileSync(D1 + '/claro.json', 'utf8'));
{ // com o dado, SEM senha: so contagens
  const d = abrir(HTML).window.document;
  t('bloco "Em negociação com o Sucesso do Cliente" existe', !!d.querySelector('#cs-fn-negociando') && /Em negociação com o Sucesso do Cliente/.test(txt(d, '#cs-fn-negociando h3')));
  t('3 cartoes: total 3, parados 2, vencidos 1', txt(d, '[data-neg=total] b') === '3' && txt(d, '[data-neg=parados] b') === '2' && txt(d, '[data-neg=vencidos] b') === '1');
  t('textos dos cartoes: parados "há 3 dias úteis ou mais" e "data vencida"', /3 dias úteis ou mais/.test(txt(d, '[data-neg=parados] small')) && /vencida/.test(txt(d, '[data-neg=vencidos] small')));
  t('sem senha: lista NAO aparece e pede a senha', !d.querySelector('#cs-fn-neg-tb') && /com a senha/.test(txt(d, '#cs-fn-neg-senha') || ''));
  t('sem senha: nenhum nome de loja nem passo na pagina', !/Exemplo (Alfa|Beta|Gama)|proposta de reposicao|Aguardar retorno/.test(d.body.textContent) && !/Drogaria Exemplo|Farmacia Exemplo|Mercado Exemplo/.test(HTML));
  t('explica que e contagem a parte (loja continua na etapa do Agendor)', /Contagem à parte/.test(txt(d, '#cs-fn-negociando')));
  t('so a DATA da leitura aparece (sem hora)', /Última leitura em 23\/12\/2026/.test(txt(d, '#cs-fn-negociando')) && !/\d{2}:\d{2}/.test(txt(d, '#cs-fn-negociando')));
  const dv = txt(d, '#cs-fn-cong-div') || '';
  t('congelados: "Por nós: 2" e "Pelo SDR na página: 1"', /Congelados: 3/.test(dv) && /Por nós: 2/.test(dv) && /Pelo SDR na página: 1/.test(dv), dv);
  t('as etapas exclusivas do funil continuam (congelado 3)', txt(d, '[data-et-trab=congelado] b') === '3');
}
{ // com a senha: lista
  const w = abrir(HTML).window; const d = w.document;
  t('senha certa destrava', (await w.CS.destravar(SENHA)) === true);
  await new Promise(r => setTimeout(r, 200));
  const linhas = [...d.querySelectorAll('#cs-fn-neg-tb tbody tr')];
  t('com senha: 3 linhas na tabela', linhas.length === 3, String(linhas.length));
  const tx = linhas.map(l => [...l.children].map(c => c.textContent));
  t('colunas: Loja, Próximo passo, Data combinada, Dias parado, Situação', [...d.querySelectorAll('#cs-fn-neg-tb thead th')].map(x => x.textContent).join('|') === 'Loja|Próximo passo|Data combinada|Dias parado|Situação');
  t('1a linha: loja, passo, data dd/mm/aaaa, 6 dias úteis, vencida e parada', tx[0][0] === 'Drogaria Exemplo Alfa' && tx[0][1] === 'Enviar proposta de reposicao' && tx[0][2] === '20/12/2026' && tx[0][3] === '6 dias úteis' && /data vencida há 3 dias e parada/.test(tx[0][4]), JSON.stringify(tx[0]));
  t('2a linha: parada, data ainda valida', tx[1][0] === 'Farmacia Exemplo Beta' && tx[1][2] === '30/12/2026' && tx[1][4] === 'parada', JSON.stringify(tx[1]));
  t('3a linha: em dia, 0 dias úteis', tx[2][0] === 'Mercado Exemplo Gama' && tx[2][3] === '0 dias úteis' && tx[2][4] === 'em dia', JSON.stringify(tx[2]));
  t('lista nao traz telefone nem link', !/\d{8,}|https?:\/\//.test(d.querySelector('#cs-fn-neg-tb').textContent));
  const cart = [...d.querySelectorAll('#cs-fn-neg-cards-l .neg-c')];
  t('versao celular: 1 cartao por loja, com loja, proximo passo, data combinada e situacao', cart.length === 3 && /Drogaria Exemplo Alfa/.test(cart[0].textContent) && /Próximo passo/.test(cart[0].textContent) && /Data combinada20\/12\/2026/.test(cart[0].textContent) && /Situação/.test(cart[0].textContent) && /data vencida há 3 dias e parada/.test(cart[0].textContent));
  t('css: no celular a tabela some e os cartoes aparecem (sem rolagem lateral)', /@media \(max-width:560px\)\{#cs-fn-neg-tb-w\{display:none\}\.neg-cards\{display:block\}/.test(HTML) && /\.neg-cards\{display:none\}/.test(HTML));
}
{ // dado nao lido: avisa, nunca zero
  const d = abrir(fs.readFileSync(gera('--sem-negociando') + '/index.html', 'utf8')).window.document;
  t('sem dado: bloco diz "não conseguiu ler", sem cartoes de zero', !!d.querySelector('#cs-fn-neg-nl') && !d.querySelector('[data-neg=total]') && /não é zero/i.test(txt(d, '#cs-fn-neg-nl')));
}
{ // sem a origem do congelado: sem a divisao, resto igual
  const d = abrir(fs.readFileSync(gera('--sem-por') + '/index.html', 'utf8')).window.document;
  t('congelado sem origem: nao mostra "Por nós"', !d.querySelector('#cs-fn-cong-div') && txt(d, '[data-et-trab=congelado] b') === '3');
}
console.log(`t_negociando.mjs: ${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
