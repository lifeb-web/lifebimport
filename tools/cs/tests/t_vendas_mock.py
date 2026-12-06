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
print(f"t_vendas_mock: {len(casos) - f} ok, {f} falhas")
