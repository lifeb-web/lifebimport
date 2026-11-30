#!/usr/bin/env python3
"""Adaptador PROVISORIO: transforma os dados brutos da pasta reativ_faixas (compras_dia.json, ultima_compra.json,
receita.json) + o CSV de apoio da lista do Paulo no esquema AGREGADO 'cs-rfm/1' (ver tools/cs/ESQUEMA.md).

Quando o rfm_final.json limpo existir, basta gerar um arquivo no mesmo esquema (ou adaptar este script) e rodar
gerar_pagina.py com --rfm apontando para ele.

SAIDA: so numeros agregados. Le CNPJ em memoria para agrupar, mas NUNCA grava CNPJ/nome/telefone na saida.
Uso:
  python3 tools/cs/adaptar_rfm_resumo.py --asof 2026-11-30 --saida tools/cs/dados/rfm_agregado.json \
      [--snapshot tools/cs/snapshots/2026-11.json]
"""
import argparse, csv, datetime, json, re, sys, os

PASTA = '/Users/robertmarques/mineracao-dados/reativ_faixas/'
CSV = ('/Users/robertmarques/Dropbox/DOCUMENTOS/Mineração Leads SDR/Listas Prontas/'
       'Paulo - Sucesso do Cliente v2 (RFM)/apoio_paulo_v2_rfm.csv')
# MESMA grade de dash/geral/rfm.js (GRADE[F][R])
GRADE = {
    5: {1: 'naoperder', 2: 'naoperder', 3: 'leais', 4: 'leais', 5: 'campeoes'},
    4: {1: 'risco', 2: 'risco', 3: 'leais', 4: 'leais', 5: 'campeoes'},
    3: {1: 'risco', 2: 'risco', 3: 'atencao', 4: 'potenciais', 5: 'potenciais'},
    2: {1: 'perdidos', 2: 'hibernando', 3: 'dormir', 4: 'potenciais', 5: 'potenciais'},
    1: {1: 'perdidos', 2: 'hibernando', 3: 'dormir', 4: 'promissores', 5: 'novos'},
}
NOME_SEG = {'Campeões': 'campeoes', 'Leais': 'leais', 'Potenciais leais': 'potenciais', 'Novos': 'novos',
            'Promissores': 'promissores', 'Precisam de atenção': 'atencao', 'Quase dormindo': 'dormir',
            'Em risco': 'risco', 'Não pode perder': 'naoperder', 'Hibernando': 'hibernando', 'Perdidos': 'perdidos'}


def faixa_r(d):
    return 5 if d <= 60 else 4 if d <= 90 else 3 if d <= 120 else 2 if d <= 150 else 1


def so_digitos(s):
    return re.sub(r'\D', '', s or '')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--asof', required=True)
    ap.add_argument('--saida', required=True)
    ap.add_argument('--snapshot')
    ap.add_argument('--pasta', default=PASTA)
    ap.add_argument('--csv', default=CSV)
    a = ap.parse_args()
    asof = datetime.date.fromisoformat(a.asof)
    corte12 = asof - datetime.timedelta(days=365)

    cd = json.load(open(a.pasta + 'compras_dia.json'))
    u = json.load(open(a.pasta + 'ultima_compra.json'))
    rc = json.load(open(a.pasta + 'receita.json'))
    uf = {k: v.get('uf') for k, v in u['cad'].items()}
    for k, v in rc.items():
        uf.setdefault(k, v.get('uf'))

    matriz = {f'{f}|{r}': {'n': 0, 'valor_12m': 0.0} for f in range(1, 6) for r in range(1, 6)}
    por_cnpj = {}
    primeira = None
    for k, compras in cd.items():
        if uf.get(k) not in ('GO', 'DF'):
            continue
        dias = {}
        for dia, val, _erp in compras:
            dias[dia] = dias.get(dia, 0) + val
        ds = sorted(dias)
        primeira = ds[0] if primeira is None or ds[0] < primeira else primeira
        ultima = datetime.date.fromisoformat(ds[-1])
        if ultima > asof:
            continue  # compra depois da data de referencia: fora (nao deveria ocorrer)
        F = min(5, len(ds)); R = faixa_r((asof - ultima).days)
        v12 = sum(v for d, v in dias.items() if datetime.date.fromisoformat(d) > corte12)
        c = matriz[f'{F}|{R}']; c['n'] += 1; c['valor_12m'] += v12
        por_cnpj[k] = (GRADE[F][R], v12)
    for c in matriz.values():
        c['valor_12m'] = round(c['valor_12m'], 2)

    # lista do Paulo (agregada por segmento)
    lista = {}
    with open(a.csv, encoding='utf-8-sig', newline='') as fh:
        for row in csv.DictReader(fh):
            seg = NOME_SEG[row['Segmento RFM']]
            L = lista.setdefault(seg, {'onda': int(row['Onda']), 'n': 0, 'valor_12m': 0.0,
                                       'central': 0.0, 'baixo': 0.0, 'alto': 0.0})
            L['n'] += 1
            L['central'] += float(row['Receita recuperável 90d (central, R$)'] or 0)
            L['baixo'] += float(row['Faixa baixa (R$)'] or 0)
            L['alto'] += float(row['Faixa alta (R$)'] or 0)
            k = so_digitos(row['CNPJ'])
            if k in por_cnpj:
                L['valor_12m'] += por_cnpj[k][1]
    segs_onda = []
    for seg, L in sorted(lista.items(), key=lambda kv: (kv[1]['onda'], -kv[1]['n'])):
        segs_onda.append({'onda': L['onda'], 'seg': seg, 'n': L['n'], 'valor_12m': round(L['valor_12m'], 2),
                          'recuperavel_90d': {'central': round(L['central']), 'baixo': round(L['baixo']),
                                              'alto': round(L['alto'])}})

    # conferencia com rfm_resumo.json (tot = [n, central, lo, hi, M])
    try:
        rr = json.load(open(a.pasta + 'rfm_resumo.json'))
        chave = {'dormir': 'dormir', 'leais': 'leais', 'risco': 'risco', 'naoperder': 'naoperder',
                 'atencao': 'atencao', 'hibernando': 'hibernando', 'perdidos': 'perdidos'}
        for s in segs_onda:
            t = rr['tot'][chave[s['seg']]]
            if t[0] != s['n']:
                print('AVISO: n difere de rfm_resumo em', s['seg'], t[0], s['n'], file=sys.stderr)
            if abs(t[1] - s['recuperavel_90d']['central']) > 0.02 * max(1, t[1]) + 5:
                print('AVISO: central difere de rfm_resumo em', s['seg'], round(t[1]), s['recuperavel_90d']['central'],
                      '(CSV usa a linha; resumo usa outro arredondamento)', file=sys.stderr)
    except Exception as e:
        print('AVISO: sem conferencia com rfm_resumo:', e, file=sys.stderr)

    saida = {
        'schema': 'cs-rfm/1',
        'dados_ate': a.asof,
        'historico_desde': '2025-08-21',
        'janela_valor_dias': 365,
        'escopo': 'Carteira GO/DF com pedido (ativos e inativos), pelos 2 ERPs (Omie e Winthor), cliente = raiz do CNPJ',
        'fonte': 'ERPs (Omie + Winthor), processados em ' + a.asof,
        'matriz': matriz,
        'ondas_segmentos': segs_onda,
    }
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
    json.dump(saida, open(a.saida, 'w'), ensure_ascii=False, indent=1)
    print('gravado', a.saida, 'clientes na matriz:', sum(c['n'] for c in matriz.values()), 'primeira compra:', primeira)
    if a.snapshot:
        os.makedirs(os.path.dirname(os.path.abspath(a.snapshot)), exist_ok=True)
        json.dump({'schema': 'cs-snap/1', 'mes': a.asof[:7], 'dados_ate': a.asof, 'matriz': matriz, 'fluxo': None},
                  open(a.snapshot, 'w'), ensure_ascii=False, indent=1)
        print('gravado', a.snapshot)


if __name__ == '__main__':
    main()
