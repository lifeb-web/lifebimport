#!/usr/bin/env python3
"""Regra de CONGELADO (diretor #7135, 17/12/2026): o dado. Negocio congelado (Agendor OU botao Congelar da Hoje) nunca conta como em andamento; Hoje com data vencida nao congela;
ganho/perdido nao viram congelado; selo; compatibilidade do gerador com dados antigos (sem a chave 'congelado'). Fixtures SINTETICAS."""
import copy, json, os, subprocess, sys, tempfile
AQUI = os.path.dirname(os.path.abspath(__file__)); CS = os.path.dirname(AQUI)
sys.path.insert(0, CS)
import congelado as cg
ok = bad = 0
def t(n, c):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('FALHOU:', n)
HOJE = '2026-12-17'; PAULO = 1007805
def hc(ate, **k): return json.dumps(dict({'v': 1, 'ate': ate, 'motivo': 'Outro', 'obs': 'volta depois', 'em': 1797532863001}, **k))
FR = {'frozenAt': '2026-12-09T13:55:09.000Z', 'unfreezeAt': '2027-01-11T00:00:00.000Z', 'description': 'Cliente disse que volta em janeiro', 'reason': 'Outros'}
# --- Agendor (formato REAL lido em 17/12/2026: frozen true + freezing {frozenAt, unfreezeAt, description, reason})
a = cg.do_agendor(True, FR)
t('agendor: desde = dia do congelamento (Brasilia)', a['desde'] == '2026-12-09')
t('agendor: ate = data escolhida (00:00 UTC e data pura, nao recua um dia)', a['ate'] == '2027-01-11')
t('agendor: motivo vem da descricao quando a razao e "Outros"', a['motivo'] == 'Cliente disse que volta em janeiro')
t('agendor: razao + descricao quando a razao e especifica', cg.do_agendor(True, dict(FR, reason='Sem verba'))['motivo'] == 'Sem verba: Cliente disse que volta em janeiro')
t('agendor: frozen false = nao congelado', cg.do_agendor(False, FR) is None)
s = cg.do_agendor(True, None)
t('agendor sem freezing: congelado, sem data e sem motivo', s and s['ate'] == '' and s['desde'] == '' and s['motivo'] == '')
t('selo "Congelado até dd/mm/aaaa"', cg.selo(a) == 'Congelado até 11/01/2027')
t('selo sem data de volta = "Congelado no Agendor"', cg.selo(s) == 'Congelado no Agendor')
# --- Hoje (KV sdr_hoje_cong_<id>)
h = cg.da_hoje(hc('2027-06-15'), HOJE)
t('hoje: ate e desde (ms -> data de Brasilia)', h and h['ate'] == '2027-06-15' and h['desde'] == '2026-12-17')
t('hoje: motivo "Outro" usa a observacao', h['motivo'] == 'volta depois')
t('hoje: motivo da lista + observacao', cg.da_hoje(hc('2027-06-15', motivo='Sem verba agora'), HOJE)['motivo'] == 'Sem verba agora: volta depois')
t('hoje: data de volta = hoje ja NAO esta congelado (a Hoje volta o lead no proprio dia)', cg.da_hoje(hc('2026-12-17'), HOJE) is None)
t('hoje: data de volta VENCIDA nao congela', cg.da_hoje(hc('2026-12-10'), HOJE) is None)
t('hoje: amanha ainda congela', cg.da_hoje(hc('2026-12-18'), HOJE) is not None)
t('hoje: registro vazio / estragado / sem data = nao congela', cg.da_hoje('', HOJE) is None and cg.da_hoje('{x', HOJE) is None and cg.da_hoje(json.dumps({'v': 1}), HOJE) is None and cg.da_hoje(None, HOJE) is None)
t('motivo livre nunca leva CNPJ/telefone/e-mail/URL para a camada (a guarda de privacidade recusaria o arquivo)',
  all(x not in cg.limpa('ligar 62 99999-8888 ou 12.345.678/0001-90 ou a@b.com ou https://x.com') for x in ('99999', '12.345', '@', 'https')))
# --- juntar as duas fontes + so negocio ABERTO
amb = cg.resolver(1, True, FR, hc('2027-06-15'), HOJE)
t('as duas fontes: fonte ambos, desde o mais antigo, ate o mais longe', amb['fonte'] == 'ambos' and amb['desde'] == '2026-12-09' and amb['ate'] == '2027-06-15')
t('so Hoje: fonte hoje; so Agendor: fonte agendor', cg.resolver(1, False, None, hc('2027-06-15'), HOJE)['fonte'] == 'hoje' and cg.resolver(1, True, FR, '', HOJE)['fonte'] == 'agendor')
t('ganho (2) e perdido (3) nunca viram congelado', cg.resolver(2, True, FR, hc('2027-06-15'), HOJE) is None and cg.resolver(3, True, FR, hc('2027-06-15'), HOJE) is None)
t('nenhuma fonte = None', cg.resolver(1, False, None, '', HOJE) is None)
# --- aplicar ao estado: NUNCA conta como em andamento
def est(st, sa=1, fz=False, fr=None, hcg='', dono=PAULO): return cg.aplicar({'dono': dono, 'status': st, 'status_agendor': sa, 'frozen': fz, 'freezing': fr, 'hoje_cong': hcg}, PAULO, HOJE)
for st in ('na_fila', 'em_cadencia', 'fim_cadencia'):
    x = est(st, fz=True, fr=FR)
    t(f'{st} + congelado no Agendor vira congelado (nao conta como em andamento)', x['status'] == 'congelado' and x['status_antes'] == st and x['cong']['fonte'] == 'agendor')
    x = est(st, hcg=hc('2027-06-15'))
    t(f'{st} + congelado pela Hoje vira congelado', x['status'] == 'congelado' and x['cong']['fonte'] == 'hoje')
    x = est(st, hcg=hc('2026-12-10'))
    t(f'{st} + Hoje com data VENCIDA continua {st} (nao aparece como congelado)', x['status'] == st and 'cong' not in x)
t('qualificado (ganho) congelado continua qualificado', est('qualificado', sa=2, fz=True, fr=FR)['status'] == 'qualificado')
t('perdido congelado continua perdido', est('perdido', sa=3, hcg=hc('2027-06-15'))['status'] == 'perdido')
t('negocio de outro dono nao muda', est('dono_outro', dono=1, fz=True, fr=FR)['status'] == 'dono_outro')
t('erro de leitura nao muda', cg.aplicar({'erro': 'http_500', 'status': 'erro', 'frozen': True}, PAULO, HOJE)['status'] == 'erro')
# --- 429 no GET do Agendor: retry e nunca derruba
class E429(Exception): pass
import urllib.error
chamadas = []
def get_429_depois_ok(i):
    chamadas.append(i)
    if len(chamadas) == 1: raise urllib.error.HTTPError('u', 429, 'x', {}, None)
    return {'data': {'frozen': True, 'freezing': FR}}
import time; _s = time.sleep; time.sleep = lambda s: None
try: r = cg.ler_freezing_agendor(['1'], 'tok', get=get_429_depois_ok)
finally: time.sleep = _s
t('GET do Agendor: 429 tem retry e depois le o freezing', r == {'1': FR} and len(chamadas) == 2)
# --- gerador: dado novo e dado antigo
sys.path.insert(0, CS); import gerar_pagina as G
cl = {'clientes': [{'dealId': '1', 'status': 'congelado'}, {'dealId': '2', 'status': 'em_cadencia'}, {'dealId': '3', 'status': 'fim_cadencia'}, {'dealId': '4', 'status': 'na_fila'}, {'dealId': '5', 'status': 'qualificado'}, {'dealId': '6', 'status': 'congelado'}],
      'fontes': ['estado_negocios_paulo_2026-12-17.json (gerado 2026-12-17 12:00)']}
tmp = tempfile.mkdtemp(); json.dump(cl, open(tmp + '/c.json', 'w'))
tr = G.funil_trabalho(tmp + '/c.json')
t('funil do trabalho: congelado e etapa propria e NAO soma em andamento', tr['congelado'] == 2 and tr['em_cadencia'] == 1 and tr['fim_cadencia'] == 1 and tr['na_fila'] == 1 and tr['total'] == 6)
t('funil do trabalho: soma das etapas = total (cada loja em uma etapa so)', sum(tr[k] for k in ('na_fila', 'em_cadencia', 'fim_cadencia', 'congelado', 'passou', 'comprou', 'perdido', 'fora')) == tr['total'])
# status velho (sem a chave congelado) e rotas velhas continuam validos; regra de soma continua valendo
rfm = json.load(open(CS + '/dados/rfm_agregado.json')); st = json.load(open(CS + '/dados/status_agendor.json'))
velho = copy.deepcopy(st)
for v in velho['segmentos'].values(): v['fim_cadencia'] += v.pop('congelado', 0)   # formato antigo: o congelado ainda contava como andamento
G.valida_status(velho, rfm); t('status_agendor.json antigo (sem congelado) continua valido e vira congelado=0', all(v['congelado'] == 0 for v in velho['segmentos'].values()))
rt = json.load(open(CS + '/dados/rotas.json')); rv = copy.deepcopy(rt)
for r in rv['rotas']: r['por_status']['perdido'] += r['por_status'].pop('congelado', 0)   # formato antigo: o congelado ainda contava em outra etapa
G.valida_rotas(rv); t('rotas.json antigo (sem congelado) continua valido', True)
novo = copy.deepcopy(rv); r0 = novo['rotas'][0]; r0['por_status']['congelado'] = 1; r0['por_status']['perdido'] -= 1
G.valida_rotas(novo); t('rotas.json novo com congelado valido quando a soma fecha', True)
try: bruto = copy.deepcopy(rv); bruto['rotas'][0]['por_status']['congelado'] = 1; G.valida_rotas(bruto); soma_ok = False
except G.Erro: soma_ok = True
t('rotas.json: congelado a mais (soma != n_negocios_paulo) recusa', soma_ok)
# adaptador (RFM): congelado entra na soma da lista
import adaptar_status_agendor as A
src = {'versao': 1, 'gerado_em': '2026-12-20', 'totais': {'na_fila': 1}, 'negocios': [], 'por_segmento': {}}
nomes = {'atencao': 'Precisam de atenção', 'leais': 'Leais', 'hibernando': 'Hibernando', 'dormir': 'Quase dormindo', 'risco': 'Em risco', 'naoperder': 'Não pode perder', 'perdidos': 'Perdidos'}
for g in rfm['ondas_segmentos']: src['por_segmento'][nomes[g['seg']]] = {'na_fila': g['n'] - 2, 'congelado': 1, 'em_cadencia': 1}
r = A.converter(src, [], rfm, '2026-12-20')
t('adaptador: congelado conta como etapa propria e fecha a soma da lista', r and all(v['congelado'] == 1 and v['em_cadencia'] == 1 for v in r['segmentos'].values()))
print(f'{ok} ok, {bad} falhas'); sys.exit(1 if bad else 0)
