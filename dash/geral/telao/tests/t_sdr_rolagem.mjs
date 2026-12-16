// TESTE · rolagem por paginas dos cartoes do SDR no telao (Etapas da cadencia = s2-etapas-cb, Motivos de perda = s2-mot-list).
// 1) POSICAO SOBREVIVE AO REDESENHO: a aba SDR e redesenhada a cada 20 s (SDR2.render recria o HTML); rolar para a ultima pagina,
//    chamar SDR2.render() e conferir que o scrollTop NAO voltou ao topo (e que o elemento foi mesmo recriado).
// 2) NENHUMA LINHA CORTADA NO TOPO em nenhuma pagina da rolagem (nem pela metade sob o cabecalho fixo); a linha parcial na borda de baixo continua inteira no topo da pagina seguinte e so e contada, com os dados da fixture e com
//    um conjunto sintetico maior (linhas clonadas). uso: node t_sdr_rolagem.mjs [W H]  (sem args: 1920x1080 e 1366x768)
import { abrir, ir, per, ori, pagina } from './telao_lib.mjs';
const FORM = process.argv[2] ? [[+process.argv[2], +process.argv[3]]] : [[1920, 1080], [1366, 768]];
const ALVOS = [['s2-etapas-cb', 2], ['s2-mov-cb', 2], ['s2-cruz-cb', 2], ['s2-mot-list', 3]];
// ids que PRECISAM rolar com os dados da rodada (os demais so entram na checagem de posicao se rolarem). Fixture padrao: etapas e motivos;
// com DASH_FIXTURES apontando para uma pasta cujo mock_etp.json tem movimento no periodo, defina DASH_EXIGE=todos.
const EXIGE = new Set(process.env.DASH_EXIGE === 'todos' ? ['s2-etapas-cb', 's2-mov-cb', 's2-mot-list'] : ['s2-etapas-cb', 's2-mot-list']);
let falhas = 0; const falha = m => { falhas++; console.log('  FALHOU: ' + m); };
for (const [W, H] of FORM) {
  const { b, p, f } = await abrir(W, H);
  await ir(f(), 'sdr'); await per(f(), 'month'); await ori(f(), 'both'); await p.waitForTimeout(3500);
  await f().evaluate(() => window.LB_SCROLL._scale(1e9));   // congela a rolagem automatica: o teste decide a posicao
  for (const [id, pg] of ALVOS) {
    await pagina(f(), pg); await p.waitForTimeout(700);
    // --- 1) posicao sobrevive ao redesenho
    const a = await f().evaluate(id => { const e = document.getElementById(id); const pl = LB_SCROLL._plan(id) || []; if (pl.length > 1) { e.scrollTop = pl[pl.length - 1]; } return { n: pl.length, top: e.scrollTop }; }, id);
    await p.waitForTimeout(300);
    const antes = await f().evaluate(id => { const e = document.getElementById(id); window.__old = e; return e.scrollTop; }, id);
    await f().evaluate(() => window.SDR2.render()); await p.waitForTimeout(900);
    const dep = await f().evaluate(id => { const e = document.getElementById(id); return { top: e.scrollTop, novo: e !== window.__old }; }, id);
    const ok1 = a.n > 1 && dep.novo && Math.abs(dep.top - antes) <= 2 && antes > 2;
    const semRol = a.n <= 1 && !EXIGE.has(id);
    console.log(`${W}x${H} ${id}: paginas=${a.n} scrollTop antes=${Math.round(antes)} depois do render=${Math.round(dep.top)} elemento recriado=${dep.novo}`);
    if (semRol) console.log('  (sem rolagem com estes dados: posicao nao testada; vale so a checagem de linhas cortadas abaixo)'); else if (a.n <= 1) falha(`${id}: nao ha rolagem para testar (paginas=${a.n})`); else if (!dep.novo) falha(`${id}: o elemento nao foi recriado (teste sem valor)`); else if (!ok1) falha(`${id} ${W}x${H}: a posicao pulou no redesenho (${Math.round(antes)} -> ${Math.round(dep.top)})`);
    // --- 2) nenhuma linha cortada
    const temTab = await f().evaluate(id => { const e = document.getElementById(id); return !!e.querySelector('tbody') || id === 's2-mot-list'; }, id);
    if (!temTab) { console.log('  (sem tabela com estes dados, so mensagem de vazio: checagem de linhas nao se aplica)'); continue; }
    for (const sint of [0, 1]) {
      if (sint) await f().evaluate(id => { const e = document.getElementById(id); const tb = e.querySelector('tbody'); const alvo = tb || e; const mol = [...alvo.children].filter(r => !r.classList.contains('s2-fs') && !r.classList.contains('s2-sub')); if (!mol.length) return; for (let i = 0; i < 14; i++) alvo.appendChild(mol[i % mol.length].cloneNode(true)); LB_SCROLL.register(id); }, id);
      const r = await f().evaluate(id => {
        const e = document.getElementById(id), pl = LB_SCROLL._plan(id) || [0], out = { paginas: pl.length, cortes: [], cont: 0 };
        const th = e.querySelector('thead'), tb = e.querySelector('tbody');
        const rows = tb ? [...tb.rows] : [...e.children];
        for (const top of pl) {
          e.scrollTop = top;
          const R = e.getBoundingClientRect(), hb = th ? th.querySelector('th').getBoundingClientRect().bottom : R.top;   // a celula th e a que gruda (o thead nao)
          for (const row of rows) {
            const q = row.getBoundingClientRect(); if (!q.height) continue;
            if (q.top < hb - 2 && q.bottom > hb + 2 && q.top >= R.top - 1) out.cortes.push('sob o cabecalho: "' + row.textContent.trim().slice(0, 30) + '" @' + Math.round(top));
            else if (q.top < R.top - 1 && q.bottom > hb + 2) out.cortes.push('sob o cabecalho: "' + row.textContent.trim().slice(0, 30) + '" @' + Math.round(top));
            if (q.top < R.bottom - 1 && q.bottom > R.bottom + 1) out.cont++;   // linha que continua na proxima pagina (a proxima pagina comeca nela): nao e perda
          }
        }
        e.scrollTop = 0; return out;
      }, id);
      console.log(`${W}x${H} ${id} ${sint ? 'sintetico' : 'fixture '}: paginas=${r.paginas} linhas cortadas (topo/sob o cabecalho)=${r.cortes.length}, linhas que continuam na pagina seguinte=${r.cont}`);
      for (const c of r.cortes.slice(0, 6)) falha(`${id} ${W}x${H} ${sint ? 'sintetico' : 'fixture'}: ${c}`);
    }
  }
  await b.close();
}
console.log(falhas ? `FALHAS ${falhas}` : 'ROLAGEM DO SDR OK');
process.exit(falhas ? 1 : 0);
