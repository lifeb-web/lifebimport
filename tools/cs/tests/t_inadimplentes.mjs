// Testes da parte de INADIMPLENTES (jsdom): marcadores na matriz, filtros combinaveis com contagem ao vivo, secao propria, rotas, gaveta, privacidade e contraste.
// Uso: CS_JSDOM=/tmp/jsd/node_modules [CS_SENHA=...] node tools/cs/tests/t_inadimplentes.mjs   (sem CS_SENHA le o Keychain `cs-detalhe-chave`)
// Regra: toda contagem exibida tem de bater com a camada de dados em claro (~/.lifeb/cs/dados/clientes_detalhe.json) e com rotas.json.
import { createRequire } from 'module';
import fs from 'fs'; import os from 'os'; import { spawnSync } from 'child_process'; import path from 'path'; import { execFileSync } from 'child_process'; import { webcrypto } from 'node:crypto';
const req = createRequire((process.env.CS_JSDOM || '/tmp/jsd/node_modules') + '/x.js');
const { JSDOM } = req('jsdom');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const HTML = fs.readFileSync(ROOT + '/dash/cs/index.html', 'utf8');
const CLARO = JSON.parse(fs.readFileSync(process.env.HOME + '/.lifeb/cs/dados/clientes_detalhe.json', 'utf8'));
const ROT = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/rotas.json', 'utf8'));
const INAD = ROT.inadimplencia;
let senha = process.env.CS_SENHA || ''; if (!senha) { try { senha = execFileSync('security', ['find-generic-password', '-s', 'cs-detalhe-chave', '-w'], { encoding: 'utf8' }).trim(); } catch (e) { senha = ''; } }
if (!senha) { console.error('sem senha (CS_SENHA ou Keychain cs-detalhe-chave)'); process.exit(2); }
let ok = 0, bad = 0;
const t = (nome, cond, extra = '') => { if (cond) ok++; else { bad++; console.log('FALHOU:', nome, extra); } };
const abrir = (hash = '') => new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/' + hash, beforeParse(w) {
  Object.defineProperty(w, 'crypto', { value: webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; } });
const DMY = /\b\d{2}\/\d{2}\/\d{4}\b/;
const faixa = x => ({ F: +String(x.F || '').replace(/\D/g, '') || 0, R: +String(x.R || '').replace(/\D/g, '') || 0 });
const ativas = CLARO.clientes.filter(x => x.inad && (x.inad.situacao === 'inadimplente' || x.inad.situacao === 'novo'));
const cont = s => CLARO.clientes.filter(x => x.inad && x.inad.situacao === s).length;
const nomes = CLARO.clientes.map(c => c.nome).filter(n => n && n.length >= 6);
const dealIds = CLARO.clientes.map(c => c.dealId).filter(Boolean);
const brl2 = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const cidK = c => { const s = norm(c); return s ? s.replace(/\s+/g, '-') : 'sem-cidade'; };
const rotaDe = x => (ROT.rotas.find(r => r.cidades_k.includes(cidK(x.cidade))) || {}).k || '';
const visivel = d => { const c = d.body.cloneNode(true); c.querySelectorAll('script,style,noscript').forEach(e => e.remove()); return c.textContent.replace(/\s+/g, ' '); };

// ---------- A) dados: camada em claro e arquivo publico coerentes ----------
t('camada cs-detalhe/3', CLARO.schema === 'cs-detalhe/3');
t('rotas.json cs-rotas/2 com inadimplencia', ROT.schema === 'cs-rotas/2' && !!INAD);
t('total publico = inadimplentes + novos = lojas ativas na camada', INAD.total === INAD.inadimplentes + INAD.novos && INAD.total === ativas.length, `${INAD.total} ${ativas.length}`);
t('inadimplentes publico = camada', INAD.inadimplentes === cont('inadimplente') && INAD.novos === cont('novo') && INAD.regularizaram === cont('regularizou') && INAD.a_conferir === cont('a_conferir'));
t('REGRA #4826: so a planilha MAIS RECENTE vale (08/12: a data vem da propria planilha, nunca fixa no teste): nenhuma loja com inad de outra fonte, nenhum "a_conferir"', CLARO.clientes.filter(x => x.inad).every(x => ['inadimplente', 'novo', 'regularizou'].includes(x.inad.situacao) && x.inad.fonte === 'planilha do financeiro de ' + (INAD.planilha_data.split('-').reverse().join('/')) && x.inad.data_fonte === (INAD.planilha_data.split('-').reverse().join('/'))) && !CLARO.clientes.some(x => x.inad && x.inad.situacao === 'a_conferir'));
t('Total Farma (so bloqueio Winthor antigo) nao e inadimplente nem segurada por isso; o alerta fica so no rastro interno', (() => { const tf = CLARO.clientes.filter(x => /Total Farma/.test(x.nome)); return tf.every(x => !x.inad && !x.status.startsWith('segurado')) && CLARO.clientes.filter(x => (x.inad_fontes_antigas_ignoradas || []).length > 0 && !x.inad).every(x => !x.status.startsWith('segurado')); })());   // 21/12: no ERP o bloqueio desta loja passou de 'titulos atrasados' para '90 dias inativo'; a regra (fonte antiga nunca segura) passa a ser conferida em TODA loja que tiver fonte antiga ignorada
t('nenhuma loja segurada por fonte antiga: segurado_inadimplente so com inad confirmada na planilha', CLARO.clientes.filter(x => x.status === 'segurado_inadimplente').every(x => x.inad && ['inadimplente', 'novo'].includes(x.inad.situacao)));
t('data_fonte sempre dd/mm/aaaa', CLARO.clientes.filter(x => x.inad).every(x => /^\d{2}\/\d{2}\/\d{4}$/.test(x.inad.data_fonte)));
t('valor numero ou null; dias e titulos inteiros ou null', CLARO.clientes.filter(x => x.inad).every(x => (x.inad.valor === null || typeof x.inad.valor === 'number') && [x.inad.dias_atraso, x.inad.titulos].every(v => v === null || Number.isInteger(v))));
t('fonte do financeiro so com a data da planilha mais recente', CLARO.clientes.filter(x => x.inad && /planilha do financeiro/.test(x.inad.fonte)).every(x => x.inad.data_fonte.split('/').reverse().join('-') === INAD.planilha_data));
t('status segurado_inadimplente so para quem a planilha mais recente confirma', CLARO.clientes.filter(x => x.status === 'segurado_inadimplente').every(x => x.inad && ['inadimplente', 'novo'].includes(x.inad.situacao)));
t('camada: CNPJ so no campo cnpj (que so sai cifrado); nenhum telefone, e-mail ou URL', !/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/.test(JSON.stringify(CLARO).replace(/"dealId": "\d+"/g, '').replace(/"cnpj":\s*"[\d.\/-]*"/g, '')) && !/@|https?:\/\//.test(JSON.stringify(CLARO)));
const mk = n => n;   // 07/12: contagem EXATA, nunca mascarada
const ok0 = v => Number.isInteger(v) && v >= 0, tn = (partes, total) => partes.every(ok0) && ok0(total - partes.reduce((a, b) => a + b, 0));   // 07/12: so confere inteiros >= 0 e soma <= total (sem tudo-ou-nada)
const exRota = ROT.rotas.map(r => ativas.filter(x => rotaDe(x) === r.k).length), exSem = ativas.filter(x => !(faixa(x).F && faixa(x).R)).length;
const exCel = (() => { const c = {}; ativas.forEach(x => { const f = faixa(x); if (f.F && f.R) c[f.F + '|' + f.R] = (c[f.F + '|' + f.R] || 0) + 1; }); return c; })();
const rotaPub = tn(exRota, ativas.length), celPub = tn([...Object.values(exCel), exSem], ativas.length);
t('por_rota publico 07/12: contagem EXATA por rota (0, 1, 2...), nunca "<3" nem null (recontagem independente pela camada)', rotaPub && INAD.por_rota !== null && ROT.rotas.every((r, i) => INAD.por_rota[r.k] === exRota[i]));
t('sem_celula publico 07/12: exato (recontagem), nunca null por mascara', celPub && INAD.sem_celula === exSem);
t('por_celula publico 07/12: contagem EXATA por celula (recontagem), nunca "<3" nem null', celPub && INAD.por_celula !== null && JSON.stringify(Object.entries(exCel).sort()) === JSON.stringify(Object.entries(INAD.por_celula).sort()));
t('por_cidade publico 07/12: contagem EXATA por cidade (recontagem pela camada), nunca "<3" nem null', INAD.por_cidade !== null && INAD.por_cidade.every(c => ativas.filter(x => x.cidade === c.nome).length === c.n) && tn(INAD.por_cidade.map(c => c.n), INAD.total));
t('x.rota da camada = rota calculada pelas cidades do arquivo de rotas', CLARO.clientes.every(x => (x.rota || '') === rotaDe(x)));

// ---------- B) FECHADA (sem senha) ----------
{
  const dom = abrir(), w = dom.window, d = w.document, CS = w.CS, vis = visivel(d);
  t('HTML sem nome de loja nem dealId', !nomes.some(n => HTML.includes(n)) && !dealIds.some(i => HTML.includes(i)));
  t('HTML sem nenhum valor em R$ de inadimplente (formato brasileiro e numerico)', !CLARO.clientes.some(x => x.inad && x.inad.valor !== null && (HTML.includes(brl2(x.inad.valor)) || HTML.includes('"valor":' + x.inad.valor))));
  t('HTML sem CNPJ (14 digitos ou formatado)', !/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/.test(HTML) && !/\b\d{14}\b/.test(HTML.replace(/"ct":"[^"]*"/g, '')));
  t('DOM sem nome, sem valor em R$ de inadimplente', !nomes.some(n => vis.includes(n)) && !CLARO.clientes.some(x => x.inad && x.inad.valor !== null && vis.includes(brl2(x.inad.valor))));
  t('secao Inadimplentes existe e mostra a contagem N = camada', d.getElementById('cs-inad') && +d.getElementById('cs-inad-n').dataset.n === ativas.length && d.getElementById('cs-inad-n').textContent.trim() === String(ativas.length));
  t('sem senha nao ha tabela de lojas', d.querySelectorAll('.inad-tb').length === 0 && d.querySelectorAll('#cs-inad tr').length === 0);
  const mud = k => +d.querySelector('#cs-inad-mud [data-k="' + k + '"]').textContent.replace(/\D/g, '');
  t('o que mudou: total, ja estavam, novos, regularizaram = camada', mud('total') === ativas.length && mud('inadimplente') === cont('inadimplente') && mud('novo') === cont('novo') && mud('regularizou') === cont('regularizou'));
  t('fora da lista do Paulo = arquivo de rotas', +d.getElementById('cs-inad-fora').textContent.replace(/\D/g, '') === INAD.fora_lista_paulo);
  const dp = INAD.planilha_data.split('-').reverse().join('/');
  t('chip: data da planilha de inadimplencia (dd/mm/aaaa)', new RegExp('Inadimplência: planilha de ' + dp).test(d.getElementById('cs-chip-inad').textContent));
  t('chip: pagina gerada em dd/mm/aaaa hh:mm', /Página gerada em \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/.test(d.getElementById('cs-chip-gerada').textContent));
  t('texto da secao diz quando a planilha foi atualizada e quando a pagina foi gerada', new RegExp('Planilha do financeiro atualizada em ' + dp).test(d.getElementById('cs-inad-datas').textContent) && /Página gerada em \d{2}\/\d{2}\/\d{4}/.test(d.getElementById('cs-inad-datas').textContent));
  t('a hora da planilha aparece', d.getElementById('cs-inad-datas').textContent.includes(INAD.planilha_hora));
  t('texto visivel sem data no formato AAAA-MM-DD', !/\b\d{4}-\d{2}-\d{2}\b/.test(vis));
  const cx = d.getElementById('cs-inad').textContent;
  t('cartao: o que significa (titulo em aberto no financeiro; planilha mais recente)', /título vencido em aberto no financeiro/.test(cx) && /planilha mais recente/.test(cx));
  t('cartao: o que o Paulo faz (nao oferece pedido; orienta regularizar; registra contato)', /Não oferece pedido novo/.test(cx) && /Orienta a loja a regularizar/.test(cx) && /Registra o contato/.test(cx));
  t('cartao: o que o Paulo nao faz (nao cobra; nao promete liberacao)', /Não cobra valores/.test(cx) && /Não promete liberação/.test(cx));
  t('cartao: como a loja sai da lista (regulariza; proxima atualizacao diaria)', /regularizar no financeiro/.test(cx) && /próxima atualização diária/.test(cx));
  t('cartao: a PLANILHA ANTERIOR (data lida da pasta) so serve para mostrar o que mudou; nunca a tabela de 24/11', INAD.tabela_anterior_data ? (/A planilha anterior, de \d{2}\/\d{2}\/\d{4}, só serve para mostrar o que mudou/.test(cx) && !/24\/11\/2026|tabela anterior/i.test(cx)) : !/só serve para mostrar o que mudou|O que mudou entre/.test(cx));
  t('nunca a palavra "rep" no texto visivel', !/\brep\b/i.test(vis));
  t('sem senha: lista por rota publica so existe quando a quebra e publicada; senao aviso "com a senha"', rotaPub ? ROT.rotas.every(r => { const li = d.querySelector('#cs-inad-pub li[data-rota="' + r.k + '"]'); return li && li.textContent.match(/(\d+)\s*$/)[1] === String(INAD.por_rota[r.k] || 0); }) : (!d.getElementById('cs-inad-pub') && /com a senha/.test(d.getElementById('cs-inad-pub-nulo').textContent)));
  t('sem senha 07/12: cidades com contagem exata na pagina', INAD.por_cidade !== null && INAD.por_cidade.every(c => d.getElementById('cs-inad-cidades').textContent.includes(c.nome + ' (' + c.n + ')')));
  // rotas
  t('cada rota: "X inadimplentes no caminho" = arquivo, ou "com a senha" quando a quebra e suprimida', ROT.rotas.every(r => { if (INAD.por_rota === null) return /Inadimplentes no caminho: com a senha/.test(d.querySelector('.rota[data-rota="' + r.k + '"] .inadr').textContent); const e = d.querySelector('.rota[data-rota="' + r.k + '"] .inadr'); const n = INAD.por_rota[r.k] || 0; return e && e.dataset.inad === String(n) && (n ? new RegExp(n + ' inadimplentes no caminho').test(e.textContent) && /regularizar antes de vender/.test(e.textContent) : /Nenhum inadimplente no caminho/.test(e.textContent)); }));
  t('rota mostra a data (dd/mm/aaaa) e quem visita; sem data para a rota norte', [...d.querySelectorAll('.rota .per')].every((e) => ROT.rotas.find(r => r.k === e.closest('.rota').dataset.rota).periodo === 'sem data' ? /sem data/.test(e.textContent) : DMY.test(e.textContent)) && [...d.querySelectorAll('.rota .per')].every(e => /representante: Washington/.test(e.textContent)));
  // marcadores
  const ms = [...d.querySelectorAll('#cs-mx .ib')];
  t('marcadores da matriz sem senha: um por celula do arquivo, mesmo valor; nenhum se a quebra e suprimida', INAD.por_celula === null ? ms.length === 0 : ms.length === Object.keys(INAD.por_celula).length && ms.every(e => { const td = e.closest('td'); return INAD.por_celula[td.dataset.f + '|' + td.dataset.r] === +e.dataset.inad; }));
  t('marcador so existe quando > 0 (celulas sem inadimplente nao tem marcador)', INAD.por_celula === null ? true : [...d.querySelectorAll('#cs-mx td')].every(td => (td.querySelector('.ib') !== null) === (INAD.por_celula[td.dataset.f + '|' + td.dataset.r] !== undefined)));
  t('legenda explica o marcador', /inadimplentes na célula/.test(d.querySelector('#cs-matriz .leg2').textContent));
  // quadrantes
  const qs = [...d.querySelectorAll('#cs-quads .quad')];
  t('um cartao por grupo da matriz (11), cada um com significado e o que fazer', qs.length === 11 && qs.every(q => /O que fazer:/.test(q.textContent) && q.textContent.length > 70));
  t('cartao de quadrante lembra de nao oferecer pedido a inadimplente', /não ofereça pedido/.test(d.getElementById('cs-matriz').textContent));
  // filtros por loja travados
  const ci = d.querySelector('#cs-filtros .fc[data-dim="inad"]');
  t('chip "Só inadimplentes" existe, vermelho, travado sem senha', ci && ci.classList.contains('bad') && ci.getAttribute('aria-disabled') === 'true');
  ci.click(); t('clicar no chip travado nao muda o filtro e orienta a entrar', CS.FILT().inad.length === 0 && /senha/.test(d.getElementById('cs-dica-filtro').textContent));
  t('todos os chips de filtro por loja travados sem senha', ['inad', 'lista', 'status'].every(k => [...d.querySelectorAll('#cs-filtros .fc[data-dim="' + k + '"]')].every(b => b.getAttribute('aria-disabled') === 'true')));
  const w2 = abrir('#inad=1&lista=1&status=na_fila').window; t('filtro por loja vindo do link, sem senha, nao quebra e nao filtra', !!w2.CS.FILT().inad.length && !w2.CS.filtroAtivo() && w2.document.querySelectorAll('#cs-mx td').length === 25 && /guardado neste link/.test(w2.document.getElementById('cs-dica-filtro').textContent));
  t('hash invalido (valores fora da lista) e ignorado em todas as dimensoes novas', JSON.stringify(abrir('#inad=2&f=9&r=0&status=xx&lista=sim').window.CS.FILT()) === JSON.stringify({ rep: [], cidade: [], uf: [], onda: [], seg: [], rota: [], f: [], r: [], status: [], inad: [], lista: [] }));
  // contagem ao vivo (sem senha) 07/12: cada chip F/R/rep = contagem EXATA do cubo publico
  const cub = CS.CUBO; const sem = (n) => (String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
  t('contagem ao vivo dos chips F = cubo publico', [1, 2, 3, 4, 5].every(f => { const n = cub.carteira.filter(l => l[3] === f).reduce((a, l) => a + l[5], 0); return d.querySelector('#cs-filtros .fc[data-dim="f"][data-val="' + f + '"] .ct').textContent === sem(n); }));
  t('contagem ao vivo dos chips R = cubo publico', [1, 2, 3, 4, 5].every(r => { const n = cub.carteira.filter(l => l[4] === r).reduce((a, l) => a + l[5], 0); return d.querySelector('#cs-filtros .fc[data-dim="r"][data-val="' + r + '"] .ct').textContent === sem(n); }));
  CS.filtrar({ rep: ['washington'] });
  t('com rep=washington: chip F4 mostra o que sobra (rep e F4), e atualiza ao vivo', (() => { const n = cub.carteira.filter(l => cub.reps[l[0]] && cub.reps[l[0]].k === 'washington' && l[3] === 4).reduce((a, l) => a + l[5], 0); return d.querySelector('#cs-filtros .fc[data-dim="f"][data-val="4"] .ct').textContent === sem(n); })());
  t('contagem do chip de rep marcado = total do filtro', d.querySelector('#cs-filtros .fc[data-dim="rep"][data-val="washington"] .ct').textContent === sem(CS.total().n));
  t('marcadores somem com filtro ativo e sem senha (nao ha como cruzar sem a camada cifrada)', d.querySelectorAll('#cs-mx .ib').length === 0);
  CS.limpar();
  t('Limpar filtros: visivel, desabilitado sem filtro, habilitado com filtro', d.getElementById('cs-limpar').disabled === true && (CS.filtrar({ f: ['5'] }), d.getElementById('cs-limpar').disabled === false) && (d.getElementById('cs-limpar').click(), d.getElementById('cs-limpar').disabled === true && w.location.hash === ''));
  // combinacoes absurdas sem senha
  let quebrou = '';
  const todas = {}; CS.DIMS.forEach(k => { todas[k] = k === 'rep' ? cub.reps.map(r => r.k) : k === 'cidade' ? cub.cidades.map(c => c.k) : k === 'uf' ? cub.ufs.slice() : k === 'onda' ? ['1', '2', '3'] : k === 'seg' ? CS.SEGS.map(s => s.k) : k === 'rota' ? CS.ROTAS.map(r => r.k) : k === 'f' || k === 'r' ? ['1', '2', '3', '4', '5'] : k === 'status' ? ['na_fila', 'em_cadencia'] : ['1']; });
  for (const F of [todas, {}, { f: ['1'], r: ['5'], seg: ['campeoes'] }, { f: ['5'], r: ['1'], uf: ['DF'], rep: ['anderson'] }, { cidade: ['anapolis'], onda: ['3'], seg: ['campeoes'] }, { rota: ['rota-norte'], f: ['5'] }]) {
    try { CS.filtrar(F); const tx = visivel(d); if (/NaN|undefined|Infinity|\[object/.test(tx)) quebrou = 'texto ruim ' + JSON.stringify(Object.keys(F)); if (d.querySelectorAll('#cs-mx td').length !== 25) quebrou = 'matriz sem 25 celulas'; if (!d.getElementById('cs-contador').textContent) quebrou = 'sem contador'; } catch (e) { quebrou = 'excecao ' + e.message; }
  }
  t('combinacoes absurdas sem senha (tudo ligado, nada, filtros que zeram): a pagina nunca quebra', quebrou === '', quebrou);
  t('filtro que zera a matriz mostra zero e nao quebra', (CS.filtrar({ f: ['5'], r: ['1'], uf: ['DF'], rep: ['anderson'], seg: ['campeoes'] }), CS.total().n === 0 && d.getElementById('cs-n-filtro').textContent === '0'));
}

// ---------- C) ABERTA (com senha) ----------
{
  const dom = abrir(), w = dom.window, d = w.document, CS = w.CS;
  t('senha certa destrava', (await CS.destravar(senha)) === true && CS.DET() !== null);
  const vis0 = visivel(d);
  t('DET traz o objeto inad nas lojas marcadas', CS.DET().clientes.filter(x => x.inad).length === CLARO.clientes.filter(x => x.inad).length);
  t('secao: N = lojas com inad ativa da camada, igual ao numero publico', +d.getElementById('cs-inad-n').dataset.n === ativas.length && ativas.length === INAD.total);
  const linhasAtivas = [...d.querySelectorAll('#cs-inad .grp[data-rota] tr[data-id]')];
  t('linhas da lista por rota = N', linhasAtivas.length === ativas.length, linhasAtivas.length);
  t('so inadimplente/novo na lista por rota', linhasAtivas.every(tr => ['inadimplente', 'novo'].includes(tr.dataset.sit)));
  t('grupos por rota: contagem de cada grupo = camada', [...d.querySelectorAll('#cs-inad .grp[data-rota]')].every(g => +g.dataset.n === ativas.filter(x => rotaDe(x) === g.dataset.rota).length && g.querySelectorAll('tr[data-id]').length === +g.dataset.n));
  const gs = [...d.querySelectorAll('#cs-inad .grp[data-rota]')].map(g => g.dataset.rota).filter(Boolean); const ordem = ROT.rotas.slice().sort((a, b) => (a.inicio || '9999') < (b.inicio || '9999') ? -1 : 1).map(r => r.k).filter(k => gs.includes(k));
  t('rotas na ordem das datas, rota sem data por ultimo', JSON.stringify(gs) === JSON.stringify(ordem));
  t('cabecalho de grupo com a data da rota em dd/mm/aaaa', [...d.querySelectorAll('#cs-inad .grp[data-rota]:not([data-rota=""]) .grp-h span')].every((e, i) => { const k = gs[i]; const r = ROT.rotas.find(r => r.k === k); return r.periodo === 'sem data' || e.textContent.includes(r.periodo); }));
  t('cada linha traz cidade, F e R, ultima compra, dias, fonte e situacao', linhasAtivas.every(tr => { const x = CLARO.clientes.find(c => c.id === tr.dataset.id); const tds = [...tr.children].map(e => e.textContent); return tds[0] === x.nome && tds[1] === x.cidade && tds[2] === (faixa(x).F && faixa(x).R ? 'F' + faixa(x).F + ' · R' + faixa(x).R : '-') && tds[3] === x.ultima && DMY.test(tds[3]) && tds[4].replace(/\D/g, '') === String(x.dias) && tds[7].startsWith(x.inad.fonte) && tds[7].includes(x.inad.data_fonte) && /Inadimplente|Novo em \d{2}\/\d{2}\/\d{4}/.test(tds[8]); }));
  t('a linha mostra o valor em aberto da camada', linhasAtivas.every(tr => { const x = CLARO.clientes.find(c => c.id === tr.dataset.id); return x.inad.valor === null || tr.children[5].textContent.includes(brl2(x.inad.valor)); }));
  t('situacao "novo" so para quem so aparece na planilha nova', linhasAtivas.filter(tr => tr.dataset.sit === 'novo').length === cont('novo') && linhasAtivas.filter(tr => tr.dataset.sit === 'inadimplente').length === cont('inadimplente'));
  t('nao existe bloco "a conferir" nem aviso de fonte antiga: so a planilha mais recente', !d.querySelector('#cs-inad .grp[data-grupo="a_conferir"]') && !linhasAtivas.some(tr => tr.dataset.sit === 'a_conferir') && !/OMIE 26\/11|Winthor 28\/10|boletos OMIE|registro Anápolis/.test(d.getElementById('cs-inad').textContent) && [...d.querySelectorAll('#cs-inad .inad-tb td[data-l="Fonte"]')].every(td => td.textContent === 'planilha do financeiro de ' + (INAD.planilha_data.split('-').reverse().join('/'))));
  // ---- REGRA 17/12/2026 (ordem do diretor #7114): inadimplente = SO quem esta na planilha de cobranca mais nova; boleto OMIE nao segura, nao aparece ----
  { const digs = v => String(v || '').replace(/\D/g, '');
    const censo = process.env.HOME + '/Dropbox/DOCUMENTOS/Mineração Leads SDR/Listas Prontas/Paulo - Sucesso do Cliente v2 (RFM)/Rota-Washington-07a18dez/censo_12cidades_inadimplencia.csv';
    const soBoleto = new Set(); if (fs.existsSync(censo)) { const L = fs.readFileSync(censo, 'utf8').replace(/^﻿/, '').split('\n'); const h = L[0].split(','); const ic = h.indexOf('cnpj'), ib = h.indexOf('boletos_omie_vencidos_26nov'); if (ic >= 0 && ib >= 0) for (const l of L.slice(1)) { const c = l.split(','); if (c[ib] && /boleto/.test(c[ib]) && digs(c[ic]).length === 14) soBoleto.add(digs(c[ic])); } }
    const lojasSoBoleto = CLARO.clientes.filter(x => soBoleto.has(digs(x.cnpj)) && !(x.inad && ['inadimplente', 'novo', 'regularizou'].includes(x.inad.situacao)));
    const textoInad = d.getElementById('cs-inad').textContent;
    t('17/12: loja com SO boleto OMIE (fora da planilha) NAO e inadimplente: sem inad e fora da lista da secao', lojasSoBoleto.every(x => !x.inad && !ativas.includes(x) && !linhasAtivas.some(tr => tr.dataset.id === x.id) && x.status !== 'segurado_inadimplente'), 'lojas so-boleto na camada: ' + lojasSoBoleto.length);
    t('17/12: loja que ESTA na planilha continua inadimplente (nao enfraquece a regra)', ativas.every(x => ['inadimplente', 'novo'].includes(x.inad.situacao) && /planilha do financeiro de \d{2}\/\d{2}\/\d{4}/.test(x.inad.fonte)));
    t('17/12: nenhuma situacao a_conferir e nenhum rastro de boleto/OMIE na camada de inadimplencia', CLARO.clientes.every(x => !(x.inad && x.inad.situacao === 'a_conferir') && !JSON.stringify(x.inad || {}).match(/omie|boleto/i) && !JSON.stringify(x.inad_fontes_antigas_ignoradas || []).match(/omie|boleto/i)) && INAD.a_conferir === 0);
    t('17/12: secao Inadimplentes sem "boleto", "OMIE" nem "a conferir"', !/boleto|omie|a conferir/i.test(textoInad), (textoInad.match(/.{20}(boleto|omie|a conferir).{20}/i) || [''])[0]);
    const srcCs = fs.readFileSync(process.env.HOME + '/.lifeb/paulo/py/cs_detalhe.py', 'utf8');
    t('17/12: gerador cs_detalhe.py nao le mais boleto OMIE (sem inad_boletos_omie nem "boletos OMIE 26/11" como regra)', !/def inad_boletos_omie|bol\[c\]|boletos_omie_vencidos/.test(srcCs));
    t('17/12: HTML inteiro nao liga inadimplencia a boleto/OMIE (OMIE so como historico de vendas)', !/boleto/i.test(HTML) && !/omie[^.<]{0,80}(inadimpl|atraso|vencid)|(inadimpl|atraso|vencid)[^.<]{0,80}omie/i.test(visivel(d))); }
  // ---- REGRA 17/12/2026 (coordenador): a tabela consolidada de 24/11 NAO vale; a comparacao novo/regularizou e com a PLANILHA ANTERIOR da pasta ----
  { const pasta = process.env.HOME + '/Dropbox/DOCUMENTOS/Mineração Leads SDR/Inadimplência/';
    const dtNome = f => { const m = f.match(/(\d{2})-(\d{2})(?:-(\d{2}))?(?![\d-])[^/]*\.xlsx$/); return m ? new Date(Date.UTC(m[3] ? 2000 + +m[3] : new Date().getFullYear(), +m[2] - 1, +m[1])).toISOString().slice(0, 10) : null; };
    const datas = [...new Set(fs.readdirSync(pasta).filter(f => /\.xlsx$/.test(f) && !f.startsWith('~') && /Inadimplencia |Cobranca/.test(f)).map(dtNome).filter(Boolean))].sort();
    t('17/12: a data da comparacao = planilha ANTERIOR da pasta (2a mais nova pelo nome do arquivo), nunca 24/11', datas.length < 2 ? INAD.tabela_anterior_data === null : (INAD.planilha_data === datas[datas.length - 1] && INAD.tabela_anterior_data === datas[datas.length - 2] && INAD.tabela_anterior_data !== '2026-11-24'), JSON.stringify([INAD.planilha_data, INAD.tabela_anterior_data, datas.slice(-3)]));
    const f24 = process.env.HOME + '/Dropbox/DOCUMENTOS/Mineração Leads SDR/Listas Prontas/Paulo - Sucesso do Cliente v2 (RFM)/Inadimplencia-01dez/tabela_inadimplentes_por_cnpj.csv';
    const so24 = new Set(); if (fs.existsSync(f24)) { const L = fs.readFileSync(f24, 'utf8').replace(/^﻿/, '').split('\n'); const h = L[0].split(','); const ic = h.indexOf('cnpj14'); if (ic >= 0) for (const l of L.slice(1)) { const c = l.split(',')[ic]; if (c && c.length === 14) so24.add(c); } }
    const lojas24 = CLARO.clientes.filter(x => so24.has(String(x.cnpj || '').replace(/\D/g, '')) && !(x.inad && x.inad.situacao === 'regularizou'));
    t('17/12: loja que so esta na tabela 24/11 (e nao na planilha mais nova) NAO e inadimplente, nem aparece', lojas24.filter(x => !x.inad).every(x => !ativas.includes(x) && x.status !== 'segurado_inadimplente' && !linhasAtivas.some(tr => tr.dataset.id === x.id)) && lojas24.filter(x => x.inad).every(x => /planilha do financeiro de/.test(x.inad.fonte)));
    t('17/12: nada na camada, na tela ou no gerador aponta para 24/11 ou para a tabela consolidada', !JSON.stringify(CLARO.clientes.map(x => x.inad)).includes('24/11') && !/24\/11|tabela consolidada/i.test(d.getElementById('cs-inad').textContent) && !/tabela_inadimplentes_por_cnpj|Inadimplencia-01dez/.test(fs.readFileSync(process.env.HOME + '/.lifeb/paulo/py/cs_detalhe.py', 'utf8').replace(/\x22{3}[\s\S]*?\x22{3}/, '')));
    t('17/12: regularizaram = lojas que estavam na planilha anterior e sairam (contagem publica = camada); sem planilha anterior nao ha comparacao', INAD.regularizaram === cont('regularizou') && (INAD.tabela_anterior_data ? !!d.querySelector('#cs-inad-mud') : !d.querySelector('#cs-inad-mud'))); }
  // ---- 17/12 (auditor NO-GO): comparacao por CODIGO Winthor; socio em comum; pagina = inadimplencia_check ----
  { const nm = n => CLARO.clientes.find(x => x.nome === n);
    const quatro = ['Farmed Drogaria', 'Super Leve', 'Beauty Salon', 'Supermercado e Lanchonete Rei do Lago'].map(nm);
    const py = (cod, args = []) => spawnSync('python3', ['-I', '-c', cod, ...args], { encoding: 'utf8', timeout: 180000 });
    const prog = `
import importlib.util, json, os, sys
H=os.path.expanduser('~'); sp=importlib.util.spec_from_file_location('cs',H+'/.lifeb/paulo/py/cs_detalhe.py'); cs=importlib.util.module_from_spec(sp); sp.loader.exec_module(cs)
arq=cs.achar_planilha(); ant=cs.achar_planilha_anterior(arq); _,_,pl=cs.ler_planilha(arq); _,_,pa=cs.ler_planilha(ant)
cod2c,_=cs.cod_para_cnpj()
print(json.dumps({'novos_por_codigo': sorted(c for c in pl if c not in pa), 'sem_cnpj_no_cadastro': sorted(c for c in pl if not cod2c.get(c)), 'cods_quatro': [c for c in (45604,45414,45902,45627)], 'ant_tem': [c for c in (45604,45414,45902,45627) if c in pa], 'nova_tem': [c for c in (45604,45414,45902,45627) if c in pl]}))`;
    const o = JSON.parse(py(prog).stdout || '{}');
    t('17/12: os 4 sem CNPJ no cadastro (Farmed, Super Leve, Beauty Salon, Rei do Lago; codigos 45604/45414/45902/45627) estao nas DUAS planilhas pelo CODIGO e a pagina diz "ja estavam" (inadimplente), nunca "novo"', quatro.every(Boolean) && o.ant_tem && o.ant_tem.length === 4 && o.nova_tem.length === 4 && quatro.every(x => x.inad && x.inad.situacao === 'inadimplente'), JSON.stringify([o, quatro.map(x => x && x.inad && x.inad.situacao)]));
    t('17/12: a classificacao novo/ja estava bate com a comparacao POR CODIGO entre as duas planilhas (novo so se TODOS os codigos da loja sao inéditos)', (o.novos_por_codigo || []).every(c => !o.cods_quatro.includes(c)) && quatro.every(x => x && x.inad.situacao !== 'novo') && INAD.novos === cont('novo'));
    const jk = CLARO.clientes.find(x => x.cnpj === '27.559.282/0001-18');
    t('17/12: socio em comum: Farmacia JK 27.559.282/0001-18 aparece inadimplente pelo socio da Farmacia JK 01.028.448/0001-86', !!jk && jk.inad && jk.inad.por_socio === true && ['inadimplente', 'novo'].includes(jk.inad.situacao) && ativas.includes(jk));
    const cnpjs = JSON.stringify(CLARO.clientes.filter(x => String(x.cnpj).length === 18).map(x => ({ cnpj: x.cnpj, nome: x.nome, cidade: x.cidade })));
    const chk = py(`
import importlib.util, json, os, sys
H=os.path.expanduser('~'); sp=importlib.util.spec_from_file_location('c',H+'/.lifeb/paulo/py/inadimplencia_check.py'); c=importlib.util.module_from_spec(sp); sp.loader.exec_module(c)
r=c.veredito_por_cnpj(json.loads(sys.argv[1])); print(json.dumps({'parcial': r.parcial, 'inad': sorted(r)}))`, [cnpjs]);
    const falha = spawnSync('python3', ['-I', '-c', `
import importlib.util, json, os, sys
H=os.path.expanduser('~'); sp=importlib.util.spec_from_file_location('c',H+'/.lifeb/paulo/py/inadimplencia_check.py'); c=importlib.util.module_from_spec(sp); sp.loader.exec_module(c)
r=c.veredito_por_cnpj(['00000000000191']); print(json.dumps({'parcial': r.parcial, 'motivo': r.motivo}))`], { encoding: 'utf8', timeout: 180000, env: { ...process.env, INAD_CHECK_FORCAR_FALHA_SOCIOS: '1' } });
    const fj = JSON.parse(falha.stdout || '{}');
    t('17/12: base de socios falhou => resultado do check vem PARCIAL com motivo (nunca "limpo" calado), inclusive como modulo', fj.parcial === true && /sócio indisponível/.test(fj.motivo || ''), falha.stdout + falha.stderr);
    const rc = JSON.parse(chk.stdout || '{"inad":[]}'); const paginaSet = ativas.map(x => String(x.cnpj).replace(/\D/g, '')).sort();
    t('17/12: inadimplencia_check da o MESMO resultado da pagina (mesmas lojas inadimplentes; uma regra so)', rc.parcial === false && JSON.stringify(rc.inad) === JSON.stringify(paginaSet), JSON.stringify([rc.inad, paginaSet, (chk.stderr || '').slice(-200)])); }
  t('regularizou fica em bloco proprio (quando houver)', cont('regularizou') === 0 ? !d.querySelector('#cs-inad .grp[data-grupo="regularizou"]') : +d.querySelector('#cs-inad .grp[data-grupo="regularizou"]').dataset.n === cont('regularizou'));
  const mud = k => +d.querySelector('#cs-inad-mud [data-k="' + k + '"]').textContent.replace(/\D/g, '');
  t('o que mudou, com senha, vem da camada e bate com o publico', mud('total') === INAD.total && mud('inadimplente') === INAD.inadimplentes && mud('novo') === INAD.novos && mud('regularizou') === INAD.regularizaram);
  t('rotas, com senha: contagem exata vem da camada (a mascara so vale sem senha)', ROT.rotas.every(r => +d.querySelector('.rota[data-rota="' + r.k + '"] .inadr').dataset.inad === ativas.filter(x => rotaDe(x) === r.k).length));
  const ms = [...d.querySelectorAll('#cs-mx .ib')]; const comFR = ativas.filter(x => faixa(x).F && faixa(x).R);
  t('marcadores da matriz somam as inadimplentes com F e R', ms.reduce((a, e) => a + +e.dataset.inad, 0) === comFR.length, ms.reduce((a, e) => a + +e.dataset.inad, 0) + ' ' + comFR.length);
  t('cada marcador = lojas inadimplentes naquela celula (exato com senha)', [...d.querySelectorAll('#cs-mx td')].every(td => { const n = comFR.filter(x => faixa(x).F === +td.dataset.f && faixa(x).R === +td.dataset.r).length; const e = td.querySelector('.ib'); return n === 0 ? !e : (e && +e.dataset.inad === n); }));
  t('matriz e inadimplentes: cada uma em largura inteira, uma abaixo da outra (sem colunas lado a lado; 06/12)', d.getElementById('cs-matriz').parentElement === d.getElementById('cs-inad').parentElement && d.getElementById('cs-matriz').parentElement.id === 'cs-main' && !d.querySelector('.lado'));
  // gaveta
  CS.abrirGaveta({ t: 'Todas' });
  const lis = [...d.querySelectorAll('#cs-gv-lista li[data-id]')];
  t('gaveta de todas as lojas: faixa vermelha so nas inadimplentes (e em todas elas)', lis.length === CLARO.clientes.length && lis.filter(li => li.querySelector('.gv-faixa.inad')).length === ativas.length && lis.every(li => { const x = CLARO.clientes.find(c => c.id === li.dataset.id); return !!li.querySelector('.gv-faixa.inad') === (ativas.includes(x)); }));
  t('faixa vermelha diz "Inadimplente · fonte · data" e traz valor e dias de atraso quando ha', ativas.every(x => { const li = d.querySelector('#cs-gv-lista li[data-id="' + x.id + '"] .gv-faixa.inad'); const tx = li.textContent; return tx.includes('Inadimplente · ' + x.inad.fonte + ' · ' + x.inad.data_fonte) && (x.inad.valor === null || tx.includes(brl2(x.inad.valor))) && (x.inad.dias_atraso === null || tx.includes(x.inad.dias_atraso <= 30 ? 'atraso recente (' + x.inad.dias_atraso : x.inad.dias_atraso + ' dias de atraso')); }));
  t('a conferir tem faixa propria (nao vermelha); regularizou tambem', CLARO.clientes.filter(x => x.inad && x.inad.situacao === 'a_conferir').every(x => d.querySelector('#cs-gv-lista li[data-id="' + x.id + '"] .gv-faixa.conf')) && CLARO.clientes.filter(x => x.inad && x.inad.situacao === 'regularizou').every(x => d.querySelector('#cs-gv-lista li[data-id="' + x.id + '"] .gv-faixa.reg')));
  t('lojas sem inad nao tem nenhuma faixa de inadimplencia', CLARO.clientes.filter(x => !x.inad).every(x => !d.querySelector('#cs-gv-lista li[data-id="' + x.id + '"] .gv-faixa.inad,#cs-gv-lista li[data-id="' + x.id + '"] .gv-faixa.conf,#cs-gv-lista li[data-id="' + x.id + '"] .gv-faixa.reg')));
  CS.fecharGaveta();
  CS.abrirGaveta({ F: 4, R: 1, t: 'celula' });
  t('gaveta de uma celula mostra o cartao do quadrante (significado, o que fazer, aviso de inadimplencia)', (() => { const q = d.getElementById('cs-gv-quad'); const sg = CS.GRADE[4][1]; const s = CS.SEGS.find(s => s.k === sg); return q && q.textContent.includes(s.n) && q.textContent.includes(s.sig) && /não ofereça pedido/.test(q.textContent); })());
  CS.fecharGaveta();
  // filtro so inadimplentes
  CS.filtrar({ inad: ['1'] });
  t('filtro Só inadimplentes: modo lojas ligado e hash tem inad=1', CS.lojaModo(CS.FILT()) && /inad=1/.test(w.location.hash));
  t('matriz com o filtro: soma de todas as celulas = inadimplentes com F e R', [...d.querySelectorAll('#cs-mx td')].reduce((a, td) => a + +td.dataset.n, 0) === comFR.length);
  t('matriz com o filtro 07/12: cada celula com o numero exato (nunca <3)', [...d.querySelectorAll('#cs-mx td')].every(td => +td.dataset.n === comFR.filter(x => faixa(x).F === +td.dataset.f && faixa(x).R === +td.dataset.r).length));
  t('gaveta com o filtro: so inadimplentes', CS.lojas({}).length === ativas.length && CS.lojas({}).every(x => CS.isInad(x)));
  t('KPI de lojas no filtro = inadimplentes da camada; inadimplentes entre elas = o mesmo', +d.querySelector('#cs-kpis [data-k="lojas"]').textContent.replace(/\D/g, '') === ativas.length && +d.querySelector('#cs-kpis [data-k="inad"]').textContent.replace(/\D/g, '') === ativas.length);
  t('contador da barra: lojas no filtro = inadimplentes', +d.getElementById('cs-n-filtro').textContent.replace(/\D/g, '') === ativas.length && /lojas no filtro/.test(d.getElementById('cs-contador').textContent));
  t('rotas com o filtro: contagem de inadimplentes continua a da camada', ROT.rotas.every(r => +d.querySelector('.rota[data-rota="' + r.k + '"] .inadr').dataset.inad === ativas.filter(x => rotaDe(x) === r.k).length));
  t('secao de inadimplentes com o filtro: mesma lista', d.querySelectorAll('#cs-inad .grp[data-rota] tr[data-id]').length === ativas.length);
  t('com filtro por loja, secoes de R$ ficam escondidas e avisa', !d.getElementById('cs-comecar') && !d.getElementById('cs-ondas') && !!d.getElementById('cs-aviso-lojas') && !/R\$ 0\b/.test(visivel(d)));
  t('chip Só inadimplentes marcado e com a contagem exata', (() => { const b = d.querySelector('#cs-filtros .fc[data-dim="inad"]'); return b.getAttribute('aria-pressed') === 'true' && b.querySelector('.ct').textContent === String(ativas.length) && b.getAttribute('aria-disabled') === null; })());
  // combinacao: inad + cidade/rota
  const rota1 = ROT.rotas.find(r => ativas.some(x => rotaDe(x) === r.k));
  CS.filtrar({ inad: ['1'], rota: [rota1.k] });
  const esp1 = ativas.filter(x => rotaDe(x) === rota1.k);
  t('combinar inad + rota: lojas = inadimplentes da rota (matriz, lista e contador)', CS.lojas({}).length === esp1.length && d.querySelectorAll('#cs-inad .grp[data-rota] tr[data-id]').length === esp1.length && +d.getElementById('cs-n-filtro').textContent === esp1.length);
  t('com filtro ativo, a secao diz quantas mostra de quantas', new RegExp('Mostrando ' + esp1.length + ' de ' + ativas.length).test(d.getElementById('cs-inad-filtrado').textContent));
  CS.filtrar({ inad: ['1'], f: [String(faixa(esp1[0]).F)], r: [String(faixa(esp1[0]).R)] });
  t('combinar inad + F + R: so as lojas daquela celula', CS.lojas({}).length === ativas.filter(x => faixa(x).F === faixa(esp1[0]).F && faixa(x).R === faixa(esp1[0]).R).length);
  CS.filtrar({ lista: ['1'] });
  t('filtro Só a lista do Paulo (com senha) = lojas com na_lista_paulo', CS.lojas({}).length === CLARO.clientes.filter(x => x.na_lista_paulo).length);
  CS.filtrar({ status: ['em_cadencia'], uf: ['GO'] });
  t('filtro por situacao + estado', CS.lojas({}).length === CLARO.clientes.filter(x => x.status === 'em_cadencia' && x.uf === 'GO').length);
  // contagem ao vivo, modo loja
  CS.limpar();
  t('chip "Só inadimplentes" mostra quantas sobram (exato com senha)', d.querySelector('#cs-filtros .fc[data-dim="inad"] .ct').textContent === String(ativas.length));
  t('chip "Só a lista do Paulo" mostra quantas lojas sobram', d.querySelector('#cs-filtros .fc[data-dim="lista"] .ct').textContent === String(CLARO.clientes.filter(x => x.na_lista_paulo).length));
  t('chip de situacao mostra quantas lojas daquela situacao', ['na_fila', 'em_cadencia', 'segurado'].every(k => d.querySelector('#cs-filtros .fc[data-dim="status"][data-val="' + k + '"] .ct').textContent === String(CLARO.clientes.filter(x => x.status === k).length)));
  CS.filtrar({ inad: ['1'] });
  t('com Só inadimplentes ligado, o chip de rota mostra so as inadimplentes daquela rota', ROT.rotas.every(r => d.querySelector('#cs-filtros .fc[data-dim="rota"][data-val="' + r.k + '"] .ct').textContent === String(ativas.filter(x => rotaDe(x) === r.k).length)));
  // combinacoes absurdas com senha (modo lojas)
  let quebrou = '';
  const cub = CS.CUBO, todas = {}; CS.DIMS.forEach(k => { todas[k] = k === 'rep' ? cub.reps.map(r => r.k) : k === 'cidade' ? cub.cidades.map(c => c.k) : k === 'uf' ? cub.ufs.slice() : k === 'onda' ? ['1', '2', '3'] : k === 'seg' ? CS.SEGS.map(s => s.k) : k === 'rota' ? CS.ROTAS.map(r => r.k) : k === 'f' || k === 'r' ? ['1', '2', '3', '4', '5'] : k === 'status' ? ['na_fila', 'em_cadencia', 'qualificado', 'perdido', 'ativo_representante', 'segurado', 'segurado_inadimplente', 'com_felipe'] : ['1']; });
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const sorteio = () => { const F = {}; CS.DIMS.forEach(k => { F[k] = todas[k].filter(() => rnd() < (k === 'cidade' ? 0.03 : 0.3)); }); return F; };
  const lote = [todas, {}, { inad: ['1'], f: ['5'], r: ['1'], uf: ['DF'] }, { inad: ['1'], lista: ['1'], status: ['perdido'], seg: ['campeoes'], rep: ['anderson'] }];
  for (let i = 0; i < 120; i++) lote.push(sorteio());
  for (const F of lote) {
    try { CS.filtrar(F); const tx = visivel(d); const el = d.getElementById('cs-n-filtro');
      if (/NaN|undefined|Infinity|\[object/.test(tx)) quebrou = 'texto ruim ' + JSON.stringify(F);
      else if (d.querySelectorAll('#cs-mx td').length !== 25) quebrou = 'matriz sem 25 celulas';
      else if (!el) quebrou = 'sem contador';
      else if (CS.lojaModo(CS.FILT()) && +el.textContent.replace(/\D/g, '') !== CLARO.clientes.filter(x => CS.casaDet(x)).length) quebrou = 'contador x camada ' + JSON.stringify(F);
      else if (CS.lojaModo(CS.FILT()) && +d.querySelector('#cs-kpis [data-k="lojas"]').textContent.replace(/\D/g, '') !== CLARO.clientes.filter(x => CS.casaDet(x)).length) quebrou = 'kpi x camada';
      else if (CS.lojaModo(CS.FILT()) && [...d.querySelectorAll('#cs-mx td')].reduce((a, td) => a + (+td.dataset.n), 0) !== CLARO.clientes.filter(x => CS.casaDet(x) && faixa(x).F && faixa(x).R).length) quebrou = 'matriz x camada ' + JSON.stringify(F);
      else if (CS.lojaModo(CS.FILT()) && d.querySelectorAll('#cs-inad tr[data-id]').length < 0) quebrou = 'x';
      const q = CS.montarQuery(CS.FILT()); const volta = CS.lerQuery(q); if (JSON.stringify(volta) !== JSON.stringify(CS.FILT())) quebrou = 'ida e volta da URL ' + q.slice(0, 80);
    } catch (e) { quebrou = 'excecao ' + e.message; }
    if (quebrou) break;
  }
  t('125 combinacoes (tudo ligado, nada, absurdas, aleatorias) com senha: nunca quebra; contador, KPI, matriz e URL batem com a camada', quebrou === '', quebrou);
  CS.filtrar({ inad: ['1'], f: ['1'], r: ['5'], uf: ['DF'], seg: ['campeoes'], status: ['perdido'], lista: ['1'] });
  t('combinacao que zera tudo: zero lojas, sem erro, mensagem de vazio na secao', CS.lojas({}).length === 0 && !!d.getElementById('cs-inad-vazio') && d.getElementById('cs-n-filtro').textContent === '0');
  d.getElementById('cs-limpar').click();
  t('Limpar filtros zera todas as dimensoes e a URL', CS.DIMS.every(k => CS.FILT()[k].length === 0) && w.location.hash === '' && d.getElementById('cs-limpar').disabled === true);
  t('depois de limpar a secao volta ao total', +d.getElementById('cs-inad-n').dataset.n === ativas.length && d.querySelectorAll('#cs-inad .grp[data-rota] tr[data-id]').length === ativas.length);
  const visF = visivel(d);
  t('aberta: nunca a palavra "rep" no texto visivel', !/\brep\b/i.test(visF));
  t('aberta: sem CNPJ no DOM', !/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/.test(visF) && !/\b\d{14}\b/.test(visF));
  t('aberta: datas visiveis so dd/mm/aaaa', !/\b\d{4}-\d{2}-\d{2}\b/.test(visF));
  CS.sair();
  t('depois de Esconder lojas voltam os numeros agregados, sem nomes', !nomes.some(n => visivel(d).includes(n)) && d.querySelectorAll('.inad-tb').length === 0 && +d.getElementById('cs-inad-n').dataset.n === ativas.length);
}



// ---------- F) correcoes da auditoria (06/12) ----------
{
  const nome = n => CLARO.clientes.find(x => x.nome === n);
  const cer = CLARO.clientes.find(x => x.nome === 'Ultra Popular' && x.cidade === 'Ceres');
  t('A1: loja de Ceres NAO soma parcela de filial de outra cidade (so o casamento exato: R$ 225,00 em 1 titulo; 08/12: regularizou na planilha nova, aí a filial nem entra)', cer && (!cer.inad || (cer.inad.por_raiz === false && (cer.inad.situacao === 'regularizou' ? !cer.inad.filiais_fora_da_lista : true))), JSON.stringify(cer && cer.inad));
  t('A1: por_raiz so True quando a loja veio exclusivamente da raiz', CLARO.clientes.filter(x => x.inad && x.inad.por_raiz).every(x => !x.inad.filiais_fora_da_lista));
  t('B1: casamento por nome marcado (por_nome) e atraso recente rotulado', ['Super Leve', 'Supermercado e Lanchonete Rei do Lago'].every(n => { const x = nome(n); return x && x.inad.por_nome === true && x.inad.dias_atraso <= 30; }) && CLARO.clientes.filter(x => x.inad && x.inad.por_nome).length >= 2 && CLARO.clientes.filter(x => x.inad && x.inad.por_nome).every(x => x.inad.dias_atraso >= 0 && x.inad.valor > 0));   // 14/12: planilha de cobrança trouxe +2 clientes novos sem CNPJ no cadastro de 28/10 (Farmed, Beauty Salon), casados por nome + cidade
  t('B2: nome fantasia da planilha e "e" minusculo', !!nome('Drogaria Sao Pedro') && !nome('Drogalife Ltda') && !!nome('Supermercado e Lanchonete Rei do Lago') && !CLARO.clientes.some(x => /\b(DO|E|DE|DA) /.test(x.nome) && x.nome !== x.nome.toUpperCase() && /Supermercado E /.test(x.nome)));
  const src = fs.readFileSync(process.env.HOME + '/.lifeb/paulo/py/cs_detalhe.py', 'utf8');
  t('M2: sem planilha o script PARA (nao publica) e planilha com mais de 30 dias e recusada; CNPJ gravado antes', /sys\.exit\("sem planilha de inadimplência/.test(src) && /> 30: sys\.exit/.test(src) && src.indexOf('x["cnpj"] = fmt_cnpj(c)') < src.indexOf('arq = achar_planilha()'));
  t('M3: cadastro Winthor escolhido pela DATA do nome (ddmmaaaa), nao pelo texto', /key=dt_nome/.test(src));
  t('B3: docstring do gerador cita cs-detalhe/3 e cs-rotas/2', /cs-detalhe\/3/.test(src.slice(0, 600)) && /cs-rotas\/2/.test(src.slice(0, 1200)) && !/cs-detalhe\/2;/.test(src.slice(0, 1600)));
  const a_conf = CLARO.clientes.filter(x => x.inad && x.inad.situacao === 'a_conferir');
  const dom = abrir(), w = dom.window, d = w.document, CS = w.CS; await CS.destravar(senha);
  CS.abrirGaveta({ t: 'Todas' });
  t('M1: faixa de "a conferir" diz "Atraso registrado em <fonte> (dd/mm/aaaa): confirme com o financeiro antes de oferecer pedido", com valor e dias quando ha', a_conf.every(x => { const e = d.querySelector('#cs-gv-lista li[data-id="' + x.id + '"] .gv-faixa.conf'); const tx = e.textContent; return tx.includes('Atraso registrado em ' + x.inad.fonte + ' (' + x.inad.data_fonte + ')') && /confirme com o financeiro antes de oferecer pedido/.test(tx) && (x.inad.valor === null || tx.includes(brl2(x.inad.valor))) && (x.inad.dias_atraso === null || tx.includes(String(x.inad.dias_atraso))); }));
  CS.fecharGaveta();
  const grp = d.querySelector('#cs-inad .grp[data-grupo="a_conferir"]');
  t('M1: sem bloco "A conferir" (regra #4826)', !grp && a_conf.length === 0);
  let copiado = ''; Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async x => { copiado = x; } }, configurable: true });
  d.getElementById('cs-copiar-rep').click(); await new Promise(r => setTimeout(r, 20));
  t('M1: no texto copiado "a conferir" sai como "a conferir: atraso em dd/mm (fonte)", nunca como na fila/segurado', a_conf.every(x => copiado.includes('• ' + x.nome + ' · CNPJ ' + x.cnpj + ' · a conferir: atraso em ' + x.inad.data_fonte.slice(0, 5) + ' (')) && !a_conf.some(x => new RegExp(x.cnpj.replace(/[.\/]/g, '\\$&') + ' · (na fila|segurado)').test(copiado)));
  // M5: rede final e validacao do conteudo
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cs_rede_')); const claro = process.env.HOME + '/.lifeb/cs/dados/clientes_detalhe.json';
  const gera = (rotas, extra = []) => spawnSync('python3', ['-I', ROOT + '/tools/cs/gerar_pagina.py', '--rfm', ROOT + '/tools/cs/dados/rfm_agregado.json', '--status', ROOT + '/tools/cs/dados/status_agendor.json', '--snapshots', ROOT + '/tools/cs/snapshots', '--detalhe', ROOT + '/tools/cs/dados/detalhe.enc', '--rotas', rotas, '--trabalho', ROOT + '/tools/cs/dados/trabalho.json', ...(fs.existsSync(ROOT + '/tools/cs/dados/conferido.json') ? ['--conferido', ROOT + '/tools/cs/dados/conferido.json'] : []), '--claro', claro, '--saida', tmp + '/out.html', ...extra], { encoding: 'utf8' });
  const mut = (f) => { const o = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/rotas.json', 'utf8')); f(o); const p = tmp + '/rotas_' + Math.random().toString(36).slice(2) + '.json'; fs.writeFileSync(p, JSON.stringify(o)); return p; };
  const base = gera(ROOT + '/tools/cs/dados/rotas.json'); t('M5: o arquivo real passa pelo gerador com a rede final', base.status === 0 && fs.existsSync(tmp + '/out.html'), base.stderr + base.stdout);
  const pub = fs.readFileSync(tmp + '/out.html', 'utf8'); t('M5: HTML gerado = HTML do worktree (mesma entrada, mesma saida)', pub === HTML);
  fs.unlinkSync(tmp + '/out.html');
  const nomeReal = CLARO.clientes.find(x => x.nome.length > 12).nome, cn = CLARO.clientes[0].cnpj;
  const casos = [
    ['nome de loja numa cidade publica', o => { o.inadimplencia.por_cidade = [{ k: 'goiania', nome: nomeReal, uf: 'GO', n: o.inadimplencia.total }]; }],
    ['CNPJ no nome da fonte', o => { o.inadimplencia.fontes.atual = 'planilha ' + cn; }],
    ['CNPJ so digitos no texto da rota', o => { o.rotas[0].nota = 'visita ' + cn.replace(/\D/g, ''); }],
    ['hora da planilha invalida', o => { o.inadimplencia.planilha_hora = '5pm'; }],
    ['chave de cidade invalida', o => { o.inadimplencia.por_cidade = [{ k: 'Nome Da Loja', nome: 'Goiania', uf: 'GO', n: o.inadimplencia.total }]; }],
    ['UF invalida', o => { o.inadimplencia.por_cidade = [{ k: 'goiania', nome: 'Goiania', uf: 'Goias', n: o.inadimplencia.total }]; }],
    ['campo extra em fontes', o => { o.inadimplencia.fontes.extra = 'x'; }],
  ];
  for (const [rot, f] of casos) { const r = gera(mut(f)); t('M5: recusa e nao grava: ' + rot, r.status !== 0 && !fs.existsSync(tmp + '/out.html'), (r.stderr + r.stdout).slice(0, 160)); }
  { const r1 = gera(mut(o => { o.inadimplencia.por_rota = { [o.rotas[0].k]: 1 }; o.inadimplencia.por_celula = { '3|1': 1 }; o.inadimplencia.sem_celula = 2; o.resultados.vendeu_n = 2; o.resultados.vendeu_por_rota = Object.fromEntries(o.rotas.map((r, i) => [r.k, i === 0 ? 2 : 0])); /* 15/12: coerente com o total 2 (a regra soma-por-rota <= total continua valendo; antes o teste herdava o por_rota REAL, que passou de 2) */ })); const out = fs.existsSync(tmp + '/out.html') ? fs.readFileSync(tmp + '/out.html', 'utf8') : ''; t('M5 07/12: parte 1 ou 2 VAI ao HTML EXATA (sem null nem "<3"); vendeu_n 2 exato e sem R$', r1.status === 0 && /"sem_celula":2/.test(out) && /"vendeu_n":2/.test(out) && !/"vendeu_n":"<3"/.test(out) && /"vendeu_valor":null/.test(out) && !/"<3"/.test(out), (r1.stderr + r1.stdout).slice(0, 160)); }
  const sem = gera(ROOT + '/tools/cs/dados/rotas.json', []); fs.rmSync(tmp, { recursive: true, force: true });
}

// ---------- E) CNPJ so na camada cifrada, COPIAR LISTA e RESULTADOS (verde) ----------
const RES = ROT.resultados;
const cnpjs = CLARO.clientes.filter(c => !c.sem_cnpj && !/\(2º negócio\)$/.test(c.nome)).map(c => c.cnpj);   // 23/12/2026: 2o/3o negocio da MESMA loja entra como linha extra (retrato = todo negocio do Paulo) e repete o CNPJ; as demais lojas seguem unicas; sem CNPJ vem marcada sem_cnpj
t('camada: toda loja sem_cnpj tem motivo e nenhum CNPJ', CLARO.clientes.filter(c => c.sem_cnpj).every(c => c.cnpj === '' && c.motivo));
const passaram = CLARO.clientes.filter(x => x.passou), compraram = CLARO.clientes.filter(x => x.comprou);
t('camada: toda loja tem CNPJ formatado e unico (cifrado depois)', cnpjs.every(c => /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(c) || /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(c)) && new Set(cnpjs).size === cnpjs.length, cnpjs.filter(c => !/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(c)).slice(0, 3).join(','));
t('rotas.json publico sem nenhum CNPJ (formatado ou so digitos) da camada', (() => { const raw = fs.readFileSync(ROOT + '/tools/cs/dados/rotas.json', 'utf8'); return !cnpjs.some(c => raw.includes(c) || raw.includes(c.replace(/\D/g, ''))); })());
t('resultados publicos = camada (passou, comprou); por rota EXATO 07/12 (recontagem)', RES.passou === passaram.length && RES.comprou === compraram.length && (RES.por_rota !== null && ROT.rotas.every(r => RES.por_rota[r.k].passou === passaram.filter(x => rotaDe(x) === r.k).length && RES.por_rota[r.k].comprou === compraram.filter(x => rotaDe(x) === r.k).length)));
t('R$ das compras publico so com 3+ lojas e multiplo de 100', RES.valor_comprou === null ? RES.comprou < 3 : (RES.comprou >= 3 && RES.valor_comprou % 100 === 0));
t('compras so contam pedidos a partir de 01/12/2026 (desde da lista)', RES.desde === '2026-12-01' && compraram.every(x => x.comprou.data.split('/').reverse().join('-') >= RES.desde));
{
  const dom = abrir(), w = dom.window, d = w.document, CS = w.CS; const vis = visivel(d);
  t('sem senha: nenhum CNPJ (formatado ou digitos) no HTML nem no DOM', !cnpjs.some(c => HTML.includes(c) || HTML.includes(c.replace(/\D/g, '')) || vis.includes(c) || vis.includes(c.replace(/\D/g, ''))));
  t('sem senha: nenhum botao de copiar visivel (barra escondida, sem botao nas rotas)', d.getElementById('cs-copiar-rep').hidden === true && d.querySelectorAll('[data-copiar-rota],[data-copiar-inad]').length === 0);
  t('cartao Resultados existe e traz as contagens do arquivo', +d.querySelector('#cs-res-mud [data-k="passou"]').textContent === RES.passou && +d.querySelector('#cs-res-mud [data-k="comprou"]').textContent === RES.comprou && +d.getElementById('cs-res-n').dataset.n === RES.passou + RES.vendeu_n + RES.comprou /* 07/12: contagens exatas, 1 e 2 entram */);
  t('Resultados: explica que Ganho nao e venda e ate quando vao os pedidos (dd/mm/aaaa)', /Não é venda/.test(d.getElementById('cs-res-nota').textContent) && new RegExp(RES.pedidos_ate.split('-').reverse().join('/')).test(d.getElementById('cs-res-nota').textContent));
  t('Resultados sem senha: sem nome de loja nem tabela', d.querySelectorAll('#cs-res-tb').length === 0 && !nomes.some(n => d.getElementById('cs-resultados').textContent.includes(n)));
  t('rotas: linha verde de resultados = arquivo (ou "com a senha")', ROT.rotas.every(r => { const e = d.querySelector('.rota[data-rota="' + r.k + '"] .vendr'); if (RES.por_rota === null) return e && /resultados por rota: com a senha/.test(e.textContent); return e && +e.dataset.passou === RES.por_rota[r.k].passou && +e.dataset.comprou === RES.por_rota[r.k].comprou && /ao representante/.test(e.textContent) && /depois de subir a lista/.test(e.textContent); }));
}
{
  const dom = abrir(), w = dom.window, d = w.document, CS = w.CS;
  let copiado = null; Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async (x) => { copiado = x; } }, configurable: true });
  await CS.destravar(senha);
  const bt = d.getElementById('cs-copiar-rep');
  t('com senha: botao Copiar lista para o representante visivel na barra e em cada rota', bt.hidden === false && d.querySelectorAll('[data-copiar-rota]').length === ROT.rotas.length && d.querySelectorAll('[data-copiar-inad]').length === 1);
  bt.click(); await new Promise(r => setTimeout(r, 30));
  const L = copiado.split('\n'); const todos = CLARO.clientes;
  t('copiar (sem filtro): cabecalho "Lista filtrada · N lojas · gerado em dd/mm/aaaa"', /^Lista filtrada · \d+ lojas · gerado em \d{2}\/\d{2}\/\d{4}$/.test(L[0]) && L[0].includes(' ' + todos.length + ' lojas'), L[0]);
  t('copiar: aviso curto "Copiado (N lojas)"', d.getElementById('cs-aviso-copia').textContent === 'Copiado (' + todos.length + ' lojas)');
  t('copiar: uma linha por loja com nome fantasia e CNPJ', L.filter(l => l.startsWith('• ')).length === todos.length && todos.every(x => copiado.includes('• ' + x.nome + ' · CNPJ ' + x.cnpj + ' · ')));
  t('copiar: organizado por cidade/UF, com a contagem de cada cidade, que soma o total', (() => { const hs = L.filter(l => /^[^•].* \(\d+\)$/.test(l) && !l.includes('·')); const soma = hs.reduce((a, l) => a + +l.match(/\((\d+)\)$/)[1], 0); const cidades = new Set(todos.map(x => (x.cidade || 'Sem cidade') + '/' + (x.uf || ''))); return soma === todos.length && hs.length === cidades.size && hs.every(h => h === h.toUpperCase() && /\/[A-Z]*\s\(\d+\)$/.test(h)); })());
  t('copiar: situacao em palavras (inadimplente / na fila / em cadência / comprou ...)', (() => { const ok = new Set(['inadimplente', 'na fila', 'em cadência', 'tentativas acabaram', 'comprou', 'passou ao representante', 'ativo no representante', 'segurado', 'segurado por inadimplência', 'com o sdr', 'sem negócio do paulo', 'perdido', 'fora', 'segurado: não trabalhar agora']); const venda = /^comprou: R\$ [\d.,]+ em \d{2}\/\d{2}\/\d{4} \(fechou: .+\)$/; return L.filter(l => l.startsWith('• ')).every(l => ok.has(l.split(' · ').pop()) || venda.test(l.split(' · ').pop()) || /^a conferir: atraso em \d{2}\/\d{2} \(.+\)$/.test(l.split(' · ').pop()) || /^congelado (até \d{2}\/\d{2}\/\d{4}|no agendor)$/.test(l.split(' · ').pop())); })());   // 17/12: congelado (diretor #7135)
  t('copiar: loja inadimplente sai como inadimplente; em cadencia e na fila corretas', ativas.every(x => copiado.includes('• ' + x.nome + ' · CNPJ ' + x.cnpj + ' · inadimplente')) && todos.filter(x => x.status === 'em_cadencia' && !x.inad && !x.vendeu).every(x => copiado.includes(x.cnpj + ' · em cadência')) && todos.filter(x => x.status === 'na_fila' && !x.inad && !x.vendeu).every(x => copiado.includes(x.cnpj + ' · na fila')));
  // por rota
  let ok1 = true, msg = '';
  for (const r of ROT.rotas) {
    d.querySelector('[data-copiar-rota="' + r.k + '"]').click(); await new Promise(rs => setTimeout(rs, 10));
    const lojas = todos.filter(x => rotaDe(x) === r.k); const cab = copiado.split('\n')[0];
    const [i, f] = [r.inicio, r.fim]; const esperado = i ? 'Rota ' + i.slice(8, 10) + '/' + i.slice(5, 7) + ' a ' + f.slice(8, 10) + '/' + f.slice(5, 7) : r.nome;
    if (!(cab.startsWith(esperado + ' · ' + lojas.length + ' lojas · gerado em ') && /gerado em \d{2}\/\d{2}\/\d{4}$/.test(cab) && copiado.split('\n').filter(l => l.startsWith('• ')).length === lojas.length && lojas.every(x => copiado.includes(x.cnpj)))) { ok1 = false; msg += r.k + ': ' + cab + ' | '; }
  }
  t('botao de cada rota: cabecalho "Rota dd/mm a dd/mm · N lojas · gerado em dd/mm/aaaa" e todas as lojas da rota (de qualquer representante)', ok1, msg);
  t('rota: entram lojas de varios representantes (rota e conjunto de cidades, nao carteira de um so)', new Set(todos.filter(x => rotaDe(x) === ROT.rotas[1].k).map(x => x.rep_k)).size > 1);
  // so inadimplentes
  CS.filtrar({ inad: ['1'] }); bt.click(); await new Promise(r => setTimeout(r, 10));
  t('copiar com filtro Só inadimplentes: so elas, todas "inadimplente"', copiado.startsWith('Só inadimplentes · ' + ativas.length + ' lojas · gerado em ') && copiado.split('\n').filter(l => l.startsWith('• ')).length === ativas.length && copiado.split('\n').filter(l => l.startsWith('• ')).every(l => l.endsWith('· inadimplente')));
  d.querySelector('[data-copiar-inad]').click(); await new Promise(r => setTimeout(r, 10));
  t('botao copiar da secao Inadimplentes', copiado.startsWith('Só inadimplentes · ' + ativas.length + ' lojas'));
  CS.filtrar({ rota: [ROT.rotas[0].k] }); bt.click(); await new Promise(r => setTimeout(r, 10));
  t('copiar com filtro de uma rota usa o cabecalho da rota', /^Rota 07\/12 a 11\/12 · \d+ lojas · gerado em/.test(copiado));
  CS.filtrar({ f: ['1'], r: ['5'], uf: ['DF'], inad: ['1'] }); bt.click(); await new Promise(r => setTimeout(r, 10));
  t('copiar resultado vazio: 0 lojas, sem erro', /· 0 lojas · gerado em/.test(copiado) && !copiado.includes('•'));
  CS.limpar();
  t('o texto copiado e a unica coisa com CNPJ: DOM continua sem CNPJ depois de abrir e copiar', !/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/.test(visivel(d)) && !cnpjs.some(c => visivel(d).includes(c.replace(/\D/g, ''))));
  // gaveta tambem copia
  CS.abrirGaveta({ rota: ROT.rotas[0].k, t: 'rota' }); d.getElementById('cs-gv-copiar').click(); await new Promise(r => setTimeout(r, 10));
  t('Copiar lista da gaveta usa o mesmo texto (com CNPJ e cabecalho da rota)', /^Rota 07\/12 a 11\/12 · \d+ lojas/.test(copiado) && copiado.includes('CNPJ ')); CS.fecharGaveta();
  // fallback
  const dom2 = abrir(), w2 = dom2.window, d2 = w2.document; await w2.CS.destravar(senha);
  let cmd = 0; w2.document.execCommand = () => { cmd++; return true; };
  d2.getElementById('cs-copiar-rep').click(); await new Promise(r => setTimeout(r, 10));
  t('sem navigator.clipboard: usa selecao de texto + execCommand e avisa "Copiado"', cmd === 1 && /^Copiado \(\d+ lojas\)$/.test(d2.getElementById('cs-aviso-copia').textContent) && !d2.getElementById('cs-copia-caixa'));
  w2.document.execCommand = () => false;
  d2.getElementById('cs-copiar-rep').click(); await new Promise(r => setTimeout(r, 10));
  t('se nem a selecao copia: caixa com o texto selecionado e aviso para usar Ctrl+C', !!d2.getElementById('cs-copia-caixa') && d2.getElementById('cs-copia-caixa').value.includes('CNPJ ') && /Ctrl\+C/.test(d2.getElementById('cs-aviso-copia').textContent));
  // resultados com senha
  const dom3 = abrir(), w3 = dom3.window, d3 = w3.document, C3 = w3.CS; await C3.destravar(senha);
  t('Resultados com senha: tabela com uma linha por loja que passou/comprou, igual a camada', d3.querySelectorAll('#cs-res-tb tr[data-id]').length === new Set([...passaram, ...compraram, ...CLARO.clientes.filter(x => x.vendeu)].map(x => x.id)).size && passaram.every(x => d3.querySelector('#cs-res-tb tr[data-id="' + x.id + '"]')));
  t('Resultados: contagens com senha vem da camada e batem com o publico', +d3.querySelector('#cs-res-mud [data-k="passou"]').textContent === RES.passou && +d3.querySelector('#cs-res-mud [data-k="comprou"]').textContent === RES.comprou);
  t('Resultados: cada linha com cidade, rota e data dd/mm/aaaa (08/12, Robert #5171: venda que o Paulo fechou = "Vendeu (o Paulo fechou)", nunca "Passou ao representante")', passaram.every(x => { const tr = d3.querySelector('#cs-res-tb tr[data-id="' + x.id + '"]'); return tr.children[1].textContent === x.cidade && ((x.vendeu && (x.vendeu.direta || x.vendeu.fechou === 'Paulo')) ? (tr.children[3].textContent.includes('Vendeu (o Paulo fechou)') && !tr.children[3].textContent.includes('Passou ao representante')) : tr.children[3].textContent.includes('Passou ao representante')) && /^\d{2}\/\d{2}\/\d{4}$/.test(tr.children[4].textContent); }));
  C3.abrirGaveta({ t: 'Todas' });
  t('gaveta: faixa verde so nas lojas que passaram ao representante (ou compraram)', CLARO.clientes.every(x => { const li = d3.querySelector('#cs-gv-lista li[data-id="' + x.id + '"]'); return !!li.querySelector('.gv-faixa.venda') === !!(x.passou || x.comprou || x.vendeu); }) && d3.querySelectorAll('#cs-gv-lista .gv-faixa.venda').length === passaram.length + compraram.length + CLARO.clientes.filter(x => x.vendeu).length);
  t('gaveta: faixa de resultado diz que Ganho nao e venda', [...d3.querySelectorAll('#cs-gv-lista .gv-faixa.venda[data-venda="passou"]')].every(e => /não é venda/.test(e.textContent)));
  C3.fecharGaveta();
  const vb = [...d3.querySelectorAll('#cs-mx .vb')], comFR = CLARO.clientes.filter(x => (x.passou || x.comprou || x.vendeu) && faixa(x).F && faixa(x).R);
  t('matriz: marcador verde somado = lojas com resultado que tem F e R', vb.reduce((a, e) => a + +e.dataset.res, 0) === comFR.length && vb.every(e => { const td = e.closest('td'); return +e.dataset.res === comFR.filter(x => faixa(x).F === +td.dataset.f && faixa(x).R === +td.dataset.r).length; }));
  t('rotas com senha: linha verde vem da camada', ROT.rotas.every(r => +d3.querySelector('.rota[data-rota="' + r.k + '"] .vendr').dataset.passou === passaram.filter(x => rotaDe(x) === r.k).length));
  C3.filtrar({ status: ['qualificado'] });
  t('filtro por situacao "Passou ao representante" = as lojas com resultado', C3.lojas({}).length === CLARO.clientes.filter(x => x.status === 'qualificado').length && CLARO.clientes.filter(x => x.status === 'qualificado').length === passaram.length);
  t('Resultados respeita o filtro (nenhuma linha fora dele)', d3.querySelectorAll('#cs-res-tb tr[data-id]').length === passaram.length);
  C3.limpar();
  t('vermelho so para inadimplente: nenhum elemento de resultado usa a classe de inadimplente', d3.querySelectorAll('.vb.ib,.venda.inad,.res-card .ib,.res-card .gv-faixa.inad').length === 0);
  t('Resultados aberta: nunca a palavra "rep"', !/\brep\b/i.test(visivel(d3)));
}

// ---------- D) CONTRASTE (WCAG AA) dos tokens de inadimplente, claro e escuro ----------
{
  const css = HTML.match(/<style>([\s\S]*?)<\/style>/)[1];
  const bloco = sel => { const i = css.indexOf(sel + '{'); return css.slice(i, css.indexOf('}', i)); };
  const tok = (b, n) => (b.match(new RegExp('--' + n + ':\\s*(#[0-9a-fA-F]{6})')) || [])[1];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lum = c => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; const [r, g, b] = c.map(f); return .2126 * r + .7152 * g + .0722 * b; };
  const cr = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const [nome, b] of [['claro', bloco(':root')], ['escuro', bloco(':root[data-theme="dark"]')]]) {
    const card = tok(b, 'card'), bg = tok(b, 'bg');
    for (const [fg, fundo, rot] of [['bad-tx', 'bad-bg', 'texto vermelho sobre fundo vermelho claro'], ['ok-tx', 'ok-bg', 'texto verde (regularizou)'], ['conf-tx', 'conf-bg', 'texto ambar (a conferir)'], ['bad', 'card', 'vermelho sobre o cartao (borda e numero)'], ['bad-tx', 'card', 'texto vermelho sobre o cartao'], ['bad-tx', 'soft', 'texto vermelho sobre fundo suave'], ['ok-tx', 'card', 'texto verde (resultado) sobre o cartao']]) {
      const a = tok(b, fg), c = tok(b, fundo); t(`contraste ${nome}: ${rot} >= 4.5`, a && c && cr(a, c) >= 4.5, `${a} ${c} ${a && c ? cr(a, c).toFixed(2) : ''}`);
    }
  }
  t('contraste claro: chip Só inadimplentes marcado (branco sobre vermelho) >= 4.5', cr('#ffffff', tok(bloco(':root'), 'bad')) >= 4.5);
  t('contraste escuro: chip Só inadimplentes marcado (texto escuro sobre vermelho claro) >= 4.5', cr('#2a0d10', tok(bloco(':root[data-theme="dark"]'), 'bad')) >= 4.5);
}
console.log(`t_inadimplentes: ${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
