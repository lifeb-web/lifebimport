#!/usr/bin/env python3
"""Pagina SINTETICA (nada real) para os testes da coluna "Em negociacao com o Sucesso do Cliente" e da divisao dos congelados (fatia 3, 23/12/2026).
Parte da fixture de congelado, acrescenta: cong.por (nos/sdr), a chave negociando (dados FICTICIOS de negociando_entrada.exemplo) e gera a pagina COM o funil do trabalho (--claro e --trabalho).
Uso: fixture_negociando.py <pasta_saida> <senha> [--sem-negociando] [--sem-por]. Saidas: index.html, claro.json, trabalho.json."""
import json, os, subprocess, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); CS = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import fixture_congelado as fc
NEG = {'schema': 'cs-negociando/1', 'lido_em': '2026-12-23 12:00', 'hoje': '2026-12-23', 'ativo': True, 'total': 3, 'parados': 2, 'vencidos': 1, 'itens': [
    {'empresa': 'Drogaria Exemplo Alfa', 'passo': 'Enviar proposta de reposicao', 'ate': '2026-12-20', 'ate_br': '20/12/2026', 'desde': '2026-12-01', 'ultimo_toque': '2026-12-15', 'dias_parado': 6, 'parado': True, 'vencido': True, 'dias_vencido': 3, 'papel': 'Sucesso do Cliente'},
    {'empresa': 'Farmacia Exemplo Beta', 'passo': 'Aguardar retorno do socio', 'ate': '2026-12-30', 'ate_br': '30/12/2026', 'desde': '2026-12-10', 'ultimo_toque': '2026-12-17', 'dias_parado': 4, 'parado': True, 'vencido': False, 'dias_vencido': 0, 'papel': 'Sucesso do Cliente'},
    {'empresa': 'Mercado Exemplo Gama', 'passo': 'Ligar para fechar o pedido', 'ate': '2027-01-05', 'ate_br': '05/01/2027', 'desde': '2026-12-22', 'ultimo_toque': '2026-12-23', 'dias_parado': 0, 'parado': False, 'vencido': False, 'dias_vencido': 0, 'papel': 'Sucesso do Cliente'}]}
POR = {'Loja Teste Hoje': 'nos', 'Loja Teste Agendor Com Data': 'nos', 'Loja Teste Agendor Sem Data': 'nos'}   # as 3 congeladas da fixture; a 1a e coordenacao, ajustado abaixo
def monta(saida, senha, com_neg=True, com_por=True, por=None):
    fc.monta(saida, senha)
    claro = json.load(open(saida + '/claro.json', encoding='utf-8'))
    claro['fontes'] = ['estado_negocios_paulo_2026-12-23.json (gerado 2026-12-23 12:00)']
    por = por or {'Loja Teste Hoje': 'sdr', 'Loja Teste Agendor Com Data': 'nos', 'Loja Teste Agendor Sem Data': 'nos'}
    for c in claro['clientes']:
        c['do_paulo'] = True
        if c.get('cong') and com_por: c['cong']['por'] = por[c['nome']]
    if com_neg: claro['negociando'] = NEG
    json.dump(claro, open(saida + '/claro.json', 'w', encoding='utf-8'), ensure_ascii=False)
    subprocess.run([sys.executable, '-I', CS + '/cifrar_detalhe.py', '--entrada', saida + '/claro.json', '--saida', saida + '/detalhe.enc', '--senha', senha], check=True, capture_output=True)
    g = subprocess.run([sys.executable, '-I', CS + '/gerar_pagina.py', '--rfm', CS + '/dados/rfm_agregado.json', '--status', CS + '/dados/status_agendor.json', '--detalhe', saida + '/detalhe.enc',
                        '--rotas', saida + '/rotas.json', '--trabalho', saida + '/trabalho.json', '--claro', saida + '/claro.json', '--saida', saida + '/index.html'], capture_output=True, text=True)
    if g.returncode != 0: sys.exit('gerar_pagina falhou: ' + g.stdout[-500:] + g.stderr[-500:])
if __name__ == '__main__': monta(sys.argv[1], sys.argv[2], '--sem-negociando' not in sys.argv, '--sem-por' not in sys.argv)
