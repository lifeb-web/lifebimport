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
casos2 = [("sem vendeu_*", base(), True), ("vendeu_n 0 e por_rota 0", base(vendeu_n=0, vendeu_por_rota={"r1": 0}), True), ("vendeu_n '<3' sem por_rota", base(vendeu_n="<3"), True), ("celula '<3' por rota: rejeitada (tudo ou nada)", base(vendeu_n=5, vendeu_por_rota={"r1": "<3"}), False), ("por_rota null", base(vendeu_n="<3", vendeu_por_rota=None), True), ("por_rota com total '<3'", base(vendeu_n="<3", vendeu_por_rota={"r1": 0}), False), ("por_rota 3+0 e resto 2 fora das rotas", base(vendeu_n=5, vendeu_por_rota={"r1": 3, "r2": 0}), False), ("por_rota 3+0 total 3", base(vendeu_n=3, vendeu_por_rota={"r1": 3, "r2": 0}), True),
          ("vendeu_n 3 com valor 1200", base(vendeu_n=3, vendeu_valor=1200), True), ("vendeu_n cru 1", base(vendeu_n=1), False), ("vendeu_n cru 2", base(vendeu_n=2), False),
          ("vendeu_por_rota cru 1 SEM vendeu_n", base(vendeu_por_rota={"r1": 1}), False), ("vendeu_por_rota rota desconhecida SEM vendeu_n", base(vendeu_por_rota={"zzz": 0}), False),
          ("vendeu_por_rota 2 com vendeu_n", base(vendeu_n=5, vendeu_por_rota={"r1": 2}), False), ("vendeu_por_rota 3 e 2 (vaza por diferenca)", base(vendeu_n=5, vendeu_por_rota={"r1": 3, "r2": 2}), False),
          ("vendeu_por_rota booleano", base(vendeu_por_rota={"r1": True}), False), ("vendeu_valor com n '<3'", base(vendeu_n="<3", vendeu_valor=300), False),
          ("vendeu_valor nao multiplo de 100", base(vendeu_n=4, vendeu_valor=1234), False), ("vendeu_valor sem vendeu_n", base(vendeu_valor=300), False)]
for n, d, e in casos2:
    if vale(d) != e: print("FALHOU: gerador:", n); f += 1
def mk(n, por, valor=None):
    r = {"resultados": {"vendeu_n": n, "vendeu_valor": valor, "vendeu_por_rota": por}}; g.mascara_vendas(r); return r["resultados"]
tests = []
q = mk(5, {"r1": 3, "r2": 2}, 4200.0); tests.append(("{a:3,b:2} total 5 -> por_rota null, total segue 5", q["vendeu_por_rota"] is None and q["vendeu_n"] == 5 and q["vendeu_valor"] == 4200.0))
q = mk(3, {"r1": 3, "r2": 0}, 900.0); tests.append(("{a:3,b:0} total 3 -> publica normalmente", q["vendeu_por_rota"] == {"r1": 3, "r2": 0} and q["vendeu_n"] == 3))
q = mk(1, {"r1": 1, "r2": 0}, 3100.0); tests.append(("{a:1} total 1 -> por_rota null, total \"<3\", sem valor", q["vendeu_por_rota"] is None and q["vendeu_n"] == "<3" and q["vendeu_valor"] is None))
q = mk(0, {"r1": 0, "r2": 0}); tests.append(("{a:0,b:0} total 0 -> publica zeros", q["vendeu_por_rota"] == {"r1": 0, "r2": 0} and q["vendeu_n"] == 0))
q = mk(2, {"r1": 0, "r2": 0}); tests.append(("total 2 com rotas 0 (as 2 fora das rotas) -> null e \"<3\"", q["vendeu_por_rota"] is None and q["vendeu_n"] == "<3"))
q = mk(5, {"r1": 3, "r2": 0}); tests.append(("total 5, rotas 3+0, 2 fora das rotas -> null", q["vendeu_por_rota"] is None))
q = mk(6, {"r1": 3, "r2": 3}); tests.append(("{3,3} total 6 -> publica", q["vendeu_por_rota"] == {"r1": 3, "r2": 3}))
for n, c in tests:
    if not c: print("FALHOU: mascara:", n); f += 1
# o que a mascara produz sempre passa na validacao
for n, por in [(5, {"r1": 3, "r2": 2}), (3, {"r1": 3, "r2": 0}), (1, {"r1": 1}), (0, {"r1": 0, "r2": 0}), (6, {"r1": 3, "r2": 3}), (2, {"r1": 0})]:
    dd = base(vendeu_n=n, vendeu_por_rota=por); g.mascara_vendas({"resultados": dd})
    if not vale(dd): print("FALHOU: saida mascarada rejeitada", n, por); f += 1
dd = {"schema": "cs-rotas/2", "rotas": [{"k": "r1", "n_negocios_paulo": 2, "n_ativos_representante": 1, "n_conhecidos": 9, "por_status": {"na_fila": 1, "em_cadencia": 1, "qualificado": 0}}],
      "resultados": {"desde": "2026-12-01", "passou": 2, "comprou": 1, "valor_comprou": 900.0, "por_rota": {"r1": {"passou": 1, "comprou": 0}}, "vendeu_n": 2, "vendeu_por_rota": {"r1": 2}},
      "inadimplencia": {"por_rota": {"r1": 2}, "por_celula": {"3|1": 1}, "por_cidade": [{"k": "x", "n": 2}], "sem_celula": 1}}
g.mascara_contagens(dd); r1 = dd["rotas"][0]; q = dd["resultados"]; i = dd["inadimplencia"]
extra = [("rota: n_negocios/ativos/por_status 1 e 2 viram <3 (0 e 9 ficam)", r1["n_negocios_paulo"] == "<3" and r1["n_ativos_representante"] == "<3" and r1["n_conhecidos"] == 9 and r1["por_status"] == {"na_fila": "<3", "em_cadencia": "<3", "qualificado": 0}),
         ("resultados: passou/comprou 1 e 2 viram <3, valor some, quebra por rota vira null (tudo ou nada)", q["passou"] == "<3" and q["comprou"] == "<3" and q["valor_comprou"] is None and q["por_rota"] is None),
         ("inadimplencia por rota/celula/cidade/sem_celula com 1 ou 2 -> tudo null", i["por_rota"] is None and i["por_celula"] is None and i["por_cidade"] is None and i["sem_celula"] is None),
         ("resultado mascarado valida (cont aceita <3)", (lambda: (g.valida_resultados(q, [{"k": "r1"}]), True)[1])()), ("vendeu_por_rota null depois da mascara", q["vendeu_por_rota"] is None and q["vendeu_n"] == "<3")]
for n, c in extra:
    if not c: print("FALHOU:", n); f += 1
def inad(por_rota, total, cid=None, cel=None, sem=0):
    d = {"rotas": [], "inadimplencia": {"total": total, "por_rota": por_rota, "por_cidade": cid if cid is not None else [], "por_celula": cel if cel is not None else {}, "sem_celula": sem}}
    g.mascara_contagens(d); return d["inadimplencia"]
t3 = []
q = inad({"rota07": 3, "rota14": 4, "norte": 2}, 9); t3.append(("inad {3,4,2} total 9 -> quebra por rota null", q["por_rota"] is None))
q = inad({"rota07": 3, "rota14": 3, "norte": 3}, 9); t3.append(("inad {3,3,3} total 9 -> publica", q["por_rota"] == {"rota07": 3, "rota14": 3, "norte": 3}))
q = inad({"rota07": 3, "rota14": 0}, 5); t3.append(("inad {3,0} total 5 (resto 2 fora das rotas) -> null", q["por_rota"] is None))
q = inad({"a": 3, "b": 4, "c": "<3"}, 9); t3.append(("inad com parte \"<3\" -> null", q["por_rota"] is None))
q = inad({"a": 3}, 3, cid=[{"k": "x", "nome": "X", "uf": "GO", "n": 3}], cel={"3|1": 3}, sem=0); t3.append(("inad cidade e celula 3 de 3 -> publica", q["por_cidade"] and q["por_celula"] == {"3|1": 3} and q["sem_celula"] == 0))
q = inad({"a": 3}, 5, cid=[{"k": "x", "nome": "X", "uf": "GO", "n": 3}], cel={"3|1": 3}, sem=0); t3.append(("inad total 5 cidade 3 (resto 2) -> por_cidade e por_celula null, sem_celula null", q["por_cidade"] is None and q["por_celula"] is None and q["sem_celula"] is None))
q = inad({"a": 0}, 0, cid=[], cel={}, sem=0); t3.append(("inad zero -> publica zeros", q["por_rota"] == {"a": 0} and q["sem_celula"] == 0))
# validador rejeita quebra publicada que se deduz pelos totais
def vi(rot, tot=9): 
    d = {"planilha_data": "2026-12-04", "tabela_anterior_data": "2026-11-24", "total": tot, "inadimplentes": tot, "novos": 0, "regularizaram": 0, "a_conferir": 0, "fora_lista_paulo": 0, "por_rota": rot, "por_cidade": None, "por_celula": None}
    try: g.valida_inad(d, [{"k": "rota07"}, {"k": "rota14"}, {"k": "norte"}]); return True
    except g.Erro: return False
t3 += [("valida_inad rejeita {3,4,2} total 9", not vi({"rota07": 3, "rota14": 4, "norte": 2})), ("valida_inad rejeita {3,0} total 5", not vi({"rota07": 3, "rota14": 0}, 5)), ("valida_inad aceita {3,3,3} total 9", vi({"rota07": 3, "rota14": 3, "norte": 3})), ("valida_inad aceita null", vi(None))]
def res(pr, passou=4, comprou=0):
    d = {"rotas": [], "resultados": {"desde": "2026-12-01", "passou": passou, "comprou": comprou, "por_rota": pr}}; g.mascara_contagens(d); return d["resultados"]
t3.append(("resultados passou {4,0} total 4 -> publica", res({"a": {"passou": 4, "comprou": 0}, "b": {"passou": 0, "comprou": 0}})["por_rota"] is not None))
t3.append(("resultados passou {3,0} total 5 -> null", res({"a": {"passou": 3, "comprou": 0}, "b": {"passou": 0, "comprou": 0}}, passou=5)["por_rota"] is None))
t3.append(("resultados passou {2,2} -> null", res({"a": {"passou": 2, "comprou": 0}, "b": {"passou": 2, "comprou": 0}}, passou=4)["por_rota"] is None))
for n, c in t3:
    if not c: print("FALHOU:", n); f += 1
tot = len(t3) + len(extra) + len(casos) + len(casos2) + len(tests) + 6
print(f"t_vendas_mock: {tot - f} ok, {f} falhas")
