// Servidor falso da aba Contatos (31/12): responde com as respostas REAIS (formato) do simulador do caderno, com dados SINTÉTICOS (contatos_fixture.json).
const fs = require("fs"); const path = require("path");
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, "contatos_fixture.json"), "utf8"));
const TODAS = ["adicionar_contato", "editar_contato", "marcar_numero_errado", "nao_usar", "confirmar", "reativar", "marcar_contador", "tirar_contador", "unir", "manter_separados", "desfazer_edicao", "apontar_dado", "observar_loja"];
const clone = (x) => JSON.parse(JSON.stringify(x));
const ok = (d) => ({ ok: true, ligado: true, dados: d });
// opts: variante ("fresca"|"velha"), acoes, papel, ligado:false, falhas:{resumo:true,...}, post(u, body)->{status,json}, mut(fx)->muda a cópia
function criar(opts = {}) {
  const fx = clone(FX[opts.variante || "fresca"]); if (opts.mut) opts.mut(fx);
  const info = { ok: true, ligado: opts.ligado !== false, papel: opts.papel || "gestor", acoes: opts.acoes || TODAS, ...(opts.ligado === false ? { mensagem: "O caderno de contatos ainda não está ligado à Central (exemplo)." } : {}) };
  const log = { gets: [], posts: [] };
  const over = async (u, url, req, body) => {
    if (opts.papeis && u === "/papeis") return { json: opts.papeis };
    if (!u.startsWith("/contatos")) return null;
    if (req.method() === "POST") { log.posts.push({ u, body }); if (opts.post) return opts.post(u, body); return { json: { ok: true } }; }
    log.gets.push(u + url.search);
    if (opts.get) { const o = await opts.get(u, url, fx); if (o) return o; }
    if (u === "/contatos") return { json: info };
    if (!info.ligado) return { json: { ok: true, ligado: false, mensagem: info.mensagem } };
    const f = opts.falhas || {}; const nome = u.split("/")[2];
    if (f[nome]) return { status: 502, json: { ok: false, ligado: true, erro: "x", mensagem: "Não consegui ler o caderno de contatos agora. Tente de novo em instantes." } };
    if (u === "/contatos/resumo") return { json: ok(fx.resumo) };
    if (u === "/contatos/saude") return { json: ok(fx.saude) };
    if (u === "/contatos/fila") return { json: ok(fx.fila) };
    if (u === "/contatos/falta") return { json: ok(fx.falta) };
    if (u === "/contatos/lojas") {
      // Contrato final da busca: total, tem_mais, proximo_cursor, ordem, dir (+ total_exato, indice_incompleto, aviso, aviso_texto vindos de opts.extra)
      const sp = url.searchParams; const nm = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const q = (sp.get("q") || "").trim();
      if (opts.atrasoLojas) { const ms = opts.atrasoLojas(sp); if (ms) await new Promise((r) => setTimeout(r, ms)); }
      if (q && q.replace(/[^0-9a-zA-Z\u00C0-\u00FF]/g, "").length < 3) return { status: 422, json: { ok: false, ligado: true, erro: "busca_recusada", mensagem: "Escreva um pouco mais na busca (pelo menos 3 letras ou números)." } };
      if (opts.lojas422) { const o = opts.lojas422(sp); if (o) return { status: 422, json: { ok: false, ligado: true, ...o } }; }
      const falta = (c, k) => (fx.falta.itens.find((x) => x.cnpj === c) || { falta: [] }).falta.includes(k);
      let its = fx.lojas_todas.itens.slice();
      for (const t of nm(q).split(/\s+/).filter(Boolean)) its = its.filter((x) => nm([x.nome, x.cidade, x.uf, x.cnpj, x.cnpj_formatado, x.representante].join(" ")).includes(t));
      const M = { sem_contato: (x) => x.sem_contato === true, sem_telefone: (x) => falta(x.cnpj, "sem_telefone"), sem_email: (x) => falta(x.cnpj, "sem_email"), sem_financeiro: (x) => x.tem_financeiro === false, divergente: (x) => x.divergente === true, em_conflito: (x) => x.em_conflito > 0, pediram_parar: (x) => x.pediram_parar === true };
      for (const k of Object.keys(M)) if (sp.get(k) === "1") its = its.filter(M[k]);
      const inad = sp.get("inadimplente"); if (inad === "sim") its = its.filter((x) => x.inadimplente); if (inad === "nao") its = its.filter((x) => !x.inadimplente && !x.inadimplente_possivel); if (inad === "possivel") its = its.filter((x) => x.inadimplente_possivel);
      if (sp.get("tipo") && sp.get("tipo") !== "todos") its = its.filter((x) => (x.tipo || "cliente") === sp.get("tipo"));
      if (sp.get("uf")) its = its.filter((x) => x.uf === sp.get("uf")); if (sp.get("cidade")) its = its.filter((x) => nm(x.cidade) === nm(sp.get("cidade")));
      if (sp.get("representante")) its = its.filter((x) => nm(x.representante).includes(nm(sp.get("representante"))));
      if (sp.get("atualizado_antes")) its = its.filter((x) => x.atualizado_em && x.atualizado_em.slice(0, 10) < sp.get("atualizado_antes"));
      const ordem = sp.get("ordem") || "nome", dir = sp.get("dir") || "asc"; const ch = { nome: (x) => nm(x.nome), cidade: (x) => nm(x.cidade), atualizado: (x) => x.atualizado_em || "", contatos: (x) => x.n_contatos || 0 }[ordem] || ((x) => x.cnpj);
      its.sort((a, b) => (ch(a) < ch(b) ? -1 : ch(a) > ch(b) ? 1 : 0) * (dir === "desc" ? -1 : 1));
      const total = its.length; const lim = Number(sp.get("limite")) || 50; const ini = sp.get("cursor") ? Number(String(sp.get("cursor")).replace("o:", "")) : 0; const pag = its.slice(ini, ini + (opts.pagina || lim));
      const tem = ini + pag.length < total;
      return { json: ok({ itens: pag.map((x) => ({ ...x, nome_exibicao: x.nome || "Loja sem nome no cadastro" })), total, tem_mais: tem, proximo_cursor: tem ? "o:" + (ini + pag.length) : null, ordem, dir, ...(opts.extra || {}) }) };
    }
    if (u === "/contatos/loja") { const c = url.searchParams.get("cnpj"); return fx.loja[c] ? { json: ok(fx.loja[c]) } : { status: 404, json: { ok: false, erro: "loja_nao_encontrada", mensagem: "Não achei essa loja. Atualize a tela." } }; }
    if (u === "/contatos/historico") { const c = url.searchParams.get("cnpj"); return { json: ok(fx.historico[c] || { itens: [], proximo_cursor: null }) }; }
    return null;
  };
  return { over, log, fx, info };
}
module.exports = { FX, TODAS, criar, clone, ok };
