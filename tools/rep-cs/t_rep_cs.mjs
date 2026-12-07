// Testes da página rep/cs (lojas qualificadas pelo Paulo, para o representante em rota).
// Uso: CS_JSDOM=/private/tmp/jsd/node_modules node tools/rep-cs/t_rep_cs.mjs   (a parte de 390 px usa o Chromium headless do playwright-core; sem ele, avisa e pula)
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path';
const req = createRequire((process.env.CS_JSDOM || '/private/tmp/jsd/node_modules') + '/x.js');
const { JSDOM } = req('jsdom');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const HTML = fs.readFileSync(ROOT + '/rep/cs/index.html', 'utf8');
let ok = 0, bad = 0;
const t = (nome, cond, extra = '') => { if (cond) ok++; else { bad++; console.log('FALHOU:', nome, extra); } };

const loja = (i, o = {}) => ({ dealId: 1000 + i, repasseDealId: 2000 + i, nome: 'Farmácia Modelo ' + i, cidade: 'Uruaçu', cidadeK: 'uruacu', uf: 'GO', endereco: 'AVENIDA TOCANTINS, 211, CENTRO', cep: '76400000',
  telefones: [{ numero: '(62) 99999-000' + (i % 10), digitos: '556299990000' + (i % 10), tipo: 'WhatsApp', wa: true }, { numero: '(62) 3000-0001', digitos: '556230000001', tipo: 'Fixo', wa: false }],
  contato: { nome: 'Maria Modelo', cargo: 'Sócio-Administrador' }, passouEm: '04/12/2026', valor: null, notaPaulo: { texto: 'Pediu a visita do representante.', em: '04/12/2026' }, incompleto: false, rotaK: 'rota-07-11-12', ...o });
const base = (grupos, extra = {}) => ({ ok: true, rep: 'WASHINGTON', rota: { k: 'rota-07-11-12', nome: 'Rota 07 a 11/12', periodo: '07/12/2026 a 11/12/2026', inicio: '2026-12-07', fim: '2026-12-11', cidades: grupos.map(g => g.cidade) },
  rotaAuto: true, rotaMotivo: 'em_curso', hoje: '2026-12-08', rotas: [{ k: 'rota-07-11-12', nome: 'Rota 07 a 11/12', periodo: '07/12/2026 a 11/12/2026', n: grupos.reduce((a, g) => a + g.lojas.length, 0) }, { k: 'rota-14-18-12', nome: 'Rota 14 a 18/12', periodo: '14/12/2026 a 18/12/2026', n: 0 }],
  grupos, foraDasRotas: [], totalNaRota: grupos.reduce((a, g) => a + g.lojas.length, 0), totalGeral: 0, atualizadoEm: '2026-12-08T13:07:00.000Z', atualizadoHHMM: '10:07', idadeMin: 0, fresco: true, dadosVelhos: false, erroAgendor: null, ...extra });

async function abrir(respostas, { ls = {} } = {}) {
  const calls = []; let i = 0;
  const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://projetojlbv.com.br/rep/cs/', beforeParse(w) {
    for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
    w.fetch = async (url, init) => { calls.push({ url, init }); const r = respostas[Math.min(i++, respostas.length - 1)]; if (r instanceof Error) throw r; return { status: r.status, json: async () => { if (r.semJson) throw new Error('x'); return r.body; } }; };
  } });
  await new Promise(r => setTimeout(r, 60));
  return { w: dom.window, d: dom.window.document, calls };
}
const texto = (d) => { const c = d.body.cloneNode(true); c.querySelectorAll('script').forEach(e => e.remove()); return c.textContent.replace(/\s+/g, ' '); };

// 1) 30 lojas, em 3 cidades; ordem das cidades = ordem da rota
{
  const g = [{ cidade: 'Mara Rosa', lojas: Array.from({ length: 10 }, (_, i) => loja(i, { cidade: 'Mara Rosa' })) }, { cidade: 'Campinorte', lojas: [] }, { cidade: 'Uruaçu', lojas: Array.from({ length: 20 }, (_, i) => loja(100 + i)) }];
  const { d, calls } = await abrir([{ status: 200, body: base(g) }]);
  t('30 lojas: 30 cartões', d.querySelectorAll('article.card').length === 30);
  t('cidades na ordem da rota', [...d.querySelectorAll('.cidade h2')].map(h => h.textContent).join('|') === 'Mara Rosa|Campinorte|Uruaçu');
  t('cidade sem loja diz que não há', /Nenhuma loja qualificada nesta cidade ainda/.test(texto(d)));
  t('contador "30 lojas · atualizado às 10:07"', d.getElementById('status-txt').textContent === '30 lojas · atualizado às 10:07', d.getElementById('status-txt').textContent);
  t('cabeçalho pedido', /Sucesso do Cliente · lojas qualificadas pelo Paulo/.test(d.querySelector('h1').textContent));
  t('chamou /cs?rep=WASHINGTON&rota=auto com Bearer no cabeçalho (nunca token na URL)', calls[0].url.includes('/cs?rep=WASHINGTON&rota=auto') && /^Bearer \S{16,}$/.test(calls[0].init.headers.Authorization) && !/token|Bearer/i.test(calls[0].url));
  const c = d.querySelector('article.card');
  t('endereço com link para o mapa', /google\.com\/maps\/search\/\?api=1&query=AVENIDA%20TOCANTINS/.test(c.querySelector('a.end').href));
  t('telefone com link tel:', c.querySelector('a.lig').href.startsWith('tel:+556299990000'));
  t('botão WhatsApp só no celular (1 de 2 telefones)', c.querySelectorAll('a.zap').length === 1 && c.querySelector('a.zap').href.startsWith('https://wa.me/556299990000'));
  t('contato, data dd/mm/aaaa e nota expansível', /Maria Modelo/.test(c.textContent) && /04\/12\/2026/.test(c.textContent) && !!c.querySelector('details summary') && c.querySelector('details').open === false);
  t('links externos com rel noopener', [...d.querySelectorAll('a[target=_blank]')].every(a => /noopener/.test(a.rel)));
  t('seletor de rota: em curso + rotas + fora', [...d.querySelectorAll('#sel-rota option')].map(o => o.value).join() === 'auto,rota-07-11-12,rota-14-18-12,fora');
  t('nunca "rep" como palavra solta ao usuário', !/\brep\b/i.test(texto(d)));
  t('sem CNPJ/e-mail na tela', !/cnpj|@/i.test(texto(d)));
}
// 2) 0 lojas (Agendor respondeu OK): não é erro
{
  const { d } = await abrir([{ status: 200, body: base([{ cidade: 'Mara Rosa', lojas: [] }, { cidade: 'Uruaçu', lojas: [] }]) }]);
  t('0 lojas: contador "0 lojas"', /^0 lojas · atualizado às 10:07$/.test(d.getElementById('status-txt').textContent));
  t('0 lojas: sem cartão e sem aviso de erro', d.querySelectorAll('article.card').length === 0 && !d.querySelector('.aviso'));
}
// 3) 1 loja: singular, sem valor, sem telefone, sem nota
{
  const l = loja(1, { telefones: [], notaPaulo: null, endereco: null, cidade: null, uf: null, contato: null, valor: 2500, incompleto: true });
  const { d } = await abrir([{ status: 200, body: base([{ cidade: 'Uruaçu', lojas: [l] }]) }]);
  t('1 loja no singular', /^1 loja · /.test(d.getElementById('status-txt').textContent));
  t('sem telefone/endereço/nota: textos honestos', /Sem telefone cadastrado/.test(texto(d)) && /Endereço não cadastrado/.test(texto(d)) && /não deixou nota/.test(texto(d)));
  t('valor aparece quando existe', /R\$\s?2\.500,00/.test(texto(d)));
  t('dado incompleto avisado', /Alguns dados não carregaram/.test(texto(d)));
}
// 4) cidade sem rota -> opção "Fora das rotas"
{
  const fora = [loja(7, { cidade: 'Cidade Nova', rotaK: null }), loja(8, { cidade: 'Cidade Nova', rotaK: null }), loja(9, { cidade: null, rotaK: null })];
  const { d, w } = await abrir([{ status: 200, body: base([{ cidade: 'Uruaçu', lojas: [loja(1)] }], { foraDasRotas: fora }) }]);
  const sel = d.getElementById('sel-rota'); t('opção "Fora das rotas · 3"', [...sel.options].some(o => o.value === 'fora' && /· 3$/.test(o.textContent)));
  sel.value = 'fora'; sel.dispatchEvent(new w.Event('change'));
  await new Promise(r => setTimeout(r, 30));
  t('fora das rotas: agrupa por cidade, inclui "Cidade não cadastrada"', [...d.querySelectorAll('.cidade h2')].map(h => h.textContent).join('|') === 'Fora das rotas|Cidade Nova|Cidade não cadastrada', [...d.querySelectorAll('.cidade h2')].map(h => h.textContent).join('|'));
  t('fora das rotas: 3 cartões e contador 3', d.querySelectorAll('article.card').length === 3 && /^3 lojas/.test(d.getElementById('status-txt').textContent));
}
// 5) erro do servidor sem cache -> erro claro, nunca "0 lojas"
{
  const { d } = await abrir([{ status: 502, body: { ok: false, erro: 'agendor_indisponivel', mensagem: 'O Agendor não respondeu e ainda não há dados guardados. Tente de novo em alguns instantes.' } }]);
  t('erro: mensagem do servidor e botão Tentar de novo', /O Agendor não respondeu e ainda não há dados guardados/.test(texto(d)) && !!d.getElementById('btn-de-novo'));
  t('erro: nada de cartões nem "0 lojas"; e a página diz que vai tentar sozinha (07/12: 8 s, 1 de 5)', d.querySelectorAll('article.card').length === 0 && !/\b0 lojas\b/.test(texto(d)) && /^Sem dados · tentando de novo em 8 s \(1 de 5\)$/.test(d.getElementById('status-txt').textContent) && d.defaultView.CSREP.estado.tent === 1 && !!d.defaultView.CSREP.estado.retryTm, d.getElementById('status-txt').textContent);
  t('erro: bolinha vermelha', d.getElementById('dot').className === 'err');
}
// 6) rede fora, com cópia do último acesso no aparelho
{
  const ult = base([{ cidade: 'Uruaçu', lojas: [loja(1)] }]);
  const { d } = await abrir([new Error('Failed to fetch')], { ls: { lifeb_cs_rep_ultimo: JSON.stringify(ult) } });
  t('sem rede: mostra a cópia do aparelho ROTULADA com a hora', d.querySelectorAll('article.card').length === 1 && /Mostrando dados de 10:07 \(sem conexão\)/.test(texto(d)));
  const { d: d2 } = await abrir([new Error('Failed to fetch')]);
  t('sem rede e sem cópia: erro honesto', /Sem conexão com o servidor/.test(texto(d2)) && d2.querySelectorAll('article.card').length === 0);
}
// 7) Agendor fora mas servidor devolve cache velho
{
  const { d } = await abrir([{ status: 200, body: base([{ cidade: 'Uruaçu', lojas: [loja(1)] }], { dadosVelhos: true, erroAgendor: 'x', fresco: false, atualizadoHHMM: '09:40' }) }]);
  t('"mostrando dados de 09:40 (o Agendor não respondeu)"', /Mostrando dados de 09:40 \(o Agendor não respondeu\)/.test(texto(d)) && d.getElementById('dot').className === 'vel');
}
// 8) 401 / resposta sem JSON
{
  const { d } = await abrir([{ status: 401, body: { ok: false, erro: 'token invalido' } }]);
  t('401: pede link novo, sem cartões', /Acesso negado/.test(texto(d)) && d.querySelectorAll('article.card').length === 0);
  const { d: d2 } = await abrir([{ status: 500, semJson: true }]);
  t('500 sem JSON: erro, não quebra', /Não foi possível carregar as lojas agora/.test(texto(d2)));
}
// 9) Atualizar = &atualizar=1, e o texto vem escapado (sem HTML injetado)
{
  const xss = loja(1, { nome: '<img src=x onerror=window.__pwn=1>', notaPaulo: { texto: '<script>window.__pwn=1</script>', em: null }, cidade: '"><b>' });
  const { d, w, calls } = await abrir([{ status: 200, body: base([{ cidade: 'Uruaçu', lojas: [xss] }]) }, { status: 200, body: base([{ cidade: 'Uruaçu', lojas: [] }]) }]);
  t('HTML do dado é escapado', !w.__pwn && !d.querySelector('article img') && /<img src=x/.test(d.querySelector('h3').textContent));
  d.getElementById('btn-atualizar').click(); await new Promise(r => setTimeout(r, 40));
  t('Atualizar pede &atualizar=1', calls.length === 2 && /&atualizar=1/.test(calls[1].url));
  t('depois de atualizar o contador volta a 0 lojas', /^0 lojas/.test(d.getElementById('status-txt').textContent));
}
// 10) token por #t= (opcional) vai para o cabeçalho e some da barra de endereço
{
  const calls = []; const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://projetojlbv.com.br/rep/cs/#t=abcdefghijklmnop1234', beforeParse(w) { w.fetch = async (u, i) => { calls.push(i); return { status: 200, json: async () => base([]) }; }; } });
  await new Promise(r => setTimeout(r, 40));
  t('#t= usado no Authorization e removido da URL', calls[0].headers.Authorization === 'Bearer abcdefghijklmnop1234' && dom.window.location.hash === '');
}
// 11) estrutura / privacidade do arquivo
t('noindex + lang pt-BR + viewport', /noindex/.test(HTML) && /lang="pt-BR"/.test(HTML) && /width=device-width/.test(HTML));
t('modo escuro por tokens (media + data-theme)', /prefers-color-scheme: dark/.test(HTML) && /data-theme="dark"/.test(HTML) && /data-theme="light"/.test(HTML));
t('sem telefone/CNPJ/e-mail embutidos na página', !/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}|\(\d{2}\)\s?\d{4,5}-\d{4}|@[a-z0-9-]+\.[a-z]/i.test(HTML));
t('nunca cita Cleomar', !/cleomar/i.test(HTML));
t('token só no cabeçalho Authorization (nunca na URL)', !/\?[^'"]*token=|[?&]t=['"+]/.test(HTML.replace(/\[#&\]t=/g, '')));

// 12) 390 px sem rolagem lateral (layout de verdade, Chromium headless) com 30 lojas e textos longos
let layout = 'pulado';
try {
  const { chromium } = createRequire((process.env.PW_DIR || '/Users/robertmarques/.npm/_npx/e41f203b7505f1fb/node_modules') + '/x.js')('playwright-core');
  const EXE = process.env.CHROMIUM_EXE || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell';
  if (fs.existsSync(EXE)) {
    const b = await chromium.launch({ executablePath: EXE, args: ['--disable-gpu'] });
    for (const cenario of ['claro', 'escuro']) {
      const pg = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: cenario === 'escuro' ? 'dark' : 'light' });
      const longas = Array.from({ length: 30 }, (_, i) => loja(i, { nome: 'Drogaria Comercio de Produtos Farmaceuticos e Perfumaria Muito Longo Nome Ltda ' + i, endereco: 'AVENIDA PRESIDENTE JUSCELINO KUBITSCHEK DE OLIVEIRA, 1234567, CENTRO, ESQ. C/AV.GETULIO VARGAS SALA 3', notaPaulo: { texto: 'Texto'.repeat(80) + ' ' + 'x'.repeat(120), em: '04/12/2026' } }));
      const corpo = JSON.stringify(base([{ cidade: 'Terezópolis de Goiás e Região Muito Longa', lojas: longas }]));
      await pg.route('**/lifeb-rep-painel.robert131196.workers.dev/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: corpo }));
      await pg.route('https://fonts.googleapis.com/**', r => r.abort());
      await pg.goto('file://' + ROOT + '/rep/cs/index.html'); await pg.waitForSelector('article.card');
      const m = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bw: document.body.scrollWidth, cards: document.querySelectorAll('article.card').length,
        estoura: [...document.querySelectorAll('article, article *')].filter(e => e.getBoundingClientRect().right > 391).length, bg: getComputedStyle(document.body).backgroundColor }));
      t(`390 px (${cenario}): sem rolagem lateral (scrollWidth ${m.sw} <= 390) e nada passa da borda (${m.estoura})`, m.sw <= 390 && m.bw <= 390 && m.estoura === 0 && m.cards === 30, JSON.stringify(m));
      t(`modo ${cenario}: fundo de acordo`, cenario === 'escuro' ? m.bg === 'rgb(20, 16, 28)' : m.bg === 'rgb(244, 242, 248)', m.bg);
      if (process.env.CS_SHOT && cenario === 'claro') await pg.screenshot({ path: process.env.CS_SHOT + '/rep_cs_390.png', fullPage: false });
      await pg.close();
    }
    await b.close(); layout = 'executado';
  }
} catch (e) { console.log('AVISO: parte de layout não rodou:', e.message.split('\n')[0]); layout = 'erro: ' + e.message.split('\n')[0]; }
console.log(`layout 390 px: ${layout}`);
console.log(`\n=== RESULTADO rep/cs: ${ok} passou / ${bad} falhou ===`);
process.exit(bad ? 1 : 0);
