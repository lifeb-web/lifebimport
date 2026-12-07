"""Arquivos PUBLICOS do repositorio (o gh-pages serve tools/cs/dados/*.json): nenhuma contagem 1 ou 2 em rotas.json, nenhum nome/CNPJ/telefone/URL em nenhum deles.
Uso: python3 -I tools/cs/tests/t_publico_arquivos.py   (rode DEPOIS do gerar_pagina.py, que regrava rotas.json mascarado)"""
import json, os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); D = AQUI + "/../dados/"
f = 0; n = 0
def ruim(v, onde, achados):
    if isinstance(v, bool): return
    if isinstance(v, int) and v in (1, 2): achados.append(onde + "=" + str(v))
    elif isinstance(v, dict):
        for k, x in v.items(): ruim(x, onde + "." + k, achados)
    elif isinstance(v, list):
        for i, x in enumerate(v): ruim(x, onde + "[%d]" % i, achados)
r = json.load(open(D + "rotas.json", encoding="utf-8")); a = []
for i, x in enumerate(r["rotas"]):
    for k in ("n_negocios_paulo", "n_ativos_representante", "n_conhecidos"): ruim(x.get(k), f"rotas[{i}].{k}", a)
    ruim(x["por_status"], f"rotas[{i}].por_status", a)
ruim(r.get("resultados"), "resultados", a)
ini = r.get("inadimplencia") or {}
for k in ("por_rota", "por_celula", "por_cidade", "sem_celula"): ruim(ini.get(k), "inadimplencia." + k, a)
n += 1
if a: print("FALHOU: contagem 1 ou 2 em rotas.json:", a); f += 1
q = r["resultados"]; n += 1
if q.get("vendeu_n") in (1, 2) or any(v in (1, 2) for v in (q.get("vendeu_por_rota") or {}).values()): print("FALHOU: vendeu_* cru"); f += 1
for nome in ("rotas.json", "status_agendor.json"):
    txt = open(D + nome, encoding="utf-8").read(); n += 1
    if re.search(r"\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}|\d{11,}|@|https?://", txt): print("FALHOU: padrao proibido em", nome); f += 1
sa = json.load(open(D + "status_agendor.json", encoding="utf-8")); n += 1
if set(sa) - {"schema", "atualizado_em", "segmentos", "desde"} or any(not isinstance(v, (int, dict)) for s in sa["segmentos"].values() for v in s.values()): print("FALHOU: status_agendor.json com campo inesperado"); f += 1
print(f"t_publico_arquivos: {n - f} ok, {f} falhas")
sys.exit(1 if f else 0)
