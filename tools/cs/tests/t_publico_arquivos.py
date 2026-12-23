"""Arquivos PUBLICOS do repositorio (o gh-pages serve tools/cs/dados/*.json): contagens EXATAS (07/12: nunca "<3" nem texto) em rotas.json, nenhum nome/CNPJ/telefone/URL em nenhum deles.
Uso: python3 -I tools/cs/tests/t_publico_arquivos.py   (rode DEPOIS do gerar_pagina.py, que regrava rotas.json mascarado)"""
import json, os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); D = AQUI + "/../dados/"
f = 0; n = 0
def ruim(v, onde, achados):
    """07/12/2026 (Robert #4997/#5022): contagem e EXATA. Proibido "<3" em qualquer texto e booleano; 1 e 2 sao validos."""
    if isinstance(v, bool): achados.append(onde + "=bool")
    elif isinstance(v, str):
        if "<3" in v: achados.append(onde + "=" + v)
    elif isinstance(v, dict):
        for k, x in v.items(): ruim(x, onde + "." + k, achados)
    elif isinstance(v, list):
        for i, x in enumerate(v): ruim(x, onde + "[%d]" % i, achados)
r = json.load(open(D + "rotas.json", encoding="utf-8")); a = []
for i, x in enumerate(r["rotas"]):
    for k in ("n_negocios_paulo", "n_ativos_representante", "n_conhecidos"): ruim(x.get(k), f"rotas[{i}].{k}", a)
    ruim(x.get("por_status"), f"rotas[{i}].por_status", a)
ruim(r.get("resultados"), "resultados", a)
ini = r.get("inadimplencia") or {}
for k in ("por_rota", "por_celula", "por_cidade", "sem_celula"): ruim(ini.get(k), "inadimplencia." + k, a)
n += 1
if a: print("FALHOU: contagem nao exata (texto/bool) em rotas.json:", a); f += 1
q = r["resultados"]; n += 1
if not isinstance(q.get("vendeu_n"), int) or q.get("vendeu_por_rota") is None or any(not isinstance(v, int) for v in q["vendeu_por_rota"].values()): print("FALHOU: vendeu_n/vendeu_por_rota tem de ser inteiros exatos"); f += 1
if q.get("vendeu_n", 0) < 3 and q.get("vendeu_valor") is not None: print("FALHOU: R$ das vendas com menos de 3 lojas"); f += 1
if q.get("comprou", 0) < 3 and q.get("valor_comprou") is not None: print("FALHOU: R$ das compras com menos de 3 lojas"); f += 1
if "<3" in open(D + "rotas.json", encoding="utf-8").read(): print("FALHOU: \"<3\" em rotas.json"); f += 1
for nome in ("rotas.json", "status_agendor.json", "trabalho.json"):
    txt = open(D + nome, encoding="utf-8").read(); n += 1
    if re.search(r"\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}|\d{11,}|@|https?://", txt): print("FALHOU: padrao proibido em", nome); f += 1
sa = json.load(open(D + "status_agendor.json", encoding="utf-8")); n += 1
if set(sa) - {"schema", "atualizado_em", "segmentos", "desde"} or any(not isinstance(v, (int, dict)) for s in sa["segmentos"].values() for v in s.values()): print("FALHOU: status_agendor.json com campo inesperado"); f += 1
tw = json.load(open(D + "trabalho.json", encoding="utf-8")); n += 1
# 17/12: fim_cadencia (09/12) e congelado (17/12) sao opcionais
if not ({"schema", "fonte_agendor", "total", "na_fila", "em_cadencia", "passou", "comprou", "perdido", "fora"} <= set(tw) <= {"schema", "fonte_agendor", "total", "na_fila", "em_cadencia", "fim_cadencia", "congelado", "passou", "comprou", "perdido", "fora", "abertos", "por_etapa"}): print("FALHOU: trabalho.json com campo inesperado"); f += 1
b = []; [ruim(tw.get(k), "trabalho." + k, b) for k in ("na_fila", "em_cadencia", "passou", "comprou", "perdido", "fora")]; n += 1
if b: print("FALHOU: trabalho.json com contagem nao exata:", b); f += 1
print(f"t_publico_arquivos: {n - f} ok, {f} falhas")
sys.exit(1 if f else 0)
