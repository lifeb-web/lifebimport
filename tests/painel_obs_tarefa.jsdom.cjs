// 23/12/2026 (caso Natanael): depois de salvar uma observação, o cartão pergunta o que fazer com a tarefa vencida/de hoje.
// Rede toda simulada (nenhuma chamada real). jsdom: JSDOM_PATH=/caminho/para/node_modules/jsdom node tests/painel_obs_tarefa.jsdom.cjs
const fs = require('fs'); const path = require('path');
const { JSDOM, VirtualConsole } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'rep', 'dash', 'natanael', 'index.html'), 'utf8');
let ok = 0, bad = 0; const chk = (n, c, x) => { if (c) { ok++; console.log('✅', n); } else { bad++; console.log('❌', n, x === undefined ? '' : JSON.stringify(x)); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = (status, body) => new Response(JSON.stringify(body), { status });
const hoje = new Date(Date.now() - 3 * 3600000);
const ymd = (d) => d.toISOString().slice(0, 10);
const dia = (delta) => ymd(new Date(hoje.getTime() + delta * 86400000)) + 'T09:00:00';
const br = (s) => s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);
function leads(tarefa) { return [{ dealId: 111, titulo: 'Drogaria Teste', empresa: 'Drogaria Teste', nome: 'Ana', bucket: 'aguardando', obsRep: '', valorPotencial: 1000, segmento: 'Drogaria', tarefaAberta: tarefa }]; }
async function nova(tarefa) {
  const posts = []; const errors = []; const vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(String(e.message || e).slice(0, 200)));
  const handler = async (url, o = {}) => {
    if (url.includes('/leads')) return R(200, { ok: true, leads: leads(tarefa) });
    if (url.includes('/metrics') || url.includes('/historico')) return R(200, { ok: true, ganhos: 0, valorVendido: 0, ticketMedio: 0, itens: [], historico: [] });
    if (o.method === 'POST') { const b = JSON.parse(o.body); posts.push({ path: new URL(url).pathname, body: b }); return R(200, { ok: true, dealId: b.dealId, pending: true }); }
    return R(200, { ok: true });
  };
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://projetojlbv.com.br/rep/dash/natanael/', virtualConsole: vc, beforeParse(w) {
    w.fetch = async (u, o) => handler(String(u), o);
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {}; w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.OneSignal = undefined;
  } });
  await sleep(1500);
  return { w: dom.window, posts, errors, dom };
}
async function anotar(w, texto) {
  const ta = w.document.getElementById('obs-111'); ta.value = texto;
  w.saveObs(111); await sleep(50); await w._flushJanelasPendentes(); await sleep(200);
}
const pergunta = (w) => w.document.querySelector('.lead-card[data-row="111"] .lc-pergunta-tarefa');
(async () => {
  const venc = dia(-5);
  { const { w, posts, errors } = await nova({ id: 5001, texto: 'Ligar pro cliente', tipo: 'Ligação', dueDate: venc });
    chk('1 página sobe sem exceção', errors.length === 0, errors);
    chk('1b antes de anotar não há pergunta', !pergunta(w));
    await anotar(w, 'falei com ele, vai pensar');
    const q = pergunta(w);
    chk('2 observação com tarefa vencida: o cartão oferece a escolha', !!q);
    const txt = q ? q.textContent : '';
    chk('2b texto: "Observação salva. E a tarefa ..." com a data dd/mm/aaaa', /Observação salva\. E a tarefa "Ligar pro cliente" \(venceu em /.test(txt) && txt.includes(br(venc)), txt);
    chk('2c três botões grandes', q && [...q.querySelectorAll('button')].map(b => b.textContent).join('|') === 'Concluir|Reagendar|Deixar aberta');
    chk('2d só a observação foi enviada; a tarefa NÃO foi concluída sozinha', posts.length === 1 && posts[0].path === '/obs', posts);
    chk('2e o texto não tem "rep" nem travessão', !/\brep\b/i.test(txt) && !/[—–]/.test(txt));
    w.document.querySelector('.lc-pt-btn.concluir').click(); await sleep(50); await w._flushJanelasPendentes(); await sleep(200);
    const fin = posts.filter(p => p.path === '/task/finish');
    chk('3 botão Concluir: chama /task/finish da tarefa certa, com a observação como relato (Ligação)', fin.length === 1 && fin[0].body.taskId === 5001 && fin[0].body.observacao === 'falei com ele, vai pensar', fin);
    chk('3b a pergunta some', !pergunta(w)); }
  { const { w, posts } = await nova({ id: 5001, texto: 'Ligar pro cliente', tipo: 'Ligação', dueDate: venc });
    await anotar(w, 'sem resposta');
    w.document.querySelector('.lc-pt-btn.reagendar').click(); await sleep(100); await w._flushJanelasPendentes();
    const rsp = w.document.getElementById('rsp-111');
    chk('4 botão Reagendar: abre o reagendar que já existe no cartão', !!rsp && rsp.classList.contains('visible'));
    chk('4b nada concluído', !posts.some(p => p.path === '/task/finish'));
    chk('4c a pergunta some', !pergunta(w)); }
  { const { w, posts } = await nova({ id: 5001, texto: 'Ligar pro cliente', tipo: 'Ligação', dueDate: venc });
    await anotar(w, 'ok');
    w.document.querySelector('.lc-pt-btn.deixar').click(); await sleep(100); await w._flushJanelasPendentes();
    chk('5 botão Deixar aberta: nada é enviado além da observação', posts.length === 1 && posts[0].path === '/obs', posts);
    chk('5b a pergunta some e a tarefa continua no cartão', !pergunta(w) && w.document.body.textContent.includes('Ligar pro cliente')); }
  { const { w } = await nova({ id: 5002, texto: 'Mandar tabela', tipo: 'Outros', dueDate: dia(0) });
    await anotar(w, 'mandei');
    chk('6 tarefa de hoje: pergunta com "vence hoje"', !!pergunta(w) && /vence hoje/.test(pergunta(w).textContent)); }
  { const { w, posts } = await nova({ id: 5003, texto: 'Retornar', tipo: 'Outros', dueDate: dia(+6) });
    await anotar(w, 'nota');
    chk('7 tarefa no futuro: sem pergunta (como hoje)', !pergunta(w) && posts.length === 1); }
  { const { w, posts } = await nova(null);
    await anotar(w, 'nota sem tarefa');
    chk('8 sem tarefa aberta: sem pergunta, só a observação', !pergunta(w) && posts.length === 1 && posts[0].path === '/obs'); }
  { const { w, posts } = await nova({ id: 5004, texto: '<img src=x onerror=window.__x=1>', tipo: 'Outros', dueDate: venc });
    await anotar(w, 'x');
    chk('9 texto da tarefa é escapado (sem HTML injetado)', !!pergunta(w) && !pergunta(w).querySelector('img') && w.__x === undefined); }
  console.log(`\n=== RESULTADO painel_obs_tarefa: ${ok} passou / ${bad} falhou ===`); process.exit(bad ? 1 : 0);
})();
