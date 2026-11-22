"""19/11/2026: estado por peça em CARDS (nome, selo, versão, data, 2 a 4 tópicos curtos) e figura simples dos papéis e das entradas.
Os tópicos são resumos escritos a partir dos itens de estado.json (nada novo); o texto completo de cada item fica na linha do tempo recolhível."""
import json, os
from comp import e, pill, selo, curto, n_palavras
AQUI = os.path.dirname(os.path.abspath(__file__))
EST = json.load(open(os.path.join(AQUI, "estado.json"), encoding="utf-8"))
COMP = {c["id"]: c for c in EST["componentes"]}
# ordem por área e tópicos curtos (resumo dos itens "no_ar" de estado.json)
AREAS = [
  ("Atendimento", ["ana"]), ("SDR e Hoje", ["hoje"]), ("Central", ["central"]), ("Agentes", ["bia"]), ("Números e CRM", ["dash", "agendor"]),
]
TOPICOS = {
  "ana": ["Atende lojistas do inbound no WhatsApp, qualifica e repassa ao SDR", "Retoma quem some; encerra fora do perfil com educação", "Deploys até 22/11/2026 (17h31): repasse de quem quer comprar, sentinela com texto aprovado, aviso das paradas na página Central, rotinas sem teto"],
  "bia": ["Avisa a equipe no WhatsApp (muitos com botão) e escreve no Agendor, relendo para confirmar", "Motores proativos e painel do representante", "GS Engage desligado por padrão, conversa reaberta entregue e backup completo (22/11/2026), lista de paradas da página Central e lote 2 de avisos"],
  "hoje": ["Mesa do SDR sem travas de horário", "Fila por listas; atrasadas lidas aos poucos", "Qualificação cria o negócio no funil certo", "Livro local de ações e raia Closer (19/11/2026)"],
  "central": ["Atendimento: conversas com selos, histórico e áudios", "Assumir, devolver, repassar, pausar, instruir", "Controles da Bia com desfazer, filas, folga e custo", "Selo da janela de 24 h e filtros"],
  "dash": ["Vendas, SDR, anúncios e agentes", "Faixa vermelha quando os dados congelam", "Rosca sem corte"],
  "agendor": ["Funis: Ana, SDR Inbound e Arena", "A Ana ganha ao qualificar", "O Arena só nasce quando o SDR qualifica pela página Hoje"],
}
import json as _json, os as _os
def _carregar_versoes():
    f = _os.environ.get("ECO_VERSOES") or _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "versoes.json")
    return {x["id"]: x for x in _json.load(open(f, encoding="utf-8"))["sistemas"]}
def versao_de(i):
    """20/11/2026: a versão mostrada na ficha de cada peça sai SÓ de versoes.json (fonte única; antes havia um dict fixo que ficou velho).
    A página pública não mostra hash: sistema com hash mostra o tipo e a data/hora do último deploy."""
    import re as _re
    if i == "agendor": return "sem versão própria"
    x = _carregar_versoes()[i]; v = x["versao"]; d = x["data"].replace("página ", "")
    if _re.search(r"[0-9a-f]{8}", v):
        return {"ana": "deploy de ", "bia": "deploy de ", "central": "publicada em ", "dash": "página de "}.get(i, "publicada em ") + d
    return v
VERSAO = {i: versao_de(i) for i in ("ana", "bia", "hoje", "central", "dash", "agendor")}

RES_ITEM = {
 "Preparados e desligados por chave": "Contador de chamadas ao Agendor e nota única de repasse (desligados por chave)",
 "Em código e desligada por chave": "Recuperação SDR só com sinal (em código, desligada)",
 "Em correção: fase 2 do Dash": "Fase 2 do Dash (ajustes depois da faixa de dados congelados)",
 "Cadência de 3 toques": "Cadência de 3 toques com mensagens de utilidade",
 "Juízes de IA": "Juízes de IA como guarda-corpo em tempo real",
 "Controles manuais completos": "Controles manuais: ganho, perdido, repasse e edição de dados do lead",
 "Calendário real": "Calendário real, alertas com botão e retomada por modelo após 24 h",
 "Tela de Usuários e Instagram": "Tela de Usuários e papéis, Instagram e hub: em construção, NÃO no ar",
}

def palavras(x, n):
    for k, v in RES_ITEM.items():
        if x.startswith(k):
            return v
    for pref in ("Em voo: ", "Em simulação: ", "Em correção: "):
        if x.startswith(pref): x = x[len(pref):]
    w = x.split()
    return " ".join(w[:n]).rstrip(",.:;") + ("…" if len(w) > n else "")

def peca(c, deck=False, area=None):
    i = c["id"]; nome = c["nome"]
    tops = "".join(f"<li>{e(t)}</li>" for t in TOPICOS[i])
    extra = ""
    for k, rot, cl in (("implantacao", "Em implantação", "te"), ("planejado", "Planejado", "pl")):
        if c[k]:
            for x in c[k][:3]:
                if x.startswith("Em correção: "):
                    extra += f'<div class="pc-x"><span class="pill p-corr">Em correção</span><ul><li>{e(palavras(x, 12))}</li></ul></div>'
                elif x.startswith("Em simulação: "):
                    extra += f'<div class="pc-x"><span class="pill p-sim">Em simulação</span><ul><li>{e(palavras(x, 12))}</li></ul></div>'
                else:
                    extra += f'<div class="pc-x"><span class="pill p-{cl}">{rot}</span><ul><li>{e(palavras(x, 12))}</li></ul></div>'
    PK = {"no_ar": ("ok", "No ar"), "implantacao": ("te", "Em implantação"), "planejado": ("pl", "Planejado")}
    def selo_item(k, x):
        if x.startswith(("Em correção: ", "Em simulação: ", "Em voo: ")):
            return ""   # o próprio item já mostra o selo (antes saía o selo duplicado)
        return '<span class="pill p-' + PK[k][0] + '">' + PK[k][1] + '</span>'
    linha = "".join('<li class="full">' + selo_item(k, x) + (" " if selo_item(k, x) else "") + selo(x, deck) + "</li>" for k in ("no_ar", "implantacao", "planejado") for x in c[k])
    tl = f'<details class="mais pc-tl"><summary><span>Histórico de versões (linha do tempo)</span></summary><ol class="tl">{linha}</ol></details>'
    kick = f'<span class="peca-k">{e(area)}</span>' if area else ""
    return (f'<div class="peca">{kick}<div class="peca-h"><b>{nome}</b>{pill("ok" if c["estado"] == "no ar" else "te")}</div>'
            f'<p class="peca-m">{e(c["papel"])} · versão: {e(VERSAO[i])} · {c["data"]}</p><ul class="peca-t">{tops}</ul>{extra}{tl}</div>')

def extras():
    return [
      ("Painel do Representante (nova recarga)", "ok", "Painel no ar (deploy de 09/11/2026); pacote novo de recarga em horário comercial: a conferir (20/11/2026)", "09/11/2026"),
      ("Este Ecossistema", "te", "Atualizado, com apresentação em slides; publica depois do teste visual e do auditor", "19/11/2026"),
      ("Playbook comercial", "te", "Em construção (página /playbook/ atrás do login da página Central)", "sem data"),
      ("Plataforma", "pl", "Mineração de leads; arquivar modelos antigos da Meta; revisão das cadências com dados reais", "sem data"),
    ]

def peca_extra(n, k, t, d):
    return (f'<div class="peca"><div class="peca-h"><b>{n}</b>{pill(k, "Em construção" if n == "Playbook comercial" else None)}</div><p class="peca-m">{d}</p><ul class="peca-t"><li>{e(t)}</li></ul></div>')

def figura_papeis():
    """Os 3 papéis e os 4 jeitos de entrada (fonte: pedido do dono em 19/11/2026 e seções Ana/Outbound desta página)."""
    ent = [("Anúncio", "ana"), ("Site (formulário)", "ana"), ("WhatsApp direto", "ana"), ("Lista (planilha)", "sdr")]
    ch = lambda t, k: f'<div class="fp-e fp-{k}">{t}</div>'
    return ('<figure class="fp" role="group" aria-label="Quatro jeitos de entrada e os três papéis: Ana, SDR humano e representante"><div class="fp-g">'
      '<div class="fp-c"><h4>4 jeitos de entrada</h4>' + "".join(ch(t, k) for t, k in ent) + '</div>'
      '<div class="fp-a" aria-hidden="true">→</div>'
      '<div class="fp-c"><h4>Quem atende</h4>'
      '<div class="fp-r fp-ana"><b>Ana</b><span>SDR IA do inbound: anúncio, site e WhatsApp direto</span></div>'
      '<div class="fp-r fp-sdr"><b>SDR (humano)</b><span>Lista (outbound) e continua o que a Ana qualifica ou repassa</span></div></div>'
      '<div class="fp-a" aria-hidden="true">→</div>'
      '<div class="fp-c"><h4>Quem fecha</h4><div class="fp-r fp-rep"><b>Representante (closer)</b><span>Vendedor de campo: atende a carteira e fecha a venda</span></div></div>'
      '</div><figcaption class="sr">Anúncio, site e WhatsApp direto entram pela Ana; lista, pelo SDR humano. O SDR continua o que a Ana qualifica ou repassa; o representante (closer) fecha.</figcaption></figure>')

CSS = '''
.peca{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 16px;min-width:0;box-shadow:var(--shadow)}
.peca-h .pill{white-space:nowrap;flex:none}
.peca-h{display:flex;align-items:center;justify-content:space-between;gap:8px}.peca-h b{font-size:19px;color:var(--purple-d)}
.peca-k{display:block;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--faint);font-weight:800;margin-bottom:2px}
.peca-m{margin:2px 0 8px;font-size:13.5px;color:var(--muted)}
.peca-t{margin:0 0 6px;padding-left:1.1em}.peca-t li{margin:3px 0}
.pc-x{margin:6px 0;font-size:14px}.pc-x ul{margin:4px 0 0;padding-left:1.1em}
.tl{margin:6px 0 2px;padding-left:1.2em;font-size:14px;color:var(--muted)}.tl li{margin:4px 0}
.areas h3{margin:22px 0 8px}
.fp{margin:14px 0}.fp-g{display:grid;grid-template-columns:1fr auto 1.3fr auto 1fr;gap:10px;align-items:stretch}
.fp-c{display:flex;flex-direction:column;gap:8px}.fp-c h4{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--faint);margin:0}
.fp-a{align-self:center;font-size:28px;color:var(--mag);font-weight:800}
.fp-e,.fp-r{border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--card);font-weight:700}
.fp-r b{display:block;font-size:17px;color:var(--purple-d)}.fp-r span{font-size:14px;color:var(--muted);font-weight:500}
.fp-ana{border-color:var(--purple)}.fp-sdr{border-color:var(--mag)}.fp-rep{border-color:var(--green-l)}
@media (max-width:820px){.fp-g{grid-template-columns:1fr}.fp-a{transform:rotate(90deg);justify-self:center}}
'''
