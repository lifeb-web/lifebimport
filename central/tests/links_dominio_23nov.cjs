// Central 23/11 (CEN-57): regra "só links em domínios nossos". Teste estático (sem navegador): todo atalho de central/cards.json aponta para uma página que EXISTE no repositório de páginas (domínio projetojlbv.com.br) ou para um destino externo da LISTA ABAIXO (decisão consciente, com motivo); nenhum link de artefato (claude.ai) em lugar nenhum; todo link que abre em outra aba leva rel="noopener noreferrer".
// Rodar: node central/tests/links_dominio_23nov.cjs   (a raiz do repositório de páginas é a pasta acima de central/)
const fs = require("fs"), path = require("path"); const B = require("./_base.cjs"); const S = B.suite("links_dominio_23nov");
const RAIZ = path.join(__dirname, "..", ".."); const html = fs.readFileSync(process.env.LINKS_HTML || path.join(RAIZ, "central", "index.html"), "utf8"); const cards = JSON.parse(fs.readFileSync(process.env.LINKS_CARDS || path.join(RAIZ, "central", "cards.json"), "utf8"));   // LINKS_HTML / LINKS_CARDS: só para os mutantes (copias em memória/tmp)
// Destinos EXTERNOS permitidos: infraestrutura da própria Life B que não mora no domínio do projeto. Acrescentar aqui é uma decisão do dono (proposta em PROPOSTAS-CENTRAL-23nov.md).
const EXTERNOS = { "https://gs-agendor-worker.robert131196.workers.dev/bia-saude": "saúde da Bia (JSON público do servidor)", "https://lifeb-canal.robert131196.workers.dev/": "Canal (chat com o Claude)", "https://lifeb-solicita-staging.robert131196.workers.dev": "Solicita (ambiente de teste)", "https://n8n-production-c46e.up.railway.app": "n8n (Bia antiga)" };
const lista = Array.isArray(cards) ? cards : cards.cards || cards.itens || [];
S.ok(lista.length >= 20, `cards.json tem os atalhos (${lista.length})`);
const vistos = new Set();
for (const c of lista) {
  const u = c.url; if (!u) continue; S.ok(!vistos.has(c.id), `id repetido no cards.json: ${c.id}`); vistos.add(c.id);
  if (/^https?:\/\//.test(u)) { S.ok(Object.prototype.hasOwnProperty.call(EXTERNOS, u), `atalho "${c.nome}" aponta para domínio de fora fora da lista permitida: ${u}`); S.ok(!/claude\.ai/.test(u), `atalho "${c.nome}" é link de artefato: ${u}`); S.ok(/^https:\/\//.test(u), `atalho "${c.nome}" sem https: ${u}`); }
  else { S.ok(u.startsWith("/"), `atalho "${c.nome}": caminho relativo sem barra inicial: ${u}`); const f = path.join(RAIZ, "." + u); const existe = fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, "index.html"))); S.ok(existe, `atalho "${c.nome}" aponta para página que NÃO existe no repositório: ${u}`); }
}
for (const u of Object.keys(EXTERNOS)) S.ok(lista.some((c) => c.url === u), `destino externo permitido sem uso (remova da lista): ${u}`);
S.ok(!/claude\.ai\/(artifact|public)/.test(html), "a página da Central não tem link de artefato do claude.ai");
S.ok(!/claude\.ai\/(artifact|public)/.test(JSON.stringify(cards)), "cards.json não tem link de artefato do claude.ai");
// todo link aberto em outra aba protegido
const abre = (html.match(/target=\\?["']_blank|\.target\s*=\s*['"]_blank/g) || []).length; const rel = (html.match(/\.rel\s*=\s*'noopener noreferrer'|rel=\\?["']noopener noreferrer/g) || []).length;
S.ok(abre > 0 && rel >= abre, `todo link em outra aba tem rel noopener noreferrer (abre=${abre}, rel=${rel})`);
// hosts citados no código da página: só os conhecidos
const hosts = new Set((html.match(/https?:\/\/[A-Za-z0-9.-]+/g) || []).map((x) => x.replace(/^https?:\/\//, ""))); const OK = new Set(["gs-agendor-worker.robert131196.workers.dev", "fonts.googleapis.com", "fonts.gstatic.com", "www.w3.org", "lifeb-solicita-staging.robert131196.workers.dev", "n8n-production-c46e.up.railway.app", "lifeb-canal.robert131196.workers.dev", "projetojlbv.com.br"]);
for (const h of hosts) S.ok(OK.has(h), `a página cita um endereço novo (${h}): confirme se é nosso e inclua na lista`);
S.fim();
