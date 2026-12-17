// origem_recon.js — CARTÃO DE RECONCILIAÇÃO DE ORIGEM (19/11/2026), aba Vendas do Dash Geral.
// Responde ao que o dono pediu: ver "N vendas sem origem confirmada", "N mudaram de origem nos últimos 7 dias" e "N aguardando decisão",
// com a lista de cada uma. Lê duas tabelas que o sync grava (dash_deal_origem_fixa e dash_deal_origem_eventos) + os ganhos do Arena.
// A origem que o Dash mostra é a GRAVADA no primeiro toque; mudança no CRM depois disso aparece aqui, não nos números.
// Independente do resto da página: se a tabela ainda não existe (sync antigo), mostra um aviso curto e não quebra nada.
(function () {
  'use strict';
  var ARENA = '890331';
  var _st = { dados: null, erro: null, ts: 0, raw: null };
  var NOME = { inbound: 'Inbound', outbound: 'Outbound', superagos: 'SuperAgos', recuperacao: 'Recuperação' };
  var FONTE_TXT = { d1_gravada: 'origem registrada pelo Dash, ainda sem confirmação no campo do negócio no Agendor', padrao: 'sem origem em lugar nenhum (assumido Outbound)', nome: 'só pelo nome da empresa', pessoa: 'só pelo cadastro da pessoa', empresa: 'só pelo cadastro da empresa', herdado_pessoa: 'herdada da pessoa', herdado_empresa: 'herdada da empresa', herdado_nome: 'herdada pelo nome', herdado_cadastro_empresa: 'herdada da empresa', legado_erro: 'erro na regra (assumido Outbound)' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(v) { var n = Number(v); if (!isFinite(n)) return ''; try { return esc(typeof fmtMoney === 'function' ? fmtMoney(n) : 'R$ ' + n.toFixed(2)); } catch (_) { return 'R$ ' + esc(String(n)); } }   // 19/11 (revisão de segurança): valor SEMPRE numérico e escapado antes de ir para innerHTML
  function dataBr(iso) { if (!iso) return '—'; var m = String(iso).match(/(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] : '—'; }
  function nomeOrigem(o, e) { return NOME[e] || NOME[o] || (o || '—'); }
  function seteDiasAtras() { var d = new Date(Date.now() - 7 * 86400000); return d.toISOString(); }

  // Pura (testada em tests/t_origem_recon.mjs): junta ganhos do Arena + linhas gravadas + eventos e devolve os três grupos.
  // 16/12/2026 (dono viu "3 vendas sem origem identificada" no celular): o chip contava TODOS os ganhos do Arena de todos os tempos e o texto
  // "sem origem" sugeria venda fora da rosca. Agora (a) o chip segue o PERÍODO da rosca (`periodo` = {from,to} 'AAAA-MM-DD', mesma regra de data do painel),
  // (b) semOrigemTotal guarda a contagem de todos os tempos e (c) o texto diz "origem a confirmar": a venda ESTÁ na rosca, na origem indicada.
  function dataGanho(g) {
    var o = Object.assign({ status: 'won' }, g);
    // Arena: o painel usa closed_at efetivo (end_time/won_at), NÃO data_real_evento (que é do Pós-venda). Mesma regra aqui para o chip fechar com a rosca.
    // Na página, a resposta do painel é a ÚNICA regra (inclusive null = fora da rosca), para o chip nunca contar venda que a rosca não conta.
    try { if (typeof _effectiveClosedAt === 'function') return _effectiveClosedAt(o) || null; } catch (_) {}
    return g.end_time || g.closed_at || g.data_real_evento || null; // só fora da página (teste em node, sem o painel)
  }
  function noPeriodo(g, periodo) {
    if (!periodo || !periodo.from || !periodo.to) return true;
    var d = dataGanho(g); if (!d) return false;
    var t = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? d + 'T12:00:00' : d).getTime();
    return t >= new Date(periodo.from + 'T00:00:00').getTime() && t <= new Date(periodo.to + 'T23:59:59').getTime();
  }
  function calcular(ganhos, fixas, eventos, agoraMs, periodo) {
    var fx = {}; (fixas || []).forEach(function (f) { fx[String(f.deal_id)] = f; });
    var corte = (agoraMs || Date.now()) - 7 * 86400000;
    var semOrigem = [], aguardando = [], semOrigemTotal = 0;
    (ganhos || []).forEach(function (g) {
      var f = fx[String(g.id)];
      var dentro = noPeriodo(g, periodo);
      if (!f) { semOrigemTotal++; if (dentro) semOrigem.push({ id: g.id, title: g.title, value: g.value, data: dataGanho(g), origem: g.origin, motivo: 'ainda não gravada no registro de origem' }); return; }
      if (Number(f.confirmada) !== 1 && !f.decisao_origin) { semOrigemTotal++; if (dentro) semOrigem.push({ id: g.id, title: g.title, value: g.value, data: dataGanho(g), origem: f.origin, especial: f.especial, motivo: FONTE_TXT[f.fonte] || ('fonte fraca: ' + f.fonte) }); }
    });
    (fixas || []).forEach(function (f) { if (Number(f.pendente) === 1) aguardando.push({ id: f.deal_id, title: f.title, origem: f.origin, especial: f.especial, motivo: f.pendente_motivo || 'aguardando decisão', data: f.fixed_at }); });
    var porDeal = {};
    (eventos || []).forEach(function (e) {
      var t = Date.parse(e.em); if (!(t >= corte)) return;
      if (e.tipo !== 'crm_mudou' && e.tipo !== 'provisoria_mudou' && e.tipo !== 'decisao') return;   // só o que MUDOU no Dash (o Dash segue o Agendor); leitura fraca ignorada não conta
      var k = String(e.deal_id); var atual = porDeal[k];
      if (!atual || Date.parse(atual.em) < t) porDeal[k] = e;
    });
    var mudaram = Object.keys(porDeal).map(function (k) { var e = porDeal[k]; return { id: e.deal_id, title: e.title, value: e.value, de: e.de_origin, para: e.para_origin, tipo: e.tipo, em: e.em, nota: e.nota, funnel: e.funnel_id }; });
    mudaram.sort(function (a, b) { return Date.parse(b.em) - Date.parse(a.em); });
    return { semOrigem: semOrigem, semOrigemTotal: semOrigemTotal, mudaram: mudaram, aguardando: aguardando };
  }

  // Pura (testada em tests/origem_recon.test.mjs): confere a rosca do período contra ela mesma. `bd` = computeOrigemBreakdown.
  // ok = a soma das fatias fecha com o total E nenhuma venda aparece em duas fatias. semOrigem = vendas SEM origem registrada que a regra põe em Outbound.
  function conferirRosca(bd) {
    if (!bd || !bd.canais) return null;
    var vistos = {}, dups = [], v = 0, n = 0, nw = 0;
    bd.canais.forEach(function (c) {
      v += Number(c.valor) || 0; n += Number(c.cont) || 0;
      (c.wins || []).forEach(function (w) { var k = String(w.id); nw++; if (vistos[k]) dups.push(k); else vistos[k] = c.key; });
    });
    var fecha = Math.abs(v - (Number(bd.totalValor) || 0)) < 0.011 && n === (Number(bd.totalCont) || 0);
    return { ok: fecha && !dups.length, fecha: fecha, dups: dups, valor: v, cont: n, vendasListadas: nw, semOrigem: bd.semOrigem || { cont: 0, valor: 0 } };
  }

  function linhaHTML(d, extra) {
    var link = (typeof AGENDOR_DEAL !== 'undefined' ? AGENDOR_DEAL : 'https://web.agendor.com.br/sistema/negocios/historico.php?id=') + d.id;
    return '<a class="mdeal-row" href="' + esc(link) + '" target="_blank" rel="noopener">' +
      '<div class="mdeal-dot" style="background:var(--amber)"></div>' +
      '<span class="mdeal-title"><span class="og-title-text">' + esc(d.title || ('Negócio ' + String(d.id).slice(-5))) + '</span></span>' +
      '<span class="mdeal-rep">' + extra + '</span>' +
      '<span class="mdeal-val">' + (d.value ? money(d.value) : '') + '</span><span class="mdeal-open">↗</span></a>';
  }

  function abrir(qual) {
    var r = _st.dados; if (!r) return;
    var tit, lista, corpo;
    if (qual === 'sem') {
      tit = 'Vendas com origem a confirmar · ' + r.semOrigem.length;
      corpo = '<div style="font-size:12.5px;line-height:1.45;color:var(--muted);padding:6px 14px 8px">Estas vendas ESTÃO na rosca, cada uma na origem indicada abaixo. Nenhuma fica de fora nem aparece em duas fatias; só falta a confirmação da origem no Agendor.' +
        (r.semOrigemTotal > r.semOrigem.length ? ' Em outros períodos há mais ' + (r.semOrigemTotal - r.semOrigem.length) + '.' : '') + '</div>' +
        r.semOrigem.map(function (d) { return linhaHTML(d, 'contada em ' + esc(nomeOrigem(d.origem, d.especial)) + ' · ' + esc(d.motivo) + ' · ' + dataBr(d.data)); }).join('');
    } else if (qual === 'mud') {
      tit = 'Mudaram de origem nos últimos 7 dias · ' + r.mudaram.length;
      corpo = '<div style="font-size:12.5px;line-height:1.45;color:var(--muted);padding:6px 14px 8px">O Dash segue o Agendor: estas vendas mudaram de origem lá e o Dash acompanhou. Leitura incompleta do sistema nunca rebaixa uma origem já gravada.</div>' +
        r.mudaram.map(function (d) { return linhaHTML(d, esc(nomeOrigem(d.de)) + ' → ' + esc(nomeOrigem(d.para)) + ' · ' + dataBr(d.em)); }).join('');
    } else {
      tit = 'Aguardando decisão do dono · ' + r.aguardando.length;
      corpo = r.aguardando.map(function (d) { return linhaHTML(d, 'mostrando ' + esc(nomeOrigem(d.origem, d.especial)) + ' · ' + esc(d.motivo)); }).join('');
    }
    if (!corpo) corpo = '<div class="modal-empty">Nada aqui</div>';
    var t = $('modal-title'), b = $('modal-body'), o = $('modal-overlay');
    if (t && b && o) { t.textContent = tit; b.innerHTML = corpo; o.classList.add('show'); }
  }

  function chip(cls, n, rotulo, qual, dica) {
    return '<button type="button" class="rc-chip ' + cls + (n > 0 ? ' tem' : '') + '" data-q="' + qual + '" title="' + esc(dica) + '"><b>' + n + '</b><span>' + rotulo + '</span></button>';
  }

  // linha de conferência da rosca do período (mesmos dados da rosca em tela): soma das fatias, vendas em duas fatias, vendas sem origem registrada
  function confereHTML() {
    var bd = (typeof _origemData !== 'undefined' && _origemData && _origemData.bd) || null, c = conferirRosca(bd); if (!c) return '';
    var h = '<div class="rc-conf' + (c.ok ? '' : ' rc-conf-ruim') + '">';
    h += c.ok ? 'Rosca do período: <b>' + c.cont + (c.cont === 1 ? ' venda' : ' vendas') + '</b> · ' + money(c.valor) + ' · a soma das fatias fecha com o total e nenhuma venda aparece em duas fatias.'
              : '<b>Atenção:</b> a rosca não fecha (' + (c.fecha ? '' : 'soma das fatias diferente do total; ') + (c.dups.length ? c.dups.length + ' venda(s) em duas fatias: ' + esc(c.dups.slice(0, 5).join(', ')) : '') + ').';
    if (c.semOrigem.cont > 0) h += ' <b>' + c.semOrigem.cont + (c.semOrigem.cont === 1 ? ' venda sem nenhuma origem registrada' : ' vendas sem nenhuma origem registrada') + '</b> (' + money(c.semOrigem.valor) + '), contada(s) em Outbound por regra, não por dado.';
    return h + '</div>';
  }

  function pintar() {
    var box = $('origem-recon'); if (!box) return;
    var h = '<div class="orig-card rc-card"><div class="orig-hd"><span class="orig-title">Conferência de origem</span><span class="rc-sub" id="rc-sub"></span></div>';
    if (_st.erro && !_st.dados) {
      h += '<div class="rc-aviso">' + (_st.erro === 'sem_tabela' ? 'O registro de origem congelada ainda não foi ativado no servidor. Nada muda nos números até lá.' : 'Não consegui ler a conferência agora. Tento de novo sozinho em alguns minutos.') + '</div></div>';
      box.__h = null; box.innerHTML = h; return;
    }
    if (!_st.dados) { box.__h = null; box.innerHTML = h + '<div class="rc-aviso">Carregando…</div></div>'; return; }
    var r = _st.dados;
    h += '<div class="rc-chips">' +
      chip('rc-a', r.semOrigem.length, r.semOrigem.length === 1 ? 'venda do período com origem a confirmar' : 'vendas do período com origem a confirmar', 'sem', 'Ganhos do Arena do período que já estão na rosca, mas cuja origem ainda não foi confirmada no campo do Agendor') +
      chip('rc-b', r.mudaram.length, r.mudaram.length === 1 ? 'mudou de origem nos últimos 7 dias' : 'mudaram de origem nos últimos 7 dias', 'mud', 'O Agendor mudou e o Dash acompanhou') +
      chip('rc-c', r.aguardando.length, r.aguardando.length === 1 ? 'aguardando decisão' : 'aguardando decisão', 'dec', 'Origem restaurada à espera do dono') +
      '</div>' + confereHTML() + '<div class="rc-foot">O Dash segue o origem_deal do Agendor. Sem ele, vale a origem já gravada. Toque num número para ver a lista.</div></div>';
    var igual = box.__h === h;   // a rosca repinta a cada 20 s: só troca o HTML se algo mudou (não perde o foco do toque nem pisca)
    if (!igual) {
      box.__h = h; box.innerHTML = h;
      Array.prototype.forEach.call(box.querySelectorAll('.rc-chip'), function (b) { b.addEventListener('click', function () { abrir(b.getAttribute('data-q')); }); });
    }
    var sub = $('rc-sub'); if (sub && _st.ts) { var d = new Date(_st.ts); sub.textContent = 'lido ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  }

  // período da rosca em tela (o mesmo do cartão Vendas do período); sem rosca ainda, null = todos os tempos
  function periodoAtual() { try { var b = typeof _origemData !== 'undefined' && _origemData && _origemData.bd; return b && b.from && b.to ? { from: b.from, to: b.to } : null; } catch (_) { return null; } }
  // chamado pela página a cada pintura da rosca (troca de período/origem, venda nova): recalcula com os dados já baixados, zero rede
  function repintar() { if (_st.raw) { _st.dados = calcular(_st.raw.ganhos, _st.raw.fixas, _st.raw.eventos, Date.now(), periodoAtual()); } pintar(); }

  function carregar() {
    if (typeof _fetchRestAll_ !== 'function' || typeof SUPABASE_URL === 'undefined') { setTimeout(carregar, 1500); return; }
    var corte = encodeURIComponent(seteDiasAtras());
    Promise.all([
      _fetchRestAll_('dash_geral_deals', 'select=id,title,value,origin,status,data_real_evento,end_time,won_at,closed_at&status=eq.won&funnel_id=eq.' + ARENA + '&order=id'),
      _fetchRestAll_('dash_deal_origem_fixa', 'select=deal_id,title,funnel_id,origin,especial,fonte,confirmada,decisao_origin,pendente,pendente_motivo,fixed_at&funnel_id=eq.' + ARENA + '&order=deal_id'),
      _fetchRestAll_('dash_deal_origem_fixa', 'select=deal_id,title,funnel_id,origin,especial,fonte,confirmada,decisao_origin,pendente,pendente_motivo,fixed_at&pendente=eq.1&order=deal_id'),
      _fetchRestAll_('dash_deal_origem_eventos', 'select=deal_id,em,tipo,de_origin,para_origin,fonte,funnel_id,title,value,nota&em=gte.' + corte + '&order=em.desc')
    ]).then(function (r) {
      var vistos = {}, todas = r[1].concat(r[2]).filter(function (f) { var k = String(f.deal_id); if (vistos[k]) return false; vistos[k] = 1; return true; });
      _st.raw = { ganhos: r[0], fixas: todas, eventos: r[3] };
      _st.dados = calcular(r[0], todas, r[3], Date.now(), periodoAtual()); _st.erro = null; _st.ts = Date.now(); pintar();
    }).catch(function (e) {
      _st.erro = (e && e.status >= 400 && e.status < 500) ? 'sem_tabela' : 'rede'; pintar();
    });
  }

  window.OrigemRecon_ = { calcular: calcular, conferirRosca: conferirRosca, abrir: abrir, recarregar: carregar, repintar: repintar };
  // auditoria 19/11 (custo no D1): atualiza a cada 10 min SÓ com a aba visível; ao voltar à aba, relê se passou de 10 min.
  function iniciar() {
    pintar(); carregar();
    setInterval(function () { if (!document.hidden) carregar(); }, 10 * 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - _st.ts > 10 * 60000) carregar(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
