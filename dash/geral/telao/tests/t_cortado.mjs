// TESTE · conteudo cortado. Em cada aba/pagina do telao (1920x1080 e 1366x768), acha todo corpo de cartao cujo conteudo passa da area visivel
// (scrollHeight > clientHeight + 2, com overflow escondido/rolavel) e que NAO esta sob a rolagem automatica LB_SCROLL (legivel.js).
// Conteudo cortado sem rolagem = informacao escondida (regra do "Telao legivel": nunca corta; lista que nao cabe rola por paginas).
// uso: node t_cortado.mjs [W H]  (sem argumentos roda 1920x1080 e 1366x768). Sai com 1 se achar algo.
import { abrir, ir, per, ori, pagina, nPaginas } from './telao_lib.mjs';
const FORM = process.argv[2] ? [[+process.argv[2], +process.argv[3]]] : [[1920, 1080], [1366, 768]];
const VIEWS = ['vendas', 'ltv', 'rfm', 'sdr', 'cs', 'ads', 'ga4', 'bia'];
let total = 0;
for (const [W, H] of FORM) {
  const { b, p, f } = await abrir(W, H);
  for (const v of VIEWS) {
    await ir(f(), v); await per(f(), v === 'ga4' || v === 'bia' ? 'today' : 'month'); await ori(f(), 'both'); await p.waitForTimeout(v === 'sdr' ? 3500 : 2200);
    const n = await nPaginas(f());
    for (let k = 1; k <= n; k++) {
      await pagina(f(), k); await p.waitForTimeout(700);
      const ach = await f().evaluate(() => {
        const out = [], geridos = new Set(Object.keys((window.LB_SCROLL && window.LB_SCROLL._state) || {}).map(i => document.getElementById(i)).filter(Boolean));
        const cards = [...document.querySelectorAll('.card,.s2-card,.rf-card,.cs-card')].filter(c => c.offsetParent !== null && !c.closest('.expand-overlay'));
        for (const c of cards) {
          const tit = ((c.querySelector('.card-hd-title,.s2-ct,.rf-ct,.cs-ct') || {}).textContent || c.id || c.className).trim().slice(0, 50);
          for (const e of [c, ...c.querySelectorAll('*')]) {
            if (e.closest('svg') || e.clientHeight < 20) continue;
            const ov = getComputedStyle(e).overflowY; if (!/hidden|auto|scroll|clip/.test(ov)) continue;
            if (e.scrollHeight <= e.clientHeight + 2) continue;
            if ([...geridos].some(g => g === e || g.contains(e) || e.contains(g))) continue;   // sob LB_SCROLL (ou contem lista sob LB_SCROLL)
            out.push({ tit, el: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + String(e.className).split(/\s+/)[0], sh: e.scrollHeight, ch: e.clientHeight });
          }
        }
        return out;
      });
      for (const a of ach) { total++; console.log(`CORTADO ${W}x${H} ${v} p${k} "${a.tit}" ${a.el} scrollHeight ${a.sh} > ${a.ch}`); }
    }
  }
  await b.close();
}
console.log(total ? `${total} corpo(s) com conteudo cortado e sem rolagem` : 'NADA CORTADO');
process.exit(total ? 1 : 0);
