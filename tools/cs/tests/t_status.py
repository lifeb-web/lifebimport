#!/usr/bin/env python3
"""Testa adaptar_status_agendor.py com fixtures SINTETICAS (nunca publicadas) e a compatibilidade com gerar_pagina.py.
04/12/2026: etapa 'qualificado' (Ganho no Agendor = passou ao representante, NAO venda) passa pelo adaptador e pelo gerador; 'reativou' continua separado."""
import json, os, subprocess, sys, tempfile
AQUI = os.path.dirname(os.path.abspath(__file__)); CS = os.path.dirname(AQUI)
sys.path.insert(0, CS)
import adaptar_status_agendor as A
rfm = json.load(open(CS + '/dados/rfm_agregado.json'))
ok = bad = 0
def t(n, c):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('FALHOU:', n)
def cont(**k):
    d = dict(na_fila=0, em_cadencia=0, respondeu=0, qualificado=0, reativou=0, voltou_sozinho=0, perdido=0, desconhecido=0, fora_do_paulo_ainda=0); d.update(k); return d
def monta(extra=None):
    ps = {}; negs = []; i = 0
    nomes = {'atencao': 'Precisam de atenção', 'leais': 'Leais', 'hibernando': 'Hibernando', 'dormir': 'Quase dormindo', 'risco': 'Em risco', 'naoperder': 'Não pode perder', 'perdidos': 'Perdidos'}
    for s in rfm['ondas_segmentos']:
        c = cont(fora_do_paulo_ainda=s['n'] - 3, em_cadencia=1, reativou=1, qualificado=1); ps[nomes[s['seg']]] = c
        negs.append({'dealId': 100 + i, 'onda': str(s['onda']), 'segmento': nomes[s['seg']], 'status': 'reativou'}); i += 1
    st = {'versao': 1, 'gerado_em': '2026-12-20T10:00:00-03:00', 'totais': cont(reativou=7, em_cadencia=7, qualificado=7), 'por_onda': {}, 'por_segmento': ps, 'negocios': negs, 'linhas_da_lista_sem_negocio': 0}
    if extra: extra(st)
    return st
planos = [{'dealId': 100 + i, 'status': 'informar', 'classificacao': 'reativou', 'valor': 1000.5} for i in range(7)]
r = A.converter(monta(), planos, rfm, '2026-11-30')
t('converte', r and r['schema'] == 'cs-status/1')
t('sem dealId nem campo extra', 'negocios' not in json.dumps(r) and 'dealId' not in json.dumps(r))
t('fora_do_paulo_ainda vira na_fila', all(v['na_fila'] == s['n'] - 3 for v, s in zip((r['segmentos'][s['seg']] for s in rfm['ondas_segmentos']), rfm['ondas_segmentos'])))
t('qualificado passa como etapa propria (1 por segmento) e nao vira reativou', all(v['qualificado'] == 1 and v['reativou']['n'] == 1 for v in r['segmentos'].values()))
t('valor de reativou somado', abs(sum(v['reativou']['valor'] for v in r['segmentos'].values()) - 7003.5) < 0.01)
t('zero negocio -> nada', A.converter(monta(lambda s: s.update(totais=cont(fora_do_paulo_ainda=265))), [], rfm, 'x') is None)
def levanta(f):
    try: A.converter(monta(f), planos, rfm, 'x'); return False
    except SystemExit: return True
t('desconhecido recusa', levanta(lambda s: s['por_segmento']['Leais'].update(desconhecido=1)))
t('soma errada recusa', levanta(lambda s: s['por_segmento']['Leais'].update(na_fila=5)))
t('qualificado a mais (soma > lista) recusa', levanta(lambda s: s['por_segmento']['Leais'].update(qualificado=3)))
t('segmento desconhecido recusa', levanta(lambda s: s['por_segmento'].update({'Xpto': cont()})))
tmp = tempfile.mkdtemp(); json.dump(r, open(tmp + '/s.json', 'w'))
g = subprocess.run([sys.executable, '-I', CS + '/gerar_pagina.py', '--rfm', CS + '/dados/rfm_agregado.json', '--status', tmp + '/s.json', '--saida', tmp + '/o.html'], capture_output=True, text=True)
t('gerador aceita o convertido (com qualificado)', g.returncode == 0)
sem = json.loads(json.dumps(r)); [v.pop('qualificado') for v in sem['segmentos'].values()]; json.dump(sem, open(tmp + '/s2.json', 'w'))
g2 = subprocess.run([sys.executable, '-I', CS + '/gerar_pagina.py', '--rfm', CS + '/dados/rfm_agregado.json', '--status', tmp + '/s2.json', '--saida', tmp + '/o2.html'], capture_output=True, text=True)
t('gerador recusa status sem a etapa qualificado (esquema velho)', g2.returncode != 0)
print(f'{ok} ok, {bad} falhas'); sys.exit(1 if bad else 0)
