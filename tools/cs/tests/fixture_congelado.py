#!/usr/bin/env python3
"""Monta uma pagina SINTETICA (nada real) para os testes de congelado: negocios brutos -> congelado.aplicar() (a MESMA regra que estado_negocios_paulo.py usa)
-> camada por loja -> cifra (senha de teste) -> gerar_pagina.py. Uso: fixture_congelado.py <pasta_saida> <senha>. Saidas: index.html, claro.json, rotas.json."""
import copy, json, os, subprocess, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); CS = os.path.dirname(AQUI)
sys.path.insert(0, CS)
import congelado as cg
PAULO = 1007805; HOJE = '2026-12-17'
def hoje_rec(ate, motivo='Outro', obs='Aguardando definição do representante da região', em=1797532863001):
    return json.dumps({'v': 1, 'ate': ate, 'motivo': motivo, 'obs': obs, 'em': em, 'pendente': False})
# (nome, cidade, rota, status por cadencia, status_agendor, frozen, freezing, hoje_cong)
NEG = [
    ('Loja Teste Hoje', 'Anápolis', 'rota-14-18-12', 'fim_cadencia', 1, False, None, hoje_rec('2027-06-15')),
    ('Loja Teste Agendor Com Data', 'Anápolis', 'rota-14-18-12', 'fim_cadencia', 1, True, {'frozenAt': '2026-12-09T13:55:09.000Z', 'unfreezeAt': '2027-01-11T00:00:00.000Z', 'description': 'Cliente pediu para voltar em janeiro', 'reason': 'Outros'}, ''),
    ('Loja Teste Agendor Sem Data', 'Goianápolis', 'rota-14-18-12', 'em_cadencia', 1, True, None, ''),
    ('Loja Teste Em Cadencia', 'Anápolis', 'rota-14-18-12', 'em_cadencia', 1, False, None, ''),
    ('Loja Teste Hoje Vencida', 'Anápolis', 'rota-14-18-12', 'fim_cadencia', 1, False, None, hoje_rec('2026-12-10')),     # data de volta ja passou = NAO congelada
    ('Loja Teste Ganho Congelado', 'Anápolis', 'rota-14-18-12', 'qualificado', 2, True, None, ''),                         # ganho nunca vira congelado
    ('Loja Teste Perdida Hoje', 'Anápolis', 'rota-14-18-12', 'perdido', 3, False, None, hoje_rec('2027-03-01')),           # perdido nunca vira congelado
]
def monta(saida, senha):
    os.makedirs(saida, exist_ok=True)
    clientes = []
    for i, (nome, cidade, rota, st, sa, fz, fr, hc) in enumerate(NEG):
        x = {'dono': PAULO, 'status': st, 'status_agendor': sa, 'frozen': fz, 'freezing': fr, 'hoje_cong': hc}
        cg.aplicar(x, PAULO, HOJE)
        c = {'id': f'cg{i:08d}', 'nome': nome, 'cidade': cidade, 'uf': 'GO', 'F': 'F3', 'R': 'R3', 'seg': 'atencao', 'lote': 'Lote 1', 'onda': '1', 'ultima': '01/05/2026', 'dias': 200,
             'status': x['status'], 'fonte_estado': 'teste', 'dealId': str(48000000 + i), 'rep': 'Washington', 'rep_k': 'washington', 'lista': 'Anápolis · Lote 1', 'rota': rota,
             'na_lista_paulo': True, 'passou': None, 'comprou': None, 'vendeu': None, 'inad': None, 'motivo': '', 'cnpj': ''}
        if x['status'] == 'congelado': c['cong'] = {k: x['cong'].get(k) or '' for k in ('fonte', 'desde', 'ate', 'motivo')}
        clientes.append(c)
    claro = {'schema': 'cs-detalhe/3', 'atualizado_em': '2026-12-17 12:00', 'fontes': ['teste'], 'clientes': clientes}
    json.dump(claro, open(saida + '/claro.json', 'w', encoding='utf-8'), ensure_ascii=False)
    rotas = json.load(open(CS + '/dados/rotas.json', encoding='utf-8'))
    for o in rotas['rotas']: o['por_status']['perdido'] += o['por_status'].pop('congelado', 0)   # parte de rotas SEM congelados (o rotas.json do repositorio pode ja ter)
    r = next(x for x in rotas['rotas'] if x['k'] == 'rota-14-18-12'); ps = r['por_status']
    n_cong = sum(1 for c in clientes if c['status'] == 'congelado')
    ps['congelado'] = n_cong
    # tira os congelados das outras etapas para a soma continuar igual a n_negocios_paulo
    falta = n_cong
    for k in ('fim_cadencia', 'em_cadencia', 'na_fila', 'perdido', 'qualificado'):
        t = min(ps[k], falta); ps[k] -= t; falta -= t
    assert falta == 0 and sum(ps.values()) == r['n_negocios_paulo']
    json.dump(rotas, open(saida + '/rotas.json', 'w', encoding='utf-8'), ensure_ascii=False)
    subprocess.run([sys.executable, '-I', CS + '/cifrar_detalhe.py', '--entrada', saida + '/claro.json', '--saida', saida + '/detalhe.enc', '--senha', senha], check=True, capture_output=True)
    g = subprocess.run([sys.executable, '-I', CS + '/gerar_pagina.py', '--rfm', CS + '/dados/rfm_agregado.json', '--status', CS + '/dados/status_agendor.json', '--detalhe', saida + '/detalhe.enc',
                        '--rotas', saida + '/rotas.json', '--saida', saida + '/index.html'], capture_output=True, text=True)
    if g.returncode != 0: sys.exit('gerar_pagina falhou: ' + g.stdout[-400:] + g.stderr[-400:])
if __name__ == '__main__': monta(sys.argv[1], sys.argv[2])
