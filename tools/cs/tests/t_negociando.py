#!/usr/bin/env python3
"""Coluna 'Em negociacao com o Sucesso do Cliente' + congelados 'por nos' x 'pelo SDR' (fatia 3, 23/12/2026): o DADO e o gerador. Fixtures SINTETICAS.
Prova: contagens publicas certas; lista (loja e passo) so na camada cifrada; divisao dos congelados soma o total; dado ausente/antigo = chaves ausentes (nunca zero inventado); validacoes recusam lixo."""
import copy, json, os, subprocess, sys, tempfile
AQUI = os.path.dirname(os.path.abspath(__file__)); CS = os.path.dirname(AQUI)
sys.path.insert(0, AQUI); sys.path.insert(0, CS)
import fixture_negociando as fn
import gerar_pagina as G
ok = bad = 0
def t(n, c, extra=''):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('FALHOU:', n, extra)
def erra(f):
    try: f(); return False
    except G.Erro: return True
S = 'senha-de-teste-negociando-23dez-ok'
d1 = tempfile.mkdtemp(); fn.monta(d1, S)
TR = json.load(open(d1 + '/trabalho.json', encoding='utf-8')); HTML = open(d1 + '/index.html', encoding='utf-8').read(); CL = json.load(open(d1 + '/claro.json', encoding='utf-8'))
t('contagens publicas de negociacao: 3, 2 parados, 1 vencido, so a data da leitura', TR.get('negociando') == {'total': 3, 'parados': 2, 'vencidos': 1, 'lido_dia': '2026-12-23'}, TR.get('negociando'))
t('congelados: 2 por nos e 1 pelo SDR, somam o total', (TR['congelado_nos'], TR['congelado_sdr'], TR['congelado']) == (2, 1, 3), TR)
t('a negociacao nao muda as etapas exclusivas (soma das etapas = total)', sum(TR[k] for k in ('na_fila', 'em_cadencia', 'fim_cadencia', 'congelado', 'passou', 'comprou', 'perdido', 'fora')) == TR['total'])
t('parte publica nao traz nome de loja nem passo', not any(i['empresa'] in HTML or i['passo'] in HTML for i in fn.NEG['itens']))
t('o arquivo publico (trabalho.json) so tem contagens', 'itens' not in json.dumps(TR) and 'Exemplo' not in json.dumps(TR))
# sem o dado: chaves ausentes (a pagina mostra "nao lido", nunca zero)
d2 = tempfile.mkdtemp(); fn.monta(d2, S, com_neg=False); T2 = json.load(open(d2 + '/trabalho.json'))
t('sem dado de negociacao: chave negociando NAO existe (nao inventa zero)', 'negociando' not in T2)
# sem a origem do congelado (dado antigo): sem divisao
d3 = tempfile.mkdtemp(); fn.monta(d3, S, com_por=False); T3 = json.load(open(d3 + '/trabalho.json'))
t('congelado sem origem: nao mostra divisao (nao chuta)', 'congelado_nos' not in T3 and T3['congelado'] == 3)
# uma so loja sem origem tambem tira a divisao (dado incompleto)
cl = copy.deepcopy(CL); next(c for c in cl['clientes'] if c.get('cong'))['cong'].pop('por'); p = tempfile.mkdtemp() + '/c.json'; json.dump(cl, open(p, 'w'))
t('uma congelada sem origem: sem divisao', 'congelado_nos' not in G.funil_trabalho(p))
# esquema de negociacao em outro schema = ignorado
cl = copy.deepcopy(CL); cl['negociando']['schema'] = 'outro'; json.dump(cl, open(p, 'w')); t('negociando de outro schema e ignorado', 'negociando' not in G.funil_trabalho(p))
# validacao do trabalho publico (o gerador recusa lixo)
def valida(mut):
    d = copy.deepcopy(TR); mut(d); a = tempfile.mkdtemp() + '/t.json'; json.dump(d, open(a, 'w'))
    r = subprocess.run([sys.executable, '-I', CS + '/gerar_pagina.py', '--rfm', CS + '/dados/rfm_agregado.json', '--status', CS + '/dados/status_agendor.json', '--detalhe', d1 + '/detalhe.enc', '--rotas', d1 + '/rotas.json', '--trabalho', a, '--saida', tempfile.mkdtemp() + '/i.html'], capture_output=True, text=True)
    return r.returncode != 0
t('valido passa (controle)', not valida(lambda d: None))
t('recusa: negociando com parados > total', valida(lambda d: d['negociando'].update(parados=9)))
t('recusa: negociando com campo extra (nome de loja)', valida(lambda d: d['negociando'].update(empresa='Loja X')))
t('recusa: negociando com texto no lugar de numero', valida(lambda d: d['negociando'].update(total='3')))
t('recusa: lido_dia fora do formato', valida(lambda d: d['negociando'].update(lido_dia='ontem')))
t('recusa: lido_dia com hora (carimbo que muda a cada rodada)', valida(lambda d: d['negociando'].update(lido_dia='2026-12-23 12:00')))
t('recusa: lido_em antigo no trabalho publico', valida(lambda d: d['negociando'].update(lido_em='2026-12-23 12:00')))
t('recusa: divisao que nao soma os congelados', valida(lambda d: d.update(congelado_nos=5)))
t('recusa: lista de lojas no trabalho publico', valida(lambda d: d['negociando'].update(itens=[{'empresa': 'Loja X'}])))
# item 5: ativo:false e totais incoerentes = nao lido (chave ausente), nunca zero
for nome, mut in [('ativo false', lambda n: n.update(ativo=False)), ('ativo ausente', lambda n: n.pop('ativo')), ('total nao bate', lambda n: n.update(total=5)), ('parados nao bate', lambda n: n.update(parados=0)), ('sem lido_dia', lambda n: n.pop('lido_dia'))]:
    cl = copy.deepcopy(CL); mut(cl['negociando']); json.dump(cl, open(p, 'w')); t('gerador: negociando com ' + nome + ' = nao lido (sem chave)', 'negociando' not in G.funil_trabalho(p))
# item 6: mesmo conteudo, leituras em horas diferentes do mesmo dia -> trabalho.json byte a byte igual
sys.path.insert(0, os.path.expanduser('~/.lifeb/paulo/py')); import negociando_entrada as ne
def trab(lido_em):
    n = ne.exemplo(__import__('datetime').datetime.strptime(lido_em, '%Y-%m-%d %H:%M')); cl = copy.deepcopy(CL); cl['negociando'] = ne.para_publicar(n)
    q = tempfile.mkdtemp() + '/c.json'; json.dump(cl, open(q, 'w')); return json.dumps(G.funil_trabalho(q), sort_keys=True, ensure_ascii=False), json.dumps(cl['negociando'], sort_keys=True)
a1, b1 = trab('2026-12-23 07:40'); a2, b2 = trab('2026-12-23 19:25')
t('duas rodadas no mesmo dia, mesmo conteudo: trabalho.json igual byte a byte', a1 == a2 and b1 == b2 and not __import__('re').search(r'\d{2}:\d{2}', b1) and not __import__('re').search(r'\d{2}:\d{2}', a1.split('fonte_agendor')[0]))
t('o que entra no clientes_detalhe.json nao tem hora (lido_em ausente)', 'lido_em' not in b1 and 'lido_dia' in b1)
# item 9: rede final sem diferenciar maiusculas nem espacos repetidos
for txt in ('x DROGARIA EXEMPLO ALFA y', 'x drogaria   exemplo\nalfa y'):
    r = subprocess.run([sys.executable, '-I', '-c', 'import sys,json;sys.path.insert(0,"%s");import gerar_pagina as G;G.rede_final({"detalhe_cifrado":{}},%r,"%s")' % (CS, txt, d1 + '/claro.json')], capture_output=True, text=True)
    t('rede final pega nome mesmo com maiusculas/espacos diferentes: ' + repr(txt[:20]), r.returncode != 0 and 'negociacao' in (r.stdout + r.stderr))
# rede final: nome de loja da negociacao fora do bloco cifrado = nao grava
r = subprocess.run([sys.executable, '-I', '-c', 'import sys,json;sys.path.insert(0,"%s");import gerar_pagina as G;G.rede_final({"detalhe_cifrado":{}},"x Drogaria Exemplo Alfa y","%s")' % (CS, d1 + '/claro.json')], capture_output=True, text=True)
t('rede final barra nome de loja da negociacao no HTML publico', r.returncode != 0 and 'negociacao' in (r.stdout + r.stderr))
print(f't_negociando.py: {ok} ok, {bad} falhas'); sys.exit(0 if bad == 0 else 1)
