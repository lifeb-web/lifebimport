"""Mock (sem Agendor): classificacao das vendas fechadas. Uso: python3 -I tools/cs/tests/t_vendas_mock.py  (importa ~/.lifeb/paulo/py/vendas_arena_paulo.py; nenhuma chamada de rede)"""
import importlib.util, os, sys
H = os.path.expanduser("~/.lifeb/paulo"); sys.path.insert(0, H + "/tools"); sys.path.insert(0, H + "/py")
sp = importlib.util.spec_from_file_location("v", H + "/py/vendas_arena_paulo.py"); v = importlib.util.module_from_spec(sp); sp.loader.exec_module(v)
def d(fun, dono, val, st=2): return {"value": val, "dealStatus": {"id": st}, "owner": {"id": dono}, "dealStage": {"funnel": {"id": fun}}}
casos = [("closer 909368 Paulo", d(909368, 1007805, 3100), "closer"), ("Arena 890331 representante", d(890331, 976406, 2000), "closer"),
         ("SDR 916712 Paulo com valor = venda direta", d(916712, 1007805, 500), "direta"), ("SDR 916713 Paulo com valor = venda direta", d(916713, 1007805, 500), "direta"),
         ("SDR Paulo valor 0 = so qualificou", d(916712, 1007805, 0), None), ("SDR com valor mas dono Felipe", d(916712, 976405, 500), None),
         ("SDR com valor, dono Ana IA", d(916712, 1002048, 500), None), ("funil qualquer valor 0", d(909368, 1007805, 0), None),
         ("aberto (status 1) com valor", d(909368, 1007805, 900, 1), None), ("funil outro", d(111, 1007805, 900), None)]
f = 0
for n, x, e in casos:
    r = v.classifica(x)
    if r != e: print("FALHOU:", n, r, e); f += 1
# ---- validacao/mascara do gerador (revisao de seguranca 06/12) ----
AQUI = os.path.dirname(os.path.abspath(__file__)); sg = importlib.util.spec_from_file_location("g", AQUI + "/../gerar_pagina.py"); g = importlib.util.module_from_spec(sg); sg.loader.exec_module(g)
ROTAS = [{"k": "r1"}, {"k": "r2"}]
def base(**kw):
    d = {"desde": "2026-12-01", "passou": 4, "comprou": 0, "por_rota": {"r1": {"passou": 4, "comprou": 0}}}; d.update(kw); return d
def vale(d):
    try: g.valida_resultados(d, ROTAS); return True
    except g.Erro: return False
casos2 = [("sem vendeu_*", base(), True), ("vendeu_n 0 e por_rota 0", base(vendeu_n=0, vendeu_por_rota={"r1": 0}), True), ("vendeu_n '<3'", base(vendeu_n="<3", vendeu_por_rota={"r1": "<3"}), True),
          ("vendeu_n 3 com valor 1200", base(vendeu_n=3, vendeu_valor=1200), True), ("vendeu_n cru 1", base(vendeu_n=1), False), ("vendeu_n cru 2", base(vendeu_n=2), False),
          ("vendeu_por_rota cru 1 SEM vendeu_n", base(vendeu_por_rota={"r1": 1}), False), ("vendeu_por_rota rota desconhecida SEM vendeu_n", base(vendeu_por_rota={"zzz": 0}), False),
          ("vendeu_por_rota 2 com vendeu_n", base(vendeu_n=5, vendeu_por_rota={"r1": 2}), False), ("vendeu_por_rota ok com vendeu_n 5", base(vendeu_n=5, vendeu_por_rota={"r1": 3, "r2": "<3"}), True),
          ("vendeu_por_rota booleano", base(vendeu_por_rota={"r1": True}), False), ("vendeu_valor com n '<3'", base(vendeu_n="<3", vendeu_valor=300), False),
          ("vendeu_valor nao multiplo de 100", base(vendeu_n=4, vendeu_valor=1234), False), ("vendeu_valor sem vendeu_n", base(vendeu_valor=300), False)]
for n, d, e in casos2:
    if vale(d) != e: print("FALHOU: gerador:", n); f += 1
r = {"resultados": {"vendeu_n": 1, "vendeu_valor": 3100.0, "vendeu_por_rota": {"r1": 1, "r2": 0, "r3": 2}}}; g.mascara_vendas(r); q = r["resultados"]
if not (q["vendeu_n"] == "<3" and q["vendeu_valor"] is None and q["vendeu_por_rota"] == {"r1": "<3", "r2": 0, "r3": "<3"}): print("FALHOU: mascara 1/2 -> <3 no JSON", q); f += 1
r = {"resultados": {"vendeu_n": 5, "vendeu_valor": 4200.0, "vendeu_por_rota": {"r1": 5}}}; g.mascara_vendas(r); q = r["resultados"]
if not (q["vendeu_n"] == 5 and q["vendeu_valor"] == 4200.0 and q["vendeu_por_rota"] == {"r1": 5}): print("FALHOU: mascara nao mexe em 3+", q); f += 1
tot = len(casos) + len(casos2) + 2
print(f"t_vendas_mock: {tot - f} ok, {f} falhas")
