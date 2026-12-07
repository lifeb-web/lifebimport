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
# REGRA 07/12/2026 (Robert #4997/#5022): contagem EXATA (0, 1, 2...), nunca "<3" nem null por mascara; so R$ some com menos de 3 clientes.
casos2 = [("sem vendeu_*", base(), True), ("vendeu_n 0 e por_rota 0", base(vendeu_n=0, vendeu_por_rota={"r1": 0}), True),
          ("vendeu_n '<3' (texto) e rejeitado", base(vendeu_n="<3"), False), ("celula '<3' por rota e rejeitada", base(vendeu_n=5, vendeu_por_rota={"r1": "<3"}), False),
          ("vendeu_n exato 1", base(vendeu_n=1), True), ("vendeu_n exato 2", base(vendeu_n=2), True),
          ("por_rota 3 e 2 com total 5 (exatos)", base(vendeu_n=5, vendeu_por_rota={"r1": 3, "r2": 2}), True), ("por_rota 2 com total 5 (resto fora das rotas)", base(vendeu_n=5, vendeu_por_rota={"r1": 2}), True),
          ("por_rota passa do total", base(vendeu_n=2, vendeu_por_rota={"r1": 3}), False),
          ("vendeu_n 3 com valor 1200", base(vendeu_n=3, vendeu_valor=1200), True), ("vendeu_por_rota rota desconhecida", base(vendeu_n=1, vendeu_por_rota={"zzz": 0}), False),
          ("vendeu_por_rota booleano", base(vendeu_n=1, vendeu_por_rota={"r1": True}), False), ("vendeu_valor com n 2 (R$ so com 3+)", base(vendeu_n=2, vendeu_valor=300), False),
          ("vendeu_valor nao multiplo de 100", base(vendeu_n=4, vendeu_valor=1234), False), ("vendeu_valor sem vendeu_n", base(vendeu_valor=300), False)]
for n, d, e in casos2:
    if vale(d) != e: print("FALHOU: gerador:", n); f += 1
def mk(n, por, valor=None):
    r = {"resultados": {"vendeu_n": n, "vendeu_valor": valor, "vendeu_por_rota": por}}; g.mascara_vendas(r); return r["resultados"]
tests = []
q = mk(5, {"r1": 3, "r2": 2}, 4200.0); tests.append(("07/12 {a:3,b:2} total 5 -> por_rota EXATA, total 5, R$ segue (n>=3)", q["vendeu_por_rota"] == {"r1": 3, "r2": 2} and q["vendeu_n"] == 5 and q["vendeu_valor"] == 4200.0))
q = mk(1, {"r1": 1, "r2": 0}, 3100.0); tests.append(("07/12 total 1 -> vendeu_n 1 e por_rota exatos, SO o R$ some", q["vendeu_por_rota"] == {"r1": 1, "r2": 0} and q["vendeu_n"] == 1 and q["vendeu_valor"] is None))
q = mk(2, {"r1": 0, "r2": 0}, 800.0); tests.append(("07/12 total 2 -> vendeu_n 2 exato (nunca '<3'), R$ some", q["vendeu_n"] == 2 and q["vendeu_valor"] is None))
q = mk(0, {"r1": 0, "r2": 0}); tests.append(("07/12 total 0 -> zeros", q["vendeu_por_rota"] == {"r1": 0, "r2": 0} and q["vendeu_n"] == 0))
for n, c in tests:
    if not c: print("FALHOU: mascara:", n); f += 1
for n, por in [(5, {"r1": 3, "r2": 2}), (3, {"r1": 3, "r2": 0}), (1, {"r1": 1}), (0, {"r1": 0, "r2": 0}), (6, {"r1": 3, "r2": 3}), (2, {"r1": 0})]:
    dd = base(vendeu_n=n, vendeu_por_rota=por, vendeu_valor=900); g.mascara_vendas({"resultados": dd})
    if not vale(dd): print("FALHOU: saida da mascara de R$ rejeitada", n, por); f += 1
dd = {"schema": "cs-rotas/2", "rotas": [{"k": "r1", "n_negocios_paulo": 2, "n_ativos_representante": 1, "n_conhecidos": 9, "por_status": {"na_fila": 1, "em_cadencia": 1, "qualificado": 0}}],
      "resultados": {"desde": "2026-12-01", "passou": 2, "comprou": 1, "valor_comprou": 900.0, "por_rota": {"r1": {"passou": 1, "comprou": 0}}, "vendeu_n": 2, "vendeu_por_rota": {"r1": 2}},
      "inadimplencia": {"por_rota": {"r1": 2}, "por_celula": {"3|1": 1}, "por_cidade": [{"k": "x", "n": 2}], "sem_celula": 1}}
g.mascara_contagens(dd); r1 = dd["rotas"][0]; q = dd["resultados"]; i = dd["inadimplencia"]
extra = [("07/12 rota: n_negocios/ativos/por_status 1 e 2 ficam EXATOS", r1["n_negocios_paulo"] == 2 and r1["n_ativos_representante"] == 1 and r1["n_conhecidos"] == 9 and r1["por_status"] == {"na_fila": 1, "em_cadencia": 1, "qualificado": 0}),
         ("07/12 resultados: passou/comprou 1 e 2 EXATOS e por_rota exata; so valor_comprou some (comprou < 3)", q["passou"] == 2 and q["comprou"] == 1 and q["valor_comprou"] is None and q["por_rota"] == {"r1": {"passou": 1, "comprou": 0}}),
         ("07/12 inadimplencia por rota/celula/cidade/sem_celula com 1 ou 2 EXATAS (nada vira null)", i["por_rota"] == {"r1": 2} and i["por_celula"] == {"3|1": 1} and i["por_cidade"] == [{"k": "x", "n": 2}] and i["sem_celula"] == 1),
         ("07/12 vendeu_por_rota e vendeu_n exatos depois da mascara de R$", q["vendeu_por_rota"] == {"r1": 2} and q["vendeu_n"] == 2)]
for n, c in extra:
    if not c: print("FALHOU:", n); f += 1
def inad(por_rota, total, cid=None, cel=None, sem=0):
    d = {"rotas": [], "inadimplencia": {"total": total, "por_rota": por_rota, "por_cidade": cid if cid is not None else [], "por_celula": cel if cel is not None else {}, "sem_celula": sem}}
    g.mascara_contagens(d); return d["inadimplencia"]
t3 = []
q = inad({"rota07": 3, "rota14": 4, "norte": 2}, 9); t3.append(("07/12 inad {3,4,2} total 9 -> por rota EXATA (2 nao some)", q["por_rota"] == {"rota07": 3, "rota14": 4, "norte": 2}))
q = inad({"rota07": 3, "rota14": 0}, 5); t3.append(("07/12 inad {3,0} total 5 -> publica exato", q["por_rota"] == {"rota07": 3, "rota14": 0}))
q = inad({"a": 3}, 5, cid=[{"k": "x", "nome": "X", "uf": "GO", "n": 3}], cel={"3|1": 3}, sem=0); t3.append(("07/12 inad total 5 cidade 3: nada vira null", q["por_cidade"] is not None and q["por_celula"] == {"3|1": 3} and q["sem_celula"] == 0))
def vi(rot, tot=9):
    d = {"planilha_data": "2026-12-04", "tabela_anterior_data": "2026-11-24", "total": tot, "inadimplentes": tot, "novos": 0, "regularizaram": 0, "a_conferir": 0, "fora_lista_paulo": 0, "por_rota": rot, "por_cidade": None, "por_celula": None}
    try: g.valida_inad(d, [{"k": "rota07"}, {"k": "rota14"}, {"k": "norte"}]); return True
    except g.Erro: return False
t3 += [("07/12 valida_inad ACEITA {3,4,2} total 9 (exato)", vi({"rota07": 3, "rota14": 4, "norte": 2})), ("valida_inad rejeita texto '<3'", not vi({"rota07": 3, "rota14": 4, "norte": "<3"})),
       ("valida_inad rejeita soma maior que o total", not vi({"rota07": 5, "rota14": 5, "norte": 5})), ("valida_inad aceita null", vi(None))]
def res(pr, passou=4, comprou=0):
    d = {"rotas": [], "resultados": {"desde": "2026-12-01", "passou": passou, "comprou": comprou, "por_rota": pr}}; g.mascara_contagens(d); return d["resultados"]
t3.append(("07/12 resultados passou {2,2} -> por_rota EXATA", res({"a": {"passou": 2, "comprou": 0}, "b": {"passou": 2, "comprou": 0}}, passou=4)["por_rota"] == {"a": {"passou": 2, "comprou": 0}, "b": {"passou": 2, "comprou": 0}}))
for n, c in t3:
    if not c: print("FALHOU:", n); f += 1
tot = len(t3) + len(extra) + len(casos) + len(casos2) + len(tests) + 6
print(f"t_vendas_mock: {tot - f} ok, {f} falhas")
