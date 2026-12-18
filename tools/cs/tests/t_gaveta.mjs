// Testes da GAVETA clicavel e do filtro por ROTA (jsdom). Uso: CS_JSDOM=/tmp/jsd/node_modules [CS_SENHA=...] node tools/cs/tests/t_gaveta.mjs
// Sem CS_SENHA le a senha do Keychain `cs-detalhe-chave`. Prova: (a) sem senha NENHUM nome de loja esta no HTML nem no DOM e nada e clicavel;
// (b) a senha decifra (WebCrypto, igual ao navegador) e a errada nao; (c) clicar numa celula da lista do Paulo abre a gaveta com N lojas = numero da pagina;
// (d) cada loja com negocio tem link do Agendor e da Hoje com o dealId certo; (e) Esc fecha e devolve o foco; (f) filtro de cidade e de rota valem na gaveta;
// (g) filtro de rota no cubo = mesmas contagens que marcar as cidades da rota uma a uma; (h) secao de rotas com datas dd/mm/aaaa e contagens do arquivo.
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { webcrypto } from 'node:crypto';
const req = createRequire((process.env.CS_JSDOM || '/tmp/jsd/node_modules') + '/x.js');
const { JSDOM } = req('jsdom');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const HTML = fs.readFileSync(ROOT + '/dash/cs/index.html', 'utf8');
const CLARO = JSON.parse(fs.readFileSync(process.env.HOME + '/.lifeb/cs/dados/clientes_detalhe.json', 'utf8'));
const ROTAS_ARQ = JSON.parse(fs.readFileSync(ROOT + '/tools/cs/dados/rotas.json', 'utf8'));
let senha = process.env.CS_SENHA || ''; if (!senha) { try { senha = execFileSync('security', ['find-generic-password', '-s', 'cs-detalhe-chave', '-w'], { encoding: 'utf8' }).trim(); } catch (e) { senha = ''; } }
if (!senha) { console.error('sem senha (CS_SENHA ou Keychain cs-detalhe-chave)'); process.exit(2); }
// IndexedDB falso (jsdom nao traz): cada JSDOM recebe um Map proprio, a menos que se passe o mesmo Map (= mesmo perfil de navegador, para simular recarregar a pagina)
const fakeIDB = (store = new Map()) => ({ open(nome) { const q = {}; setTimeout(() => { if (!store.has(nome)) { store.set(nome, new Map()); q.result = { createObjectStore() {} }; q.onupgradeneeded && q.onupgradeneeded(); }
  const m = store.get(nome); q.result = { createObjectStore() {}, close() {}, transaction() { const tx = {}; tx.objectStore = () => ({ get(k) { const r = { result: m.get(k) }; return r; }, put(v, k) { m.set(k, v); return {}; }, delete(k) { m.delete(k); return {}; } }); setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); return tx; } }; q.onsuccess && q.onsuccess(); }, 0); return q; } });
const novoPerfil = () => new Map();
const derivar = async (enc, senha) => { const b = s => Buffer.from(s, 'base64'); const base = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']); return webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(enc.salt), iterations: enc.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); };
let ok = 0, bad = 0;
const t = (nome, cond, extra = '') => { if (cond) ok++; else { bad++; console.log('FALHOU:', nome, extra); } };
const abrir = (hash = '') => {
  const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/' + hash, beforeParse(w) {
    Object.defineProperty(w, 'crypto', { value: webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.__perfil = novoPerfil(); w.indexedDB = fakeIDB(w.__perfil); } });
  return dom;
};
const sa = x => (x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const nomes = CLARO.clientes.map(c => c.nome).filter(n => n && n.length >= 6);
const dealIds = CLARO.clientes.map(c => c.dealId).filter(Boolean);

// ---------- (a) FECHADA: nada nominal ----------
{
  const dom = abrir(); const w = dom.window; const d = w.document; const CS = w.CS;
  t('DATA.detalhe_cifrado presente (cs-detalhe-enc/1)', CS.DATA.detalhe_cifrado && CS.DATA.detalhe_cifrado.schema === 'cs-detalhe-enc/1' && CS.DATA.detalhe_cifrado.n === CLARO.clientes.length);
  t('HTML publicado nao contem nenhum nome de loja', !nomes.some(n => HTML.includes(n)), nomes.find(n => HTML.includes(n)));
  t('HTML publicado nao contem nenhum dealId da camada', !dealIds.some(id => HTML.includes(id)));
  const txt = d.body.textContent;
  t('DOM fechado nao contem nome de loja', !nomes.some(n => txt.includes(n)));
  t('formulario Entrar visivel; botao Esconder escondido', d.getElementById('cs-entrar').hidden === false && !d.getElementById('cs-sair'));
  t('faixa cinza no topo: "Só números: entre com a senha para ver as lojas"', /Só números: entre com a senha para ver as lojas/.test(d.getElementById('cs-faixa').textContent) && !d.getElementById('cs-faixa').classList.contains('on'));
  t('campo da senha NAO e type=password e nao pede senha salva (autocomplete=off, nome sem "password", sem current-password no HTML)', (() => { const i = d.getElementById('cs-chave'); return i.type === 'text' && i.getAttribute('autocomplete') === 'off' && /disc/.test(i.getAttribute('style')) && i.getAttribute('autocapitalize') === 'off' && i.getAttribute('autocorrect') === 'off' && i.getAttribute('spellcheck') === 'false' && /^cs-chave-[0-9a-z]+$/.test(i.name) && !d.querySelector('input[type=password]') && !/current-password|new-password|type="password"|id="password"/.test(HTML) && d.getElementById('cs-entrar').getAttribute('autocomplete') === 'off'; })());
  t('chip diz para entrar com a senha', /entre com a senha/.test(d.getElementById('cs-chip-lojas').textContent));
  t('nada clicavel sem senha (nenhum .clk, nenhum role=button em data-gv)', d.querySelectorAll('.clk').length === 0 && d.querySelectorAll('[data-gv][role=button]').length === 0);
  t('gaveta e veu escondidos', d.getElementById('cs-gaveta').hidden && d.getElementById('cs-veu').hidden);
  const td = d.querySelector('#cs-mx td[data-n]:not([data-n="0"])'); td.click();
  t('clicar na celula sem senha nao abre nada', d.getElementById('cs-gaveta').hidden && !CS.GAV().aberta);
  // (b) senha errada
  const errada = await CS.destravar(senha + 'x');
  t('senha errada: destravar devolve false e nada muda', errada === false && CS.DET() === null && d.getElementById('cs-entrar').hidden === false);
  // formulario com senha errada mostra mensagem
  d.getElementById('cs-chave').value = 'nao-e-essa-123456'; d.getElementById('cs-entrar').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 400));
  t('formulario: senha errada mostra "Senha não confere."', /Senha não confere/.test(d.getElementById('cs-entrar-msg').textContent));
  t('mensagem de senha errada orienta (maiusculas; espacos ignorados)', /mai[uú]sculas/.test(d.getElementById('cs-entrar-msg').textContent) && /espaços/.test(d.getElementById('cs-entrar-msg').textContent));
  t('depois de errar, o foco volta ao campo da senha', d.activeElement === d.getElementById('cs-chave'));
}

// ---------- (a2) 06/12: senha colada com espaco/quebra de linha ENTRA; "Conferindo" aparece na hora; sem WebCrypto a mensagem explica ----------
{
  const dom = abrir(); const w = dom.window; const d = w.document; const CS = w.CS;
  t('destravar aceita a senha com espaco no fim', (await CS.destravar(senha + ' ')) === true && CS.DET() !== null);
  CS.sair();
  t('destravar aceita a senha com quebra de linha e espacos em volta', (await CS.destravar('\n ' + senha + ' \n')) === true && CS.DET() !== null);
  CS.sair();
  t('destravar com so espacos devolve false (nao e senha vazia valida)', (await CS.destravar('   ')) === false && CS.DET() === null);
  t('senha certa com letra trocada continua errada (trim nao afrouxa)', (await CS.destravar(senha.slice(0, -1) + (senha.slice(-1) === 'a' ? 'b' : 'a'))) === false && CS.DET() === null);
  // formulario: espaco colado no fim entra; a mensagem "Conferindo" aparece antes da resposta
  d.getElementById('cs-chave').value = senha + ' '; d.getElementById('cs-entrar').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  t('ao enviar, mostra "Conferindo a senha…" imediatamente (classe aguarde, nao vermelho)', /Conferindo a senha/.test(d.getElementById('cs-entrar-msg').textContent) && d.getElementById('cs-entrar-msg').classList.contains('aguarde') && d.getElementById('cs-entrar-bt').disabled === true);
  for (let i = 0; i < 50 && d.getElementById('cs-entrar').hidden === false; i++) await new Promise(r => setTimeout(r, 100));
  await new Promise(r => setTimeout(r, 300));
  t('formulario com espaco no fim: entrou (formulario escondido, mensagem limpa, botao reativado, campo vazio)', d.getElementById('cs-entrar').hidden === true && d.getElementById('cs-entrar-msg').textContent === '' && !d.getElementById('cs-entrar-msg').classList.contains('aguarde') && d.getElementById('cs-entrar-bt').disabled === false && d.getElementById('cs-chave').value === '');
  t('depois de entrar a senha NAO esta em nenhum storage (nem com o espaco colado)', !JSON.stringify([...Array(w.localStorage.length).keys()].map(i => w.localStorage.getItem(w.localStorage.key(i)))).includes(senha) && !JSON.stringify([...Array(w.sessionStorage.length).keys()].map(i => w.sessionStorage.getItem(w.sessionStorage.key(i)))).includes(senha) && w.sessionStorage.length === 0);
}
{
  // navegador sem WebCrypto (http, webview antigo): a mensagem diz o que fazer em vez de "Senha não confere"
  const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/', beforeParse(w) {
    Object.defineProperty(w, 'crypto', { value: {}, configurable: true }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.__perfil = novoPerfil(); w.indexedDB = fakeIDB(w.__perfil); } });
  const w = dom.window; const d = w.document; const CS = w.CS;
  t('sem WebCrypto: destravar devolve false', (await CS.destravar(senha)) === false && CS.DET() === null);
  d.getElementById('cs-chave').value = senha; d.getElementById('cs-entrar').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 300));
  t('sem WebCrypto: mensagem manda abrir no Safari/Chrome por https (nao diz "Senha não confere")', /Safari|Chrome/.test(d.getElementById('cs-entrar-msg').textContent) && /https/.test(d.getElementById('cs-entrar-msg').textContent) && !/Senha não confere/.test(d.getElementById('cs-entrar-msg').textContent));
}

// ---------- (b) ABERTA com a senha certa ----------
const dom = abrir(); const w = dom.window; const d = w.document; const CS = w.CS;
const okSenha = await CS.destravar(senha);
t('senha certa destrava (WebCrypto PBKDF2 + AES-GCM)', okSenha === true && CS.DET() && CS.DET().clientes.length === CLARO.clientes.length);
t('camada decifrada == arquivo em claro', JSON.stringify(CS.DET()) === JSON.stringify(CLARO));
t('formulario escondido, botao Esconder visivel, chip "Lojas visíveis"', d.getElementById('cs-entrar').hidden === true && !!d.getElementById('cs-sair') && /Lojas visíveis/.test(d.getElementById('cs-chip-lojas').textContent));
t('login duravel: so a CryptoKey NAO extraivel vai para o IndexedDB cs-login/chave com validade de 30 dias; a SENHA nao esta em localStorage, sessionStorage nem no registro', await (async () => { await new Promise(r => setTimeout(r, 100)); const m = w.__perfil && w.__perfil.get('cs-login'); const rec = m && m.get('k'); const dias = rec ? (rec.ate - Date.now()) / 864e5 : 0; const storages = [w.localStorage, w.sessionStorage].map(st => JSON.stringify([...Array(st.length).keys()].map(i => st.getItem(st.key(i))))).join(); return !!rec && rec.key && rec.key.extractable === false && rec.key.type === 'secret' && dias > 29.9 && dias <= 30.01 && !storages.includes(senha) && !JSON.stringify({ ate: rec.ate }).includes(senha) && Object.keys(rec).sort().join() === 'ate,key'; })());
t('faixa verde: "Entrou: nomes das lojas visíveis neste computador até dd/mm/aaaa" com botao Sair', (() => { const f = d.getElementById('cs-faixa'); return f.classList.contains('on') && /Entrou: nomes das lojas visíveis neste computador até \d{2}\/\d{2}\/\d{4}\./.test(f.textContent) && f.querySelector('#cs-sair').textContent === 'Sair'; })());
t('agora ha elementos clicaveis com role=button e tabindex', d.querySelectorAll('[data-gv][role=button][tabindex="0"]').length > 20);
{ const cl = d.body.cloneNode(true); for (const id of ['#cs-inad', '#cs-resultados']) { const q = cl.querySelector(id); if (q) q.remove(); } t('DOM aberto (sem gaveta) so mostra nome de loja nas secoes de inadimplentes e resultados (que so existem depois da senha)', !nomes.some(n => cl.textContent.includes(n))); }

// ---------- (c) celula da lista do Paulo: N lojas = numero da pagina ----------
const faixa = x => ({ F: +String(x.F).replace(/\D/g, ''), R: +String(x.R).replace(/\D/g, '') });
{
  // tabela "Por linha": F5+ da lista
  const tr = d.querySelector('#cs-linhas tr[data-k="F5"]'); const esperado = CLARO.clientes.filter(c => c.na_lista_paulo && faixa(c).F === 5).length;
  tr.click();
  t('clicar na linha F5 abre a gaveta', CS.GAV().aberta && !d.getElementById('cs-gaveta').hidden && d.getElementById('cs-gaveta').hasAttribute('open'));
  const itens = d.querySelectorAll('#cs-gv-lista li[data-id]');
  t('gaveta F5 lista N lojas = clientes da lista com F5 no arquivo (' + esperado + ')', itens.length === esperado && esperado > 0, itens.length);
  t('N da gaveta = "Na lista" da linha F5 na pagina', String(tr.getAttribute('data-l')) === String(esperado));
  t('titulo e subtitulo da gaveta', /F5/.test(d.getElementById('cs-gv-titulo').textContent) && /Retrato de \d{2}\/\d{2}\/\d{4}/.test(d.getElementById('cs-gv-sub').textContent));
  t('foco no botao Fechar', d.activeElement && d.activeElement.id === 'cs-gv-fechar');
  // (d) links
  const comDeal = [...itens].filter(li => li.getAttribute('data-deal'));
  const linksOk = comDeal.every(li => { const id = li.getAttribute('data-deal'); const a = [...li.querySelectorAll('a')]; return a.some(x => x.href === `https://projetojlbv.com.br/hoje/paulo/#lead=${id}`) && a.some(x => x.href === `https://beta.agendor.com.br/funnels/916712?dealId=${id}`) && a.every(x => x.target === '_blank' && /noopener/.test(x.rel)); });
  t('cada loja com negocio tem link da Hoje (#lead=) e do Agendor (dealId=) certos, nova aba', comDeal.length > 0 && linksOk);
  t('loja sem negocio mostra "Sem negócio no Agendor"', [...itens].filter(li => !li.getAttribute('data-deal')).every(li => /Sem negócio no Agendor/.test(li.textContent)));
  const li0 = itens[0]; const c0 = CLARO.clientes.find(c => c.id === li0.getAttribute('data-id'));
  t('nome, cidade e estado da 1a loja iguais ao arquivo', li0.textContent.includes(c0.nome) && li0.textContent.includes(c0.cidade) && li0.getAttribute('data-st') === c0.status);
  t('estado em portugues (ex.: Em cadência / Na fila)', /Em cadência|Na fila|Passou ao representante/.test(li0.querySelector('.gv-st').textContent));
  t('nenhum CNPJ/telefone na gaveta', !/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\(\d{2}\)\s?9?\d{4}-\d{4}/.test(d.getElementById('cs-gaveta').textContent));
  // busca
  d.getElementById('cs-gv-q').value = c0.nome.slice(0, 6); d.getElementById('cs-gv-q').dispatchEvent(new w.Event('input', { bubbles: true }));
  const apos = d.querySelectorAll('#cs-gv-lista li[data-id]');
  t('busca na gaveta filtra pelo nome', apos.length >= 1 && apos.length <= itens.length && [...apos].every(li => sa(li.textContent).includes(sa(c0.nome.slice(0, 6)))));
  // (e) Esc fecha e devolve o foco
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  t('Esc fecha a gaveta', !CS.GAV().aberta && d.getElementById('cs-gaveta').hidden && d.getElementById('cs-veu').hidden);
  t('foco volta para a linha clicada', d.activeElement === d.querySelector('#cs-linhas tr[data-k="F5"]'), d.activeElement && d.activeElement.outerHTML.slice(0, 80));
}
// ---------- celula da matriz: so lojas conhecidas, subtitulo honesto ----------
{
  const td = d.querySelector('#cs-mx td[data-f="1"][data-r="1"]'); td.click();
  const esperado = CLARO.clientes.filter(c => faixa(c).F === 1 && faixa(c).R === 1).length;
  t('celula F1xR1: gaveta lista as lojas conhecidas dessa celula (' + esperado + ')', d.querySelectorAll('#cs-gv-lista li[data-id]').length === esperado);
  t('subtitulo avisa que so mostra lojas das listas/Anapolis/rotas', /só as lojas que já estão nas listas do Paulo/.test(d.getElementById('cs-gv-sub').textContent));
  CS.fecharGaveta();
}
// ---------- funil: etapa "Em cadência" = clientes em_cadencia da lista ----------
if (d.getElementById('cs-fn-total')) {
  const et = d.querySelector('#cs-fn-total [data-etapa="em_cadencia"]'); et.click();
  const esperado = CLARO.clientes.filter(c => c.na_lista_paulo && c.status === 'em_cadencia').length;
  const n = d.querySelectorAll('#cs-gv-lista li[data-id]').length;
  t('funil "Em cadência" abre ' + esperado + ' lojas da lista em cadencia', n === esperado, n);
  t('todas em cadencia', [...d.querySelectorAll('#cs-gv-lista li[data-id]')].every(li => li.getAttribute('data-st') === 'em_cadencia'));
  CS.fecharGaveta();
  const q = d.querySelector('#cs-fn-total [data-etapa="qualificado"]');
  t('etapa "Passou ao representante" existe no funil publico', !!q && /Passou ao representante/.test(q.textContent));
}
// ---------- (f) filtros da pagina valem na gaveta ----------
{
  CS.filtrar({ cidade: ['anapolis'] });
  const kpi = d.querementById ? null : d.querySelector('#cs-kpis .kpi[data-gv]'); kpi.click();
  const esperado = CLARO.clientes.filter(c => c.na_lista_paulo && sa(c.cidade) === 'anapolis').length;
  t('filtro Anápolis + KPI "Na lista": gaveta so com lojas de Anápolis (' + esperado + ')', d.querySelectorAll('#cs-gv-lista li[data-id]').length === esperado && [...d.querySelectorAll('#cs-gv-lista li[data-id]')].every(li => /Anápolis|Anapolis/.test(li.textContent)));
  t('N do KPI "Na lista" com filtro = N da gaveta', d.querySelector('#cs-kpis .kpi[data-gv] b').textContent.replace(/\./g, '') === String(esperado));
  CS.fecharGaveta(); CS.limpar();
}
// ---------- (g) filtro ROTA = cidades da rota ----------
{
  const R = CS.ROTAS; t('ROTAS carregadas da pagina = arquivo rotas.json', R.length === ROTAS_ARQ.rotas.length && R.every((r, i) => r.k === ROTAS_ARQ.rotas[i].k));
  const r1 = R.find(r => r.k === 'rota-07-11-12');
  CS.filtrar({ rota: [r1.k] }); const a = CS.total();
  const cids = r1.cidades_k.filter(k => CS.CUBO.cidades.some(c => c.k === k));
  CS.filtrar({ cidade: cids }); const b = CS.total();
  t('filtro "Rota 07 a 11/12" = mesmas contagens que marcar as cidades da rota (' + a.n + ' clientes, ' + a.l + ' na lista)', a.n === b.n && a.l === b.l && a.n > 0, a.n + '/' + b.n);
  t('hash guarda rota=', (CS.filtrar({ rota: [r1.k] }), /rota=rota-07-11-12/.test(w.location.hash)));
  t('chip da rota aceso nos filtros e no cartao da rota', d.querySelector('#cs-f-rota .fc[data-val="rota-07-11-12"]').getAttribute('aria-pressed') === 'true' && d.querySelector('.rota[data-rota="rota-07-11-12"] .acoes button[data-dim=rota]').getAttribute('aria-pressed') === 'true');
  // gaveta com filtro de rota: so clientes da rota
  d.querySelector('.rota[data-rota="rota-07-11-12"] .acoes button[data-gv]').click();
  const esperado = CLARO.clientes.filter(c => c.rota === 'rota-07-11-12').length;
  t('"Ver as lojas" da rota abre as ' + esperado + ' lojas conhecidas da rota', d.querySelectorAll('#cs-gv-lista li[data-id]').length === esperado);
  const negs = CLARO.clientes.filter(c => c.rota === 'rota-07-11-12' && c.lista);
  t('as lojas da rota com lista da Hoje aparecem com a lista e o estado vivo', negs.length === r1.n_negocios_paulo && negs.every(c => [...d.querySelectorAll('#cs-gv-lista li[data-id]')].some(li => li.getAttribute('data-deal') === c.dealId && li.getAttribute('data-st') === c.status)));
  CS.fecharGaveta(); CS.limpar();
}
// ---------- (h) secao de rotas: datas e contagens ----------
{
  const sec = d.getElementById('cs-rotas'); t('secao Rotas existe e vem logo depois da Matriz (ordem: resumo, matriz, rotas, inadimplentes)', !!sec && sec.previousElementSibling && sec.previousElementSibling.id === 'cs-matriz');
  for (const r of ROTAS_ARQ.rotas) {
    const card = sec.querySelector(`.rota[data-rota="${r.k}"]`);
    t(`cartao ${r.k}: nome, periodo e negocios do Paulo (${r.n_negocios_paulo})`, card && card.textContent.includes(r.nome) && card.textContent.includes(r.periodo) && card.getAttribute('data-n') === String(r.n_negocios_paulo));
    t(`cartao ${r.k}: em cadencia ${r.por_status.em_cadencia} / na fila ${r.por_status.na_fila} / passou ${r.por_status.qualificado}`, (() => { const b = [...card.querySelectorAll('.nums div')].map(x => x.textContent); const cn = n => String(n) /* 07/12: contagem exata */; return b.some(x => x.startsWith('Em cadência') && x.endsWith(cn(r.por_status.em_cadencia))) && b.some(x => x.startsWith('Na fila') && x.endsWith(cn(r.por_status.na_fila))) && b.some(x => x.startsWith('Passou ao representante') && x.endsWith(cn(r.por_status.qualificado))); })());
    t(`cartao ${r.k}: links Hoje e Agendor`, !!card.querySelector('a[href="https://projetojlbv.com.br/hoje/paulo/"]') && !!card.querySelector('a[href="https://beta.agendor.com.br/funnels/916712"]'));
    t(`cartao ${r.k}: cidades como chips de filtro`, card.querySelectorAll('.cids .fc').length === r.cidades.length);
  }
  t('datas das rotas em dd/mm/aaaa', /07\/12\/2026 a 11\/12\/2026/.test(sec.textContent) && /14\/12\/2026 a 18\/12\/2026/.test(sec.textContent) && /sem data/.test(sec.textContent));
  t('texto explica que Ganho = passou ao representante, nao venda', /não é venda/.test(sec.textContent));
  // clicar numa cidade do cartao filtra a pagina
  const chip = sec.querySelector('.rota[data-rota="rota-07-11-12"] .cids .fc[data-val="uruacu"]'); chip.click();
  t('clicar em Uruaçu no cartao filtra a pagina por essa cidade', CS.FILT().cidade.includes('uruacu') && /uruacu/.test(w.location.hash));
  CS.limpar();
}
// ---------- Esconder lojas ----------
{
  CS.sair();
  t('Sair: apaga a senha da sessao e do localStorage; camada apagada, formulario volta, nada clicavel, sem nome no DOM', CS.DET() === null && d.getElementById('cs-entrar').hidden === false && d.querySelectorAll('.clk').length === 0 && !nomes.some(n => d.body.textContent.includes(n)) && (await new Promise(r => setTimeout(r, 100)), !(w.__perfil.get('cs-login') || new Map()).has('k')));
}
// ---------- segurado: nome claro e motivo em cada loja (Robert 06/12) ----------
{
  const dom6 = abrir(); const w6 = dom6.window; const d6 = w6.document; await w6.CS.destravar(senha);
  t('filtro/legenda explicam "Segurado" em palavras simples', /Segurado: não trabalhar agora/.test(d6.getElementById('cs-filtros').textContent) && /separaram para NÃO entrar na fila do Paulo agora/.test(d6.getElementById('cs-expl-segurado').textContent));
  w6.CS.abrirGaveta({ t: 'Todas' }); await new Promise(r => setTimeout(r, 50));
  const seg = CLARO.clientes.filter(c => c.status === 'segurado' || c.status === 'segurado_inadimplente');
  t('toda loja segurada mostra o motivo na gaveta (ou "motivo não registrado")', seg.length > 0 && seg.every(c => { const li = d6.querySelector('#cs-gv-lista li[data-id="' + c.id + '"] .gv-faixa.mot'); return li && li.textContent.includes(c.motivo) && c.motivo.length > 0; }));
  t('loja que nao esta segurada nao tem faixa de motivo', CLARO.clientes.filter(c => !c.status.startsWith('segurado')).every(c => !d6.querySelector('#cs-gv-lista li[data-id="' + c.id + '"] .gv-faixa.mot')));
  w6.CS.fecharGaveta();
}
// ---------- rodada 4: responsavel da rota, piso historico, secoes recolhiveis, cabecalho ao vivo, ficha com notas ----------
{
  const dom7 = abrir(); const w7 = dom7.window; const d7 = w7.document;
  t('cada cartao de rota diz "representante: <nome>" (nunca vazio) e o filtro de rota tambem', [...d7.querySelectorAll('.rota')].every(c => /representante: \S+/.test(c.querySelector('.per').textContent)) && [...d7.querySelectorAll('#cs-f-rota .fc')].every(b => /\(representante\)/.test(b.textContent)));
  t('cabecalho ao vivo: "Atualizado em dd/mm/aaaa às hh:mm (Agendor e planilha do financeiro de dd/mm/aaaa)"', /Atualizado em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2} \(Agendor e planilha do financeiro de \d{2}\/\d{2}\/\d{4}\)/.test(d7.getElementById('cs-atualizado').textContent));
  t('cabecalho 14/12: diz "Retrato do trabalho" (nunca "ao vivo") e, com dado de mais de 3 h, fica amarelo com a idade', (() => { const e = d7.getElementById('cs-atualizado'); const velho = e.classList.contains('velho'); return /Retrato do trabalho/.test(e.textContent) && !/ao vivo/i.test(e.textContent) && (velho === /Atenção: dado de \d+ (horas|dias) atrás/.test(e.textContent)); })());
  t('rotas 14/12: cada cartao tem a fase (Em curso/Próxima/Sem data/Encerrada) certa para hoje e vem na ordem Em curso, Próxima, Sem data, Encerrada', (() => { const cs = [...d7.querySelectorAll('#cs-rotas-grid .rota')]; const tx = ['Em curso', 'Próxima', 'Sem data', 'Encerrada']; const n = new Date(); const z = (x) => String(x).padStart(2, '0'); const hj = n.getFullYear() + '-' + z(n.getMonth() + 1) + '-' + z(n.getDate()); const R = ROTAS_ARQ.rotas; const certa = (r) => (!r.inicio || !r.fim) ? 2 : r.fim < hj ? 3 : r.inicio > hj ? 1 : 0; const fs = cs.map(c => +c.dataset.fase); return cs.length === R.length && cs.every(c => { const r = R.find(x => x.k === c.dataset.rota); const f = certa(r); return +c.dataset.fase === f && c.querySelector('.rfase').textContent === tx[f]; }) && fs.every((f, i) => i === 0 || fs[i - 1] <= f); })());
  t('taxas: bloco "piso historico" recolhido por padrao, com texto "SEM ninguem ligar" e "nao e um teto"', (() => { const e = d7.getElementById('cs-taxas-det'); return e && e.tagName === 'DETAILS' && !e.open && /SEM ninguém ligar \(piso histórico\)/.test(e.textContent) && /Não é um teto/.test(e.textContent) && !/Quanto voltou a comprar nos testes passados/.test(d7.body.textContent); })());
  t('comparacao piso x Paulo ao vivo existe nas ondas', /Piso histórico: cerca de \d+%/.test(d7.getElementById('cs-piso-vs').textContent) && /O trabalho do Paulo existe para ficar acima/.test(d7.getElementById('cs-piso-vs').textContent));
  t('"recuperavel" virou "referencia conservadora" nos rotulos visiveis', !/Recuperável em 90 dias|recuperável em 90 dias/.test(d7.body.textContent) && /Referência conservadora/.test(d7.getElementById('cs-kpis').textContent));
  t('detalhes viram secoes recolhiveis (details.rec), fechadas por padrao, com resumo de uma linha', ['cs-lotes', 'cs-ondas', 'cs-linhas-col', 'cs-comparar', 'cs-cobertura', 'cs-limites'].every(id => { const e = d7.getElementById(id); return e && e.tagName === 'DETAILS' && !e.open && e.querySelector('summary .rec-r').textContent.length > 10; }));
  d7.querySelector('#cs-indice a[href="#cs-lotes"]').click();
  t('link do indice abre a secao recolhida', d7.getElementById('cs-lotes').open === true);
  w7.CS.render();
  t('secao aberta continua aberta depois de um filtro/re-render', d7.getElementById('cs-lotes').open === true);
  d7.querySelector('#cs-kpis .kpi[data-ir]').click();
  t('numeros dos cartoes de resumo sao clicaveis sem senha (data-ir leva ao bloco)', [...d7.querySelectorAll('#cs-kpis .kpi')].every(k => k.hasAttribute('data-ir') || k.hasAttribute('data-gv')) && d7.querySelectorAll('[data-etapa][data-ir]').length > 0);
  // ficha com notas (camada cifrada)
  await w7.CS.destravar(senha); w7.CS.abrirGaveta({ t: 'Todas' }); await new Promise(r => setTimeout(r, 80));
  const comN = CLARO.clientes.filter(c => c.notas && c.notas.length), semN = CLARO.clientes.filter(c => (c.dealId || (c.vendeu && c.vendeu.dealId)) && c.notas === null);
  t('ficha: lojas com notas mostram "Notas do negocio (N)" em ordem cronologica com data dd/mm/aaaa hh:mm', comN.length > 0 && comN.every(c => { const li = d7.querySelector('#cs-gv-lista li[data-id="' + c.id + '"] details.gv-notas'); if (!li) return false; const ds = [...li.querySelectorAll('li b')].map(b => b.textContent); const ord = ds.map(q => q.slice(6, 10) + q.slice(3, 5) + q.slice(0, 2) + q.slice(11)); return ds.length === c.notas.length && ds.every(q => /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(q)) && ord.every((v, i) => i === 0 || ord[i - 1] <= v); }));
  t('ficha: negocio sem leitura de notas diz "Notas: nao lidas nesta atualizacao"', semN.every(c => /não lidas nesta atualização/.test(d7.querySelector('#cs-gv-lista li[data-id="' + c.id + '"] .gv-notas').textContent)));
  t('notas na camada: nenhum CNPJ/telefone/e-mail/URL nelas', !CLARO.clientes.some(c => (c.notas || []).some(n => /\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}|\(?\d{2}\)?\s?9?\d{4}-?\d{4}|@|https?:\/\//.test(n.t))));
  t('notas NAO estao no HTML publico (so no blob cifrado)', !comN.some(c => c.notas.some(n => n.t.length > 30 && HTML.includes(n.t.slice(0, 30)))));
  w7.CS.fecharGaveta();
}
// ---------- login duravel (revisao de seguranca 06/12): CryptoKey nao extraivel no IndexedDB, 30 dias; a senha nunca e gravada ----------
{
  const enc = CS.DATA.detalhe_cifrado;
  const com = (perfil, lixo) => new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/', beforeParse(x) { Object.defineProperty(x, 'crypto', { value: webcrypto, configurable: true }); x.TextEncoder = TextEncoder; x.TextDecoder = TextDecoder; x.__perfil = perfil; x.indexedDB = fakeIDB(perfil); if (lixo) { x.localStorage.setItem('cs-chave-v1', JSON.stringify({ s: senha, ate: Date.now() + 864e5 })); x.sessionStorage.setItem('cs-senha', senha); } } });
  const semear = (perfil, rec) => { perfil.set('cs-login', new Map([['k', rec]])); };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const ate = Date.now() + 10 * 864e5; const chave = await derivar(enc, senha);
  // chave valida destrava SEM senha
  const p1 = novoPerfil(); semear(p1, { key: chave, ate }); const a = com(p1); await espera(1500);
  t('chave valida (10 dias) no IndexedDB destrava sozinho, sem senha, e a faixa mostra a validade guardada', a.window.CS.DET() !== null && a.window.document.getElementById('cs-faixa').textContent.includes(new Date(ate).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })) && /neste computador/.test(a.window.document.getElementById('cs-faixa').textContent) && a.window.document.getElementById('cs-entrar').hidden === true);
  // expirada nao destrava e e apagada
  const p2 = novoPerfil(); semear(p2, { key: chave, ate: Date.now() - 1000 }); const e = com(p2); await espera(1500);
  t('chave EXPIRADA nao destrava e o registro e apagado', e.window.CS.DET() === null && !p2.get('cs-login').has('k') && e.window.document.getElementById('cs-entrar').hidden === false && /Só números/.test(e.window.document.getElementById('cs-faixa').textContent));
  // chave de outra senha (cofre republicado / senha trocada)
  const p3 = novoPerfil(); semear(p3, { key: await derivar(enc, senha + 'x'), ate }); const x = com(p3); await espera(1500);
  t('chave que nao abre o cofre nao destrava e e apagada (pede a senha de novo)', x.window.CS.DET() === null && !p3.get('cs-login').has('k'));
  // registro estragado
  const p4 = novoPerfil(); semear(p4, { key: 'lixo', ate }); const g = com(p4); await espera(1000);
  t('registro estragado nao quebra a pagina e e apagado', g.window.CS.DET() === null && !p4.get('cs-login').has('k'));
  // senha digitada grava so a chave; recarregar (mesmo perfil) destrava sem senha
  const p5 = novoPerfil(); const b = com(p5, true);
  t('storages antigos com a senha (versoes anteriores) sao apagados ao abrir', (await espera(300), b.window.localStorage.getItem('cs-chave-v1') === null && b.window.sessionStorage.getItem('cs-senha') === null));
  t('senha certa destrava e grava o registro', (await b.window.CS.destravar(senha)) === true && p5.get('cs-login').has('k'));
  const rec = p5.get('cs-login').get('k');
  t('registro = {key nao extraivel, ate}; a senha nao aparece em nenhum storage nem no registro', rec.key.extractable === false && Object.keys(rec).sort().join() === 'ate,key' && ![b.window.localStorage, b.window.sessionStorage].some(st => [...Array(st.length).keys()].some(i => st.getItem(st.key(i)).includes(senha))));
  const r2 = com(p5); await espera(1500);
  t('recarregar a pagina (mesmo perfil): destrava sem pedir senha', r2.window.CS.DET() !== null && !!r2.window.document.getElementById('cs-sair'));
  // (2) IndexedDB que falha ao gravar: faixa honesta
  const p6 = novoPerfil(); const f6 = com(p6); f6.window.indexedDB = { open() { const q = {}; setTimeout(() => q.onerror && q.onerror(), 0); return q; } };
  t('IndexedDB falha ao gravar: entra, mas a faixa diz "Entrou só nesta aba (o navegador não deixou guardar o login)" e NAO promete data', (await f6.window.CS.destravar(senha)) === true && f6.window.CS.DET() !== null && /Entrou só nesta aba \(o navegador não deixou guardar o login\)/.test(f6.window.document.getElementById('cs-faixa').textContent) && !/até \d{2}\/\d{2}\/\d{4}/.test(f6.window.document.getElementById('cs-faixa').textContent) && !!f6.window.document.getElementById('cs-sair'));
  // Sair
  r2.window.document.getElementById('cs-sair').click(); await espera(200);
  t('Sair apaga o registro do IndexedDB, volta a faixa cinza e o formulario', r2.window.CS.DET() === null && !p5.get('cs-login').has('k') && !r2.window.document.getElementById('cs-sair') && r2.window.document.getElementById('cs-entrar').hidden === false && /Só números: entre com a senha/.test(r2.window.document.getElementById('cs-faixa').textContent));
  const r3 = com(p5); await espera(1000);
  t('depois do Sair, recarregar NAO destrava', r3.window.CS.DET() === null);
}
// ---------- venda fechada (negocio GANHO com valor no Agendor; Robert 06/12) ----------
{
  const V = CLARO.clientes.filter(c => c.vendeu);
  t('camada traz ao menos 1 loja com vendeu {data, valor, dono, dealId, origem, fechou}', V.length >= 1 && V.every(c => c.vendeu.data && c.vendeu.valor > 0 && c.vendeu.dealId && c.vendeu.origem === 'arena' && /^(Paulo|representante \S+)$/.test(c.vendeu.fechou)));
  const dom4 = abrir(); const w4 = dom4.window; const d4 = w4.document; await w4.CS.destravar(senha);
  const rv = d4.getElementById('cs-res-vendas');
  t('cartao Resultados: "Vendas fechadas (N)" com R$ exato (com senha)', rv && new RegExp('Vendas fechadas \\(' + V.length + '\\)').test(rv.textContent) && rv.textContent.includes(V.reduce((a, c) => a + c.vendeu.valor, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })));
  const tr = d4.querySelector('#cs-res-tb tr[data-id="' + V[0].id + '"]');
  t('lista de resultados: loja, data dd/mm/aaaa, valor e quem fechou', tr && tr.textContent.includes(V[0].nome) && tr.textContent.includes(V[0].vendeu.data) && tr.textContent.includes(V[0].vendeu.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })) && tr.textContent.includes(V[0].vendeu.fechou.replace('representante ', '')) && !!tr.querySelector('.sit.vendeu'));
  { // 08/12/2026 (Robert #5171): venda que o PRÓPRIO Paulo fechou não 'passou ao representante'
    for (const c of V) { const r = d4.querySelector('#cs-res-tb tr[data-id="' + c.id + '"] td[data-l="Resultado"]'); const doPaulo = c.vendeu.direta || c.vendeu.fechou === 'Paulo';
      t('resultado de ' + c.nome + ': ' + (doPaulo ? '"Vendeu (o Paulo fechou)" e SEM "Passou ao representante"' : '"Vendeu"'), r && (doPaulo ? /Vendeu \(o Paulo fechou\)/.test(r.textContent) && !/Passou ao representante/.test(r.textContent) : /Vendeu/.test(r.textContent)), r && r.textContent); }
    const P = CLARO.clientes.filter(c => c.passou && !c.vendeu);
    if (P.length) { const r = d4.querySelector('#cs-res-tb tr[data-id="' + P[0].id + '"] td[data-l="Resultado"]'); t('quem só passou continua "Passou ao representante"', r && /Passou ao representante/.test(r.textContent), r && r.textContent); }
  }
  w4.CS.abrirGaveta({ id: V[0].id, t: 'x', s: '' }); await new Promise(r => setTimeout(r, 50));
  const fx = d4.querySelector('#cs-gv-lista li[data-id="' + V[0].id + '"] .gv-faixa[data-venda="vendeu"]');
  t('gaveta da loja: faixa verde "Vendeu · fechou: ... · data · R$"', fx && /fechou: /.test(fx.textContent) && fx.textContent.includes(V[0].vendeu.data) && /R\$ \d/.test(fx.textContent));
  w4.CS.fecharGaveta();
  const txt = w4.CS.textoLista([V[0]], 'Teste');
  t('texto copiado: "comprou: R$ ... em dd/mm/aaaa (fechou: ...)"', /comprou: R\$ [\d.,]+ em \d{2}\/\d{2}\/\d{4} \(fechou: /.test(txt));
  const dom5 = abrir(); const R5 = dom5.window.CS.RES;
  t('publico 07/12: vendeu_n EXATO no JSON (1 e 2 saem como 1 e 2, nunca "<3"); R$ publico so com 3+ lojas e multiplo de 100', R5.vendeu_n === V.length && (R5.vendeu_valor == null ? V.length < 3 : (V.length >= 3 && R5.vendeu_valor % 100 === 0)) && R5.vendeu_por_rota !== null && Object.values(R5.vendeu_por_rota).every(v => Number.isInteger(v) && v >= 0) /* 07/12: exato por rota */);
  const rp = dom5.window.document.getElementById('cs-res-vendas').textContent;
  t('publico 07/12: o cartao de CADA rota mostra a contagem EXATA de passou/comprou/vendeu (0, 1, 2...), sem "com a senha" e sem "<3"', dom5.window.CS.ROTAS.every(r => { const el = dom5.window.document.querySelector('.rota[data-rota="' + r.k + '"] .vendr'); return !!el && !/com a senha|<3/.test(el.textContent) && +el.dataset.vendeu === V.filter(c => c.rota === r.k).length && +el.dataset.passou === R5.por_rota[r.k].passou && +el.dataset.comprou === R5.por_rota[r.k].comprou; }));
  { await dom4.window.CS.destravar(senha); const nRota = V.filter(c => c.rota === V[0].rota).length; const tx = d4.querySelector('.rota[data-rota="' + V[0].rota + '"] .vendr').textContent;
    t('com senha o cartao da rota mostra o numero exato (' + nRota + ' vendeu na rota ' + V[0].rota + '; 15/12: antes o teste fixava "1", e a rota passou a ter mais vendas)', new RegExp('\\b' + nRota + (nRota === 1 ? ' vendeu\\b' : ' venderam\\b')).test(tx), tx); }
  t('publico 07/12: R$ das vendas oculto com menos de 3 lojas (so R$; a contagem e exata)', V.length >= 3 || /oculto|R\$ 0/.test(rp));
}
{ const domR = abrir(); const wR = domR.window; await wR.CS.destravar(senha); wR.CS.abrirGaveta({ t: 'Todas' }); await new Promise(r => setTimeout(r, 80)); const gv = wR.document.getElementById('cs-gv-lista').textContent;
  t('17/12 (regra do diretor): nenhuma ficha da gaveta cita boleto, 24/11, "a conferir" ou OMIE ligado a atraso', !/boleto|24\/11|a conferir/i.test(gv) && !/omie[^.]{0,60}(atraso|vencid|inadimpl)/i.test(gv) && CLARO.clientes.every(c => !(c.inad && c.inad.situacao === 'a_conferir'))); }
console.log(`t_gaveta: ${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
