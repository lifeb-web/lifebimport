// Teste estático + jsdom do Ecossistema (14/11/2026): estrutura, links internos, nomes proibidos, segredos, versão, acessibilidade básica e JS sem erro.
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import { t, resumo, HTML, RAIZ } from "./_comum.mjs";
const require = createRequire((process.env.JSDOM_DIR || "/private/tmp/jsd") + "/node_modules/"); const { JSDOM, VirtualConsole } = require("jsdom");
const erros = []; const vc = new VirtualConsole(); vc.on("jsdomError", (e) => erros.push(String(e.message).slice(0, 160)));
const dom = new JSDOM(HTML, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://projetojlbv.com.br/ecossistema/", virtualConsole: vc });
const D = dom.window.document; await new Promise((r) => setTimeout(r, 300));
t("JS roda no jsdom sem erro", erros.length === 0, erros);
const secs = [...D.querySelectorAll("main .sec")]; const ids = secs.map((s) => s.id);
t("24 seções com id único", secs.length === 24 && new Set(ids).size === 24, ids);
t("todos os ids do documento são únicos", (() => { const a = [...D.querySelectorAll("[id]")].map((e) => e.id); return new Set(a).size === a.length; })());
t("cada seção tem título h2 e aria-labelledby válido", secs.every((s) => D.getElementById(s.getAttribute("aria-labelledby")) && s.querySelector("h2")));
const nav = [...D.querySelectorAll(".toc a")]; t("índice tem 24 links e todos apontam para uma seção", nav.length === 24 && nav.every((a) => ids.includes(a.getAttribute("href").slice(1))));
const ancoras = [...D.querySelectorAll('a[href^="#"]')].filter((a) => a.getAttribute("href").length > 1); t("todos os links internos (#hash) têm destino", ancoras.every((a) => D.getElementById(a.getAttribute("href").slice(1))), ancoras.filter((a) => !D.getElementById(a.getAttribute("href").slice(1))).map((a) => a.href));
t("nenhum link externo no corpo (só fontes no head)", [...D.querySelectorAll("main a[href^='http']")].length === 0);
t("15 desenhos, cada um com legenda para leitor de tela", D.querySelectorAll("figure.fig").length === 15 && [...D.querySelectorAll("figure.fig")].every((f) => f.querySelector("figcaption.sr").textContent.length > 40));
t("tabelas com cabeçalho e rótulos para o celular (data-l)", [...D.querySelectorAll("table")].every((tb) => tb.querySelector("thead th") && [...tb.querySelectorAll("tbody td")].every((td) => td.hasAttribute("data-l"))));
t("html lang pt-BR, viewport, título e versão", D.documentElement.lang === "pt-BR" && /viewport-fit=cover/.test(D.querySelector('meta[name=viewport]').content) && D.title === "Ecossistema Life B" && /^\d{4}-\d{2}-\d{2}\.\d+$/.test(D.querySelector('meta[name=versao]').content));
const versao = D.querySelector('meta[name=versao]').content; t("versão aparece na capa, no topo, no rodapé e no histórico", ["#inicio", ".mast", ".foot", "#sobre"].every((s) => D.querySelector(s).textContent.includes(versao)), versao);
t("histórico de versões tem a versão atual e a anterior (09/11)", /Histórico de versões/.test(D.querySelector("#sobre").innerHTML) && D.querySelector("#sobre").textContent.includes("2026-11-09"));
t("há seção Central com o desenho das conexões", !!D.querySelector("#central figure.fig") && /Ana/.test(D.querySelector("#central").textContent) && /Canal/.test(D.querySelector("#central").textContent) && /Dash/.test(D.querySelector("#central").textContent));
t("modo apresentação: deck com slides, controles e botão Apresentar", !!D.getElementById("deck") && D.querySelectorAll("#deck .slide").length >= 15 && D.querySelectorAll("#deck .slide").length <= 42 && !!D.getElementById("dctl") && !!D.getElementById("apBtn") && !!D.getElementById("estado-eco"));
t("imagens com alt; botões só com ícone têm aria-label", [...D.querySelectorAll("img")].every((i) => i.hasAttribute("alt")) && [...D.querySelectorAll("button")].every((b) => b.getAttribute("aria-label") || b.textContent.trim()));
t("seções-chave presentes (Ana, Bia, funis, 3 destinos, cadência, recuperação, Hoje, Central, Meta, segurança, observabilidade, status, checklist)", ["ana", "ana-seguranca", "bia", "destinos", "cadencia", "recuperacao", "hoje", "central", "meta", "seguranca", "observ", "status", "checklist", "crm", "regras"].every((i) => ids.includes(i)));
const texto = (D.body.textContent || "").replace(/\s+/g, " "); const bruto = HTML;
// ---- nomes de pessoas proibidos ----
const NOMES = ["Robert", "Roberto", "Felipe", "Cassiano", "Luiz", "Bruno", "Thais", "Thaís", "Giselle", "Guilherme", "Natan", "Gabriella", "Gabriela", "Cleomar", "Isabela", "Eduardo", "Nathalia", "Natália", "Washington", "Anderson", "Francinaldo", "Felicio", "Manoel", "Diego", "Trajano", "Samarah", "Cleber", "Alline", "Camello", "Marques", "Claude", "Codex", "Anthropic", "OpenAI", "Keychain", "OneDrive"];
const temNome = (n, txt) => new RegExp("(^|[^\\p{L}])" + n + "([^\\p{L}]|$)", "iu").test(txt);   // 20/11/2026: sem diferenciar maiúsculas (felipe e ROBERT também são nomes); palavra inteira
const achados = NOMES.filter((n) => temNome(n, bruto.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, " ")));
t("detector de nomes pega felipe, ROBERT e Robert, mas não palavras que só contêm o nome", temNome("Felipe", "ligar para felipe agora") && temNome("Robert", "AVISO ROBERT.") && temNome("Robert", "o Robert") && !temNome("Luiz", "Luizinho") && !temNome("Bruno", "brunoso") && !temNome("Diego", "diegos"));
const rep = /(^|[^\p{L}])Rep([^\p{L}]|$)/u.test(texto); t("regra do projeto: \"representante\" nunca abreviado como \"Rep\"", !rep);
// 20/11/2026: tabela de versões por deploy: nenhum deploy repete a verificação de outro, a fumaça não cita outra versão e a cadeia "anterior" é estritamente cronológica
{
  const vj = JSON.parse(fs.readFileSync(process.env.ECO_VERSOES_TESTE || path.join(RAIZ, "tools/ecossistema/versoes.json"), "utf8")); const dep = vj.deploys;
  const quando = (d) => { const m = /(\d\d)\/(\d\d)\/(\d{4})(?: \(~?(\d\d)h(\d\d)?)?/.exec(d || ""); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) : null; };
  const hexo = (v) => (/^[0-9a-f]{8}/.exec(v || "") || [])[0];
  const igualVerif = []; const vistos = {};
  for (const d of dep) { const k = d.sistema + "|" + ["varredura", "testes", "auditor", "fumaca", "rollback"].map((c) => d[c]).join("|"); if (d.testes && d.testes !== "a registrar" && d.fumaca !== "a registrar") { if (vistos[k]) igualVerif.push(d.sistema + " " + d.versao.slice(0, 8) + " repete " + vistos[k]); else vistos[k] = d.versao.slice(0, 8); } }
  t("nenhum deploy repete a verificação (varredura, testes, auditor, fumaça, rollback) de outro", igualVerif.length === 0, igualVerif);
  const fumaca = dep.filter((d) => hexo(d.versao) && /[0-9a-f]{8}/.test(d.fumaca || "")).filter((d) => !(d.fumaca.match(/[0-9a-f]{8}/g) || []).every((h) => h === hexo(d.versao))).map((d) => d.versao.slice(0, 8) + ": " + d.fumaca.slice(0, 60));
  t("a fumaça de cada deploy cita só a própria versão", fumaca.length === 0, fumaca);
  const laco = []; const porSis = {};
  for (const d of dep) (porSis[d.sistema] ||= []).push(d);
  for (const [sis, lst] of Object.entries(porSis)) for (const d of lst) { const ant = hexo(d.anterior); if (!ant) continue; const a = lst.find((x) => hexo(x.versao) === ant); if (a) { const q1 = quando(a.data), q2 = quando(d.data); if (!(q1 != null && q2 != null && q1 < q2)) laco.push(sis + ": " + d.versao.slice(0, 8) + " (" + d.data + ") tem anterior " + ant + " (" + a.data + ") que não é mais antigo"); } else if (hexo(d.versao) === ant) laco.push(sis + ": " + ant + " é anterior de si mesmo"); }
  const ordem = dep.filter((d) => /Ana|Bia/.test(d.sistema)).map((d) => quando(d.data)); // lista em ordem decrescente por sistema
  for (const [sis, lst] of Object.entries(porSis)) { const q = lst.map((d) => quando(d.data)).filter((x) => x != null); for (let i = 1; i < q.length; i++) if (q[i] > q[i - 1] && !/Ecossistema|Dash/.test(sis)) laco.push(sis + ": linha " + lst[i].versao.slice(0, 8) + " fora da ordem cronológica"); }
  t("cadeia 'anterior' dos deploys é estritamente cronológica (sem laço nem futuro)", laco.length === 0, laco);
}
// 20/11/2026: teste semântico barato (auditor): frases que prometem mais do que o sistema faz
{
  const txt = bruto.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
  const frases = txt.split(/(?<=[.;!?])\s+/);
  const ruim1 = frases.filter((f) => /(ponte|incremental)/i.test(f) && /\b(ligar|ligado|ligada)\b/i.test(f) && /(pronto|seguro|no ar)/i.test(f) && !/(não|NÃO|falta|simul|antes de|só depois)/.test(f));
  t("Dash: nenhuma frase diz que ligar a escrita incremental está pronto, seguro ou no ar", ruim1.length === 0, ruim1.map((f) => f.slice(0, 160)));
  const ruim2 = frases.filter((f) => /(nunca apaga por filtro|nunca apagam por filtro)/i.test(f) && !/(ligar|ligado|ligada|em ligar)/i.test(f));
  t("'nunca apaga por filtro' só aparece junto de 'ligar' (em simular o apagamento por filtro passa)", ruim2.length === 0, ruim2.map((f) => f.slice(0, 160)));
  const ruim3 = frases.filter((f) => /lista inteira/i.test(f) && /Central/.test(f) && !/(ocultas|checagem)/i.test(f));
  t("'lista inteira' junto de 'Central' só com 'ocultas' ou 'checagem' (a lista visível da página Central segue limitada a 200)", ruim3.length === 0, ruim3.map((f) => f.slice(0, 160)));
  // selo certo no bloco do Dash: card, ficha (item e linha do tempo) com 'Em simulação' e nunca 'Planejado' nem 'No ar'
  const card = /<h3>((?:(?!<\/h3>)[^])*Escrita incremental do Dash(?:(?!<\/h3>)[^])*)<\/h3>/.exec(HTML);
  t("card do Dash (escrita incremental): selo Em simulação, nunca Planejado nem No ar", !!card && /p-sim/.test(card[1]) && !/p-(pl|ok|te)\b/.test(card[1]), card && card[1].slice(0, 200));
  const itens = [...HTML.matchAll(/escrita incremental de anúncios e leads do Dash\./gi)].map((m) => HTML.slice(Math.max(0, m.index - 220), m.index)).filter((h) => !/Em simulação: $/.test(h));   // fora o dado embutido no script
  const pillAntes = (h) => { const m = [...h.matchAll(/class="(?:pill p|dp dp)-(\w+)"/g)]; return m.length ? m[m.length - 1][1] : null; };
  t("ficha do Dash: cada item da escrita incremental vem logo depois do selo Em simulação (item e linha do tempo)", itens.length >= 4 && itens.every((h) => pillAntes(h) === "sim"), itens.map(pillAntes));
  const linha = /<tr[^>]*>(?:(?!<\/tr>)[^])*Escrita incremental de anúncios e leads: ponte(?:(?!<\/tr>)[^])*<\/tr>/.exec(HTML);
  t("checklist do Dash: a escrita incremental não tem selo No ar", !!linha && !/p-ok\b/.test(linha[0]), linha && linha[0].slice(0, 120));
  const frasesLigar = frases.filter((f) => f.length < 500 && /\bligar\b/i.test(f) && /(ponte|incremental|leads|Dash)/i.test(f));
  const semCautela = frasesLigar.filter((f) => !/(ainda não|pendente|falta|só depois|antes de|ao ligar|só ao ligar|em ligar|depois de|critério)/i.test(f));
  t("frases sobre ligar a escrita do Dash sempre trazem 'ainda não', pendente, falta ou critério", semCautela.length === 0, semCautela.map((f) => f.slice(0, 160)));
  const promessa = frases.filter((f) => /\bligar\b/i.test(f) && /(pronto|liberad|seguro|ok para)/i.test(f) && !/(não|NÃO|falta|pendente|simul|antes de|só depois|chave|autocura)/.test(f));
  t("nenhuma frase diz que ligar está pronto, liberado, seguro ou ok", promessa.length === 0, promessa.map((f) => f.slice(0, 160)));
}
// 21/11/2026 (auditor): termos que nunca podem aparecer na página pública (segurança: nada de onde nem qual credencial, nem origem de aviso externa)
{
  const PROIBIDOS = [["onesignal", /onesignal/i], ["planilha do Google", /planilha do Google/i], ["Apps Script", /Apps Script/i], ["chave/credencial exposta", /(chave|credencial)[^.]{0,40}exposta|exposta[^.]{0,40}(chave|credencial)/i], ["GS_API_KEY", /GS_API_KEY/i], ["repositório público", /reposit[óo]rio p[úu]blico/i], ["retryGSEngage", /retryGSEngage/i], ["os_v2", /\bos_v2/i], ["api key", /api[ _-]?key/i], ["chave de API", /chave de API/i], ["credencial", /credencial/i]];
  const achados2 = PROIBIDOS.filter(([, re]) => re.test(HTML)).map(([n]) => n);
  t("nenhum termo de segurança proibido na página (onesignal, planilha do Google, Apps Script, credencial, chave de API, repositório público...)", achados2.length === 0, achados2);
}
t("nenhum nome de pessoa (nem ferramenta interna) no HTML", achados.length === 0, achados);
// ---- segredos e dados pessoais ----
const PADROES = { "token sk-": /sk-[A-Za-z0-9_-]{16,}/, "JWT": /eyJ[A-Za-z0-9_-]{15,}\./, "Bearer": /Bearer\s+[A-Za-z0-9._-]{12,}/, "github/slack": /(ghp_|gho_|xox[bpa]-)[A-Za-z0-9-]{10,}/, "hex longo": /\b[a-f0-9]{32,}\b/i, "telefone (62) 9": /\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/, "telefone com 55": /\b55\d{10,11}\b/, "CNPJ formatado": /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/, "CNPJ cru": /\b\d{14}\b/, "CPF": /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/, "e-mail": /[\w.+-]+@[\w-]+\.[\w.]+/, "senha=": /(senha|password|token|secret)\s*[:=]\s*\S{6,}/i, "chave de API": /(api[_-]?key|apikey)\s*[:=]/i, "id longo (>=8 dígitos)": /\b\d{8,}\b/ };
const ruins = Object.entries(PADROES).filter(([k, re]) => re.test(texto)).map(([k]) => k);
t("nenhum segredo, telefone, CNPJ, e-mail nem identificador longo no texto", ruins.length === 0, ruins);
const ruins2 = Object.entries(PADROES).filter(([k, re]) => re.test(bruto.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/viewBox="[^"]*"|d="[^"]*"|points="[^"]*"/g, ""))).map(([k]) => k);
t("o HTML bruto (atributos, scripts) também está limpo", ruins2.length === 0, ruins2);
t("sem linguagem que a regra de projeto proíbe (burlar, fingir, pego, foge da regra)", !/\b(burlar|burla|fingir|foge da regra|pego)\b/i.test(texto));
t("sem termos internos operacionais (Mac, 11h backup, chaves, rotas)", !/\b(Mac |Keychain|wrangler|worker\.dev|KV |SDR_[A-Z_]+|ENFORCE_|ANA_[A-Z_]+)/.test(texto));
t("datas no formato dia/mês/ano (sem AAAA-MM-DD no texto, exceto a versão)", !/\b\d{4}-\d{2}-\d{2}\b/.test(texto.replace(/\d{4}-\d{2}-\d{2}\.\d+/g, "").replace("2026-11-09", "")));
t("sem hashes de commit nem versões técnicas na página pública", !/(?<![\w-])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8}(?![\w-])/.test(texto), texto.match(/.{20}(?<![\w-])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8}(?![\w-]).{5}/)?.[0]);
t("sem a afirmação de cópia à gestão nem absolutos sobre botões/reenvio", !/(^|[^\p{L}])em cópia|com cópia à gestão|chegam sempre/u.test(texto));
t("terminologia: sempre \"página Hoje\" e \"página Central\" (nunca \"na Hoje\", \"pela Hoje\", \"a Central\" soltos)", !/(^|[^\p{L}])(na|nas|pela|pelas|da|das|à|às|a|para a|pra) (Hoje|Central)([^\p{L}0-9]|$)/iu.test(texto.replace(/Hoje 2\.0/g, "")), texto.match(/.{20}(^|[^\p{L}])(na|nas|pela|pelas|da|das|à|às|a|para a|pra) (Hoje|Central)([^\p{L}0-9]|$).{10}/iu)?.[0]);
t("papéis: a IA não vende (nenhum \"até a venda\" ligado à IA, à Ana ou à Bia)", !/(inteligência artificial|(^|[^\p{L}])IA([^\p{L}]|$)|(^|[^\p{L}])Ana([^\p{L}]|$)|(^|[^\p{L}])Bia([^\p{L}]|$))[^.]{0,90}até a venda|até a venda[^.]{0,50}(inteligência artificial|(^|[^\p{L}])IA([^\p{L}]|$))/iu.test(texto), texto.match(/.{40}até a venda.{30}/)?.[0]);
// ---- coerência página x apresentação x estado.json (uma fonte só) ----
{ const J = JSON.parse(D.getElementById("estado-eco").textContent); const nomes = J.componentes.map((c) => c.nome);
  const deckTxt = D.getElementById("deck").textContent.replace(/\s+/g, " "), pagTxt = [...D.querySelectorAll("main .sec")].map((x) => x.textContent).join(" ").replace(/\s+/g, " ");
  t("todo componente do estado.json aparece na apresentação e na página longa", nomes.every((n) => deckTxt.includes(n) && pagTxt.includes(n)), nomes.filter((n) => !deckTxt.includes(n) || !pagTxt.includes(n)));
  const itens = J.componentes.flatMap((c) => [...c.no_ar, ...c.implantacao, ...c.planejado]);
  const stat = (D.querySelector("#status") || { textContent: "" }).textContent.replace(/\s+/g, " ");
  t("todo item de estado.json aparece no slide de estado e na seção Status (mesmo estado nos dois)", itens.every((i) => deckTxt.includes(i) && stat.includes(i)), itens.filter((i) => !deckTxt.includes(i) || !stat.includes(i)));
  const nDeck = [...D.querySelectorAll("#deck .peca-h b")].map((b) => b.textContent.trim());
  t("o slide de estado só lista componentes que existem no estado.json", nDeck.length > 0 && nDeck.every((n) => nomes.includes(n)), nDeck);
  const EXTRAS = ["SDR e cadência", "Painel do Representante (nova recarga)", "Este Ecossistema", "Bia", "Plataforma", "Playbook comercial"]; const nPag = [...D.querySelectorAll("#status .peca-h b")].map((b) => b.textContent.trim());
  t("a seção Status só lista componentes do estado.json (ou itens fixos conhecidos)", nPag.length > 0 && nPag.every((n) => nomes.includes(n) || EXTRAS.includes(n)), nPag.filter((n) => !nomes.includes(n) && !EXTRAS.includes(n)));
  const datas = { json: J.atualizado_em, paginaCapa: /atualizado em (\d\d\/\d\d\/\d{4})/.exec(D.querySelector("#inicio").textContent)?.[1], rodape: (D.getElementById("atualizadoEm") || {}).textContent?.trim(), capaApresentacao: /Atualizado em (\d\d\/\d\d\/\d{4})/.exec(D.getElementById("sl-capa").textContent)?.[1], statusSecao: /Posição de (\d\d\/\d\d\/\d{4})/.exec(D.getElementById("sl-estado").textContent)?.[1] };
  t("'atualizado em' igual no estado.json, na capa da página, no rodapé, na capa da apresentação e no slide de estado", new Set(Object.values(datas)).size === 1, datas); }
t("datas sempre dd/mm/aaaa (nenhuma data sem ano no texto)", !/(?<![\d/.,])\d{1,2}\/\d{1,2}(?![\d/])/.test(texto), texto.match(/.{15}(?<![\d/.,])\d{1,2}\/\d{1,2}(?![\d/]).{10}/)?.[0]);
t("horário de contato da Ana: nenhum \"só entre 8h e 22h, todos os dias\"", !/8h (e|a|às) 22h, todos os dias|só entre 8h e 22h/i.test(texto));
// ---- comportamento no jsdom (deck) ----
const w = dom.window; w.document.getElementById("apBtn").click();
t("jsdom: clicar em Apresentar abre o deck com UM slide visível", w.document.documentElement.classList.contains("deck-on") && D.querySelectorAll(".slide.on").length === 1);
const tecla = (k) => w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: k, bubbles: true }));
tecla("ArrowRight"); tecla("ArrowRight"); const i2 = w.__deck.estado().i; tecla("ArrowLeft"); const i1 = w.__deck.estado().i;
t("jsdom: setas avançam e voltam", i2 === 2 && i1 === 1, [i2, i1]);
tecla("End"); t("jsdom: End vai ao último", w.__deck.estado().i === w.__deck.N - 1); tecla("Home"); t("jsdom: Home vai ao primeiro", w.__deck.estado().i === 0);
tecla("Escape"); t("jsdom: Esc sai da apresentação", !w.document.documentElement.classList.contains("deck-on"));
const est = JSON.parse(D.getElementById("estado-eco").textContent);
t("estado.json embutido: data dd/mm/aaaa e estados válidos", /^\d{2}\/\d{2}\/\d{4}$/.test(est.atualizado_em) && est.componentes.every((c) => ["no ar", "em implantação", "planejado"].includes(c.estado) && Array.isArray(c.no_ar) && Array.isArray(c.implantacao) && Array.isArray(c.planejado)));
t("página mostra 'Atualizado em' com a data do estado.json", texto.includes(est.atualizado_em) && /tualizado em/.test(texto));
t("futuro marcado como planejado e nada 'em implantação' aparece como 'no ar' no deck", (() => { const d = D.getElementById("deck").textContent; return /Planejado/.test(d) && /Em implantação/.test(d) && est.componentes.every((c) => c.implantacao.every((x) => ![...D.querySelectorAll("#deck li.full")].some((li) => li.textContent.includes(x) && li.querySelector(".p-ok")))); })());
resumo();
