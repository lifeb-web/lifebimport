/* ============================================================
 * Aba "Sucesso do Cliente" + filtro de vendas por SDR do Dash Geral (07/12/2026, pedido do Robert #4811/#4819).
 * Compartilhado pelo celular/PC (dash/geral/index.html) e pelo telão (dash/geral/telao/index.html): UM motor, UM desenho.
 * Desenho e decisões: dash/geral/DESENHO-ABA-CS-07dez.md
 *
 * FONTE: a MESMA tabela dash_geral_deals que o dash já lê (getRows() devolve o _rawDeals). Nenhuma fonte nova, nenhuma escrita.
 * O D1 NÃO tem person_id/org_id/negócio de origem/origem 99670/marcador de cadência: o que depende disso fica "indisponível no Dash".
 *
 * PAULO (1007805) = SDR de Sucesso do Cliente. Funil SDR 916712/916713.
 *   qualificado = Ganho no funil SDR com valor 0 ("passou ao representante")
 *   venda direta = Ganho no funil SDR com valor > 0 (mesma regra de ehVendaDireta em deals_sync.js/index.html/sdr2.js)
 *   venda via representante = Ganho com valor >= R$ 10 nos funis Reativação 909368 / Arena 890331, LIGADO por nome a um qualificado do Paulo.
 * LIGAÇÃO "negócio -> SDR que qualificou" (aproximada, por NOME, a mesma ideia de origemTituloBase_ do sincronizador):
 *   nome normalizado igual ao de um negócio do funil SDR GANHO (qualificado) do SDR X e negócio criado a partir de 1 dia antes da qualificação.
 *   Sem ligação: se o dono é um SDR vale o dono; senão "outros".
 * DATA do evento = data_real_evento, senão end_time (dia BRT); NUNCA won_at.
 * ============================================================ */
(function (w) {
  'use strict';

  var CFG = {
    paulo: '1007805', felipe: '976405',
    sdrs: { '976405': 'Felipe', '1007805': 'Paulo' },
    funisSdr: ['916712', '916713'],
    funisVenda: ['890331', '909368'],
    minValor: 10,
    tolDias: 1,
    janelaDias: 90,               // venda só liga ao qualificado se foi criada até 90 dias depois da qualificação
    urlNegocio: 'https://web.agendor.com.br/sistema/negocios/historico.php?id=',
    urlPaginaCs: 'https://projetojlbv.com.br/dash/cs/'
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(ms) { var d = new Date(ms); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  // dia BRT de um instante (meia-noite UTC exata = data sem hora: vale o próprio dia)
  function dataBRT(s) {
    if (!s) return null;
    s = String(s);
    if (/T00:00:00(\.000)?(Z|\+00:00)?$/.test(s)) return s.slice(0, 10);
    var t = Date.parse(s);
    if (isNaN(t)) return null;
    return isoOf(t - 3 * 3600000);
  }
  function addDias(iso, n) { var p = iso.split('-'); return isoOf(Date.UTC(+p[0], +p[1] - 1, +p[2]) + n * 86400000); }
  function diffDias(a, b) { var pa = a.split('-'), pb = b.split('-'); return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 86400000); }

  // nome normalizado: minúsculas, sem acento, sem "(SDR)", sem sufixo " — Reposição/Reativação ...", só letras e números
  function norm(t) {
    t = String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    t = t.replace(/\(\s*sdr\s*\)/g, ' ');
    t = t.split(/\s+[—–-]\s+(?:reposi|reativa)/)[0];
    return t.replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // regra de venda direta (cópia: deals_sync.js, index.html, sdr2.js; teste de igualdade em tests/cs.test.mjs)
  function ehVendaDireta(d) {
    if (!d) return false;
    var f = d.funnel_id == null ? '' : String(d.funnel_id), o = d.owner_id == null ? '' : String(d.owner_id);
    return CFG.funisSdr.indexOf(f) >= 0 && d.status === 'won' && o === CFG.paulo && parseFloat(d.value) > 0;
  }

  function dataEvento(d) {
    if (d.data_real_evento) return String(d.data_real_evento).slice(0, 10);
    if (d.status === 'lost') return dataBRT(d.end_time || d.lost_at || d.closed_at);
    return dataBRT(d.end_time || d.closed_at);
  }
  function valorDe(d) { var v = parseFloat(d.value); return isNaN(v) ? 0 : v; }

  // ---------- ligação por nome ----------
  // índice: nome normalizado -> qualificados (funil SDR, Ganho, dono SDR conhecido, sem venda direta)
  function indice(rows) {
    var idx = {};
    (rows || []).forEach(function (d) {
      var f = String(d.funnel_id), o = String(d.owner_id);
      if (CFG.funisSdr.indexOf(f) < 0 || d.status !== 'won' || !CFG.sdrs[o] || ehVendaDireta(d)) return;
      var k = norm(d.title); if (!k) return;
      (idx[k] = idx[k] || []).push({ sdr: o, data: dataEvento(d), id: d.id });
    });
    return idx;
  }
  // qualificado ao qual o negócio d está ligado (ou null)
  function ligar(d, idx) {
    var k = norm(d.title), c = idx[k]; if (!c) return null;
    var criada = dataBRT(d.created_at), best = null;
    c.forEach(function (q) {
      if (!q.data) return;
      if (criada && criada < addDias(q.data, -CFG.tolDias)) return;
      if (criada && criada > addDias(q.data, CFG.janelaDias)) return;
      if (!best || q.data > best.data) best = q;
    });
    return best;
  }
  // SDR dono da venda: id do SDR ou null ("outros")
  function sdrDe(d, idx) {
    if (ehVendaDireta(d)) return CFG.paulo;
    if (CFG.funisSdr.indexOf(String(d.funnel_id)) >= 0) return CFG.sdrs[String(d.owner_id)] ? String(d.owner_id) : null;
    var l = ligar(d, idx);
    if (l) return l.sdr;
    var o = String(d.owner_id);
    return CFG.sdrs[o] ? o : null;
  }
  // filtra as linhas por SDR: filtro 'todos' devolve as mesmas linhas; '976405' | '1007805' | 'outros'
  var _memo = { rows: null, f: null, n: -1, out: null };
  function filtraSdr(rows, filtro) {
    if (!rows || !filtro || filtro === 'todos') return rows;
    if (_memo.rows === rows && _memo.f === filtro && _memo.n === rows.length) return _memo.out;
    var idx = indice(rows);
    var out = rows.filter(function (d) { var s = sdrDe(d, idx); return (s || 'outros') === filtro; });
    _memo = { rows: rows, f: filtro, n: rows.length, out: out };
    return out;
  }
  // contagem por balde (Felipe + Paulo + outros = total), para o teste e para o aviso de cobertura
  function contaPorSdr(rows, pred) {
    var idx = indice(rows), r = { '976405': 0, '1007805': 0, outros: 0 };
    (rows || []).forEach(function (d) { if (pred && !pred(d)) return; var s = sdrDe(d, idx); r[s || 'outros']++; });
    return r;
  }

  // ---------- motor da aba ----------
  function noPer(dia, per) { return !!dia && dia >= per.from && dia <= per.to; }
  function mediana(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function ordEtapa(n) { var m = /^D\s*(\d+)/i.exec(n || ''); return m ? +m[1] : 999; }

  // per = {from,to} ISO. Devolve só o que o D1 sustenta; nada inventado (0 é 0).
  function calc(rows, per) {
    rows = rows || [];
    var idx = indice(rows);
    var q = [], vd = [], via = [], perd = [], cad = {};
    var vendasLigadas = {}; // id do qualificado -> 1 (qualquer venda ligada, até hoje)
    rows.forEach(function (d) {
      var f = String(d.funnel_id), o = String(d.owner_id);
      if (CFG.funisSdr.indexOf(f) >= 0 && o === CFG.paulo) {
        var dia = dataEvento(d);
        if (d.status === 'won') {
          if (valorDe(d) > 0) { if (noPer(dia, per)) vd.push({ id: d.id, titulo: d.title || ('Negócio ' + d.id), data: dia, valor: valorDe(d), vd: true }); }
          else if (noPer(dia, per)) {
            var cr = dataBRT(d.created_at);
            q.push({ id: d.id, titulo: d.title || ('Negócio ' + d.id), data: dia, valor: valorDe(d), dias: (cr && dia) ? Math.max(0, diffDias(cr, dia)) : null });
          }
        } else if (d.status === 'lost' && noPer(dia, per)) {
          perd.push({ id: d.id, titulo: d.title || ('Negócio ' + d.id), data: dia, motivo: d.lost_reason_name || 'Sem motivo' });
        } else if (d.status === 'ongoing' && !(d.frozen && +d.frozen)) {
          var e = d.stage_name || 'Sem etapa'; cad[e] = (cad[e] || 0) + 1;
        }
        return;
      }
      if (CFG.funisVenda.indexOf(f) >= 0 && d.status === 'won' && valorDe(d) >= CFG.minValor) {
        var l = ligar(d, idx);
        if (!l || l.sdr !== CFG.paulo) return;
        vendasLigadas[l.id] = 1;
        var dv = dataEvento(d);
        if (noPer(dv, per)) via.push({ id: d.id, titulo: d.title || ('Negócio ' + d.id), data: dv, valor: valorDe(d), rep: (d.owner_name || 'Sem dono') + (CFG.sdrs[o] ? ' (SDR, dono do negócio)' : ''), repSdr: !!CFG.sdrs[o], funil: f, qualificadoEm: l.data });
      }
    });
    var porRepM = {};
    via.forEach(function (v) { var r = porRepM[v.rep] || (porRepM[v.rep] = { rep: v.rep, n: 0, valor: 0 }); r.n++; r.valor += v.valor; });
    var porRep = Object.keys(porRepM).map(function (k) { return porRepM[k]; }).sort(function (a, b) { return b.valor - a.valor; });
    var dias = q.filter(function (x) { return x.dias != null; }).map(function (x) { return x.dias; });
    var motM = {};
    perd.forEach(function (p) { motM[p.motivo] = (motM[p.motivo] || 0) + 1; });
    var motivos = Object.keys(motM).map(function (k) { return { motivo: k, n: motM[k] }; }).sort(function (a, b) { return b.n - a.n; });
    var etapas = Object.keys(cad).map(function (k) { return { etapa: k, n: cad[k] }; }).sort(function (a, b) { return ordEtapa(a.etapa) - ordEtapa(b.etapa) || (a.etapa < b.etapa ? -1 : 1); });
    var comVenda = q.filter(function (x) { return vendasLigadas[x.id]; }).length;
    var soma = function (a, k) { return a.reduce(function (s, x) { return s + x[k]; }, 0); };
    var porData = function (a, b) { return a.data < b.data ? 1 : (a.data > b.data ? -1 : 0); };
    return {
      per: per,
      qualificados: { n: q.length, valor: soma(q, 'valor'), lista: q.sort(porData) },
      vd: { n: vd.length, valor: soma(vd, 'valor'), lista: vd.sort(porData) },
      via: { n: via.length, valor: soma(via, 'valor'), lista: via.sort(porData), porRep: porRep },
      conv: { q: q.length, comVenda: comVenda, pct: q.length ? Math.round(comVenda * 1000 / q.length) / 10 : null },
      tempo: { n: dias.length, media: dias.length ? Math.round(dias.reduce(function (s, x) { return s + x; }, 0) * 10 / dias.length) / 10 : null, mediana: mediana(dias) },
      perdidos: { n: perd.length, porMotivo: motivos, lista: perd.sort(porData) },
      cadencia: { n: etapas.reduce(function (s, e) { return s + e.n; }, 0), porEtapa: etapas }
    };
  }

  // quantos ganhos de venda (Arena/Pós-venda/Reativação, >= R$ 10) do período têm SDR identificado
  function cobertura(rows, per) {
    var idx = indice(rows), lig = 0, tot = 0;
    (rows || []).forEach(function (d) {
      if (CFG.funisVenda.indexOf(String(d.funnel_id)) < 0 || d.status !== 'won' || valorDe(d) < CFG.minValor) return;
      if (!noPer(dataEvento(d), per)) return;
      tot++; if (sdrDe(d, idx)) lig++;
    });
    return { ligados: lig, total: tot };
  }

  // ---------- desenho ----------
  var CSS = [
    '.cs-root{display:flex;flex-direction:column;gap:12px;padding:12px 14px 24px;font-family:var(--font,Montserrat,sans-serif);color:var(--text,#1a1626)}',
    '.cs-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 12px}',
    '.cs-title{font-size:18px;font-weight:800}',
    '.cs-per{font-size:13px;font-weight:700;color:var(--muted,#6b6484)}',
    '.cs-aviso{font-size:12px;line-height:1.45;color:var(--muted,#6b6484);font-weight:600}',
    '.cs-grid{display:grid;gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.cs-card{background:var(--card,#fff);border:1px solid var(--border,#eae7f2);border-radius:14px;padding:12px 14px;min-width:0}',
    '.cs-card.w2,.cs-card.w4{grid-column:1/-1}',
    '.cs-lab{font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#6b6484)}',
    '.cs-num{font-size:28px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.15;margin-top:4px}',
    '.cs-num small{white-space:nowrap;font-size:14px;font-weight:700;color:var(--muted,#6b6484)}',
    '.cs-sub{font-size:13px;line-height:1.4;font-weight:600;color:var(--muted,#6b6484);margin-top:2px}',
    '.cs-up{color:var(--green,#22C35D);font-weight:800}.cs-dn{color:var(--red,#dc2626);font-weight:800}',
    '.cs-tag{display:inline-block;font-size:12px;font-weight:800;color:#fff;background:var(--magenta,#E92085);border-radius:999px;padding:1px 8px;margin-left:6px;white-space:nowrap}',
    '.cs-bar{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;margin-top:5px}',
    '.cs-bar i{display:block;height:9px;border-radius:5px;background:var(--o2,#9260c8);min-width:3px}',
    '.cs-bar .l{width:150px;flex:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.cs-bar .n{font-variant-numeric:tabular-nums;color:var(--muted,#6b6484)}',
    '.cs-sc{overflow-x:auto;min-width:0}.cs-card{min-width:0}',
    '.cs-tab{width:100%;border-collapse:collapse;font-size:14px;margin-top:6px}',
    '.cs-tab th{font-size:12px;text-align:left;color:var(--muted,#6b6484);font-weight:800;padding:3px 4px}',
    '.cs-tab td{padding:5px 4px;border-top:1px solid var(--border,#eae7f2);font-weight:700;vertical-align:top}',
    '.cs-tab .r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.cs-tab a{color:var(--purple,#704B9B);text-decoration:none}',
    '.cs-vazio{font-size:14px;font-weight:700;color:var(--muted,#6b6484);padding:6px 0}',
    '.cs-indis{background:#f1eff6;border-style:dashed}',
    '.cs-btn{display:inline-block;margin-top:8px;padding:8px 14px;border-radius:10px;background:var(--purple,#704B9B);color:#fff;font-weight:800;font-size:14px;text-decoration:none}',
    '.cs-erro{font-size:14px;font-weight:700;color:var(--red,#dc2626);padding:14px}',
    '@media(min-width:900px){.cs-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.cs-card.w2{grid-column:span 2}.cs-cols{display:grid;grid-template-columns:1fr 1fr;gap:10px;grid-column:1/-1}}',
    '.cs-cols{display:grid;grid-template-columns:1fr;gap:10px;grid-column:1/-1}',
    '@media(min-width:900px){.cs-cols{grid-template-columns:1fr 1fr}}',
    '.cs-tv .cs-num{font-size:34px}.cs-tv .cs-sub,.cs-tv .cs-tab,.cs-tv .cs-bar{font-size:15px}.cs-tv .cs-lab{font-size:13px}.cs-tv .cs-aviso{font-size:14px}'
  ].join('\n');
  function injetaCss() {
    if (typeof document === 'undefined' || document.getElementById('cs-css')) return;
    var st = document.createElement('style'); st.id = 'cs-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(v) { return 'R$ ' + (v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function ddmm(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
  function num1(v) { return v == null ? '—' : String(v).replace('.', ','); }
  function seta(a, b) {
    if (b == null) return '';
    var d = a - b; if (d === 0) return ' <span class="cs-sub">igual ao período anterior (' + b + ')</span>';
    return ' <span class="' + (d > 0 ? 'cs-up' : 'cs-dn') + '">' + (d > 0 ? '▲ +' : '▼ ') + d + '</span> <span class="cs-sub">(anterior ' + b + ')</span>';
  }
  function link(id, txt) { return '<a href="' + CFG.urlNegocio + encodeURIComponent(id) + '" target="_blank" rel="noopener">' + esc(txt) + '</a>'; }

  // r = calc(), prev = calc() do período anterior (ou null), meta = { rotulo, cobertura:{ligados,total}, atrasado }
  function html(r, prev, meta) {
    meta = meta || {};
    var h = '';
    h += '<div class="cs-head"><span class="cs-title">Sucesso do Cliente · Paulo</span><span class="cs-per">' + esc(meta.rotulo || (ddmm(r.per.from) + ' a ' + ddmm(r.per.to))) + '</span></div>';
    h += '<div class="cs-aviso">Clientes antigos (funil SDR, origem 99670). O filtro Outbound/Inbound não se aplica a esta aba. Dados do Agendor via D1' + (meta.atrasado ? ' · <b>dados atrasados</b>' : '') + '.</div>';
    h += '<div class="cs-grid">';
    h += '<div class="cs-card"><div class="cs-lab">Qualificados</div><div class="cs-num">' + r.qualificados.n + '</div>' +
      '<div class="cs-sub">passou ao representante · ' + money(r.qualificados.valor) + seta(r.qualificados.n, prev ? prev.qualificados.n : null) + '</div></div>';
    h += '<div class="cs-card"><div class="cs-lab">Vendas diretas</div><div class="cs-num">' + r.vd.n + ' <small>· ' + money(r.vd.valor) + '</small></div>' +
      '<div class="cs-sub">venda direta · Paulo' + seta(r.vd.n, prev ? prev.vd.n : null) + '</div></div>';
    h += '<div class="cs-card"><div class="cs-lab">Vendas via representante</div><div class="cs-num">' + r.via.n + ' <small>· ' + money(r.via.valor) + '</small></div>' +
      '<div class="cs-sub">ganhos após o passe, ligados por nome' + seta(r.via.n, prev ? prev.via.n : null) + '</div></div>';
    h += '<div class="cs-card"><div class="cs-lab">Tempo até qualificar</div><div class="cs-num">' + (r.tempo.n ? num1(r.tempo.media) + ' <small>dias</small>' : '—') + '</div>' +
      '<div class="cs-sub">' + (r.tempo.n ? 'mediana ' + num1(r.tempo.mediana) + ' · base ' + r.tempo.n + ' · aproximado: conta da criação do negócio, não do início da cadência' : 'nenhum qualificado no período') + '</div></div>';

    h += '<div class="cs-card"><div class="cs-lab">Qualificado → venda</div><div class="cs-num">' + (r.conv.pct == null ? '—' : num1(r.conv.pct) + '%') + '</div>' +
      '<div class="cs-sub">' + r.conv.comVenda + ' de ' + r.conv.q + ' qualificados do período já têm venda ligada (por nome, até hoje)</div></div>';
    h += '<div class="cs-card"><div class="cs-lab">Perdidos</div><div class="cs-num">' + r.perdidos.n + '</div>';
    if (!r.perdidos.n) h += '<div class="cs-sub">Nenhum perdido no período</div>';
    else { var mx = r.perdidos.porMotivo[0].n; r.perdidos.porMotivo.forEach(function (m) { h += '<div class="cs-bar"><span class="l" title="' + esc(m.motivo) + '">' + esc(m.motivo) + '</span><i style="width:' + Math.max(4, Math.round(m.n * 100 / mx * 0.6)) + '%"></i><span class="n">' + m.n + '</span></div>'; }); }
    h += '</div>';
    h += '<div class="cs-card w2"><div class="cs-lab">Em cadência agora (foto de hoje)</div><div class="cs-num">' + r.cadencia.n + '</div>';
    if (!r.cadencia.n) h += '<div class="cs-sub">Nenhum negócio em cadência</div>';
    else { var mc = Math.max.apply(null, r.cadencia.porEtapa.map(function (e) { return e.n; })); r.cadencia.porEtapa.forEach(function (e) { h += '<div class="cs-bar"><span class="l" title="' + esc(e.etapa) + '">' + esc(e.etapa) + '</span><i style="width:' + Math.max(4, Math.round(e.n * 100 / mc * 0.6)) + '%"></i><span class="n">' + e.n + '</span></div>'; }); }
    h += '</div>';

    h += '<div class="cs-cols">';
    h += '<div class="cs-card"><div class="cs-lab">Vendas via representante, por representante</div>';
    if (!r.via.n) h += '<div class="cs-vazio">Nenhuma venda via representante no período (0).</div>';
    else {
      if (r.via.lista.some(function (x) { return x.repSdr; })) h += '<div class="cs-sub">Negócio fechado pelo SDR fora do funil dele; conta como reposição.</div>';
      h += '<div class="cs-sc"><table class="cs-tab"><tr><th>Representante</th><th class="r">Vendas</th><th class="r">R$</th></tr>';
      r.via.porRep.forEach(function (x) { h += '<tr><td>' + esc(x.rep) + '</td><td class="r">' + x.n + '</td><td class="r">' + money(x.valor) + '</td></tr>'; });
      h += '</table></div><div class="cs-sc"><table class="cs-tab"><tr><th>Dia</th><th>Loja</th><th class="r">R$</th></tr>';
      r.via.lista.forEach(function (x) { h += '<tr><td>' + ddmm(x.data) + '</td><td>' + link(x.id, x.titulo) + ' <span class="cs-sub">' + esc(x.rep) + '</span></td><td class="r">' + money(x.valor) + '</td></tr>'; });
      h += '</table></div>';
    }
    h += '</div>';
    h += '<div class="cs-card"><div class="cs-lab">Qualificados e vendas diretas do período</div>';
    var lista = r.qualificados.lista.map(function (x) { return { id: x.id, titulo: x.titulo, data: x.data, valor: x.valor, vd: false }; }).concat(r.vd.lista).sort(function (a, b) { return a.data < b.data ? 1 : (a.data > b.data ? -1 : 0); });
    if (!lista.length) h += '<div class="cs-vazio">Nenhum qualificado nem venda direta no período (0).</div>';
    else {
      h += '<div class="cs-sc"><table class="cs-tab"><tr><th>Dia</th><th>Loja</th><th class="r">R$</th></tr>';
      lista.forEach(function (x) { h += '<tr><td>' + ddmm(x.data) + '</td><td>' + link(x.id, x.titulo) + (x.vd ? '<span class="cs-tag">venda direta · Paulo</span>' : ' <span class="cs-sub">qualificado</span>') + '</td><td class="r">' + money(x.valor) + '</td></tr>'; });
      h += '</table></div>';
    }
    h += '</div></div>';

    h += '<div class="cs-card cs-indis w4"><div class="cs-lab">Indisponível no Dash</div>' +
      '<div class="cs-sub">Lojas na fila, contatadas, taxa contato → qualificado e a comparação com o piso histórico vivem no worker da Bia (KV) e na página Sucesso do Cliente; o D1 do Dash não tem esses dados.' +
      (meta.cobertura ? ' Ligação por nome: ' + meta.cobertura.ligados + ' de ' + meta.cobertura.total + ' ganhos do período têm SDR identificado.' : '') + '</div>' +
      '<a class="cs-btn" href="' + CFG.urlPaginaCs + '" target="_blank" rel="noopener">Ver página Sucesso do Cliente</a></div>';
    h += '</div>';
    return h;
  }

  var ST = null;
  // cfg: { root, mode:'m'|'tv', getRows(), getPeriod():{from,to,label}, getPrev():{from,to}|null, getErr(), isActive(), retry() }
  function init(cfg) { ST = cfg; injetaCss(); }
  function render() {
    if (!ST || !ST.root) return;
    var rows = ST.getRows ? ST.getRows() : null;
    var per = ST.getPeriod ? ST.getPeriod() : null;
    ST.root.className = 'cs-root' + (ST.mode === 'tv' ? ' cs-tv' : '');
    if (!rows || !per) {
      var err = ST.getErr && ST.getErr();
      ST.root.innerHTML = err ? '<div class="cs-erro">Não consegui ler os dados. <button class="cs-btn" onclick="CS.retry()">Tentar de novo</button></div>' : '<div class="cs-vazio">carregando…</div>';
      return;
    }
    try {
      var r = calc(rows, { from: per.from, to: per.to });
      var pp = ST.getPrev ? ST.getPrev() : null;
      var prev = pp ? calc(rows, pp) : null;
      var cob = cobertura(rows, r.per);
      ST.root.innerHTML = html(r, prev, { rotulo: per.label, cobertura: cob, atrasado: ST.getAtrasado ? ST.getAtrasado() : false });
    } catch (e) {
      ST.root.innerHTML = '<div class="cs-erro">Erro ao montar a aba: ' + esc(e && e.message) + '</div>';
      if (typeof console !== 'undefined') console.error('CS render', e);
    }
  }
  function activate() { render(); }
  function retry() { if (ST && ST.retry) ST.retry(); }

  var API = { CFG: CFG, norm: norm, ehVendaDireta: ehVendaDireta, dataEvento: dataEvento, indice: indice, ligar: ligar, sdrDe: sdrDe, filtraSdr: filtraSdr, contaPorSdr: contaPorSdr, cobertura: cobertura, calc: calc, html: html, init: init, render: render, activate: activate, retry: retry };
  w.CS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
