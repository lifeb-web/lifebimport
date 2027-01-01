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
      const f2 = url.searchParams.get("filtro") || "todas"; const q = (url.searchParams.get("q") || "").toLowerCase();
      if (f2 === "sem_telefone" || f2 === "sem_email") { const its = fx.falta.itens.filter((x) => x.falta.includes(f2)); return { json: ok({ itens: its, proximo_cursor: null, busca_ignorada: !!q, so_falta: f2 }) }; }
      let its = f2 === "inadimplentes" ? fx.lojas_inadimplentes.itens : f2 === "sem_contato" ? fx.lojas_sem_contato.itens : fx.lojas_todas.itens;
      if (q) its = its.filter((x) => (x.nome || "").toLowerCase().includes(q));
      return { json: ok({ itens: its, proximo_cursor: null }) };
    }
    if (u === "/contatos/loja") { const c = url.searchParams.get("cnpj"); return fx.loja[c] ? { json: ok(fx.loja[c]) } : { status: 404, json: { ok: false, erro: "loja_nao_encontrada", mensagem: "Não achei essa loja. Atualize a tela." } }; }
    if (u === "/contatos/historico") { const c = url.searchParams.get("cnpj"); return { json: ok(fx.historico[c] || { itens: [], proximo_cursor: null }) }; }
    return null;
  };
  return { over, log, fx, info };
}
module.exports = { FX, TODAS, criar, clone, ok };
