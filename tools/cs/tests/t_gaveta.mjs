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
let ok = 0, bad = 0;
const t = (nome, cond, extra = '') => { if (cond) ok++; else { bad++; console.log('FALHOU:', nome, extra); } };
const abrir = (hash = '') => {
  const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/' + hash, beforeParse(w) {
    Object.defineProperty(w, 'crypto', { value: webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; } });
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
  t('formulario Entrar visivel; botao Esconder escondido', d.getElementById('cs-entrar').hidden === false && d.getElementById('cs-sair').hidden === true);
  t('chip diz para entrar com a senha', /entre com a senha/.test(d.getElementById('cs-chip-lojas').textContent));
  t('nada clicavel sem senha (nenhum .clk, nenhum role=button em data-gv)', d.querySelectorAll('.clk').length === 0 && d.querySelectorAll('[data-gv][role=button]').length === 0);
  t('gaveta e veu escondidos', d.getElementById('cs-gaveta').hidden && d.getElementById('cs-veu').hidden);
  const td = d.querySelector('#cs-mx td[data-n]:not([data-n="0"])'); td.click();
  t('clicar na celula sem senha nao abre nada', d.getElementById('cs-gaveta').hidden && !CS.GAV().aberta);
  // (b) senha errada
  const errada = await CS.destravar(senha + 'x');
  t('senha errada: destravar devolve false e nada muda', errada === false && CS.DET() === null && d.getElementById('cs-entrar').hidden === false);
  // formulario com senha errada mostra mensagem
  d.getElementById('cs-senha').value = 'nao-e-essa-123456'; d.getElementById('cs-entrar').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 400));
  t('formulario: senha errada mostra "Senha não confere."', /Senha não confere/.test(d.getElementById('cs-entrar-msg').textContent));
  t('mensagem de senha errada orienta (maiusculas; espacos ignorados)', /mai[uú]sculas/.test(d.getElementById('cs-entrar-msg').textContent) && /espaços/.test(d.getElementById('cs-entrar-msg').textContent));
  t('depois de errar, o foco volta ao campo da senha', d.activeElement === d.getElementById('cs-senha'));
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
  d.getElementById('cs-senha').value = senha + ' '; d.getElementById('cs-entrar').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  t('ao enviar, mostra "Conferindo a senha…" imediatamente (classe aguarde, nao vermelho)', /Conferindo a senha/.test(d.getElementById('cs-entrar-msg').textContent) && d.getElementById('cs-entrar-msg').classList.contains('aguarde') && d.getElementById('cs-entrar-bt').disabled === true);
  for (let i = 0; i < 50 && d.getElementById('cs-entrar').hidden === false; i++) await new Promise(r => setTimeout(r, 100));
  t('formulario com espaco no fim: entrou (formulario escondido, mensagem limpa, botao reativado, campo vazio)', d.getElementById('cs-entrar').hidden === true && d.getElementById('cs-entrar-msg').textContent === '' && !d.getElementById('cs-entrar-msg').classList.contains('aguarde') && d.getElementById('cs-entrar-bt').disabled === false && d.getElementById('cs-senha').value === '');
  t('senha guardada na sessao SEM o espaco', w.sessionStorage.getItem('cs-senha') === senha);
}
{
  // navegador sem WebCrypto (http, webview antigo): a mensagem diz o que fazer em vez de "Senha não confere"
  const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/', beforeParse(w) {
    Object.defineProperty(w, 'crypto', { value: {}, configurable: true }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; } });
  const w = dom.window; const d = w.document; const CS = w.CS;
  t('sem WebCrypto: destravar devolve false', (await CS.destravar(senha)) === false && CS.DET() === null);
  d.getElementById('cs-senha').value = senha; d.getElementById('cs-entrar').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 300));
  t('sem WebCrypto: mensagem manda abrir no Safari/Chrome por https (nao diz "Senha não confere")', /Safari|Chrome/.test(d.getElementById('cs-entrar-msg').textContent) && /https/.test(d.getElementById('cs-entrar-msg').textContent) && !/Senha não confere/.test(d.getElementById('cs-entrar-msg').textContent));
}

// ---------- (b) ABERTA com a senha certa ----------
const dom = abrir(); const w = dom.window; const d = w.document; const CS = w.CS;
const okSenha = await CS.destravar(senha);
t('senha certa destrava (WebCrypto PBKDF2 + AES-GCM)', okSenha === true && CS.DET() && CS.DET().clientes.length === CLARO.clientes.length);
t('camada decifrada == arquivo em claro', JSON.stringify(CS.DET()) === JSON.stringify(CLARO));
t('formulario escondido, botao Esconder visivel, chip "Lojas visíveis"', d.getElementById('cs-entrar').hidden === true && d.getElementById('cs-sair').hidden === false && /Lojas visíveis/.test(d.getElementById('cs-chip-lojas').textContent));
t('senha guardada so na sessao (sessionStorage), nunca em localStorage', w.sessionStorage.getItem('cs-senha') === senha && w.localStorage.getItem('cs-senha') === null);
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
  t('N da gaveta = "Na lista" da linha F5 na pagina', String(tr.getAttribute('data-l')) === String(esperado) || tr.getAttribute('data-l') === '<3');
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
  const sec = d.getElementById('cs-rotas'); t('secao Rotas existe e vem logo depois dos KPIs', !!sec && sec.previousElementSibling && sec.previousElementSibling.id === 'cs-kpis');
  for (const r of ROTAS_ARQ.rotas) {
    const card = sec.querySelector(`.rota[data-rota="${r.k}"]`);
    t(`cartao ${r.k}: nome, periodo e negocios do Paulo (${r.n_negocios_paulo})`, card && card.textContent.includes(r.nome) && card.textContent.includes(r.periodo) && card.getAttribute('data-n') === String(r.n_negocios_paulo));
    t(`cartao ${r.k}: em cadencia ${r.por_status.em_cadencia} / na fila ${r.por_status.na_fila} / passou ${r.por_status.qualificado}`, (() => { const b = [...card.querySelectorAll('.nums div')].map(x => x.textContent); const cn = n => (n > 0 && n < 3) ? '<3' : String(n); return b.some(x => x.startsWith('Em cadência') && x.endsWith(cn(r.por_status.em_cadencia))) && b.some(x => x.startsWith('Na fila') && x.endsWith(cn(r.por_status.na_fila))) && b.some(x => x.startsWith('Passou ao representante') && x.endsWith(cn(r.por_status.qualificado))); })());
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
  t('Esconder: camada apagada, formulario volta, nada clicavel, sem nome no DOM', CS.DET() === null && d.getElementById('cs-entrar').hidden === false && d.querySelectorAll('.clk').length === 0 && !nomes.some(n => d.body.textContent.includes(n)) && w.sessionStorage.getItem('cs-senha') === null);
}
// ---------- senha lembrada na sessao ----------
{
  const dom2 = abrir(); const w2 = dom2.window; w2.sessionStorage.setItem('cs-senha', senha);
  const dom3 = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/dash/cs/', beforeParse(x) { Object.defineProperty(x, 'crypto', { value: webcrypto, configurable: true }); x.TextEncoder = TextEncoder; x.TextDecoder = TextDecoder; x.sessionStorage.setItem('cs-senha', senha); } });
  await new Promise(r => setTimeout(r, 1500));
  t('senha na sessionStorage destrava sozinha ao recarregar', dom3.window.CS.DET() !== null && dom3.window.document.getElementById('cs-sair').hidden === false);
}
console.log(`t_gaveta: ${ok} ok, ${bad} falhas`); process.exit(bad ? 1 : 0);
