#!/usr/bin/env python3
"""Regra unica de CONGELADO da pagina Sucesso do Cliente (pedido do diretor #7135, 17/12/2026: "os leads do Washington estao congelados e isso
deve estar claro em Sucesso"). Modulo PURO (sem rede, sem escrita) + dois leitores finos usados pelos scripts de dados do Paulo.

DUAS FONTES (as duas valem):
  1) Agendor: o negocio vem com  frozen: true  e  freezing: {frozenAt, unfreezeAt, description, reason}  (SO LEITURA na API v3; formato lido de um negocio real
     em 17/12/2026: frozenAt '2026-12-09T13:55:09.000Z', unfreezeAt '2027-01-11T00:00:00.000Z' = data pura a meia-noite UTC, reason 'Outros', description texto livre).
     A tabela D1 do Dash so tem o flag  frozen (0/1); as datas/motivo vem de 1 GET por negocio congelado (cache do dia).
  2) Botao Congelar da Hoje (Bia): KV  sdr_hoje_cong_<dealId> = {v:1, dealId, ate:"AAAA-MM-DD", motivo, obs, quem, nome, em:<ms>, pendente, soCoordenacao...}.
     Vale enquanto  ate > hoje (BRT), a mesma regra da Hoje: no dia 'ate' o lead volta sozinho. Registro VENCIDO = nao congelado.
     NAO usar os marcadores sdr_cong_<id> (podem sobreviver ao descongelamento).
SO negocio ABERTO (status_agendor 1) pode ser "congelado": ganho (passou ao representante) e perdido ficam como estao.
Saida de resolver(): None ou {'fonte':'hoje'|'agendor'|'ambos','desde':'AAAA-MM-DD'|'','ate':'AAAA-MM-DD'|'','motivo':str}.  'ate' vazio = "Congelado no Agendor" (sem data de volta).
"""
import datetime, json, re, time, urllib.request, urllib.error

ABERTOS = ("na_fila", "em_cadencia", "fim_cadencia", "com_paulo_estado_nao_lido", "pronto_para_subir")   # status da pagina que um congelamento tira de "em andamento"
_PAT = [(re.compile(r"https?://\S+"), "[link]"), (re.compile(r"\S+@\S+"), "[e-mail]"), (re.compile(r"\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}"), "[número]"),
        (re.compile(r"\(?\d{2}\)?\s?9?\d{4}-?\d{4}"), "[número]"), (re.compile(r"\+?\d[\d .()/-]{7,}\d"), "[número]")]


def limpa(t, n=200):
    """Texto livre do motivo vai SO para a camada cifrada, mas a guarda de privacidade do cs_detalhe recusa CNPJ/telefone/e-mail/URL: mascara antes."""
    t = str(t or "").strip()
    t = re.sub(r"\b(\d{2})/(\d{2})/(\d{4})\b", r"\1§\2§\3", t)   # protege datas dd/mm/aaaa
    for p, r in _PAT: t = p.sub(r, t)
    return re.sub(r"\s+", " ", t.replace("§", "/"))[:n]


def _brt_ymd_de_ms(ms):
    return (datetime.datetime(1970, 1, 1) + datetime.timedelta(milliseconds=int(ms)) - datetime.timedelta(hours=3)).strftime("%Y-%m-%d")


def _ymd_iso(iso, data_pura=False):
    """'2026-12-09T13:55:09.000Z' -> '2026-12-09' (hora de Brasilia). data_pura: 'AAAA-MM-DDT00:00:00' (seletor de data do Agendor) = a data escrita, sem fuso."""
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}):(\d{2}))?", str(iso or ""))
    if not m: return ""
    if data_pura and (m.group(4) in (None, "00") and m.group(5) in (None, "00")): return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    if not m.group(4): return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    d = datetime.datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4)), int(m.group(5)), int(m.group(6))) - datetime.timedelta(hours=3)
    return d.strftime("%Y-%m-%d")


def da_hoje(rec, hoje_ymd):
    """Registro do KV sdr_hoje_cong_<id> (dict ou texto JSON) -> dict da regra, ou None se vazio/estragado/VENCIDO (ate <= hoje)."""
    if isinstance(rec, str):
        if not rec.strip(): return None
        try: rec = json.loads(rec)
        except Exception: return None
    if not isinstance(rec, dict): return None
    ate = str(rec.get("ate") or "")
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", ate) or ate <= hoje_ymd: return None   # vencido (ou data ruim) = nao esta congelado
    motivo, obs = str(rec.get("motivo") or "").strip(), str(rec.get("obs") or "").strip()
    texto = obs if (motivo.lower() in ("outro", "") and obs) else (motivo + (": " + obs if obs else ""))
    desde = ""
    try: desde = _brt_ymd_de_ms(rec["em"]) if rec.get("em") else ""
    except Exception: desde = ""
    return {"fonte": "hoje", "desde": desde, "ate": ate, "motivo": limpa(texto)}


def do_agendor(frozen, freezing):
    """frozen (bool) + freezing ({frozenAt, unfreezeAt, description, reason} ou None) -> dict da regra, ou None se nao congelado.
    Congelado sem freezing/sem unfreezeAt = 'ate' vazio (a pagina diz 'Congelado no Agendor')."""
    if not frozen: return None
    fz = freezing if isinstance(freezing, dict) else {}
    rs, ds = str(fz.get("reason") or "").strip(), str(fz.get("description") or "").strip()
    texto = ds if (rs.lower() in ("outros", "outro", "") and ds) else (rs + (": " + ds if ds else ""))
    return {"fonte": "agendor", "desde": _ymd_iso(fz.get("frozenAt")), "ate": _ymd_iso(fz.get("unfreezeAt"), data_pura=True), "motivo": limpa(texto)}


def resolver(status_agendor, frozen, freezing, hoje_rec, hoje_ymd):
    """Junta as duas fontes. status_agendor: 1 aberto, 2 ganho, 3 perdido (so aberto congela)."""
    if status_agendor not in (1, None): return None
    a, h = do_agendor(frozen, freezing), da_hoje(hoje_rec, hoje_ymd)
    if not a and not h: return None
    if a and h:
        ates = [x for x in (a["ate"], h["ate"]) if x]; desdes = [x for x in (a["desde"], h["desde"]) if x]
        return {"fonte": "ambos", "desde": min(desdes) if desdes else "", "ate": max(ates) if ates else "", "motivo": h["motivo"] or a["motivo"]}
    return a or h


def aplicar(x, paulo_id, hoje_ymd):
    """Aplica a regra a UM negocio do estado (dict de estado_negocios_paulo.py ja classificado: status, dono, status_agendor, frozen, freezing, hoje_cong).
    Negocio ABERTO do Paulo, congelado numa das fontes e ainda "em andamento" (status em ABERTOS) vira status 'congelado' (o status velho fica em status_antes) e ganha x['cong'].
    Ganho, perdido, dono outro e erro NAO mudam. Devolve x."""
    if "erro" in x or x.get("dono") != paulo_id: return x
    c = resolver(x.get("status_agendor"), x.get("frozen"), x.get("freezing"), x.get("hoje_cong"), hoje_ymd)
    if c and x.get("status") in ABERTOS:
        x["status_antes"] = x["status"]; x["status"] = "congelado"; x["cong"] = c
    return x


def br(ymd):
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})$", str(ymd or ""))
    return f"{m.group(3)}/{m.group(2)}/{m.group(1)}" if m else ""


def selo(c):
    """Texto do selo da pagina para um congelamento resolvido (a pagina tem a mesma regra em JS; o teste confere as duas)."""
    return ("Congelado até " + br(c["ate"])) if c.get("ate") else "Congelado no Agendor"


# ---------- leitores finos (so leitura) ----------
def ler_hoje_kv(ids, kv_em_lote):
    """{dealId: texto JSON} so dos negocios dados (chaves sdr_hoje_cong_<id>), em lote. kv_em_lote = mover_leads_para_sdr.kv_em_lote. None se o KV falhar (fail-closed)."""
    kv = kv_em_lote([f"sdr_hoje_cong_{i}" for i in ids])
    if kv is None: return None
    return {i: kv.get(f"sdr_hoje_cong_{i}") or "" for i in ids}


def ler_freezing_agendor(ids, token, pausa=1.0, tentativas=4, get=None):
    """GET /deals/<id> SO dos congelados: 1 chamada por segundo, retry com espera em 429. Devolve {id: freezing|None}; id que nao veio fica FORA (a pagina cai em 'Congelado no Agendor')."""
    out = {}
    for n, i in enumerate(ids):
        if n: time.sleep(pausa)
        for t in range(tentativas):
            try:
                if get: j = get(i)
                else:
                    rq = urllib.request.Request(f"https://api.agendor.com.br/v3/deals/{i}", headers={"Authorization": "Token " + token, "User-Agent": "curl/8"})
                    j = json.load(urllib.request.urlopen(rq, timeout=30))
                d = (j or {}).get("data") or {}
                out[str(i)] = d.get("freezing") if d.get("frozen") else None
                break
            except urllib.error.HTTPError as e:
                if e.code == 429 and t < tentativas - 1: time.sleep(10 * (t + 1)); continue
                break
            except Exception:
                break
    return out
