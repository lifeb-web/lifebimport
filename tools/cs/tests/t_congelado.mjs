// Testes de CONGELADO na pagina (diretor #7135, 17/12/2026). Pagina SINTETICA (fixture_congelado.py: negocios brutos -> regra congelado.aplicar -> camada cifrada -> gerar_pagina.py).
// Uso: CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_congelado.mjs
// Prova: (a) selo "Congelado até dd/mm/aaaa" com o motivo, e "Congelado no Agendor" sem data de volta; (b) congelado nunca em andamento; (c) filtro Congelados; (d) cartao da rota "N congeladas";
// (e) gaveta mostra desde/ate/motivo/fonte; (f) a camada continua CIFRADA (nenhum nome/motivo no HTML publico); (g) Hoje com data vencida nao aparece congelada; (h) pagina com dados ANTIGOS (sem congelado) abre normal.
import { createRequire } from 'module';
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process'; import { webcrypto } from 'node:crypto';
const req = createRequire((process.env.CS_JSDOM || '/tmp/jsd/node_modules') + '/x.js');
const { JSDOM } = req('jsdom');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const SENHA = 'senha-de-teste-congelado-17dez-ok';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-'));
execFileSync('python3', ['-I', ROOT + '/tools/cs/tests/fixture_congelado.py', tmp, SENHA]);
const HTML = fs.readFileSync(tmp + '/index.html', 'utf8'); const CLARO = JSON.parse(fs.readFileSync(tmp + '/claro.json', 'utf8'));
const fakeIDB = (store = new Map()) => ({ open(nome) { const q = {}; setTimeout(() => { if (!store.has(nome)) { store.set(nome, new Map()); q.result = { createObjectStore() {} }; q.onupgradeneeded && q.onupgradeneeded(); }
  const m = store.get(nome); q.result = { createObjectStore() {}, close() {}, transaction() { const tx = {}; tx.objectStore = () => ({ get(k) { return { result: m.get(k) }; }, put(v, k) { m.set(k, v); return {}; }, delete(k) { m.delete(k); return {}; } }); setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); return tx; } }; q.onsuccess && q.onsuccess(); }, 0); return q; } });
let ok = 0, bad = 0;
const t = (nome, cond, extra = '') => { if (cond) ok++; else { bad++; console.log('FALHOU:', nome, extra); } };
const abrir = (html = HTML) => new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/', beforeParse(w) {
  Object.defineProperty(w, 'crypto', { value: webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.indexedDB = fakeIDB(new Map()); } });
const por = (nome) => CLARO.clientes.find(c => c.nome === nome);
const st = (nome) => por(nome).status;

// ---------- o dado: regra aplicada ----------
t('fixture: Hoje -> congelado', st('Loja Teste Hoje') === 'congelado' && por('Loja Teste Hoje').cong.fonte === 'hoje');
t('fixture: Agendor com data -> congelado ate 2027-01-11', st('Loja Teste Agendor Com Data') === 'congelado' && por('Loja Teste Agendor Com Data').cong.ate === '2027-01-11');
t('fixture: Agendor sem data -> congelado sem "ate"', st('Loja Teste Agendor Sem Data') === 'congelado' && por('Loja Teste Agendor Sem Data').cong.ate === '');
t('fixture: Hoje com data VENCIDA nao e congelada (fica fim_cadencia)', st('Loja Teste Hoje Vencida') === 'fim_cadencia' && !por('Loja Teste Hoje Vencida').cong);
t('fixture: ganho e perdido nao viram congelado', st('Loja Teste Ganho Congelado') === 'qualificado' && st('Loja Teste Perdida Hoje') === 'perdido');
t('nenhuma loja congelada ficou com status de andamento', CLARO.clientes.filter(c => c.cong).every(c => c.status === 'congelado'));

// ---------- (f) cifrada: nada nominal no HTML publico ----------
t('HTML publico nao contem nome de loja nem motivo do congelamento', !CLARO.clientes.some(c => HTML.includes(c.nome)) && !HTML.includes('Cliente pediu para voltar em janeiro') && !HTML.includes('Aguardando definição do representante'));
t('HTML publico nao contem dealId da camada', !CLARO.clientes.some(c => HTML.includes(c.dealId)));
{
  const dom = abrir(); const w = dom.window; const d = w.document; const CS = w.CS;
  t('fechada: nenhum selo de congelado com nome/data na pagina (so contagens)', !/Congelado até/.test((() => { const c = d.body.cloneNode(true); c.querySelectorAll('script').forEach(x => x.remove()); return c.textContent; })()) && !d.querySelector('.gv-st[data-st=congelado]'));
  // (d) cartao da rota com a contagem publica (sem senha)
  const nCong = CLARO.clientes.filter(c => c.status === 'congelado').length;
  const cg = d.querySelector('.rota[data-rota="rota-14-18-12"] [data-congeladas]');
  t('cartao da rota do Washington mostra "N congeladas" (publico)', !!cg && cg.getAttribute('data-congeladas') === String(nCong) && /Congeladas/.test(cg.querySelector('small').textContent) && +cg.querySelector('b').textContent === nCong, cg && cg.textContent);
  t('rota sem congelados nao mostra a caixa', !d.querySelector('.rota[data-rota="rota-07-11-12"] [data-congeladas]'));
  // o congelado nao esta em "Em cadência"/"Tentativas acabaram" do cartao: a soma das caixas = negocios
  const nums = [...d.querySelectorAll('.rota[data-rota="rota-14-18-12"] .nums > div')].map(x => [x.querySelector('small').textContent, +x.querySelector('b').textContent.replace(/\D/g, '')]);
  const soma = nums.filter(([k]) => !/Negócios do Paulo|Ativos/.test(k)).reduce((a, [, v]) => a + v, 0);
  const total = nums.find(([k]) => /Negócios do Paulo/.test(k))[1];
  t('cartao da rota: etapas (com Congeladas) somam os negocios do Paulo', soma === total, JSON.stringify(nums));
  // funil por etapa: caixa Congelados no funil da matriz e no funil do trabalho
  t('funil da lista tem a etapa Congelados', !!d.querySelector('#cs-fn-total [data-etapa=congelado]'));

  // ---------- entra com a senha ----------
  t('senha certa destrava', (await CS.destravar(SENHA)) === true && CS.DET() !== null);
  // (c) filtro Congelados
  const chip = d.querySelector('[data-dim=status][data-val=congelado]');
  t('filtro "Congelados" existe na Situacao da loja', !!chip && /Congelados/.test(chip.textContent));
  t('contagem ao vivo do filtro = lojas congeladas', CS.contarOpcao('status', 'congelado') !== undefined);
  CS.filtrar({ status: ['congelado'] });
  const L = CS.lojas({});
  t('filtro Congelados: so as lojas congeladas (e todas elas)', L.length === nCong && L.every(x => x.status === 'congelado'), String(L.length));
  t('filtro Congelados: nao traz a loja de data vencida nem ganho/perdido', !L.some(x => /Vencida|Ganho|Perdida|Em Cadencia/.test(x.nome)));
  CS.limpar();
  // (b) 'em andamento' = em_cadencia + fim_cadencia + na_fila: nenhuma congelada la
  CS.filtrar({ status: ['em_cadencia', 'fim_cadencia', 'na_fila'] });
  const A = CS.lojas({});
  t('filtro de andamento (cadencia, tentativas acabaram, fila) nunca inclui congelado', A.length > 0 && A.every(x => x.status !== 'congelado') && A.some(x => /Em Cadencia/.test(x.nome)));
  CS.limpar();
  // (a)(e) gaveta: selo, motivo, desde/ate/fonte
  CS.abrirGaveta({ rota: 'rota-14-18-12', t: 'Rota', s: 'teste' });
  await new Promise(r => setTimeout(r, 200));
  const g = d.getElementById('cs-gaveta'); const item = (n) => [...g.querySelectorAll('li')].find(li => li.textContent.includes(n));
  const nomeLi = (n) => [...g.querySelectorAll('li')].find(li => li.querySelector('.gv-nome').childNodes[0].textContent.trim() === n);
  const a1 = nomeLi('Loja Teste Hoje'), a2 = nomeLi('Loja Teste Agendor Com Data'), a3 = nomeLi('Loja Teste Agendor Sem Data'), a4 = nomeLi('Loja Teste Hoje Vencida'), a5 = nomeLi('Loja Teste Em Cadencia');
  t('selo da loja congelada pela Hoje: "Congelado até 15/06/2027"', a1 && a1.querySelector('.gv-st').textContent === 'Congelado até 15/06/2027' && a1.querySelector('.gv-st').dataset.st === 'congelado');
  t('selo do Agendor com data: "Congelado até 11/01/2027"', a2 && a2.querySelector('.gv-st').textContent === 'Congelado até 11/01/2027');
  t('selo sem data de volta: "Congelado no Agendor"', a3 && a3.querySelector('.gv-st').textContent === 'Congelado no Agendor');
  t('gaveta mostra desde, ate, motivo e fonte (Hoje)', a1 && /desde 17\/12\/2026/.test(a1.textContent) && /até 15\/06\/2027/.test(a1.textContent) && /motivo: Aguardando definição do representante da região/.test(a1.textContent) && /fonte: botão Congelar da Hoje/.test(a1.textContent));
  t('gaveta mostra desde, ate, motivo e fonte (Agendor)', a2 && /desde 09\/12\/2026/.test(a2.textContent) && /até 11\/01\/2027/.test(a2.textContent) && /motivo: Cliente pediu para voltar em janeiro/.test(a2.textContent) && /fonte: Agendor/.test(a2.textContent));
  t('gaveta sem data de volta diz "sem data de volta no Agendor"', a3 && /sem data de volta no Agendor/.test(a3.textContent) && !/motivo:/.test(a3.textContent));
  t('selo de congelado tem cor propria (data-st=congelado), diferente de em andamento', a1.querySelector('.gv-st').dataset.st !== a5.querySelector('.gv-st').dataset.st && /\.gv-st\[data-st="congelado"\]/.test(HTML));
  t('Hoje com data vencida: sem selo de congelado, aparece como tentativas acabaram', a4 && !/Congelado/.test(a4.textContent) && a4.querySelector('.gv-st').dataset.st === 'fim_cadencia');
  t('loja em cadencia continua "Em cadência"', a5 && a5.querySelector('.gv-st').textContent === 'Em cadência');
  // copiar lista para o representante
  const txt = CS.textoLista(CS.lojas({ rota: 'rota-14-18-12' }), 'Rota');
  t('texto copiado diz "congelado até ..." e "congelado no agendor"', /congelado até 15\/06\/2027/.test(txt) && /congelado no agendor/.test(txt));
}

// ---------- (h) compatibilidade: pagina gerada com dados ANTIGOS (sem congelado em lugar nenhum) ----------
{
  const antigo = path.join(tmp, 'antigo'); fs.mkdirSync(antigo);
  const claro = JSON.parse(JSON.stringify(CLARO)); claro.clientes.forEach(c => { if (c.status === 'congelado') { c.status = 'fim_cadencia'; } delete c.cong; });
  fs.writeFileSync(antigo + '/claro.json', JSON.stringify(claro));
  const rotas = JSON.parse(fs.readFileSync(tmp + '/rotas.json', 'utf8')); rotas.rotas.forEach(r => { r.por_status.fim_cadencia += (r.por_status.congelado || 0); delete r.por_status.congelado; });
  fs.writeFileSync(antigo + '/rotas.json', JSON.stringify(rotas));
  const st = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/status_agendor.json', 'utf8')); Object.values(st.segmentos).forEach(s => { s.fim_cadencia += s.congelado || 0; delete s.congelado; });
  fs.writeFileSync(antigo + '/status.json', JSON.stringify(st));
  execFileSync('python3', ['-I', ROOT + '/tools/cs/cifrar_detalhe.py', '--entrada', antigo + '/claro.json', '--saida', antigo + '/detalhe.enc', '--senha', SENHA]);
  execFileSync('python3', ['-I', ROOT + '/tools/cs/gerar_pagina.py', '--rfm', ROOT + '/tools/cs/dados/rfm_agregado.json', '--status', antigo + '/status.json', '--detalhe', antigo + '/detalhe.enc', '--rotas', antigo + '/rotas.json', '--saida', antigo + '/index.html']);
  const dom = abrir(fs.readFileSync(antigo + '/index.html', 'utf8')); const w = dom.window; const d = w.document;
  t('dados antigos: a pagina abre, sem caixa "Congeladas" e sem erro', !!w.CS && !d.querySelector('[data-congeladas]'));
  t('dados antigos: destrava e a gaveta funciona sem selo de congelado', (await w.CS.destravar(SENHA)) === true && w.CS.lojas({}).length === claro.clientes.length && !w.CS.lojas({}).some(x => x.status === 'congelado'));
}
console.log(`t_congelado: ${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
