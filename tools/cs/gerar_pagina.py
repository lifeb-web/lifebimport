#!/usr/bin/env python3
"""Gera dash/cs/index.html (HTML UNICO e autocontido) a partir de:
  --rfm       rfm agregado (esquema cs-rfm/1)            [obrigatorio]
  --status    status_agendor.json (esquema cs-status/1)  [opcional]
  --snapshots pasta com AAAA-MM.json (cs-snap/1)         [opcional]
  --saida     HTML de saida (padrao dash/cs/index.html)
Esquema completo: tools/cs/ESQUEMA.md.

PRIVACIDADE: valida o esquema com LISTA BRANCA de campos e recusa qualquer texto que pareca CNPJ, telefone, e-mail
ou campo desconhecido. A pagina so recebe numeros agregados.
Uso: python3 tools/cs/gerar_pagina.py --rfm tools/cs/dados/rfm_agregado.json \
        --status tools/cs/dados/status_agendor.exemplo.json --snapshots tools/cs/snapshots
"""
import argparse, glob, json, os, re, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
SEGS = ['campeoes', 'leais', 'potenciais', 'novos', 'promissores', 'atencao', 'dormir', 'risco', 'naoperder',
        'hibernando', 'perdidos']
ETAPAS_N = ['na_fila', 'em_cadencia', 'respondeu', 'perdido']
ETAPAS_V = ['reativou', 'voltou_sozinho']
DATA_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
MES_RE = re.compile(r'^\d{4}-\d{2}$')
PROIBIDO = [re.compile(p) for p in (r'\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}', r'\d{11,}', r'\(?\d{2}\)?\s?9?\d{4}-?\d{4}',
                                    r'@', r'https?://')]


class Erro(Exception):
    pass


def so_chaves(obj, permitidas, onde, obrigatorias=()):
    if not isinstance(obj, dict):
        raise Erro(f'{onde}: esperado objeto')
    extra = set(obj) - set(permitidas)
    if extra:
        raise Erro(f'{onde}: campos nao permitidos {sorted(extra)}')
    falta = [k for k in obrigatorias if k not in obj]
    if falta:
        raise Erro(f'{onde}: faltam campos {falta}')


def num(v, onde, inteiro=False):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v < 0:
        raise Erro(f'{onde}: numero nao negativo esperado, veio {v!r}')
    if inteiro and int(v) != v:
        raise Erro(f'{onde}: inteiro esperado')


def texto(v, onde):
    if not isinstance(v, str) or len(v) > 300:
        raise Erro(f'{onde}: texto curto esperado')
    for p in PROIBIDO:
        if p.search(v):
            raise Erro(f'{onde}: texto parece dado nominal/contato ({p.pattern})')


def valida_matriz(m, onde):
    chaves = [f'{f}|{r}' for f in range(1, 6) for r in range(1, 6)]
    so_chaves(m, chaves, onde, chaves)
    for k, c in m.items():
        so_chaves(c, ['n', 'valor_12m'], f'{onde}.{k}', ['n', 'valor_12m'])
        num(c['n'], f'{onde}.{k}.n', True); num(c['valor_12m'], f'{onde}.{k}.valor_12m')


def valida_celulas(m, onde):
    chaves = [f'{f}|{r}' for f in range(1, 6) for r in range(1, 6)]
    so_chaves(m, chaves, onde, chaves)
    for k, c in m.items():
        so_chaves(c, ['n', 'central'], f'{onde}.{k}', ['n', 'central'])
        num(c['n'], f'{onde}.{k}.n', True); num(c['central'], f'{onde}.{k}.central')


def valida_rfm(d):
    so_chaves(d, ['schema', 'dados_ate', 'historico_desde', 'erp_desde', 'janela_valor_dias', 'janela_meses',
                  'f_mensal_menor_pct', 'escopo', 'fonte', 'matriz', 'lista_matriz', 'ondas_segmentos', 'taxas',
                  'calibracao', 'fonte_carteira', 'fonte_lista', 'lotes', 'lotes_uniao_n'], 'rfm',
              ['schema', 'dados_ate', 'matriz', 'ondas_segmentos', 'escopo'])
    if d['schema'] != 'cs-rfm/2':
        raise Erro('rfm: schema deve ser cs-rfm/2')
    for k in ('dados_ate', 'historico_desde', 'erp_desde'):
        if k in d and not DATA_RE.match(d[k]):
            raise Erro(f'rfm.{k}: data AAAA-MM-DD')
    for k in ('escopo', 'fonte'):
        if k in d:
            texto(d[k], 'rfm.' + k)
    for k in ('janela_valor_dias', 'janela_meses', 'f_mensal_menor_pct', 'calibracao', 'lotes_uniao_n'):
        if k in d:
            num(d[k], 'rfm.' + k)
    for k in ('fonte_carteira', 'fonte_lista'):
        if k in d:
            so_chaves(d[k], ['so_erp', 'erp_bruno', 'so_bruno'], 'rfm.' + k, ['so_erp', 'erp_bruno', 'so_bruno'])
            for q in d[k]:
                num(d[k][q], f'rfm.{k}.{q}', True)
    if 'lista_matriz' in d:
        valida_celulas(d['lista_matriz'], 'rfm.lista_matriz')
    for i, l in enumerate(d.get('lotes', [])):
        o = f'rfm.lotes[{i}]'
        so_chaves(l, ['id', 'nome', 'regra', 'matriz'], o, ['id', 'nome', 'regra', 'matriz'])
        for k in ('id', 'nome', 'regra'):
            texto(l[k], f'{o}.{k}')
        valida_celulas(l['matriz'], o + '.matriz')
    for seg, t in (d.get('taxas') or {}).items():
        if seg not in SEGS:
            raise Erro(f'rfm.taxas.{seg}: segmento desconhecido')
        so_chaves(t, ['voltaram', 'n', 'taxa_bruta', 'taxa_usada'], f'rfm.taxas.{seg}', ['voltaram', 'n', 'taxa_bruta', 'taxa_usada'])
        for k in t:
            num(t[k], f'rfm.taxas.{seg}.{k}', k in ('voltaram', 'n'))
        if t['voltaram'] > t['n'] or t['taxa_bruta'] > 1 or t['taxa_usada'] > 1:
            raise Erro(f'rfm.taxas.{seg}: valores impossiveis')
    valida_matriz(d['matriz'], 'rfm.matriz')
    vistos = set()
    for i, s in enumerate(d['ondas_segmentos']):
        o = f'rfm.ondas_segmentos[{i}]'
        so_chaves(s, ['onda', 'seg', 'n', 'valor_12m', 'recuperavel_90d'], o, ['onda', 'seg', 'n', 'recuperavel_90d'])
        if s['onda'] not in (1, 2, 3) or s['seg'] not in SEGS or s['seg'] in vistos:
            raise Erro(f'{o}: onda 1-3, segmento conhecido e unico')
        vistos.add(s['seg'])
        num(s['n'], o + '.n', True)
        if 'valor_12m' in s:
            num(s['valor_12m'], o + '.valor_12m')
        r = s['recuperavel_90d']
        so_chaves(r, ['central', 'baixo', 'alto'], o + '.recuperavel_90d', ['central', 'baixo', 'alto'])
        for k in r:
            num(r[k], f'{o}.recuperavel_90d.{k}')
        if not (r['baixo'] <= r['central'] <= r['alto']):
            raise Erro(f'{o}: faixa deve ter baixo <= central <= alto')


def valida_status(d, rfm):
    so_chaves(d, ['schema', 'atualizado_em', 'desde', 'segmentos'], 'status',
              ['schema', 'atualizado_em', 'segmentos'])
    if d['schema'] != 'cs-status/1':
        raise Erro('status: schema deve ser cs-status/1')
    if not DATA_RE.match(d['atualizado_em']) or ('desde' in d and not DATA_RE.match(d['desde'])):
        raise Erro('status: datas AAAA-MM-DD')
    n_lista = {s['seg']: s['n'] for s in rfm['ondas_segmentos']}
    for seg, e in d['segmentos'].items():
        o = f'status.segmentos.{seg}'
        if seg not in n_lista:
            raise Erro(f'{o}: segmento fora das ondas')
        so_chaves(e, ETAPAS_N + ETAPAS_V, o, ETAPAS_N + ETAPAS_V)
        total = 0
        for k in ETAPAS_N:
            num(e[k], f'{o}.{k}', True); total += e[k]
        for k in ETAPAS_V:
            so_chaves(e[k], ['n', 'valor'], f'{o}.{k}', ['n', 'valor'])
            num(e[k]['n'], f'{o}.{k}.n', True); num(e[k]['valor'], f'{o}.{k}.valor'); total += e[k]['n']
        if total != n_lista[seg]:
            raise Erro(f'{o}: etapas somam {total} mas a lista tem {n_lista[seg]} clientes (cada cliente em UMA etapa)')


def valida_snap(d, nome):
    so_chaves(d, ['schema', 'mes', 'dados_ate', 'matriz', 'fluxo'], nome, ['schema', 'mes', 'dados_ate', 'matriz'])
    if d['schema'] != 'cs-snap/1' or not MES_RE.match(d['mes']) or not DATA_RE.match(d['dados_ate']):
        raise Erro(f'{nome}: schema cs-snap/1, mes AAAA-MM, dados_ate AAAA-MM-DD')
    if os.path.basename(nome) != d['mes'] + '.json':
        raise Erro(f'{nome}: nome do arquivo deve ser {d["mes"]}.json')
    valida_matriz(d['matriz'], nome + '.matriz')
    for i, f in enumerate(d.get('fluxo') or []):
        so_chaves(f, ['de', 'para', 'n'], f'{nome}.fluxo[{i}]', ['de', 'para', 'n'])
        if f['de'] not in SEGS or f['para'] not in SEGS:
            raise Erro(f'{nome}.fluxo[{i}]: segmento desconhecido')
        num(f['n'], f'{nome}.fluxo[{i}].n', True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--rfm', required=True)
    ap.add_argument('--status')
    ap.add_argument('--snapshots')
    ap.add_argument('--saida', default=os.path.join(AQUI, '..', '..', 'dash', 'cs', 'index.html'))
    a = ap.parse_args()
    try:
        rfm = json.load(open(a.rfm, encoding='utf-8')); valida_rfm(rfm)
        status = None
        if a.status:
            status = json.load(open(a.status, encoding='utf-8')); valida_status(status, rfm)
        snaps = []
        if a.snapshots:
            for f in sorted(glob.glob(os.path.join(a.snapshots, '????-??.json'))):
                s = json.load(open(f, encoding='utf-8')); valida_snap(s, f); snaps.append(s)
    except Erro as e:
        sys.exit('ERRO DE ESQUEMA/PRIVACIDADE: ' + str(e))
    dados = {'rfm': rfm, 'status': status, 'snapshots': snaps}
    blob = json.dumps(dados, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    tpl = open(os.path.join(AQUI, 'template.html'), encoding='utf-8').read()
    if '/*__DADOS__*/' not in tpl:
        sys.exit('template sem marcador /*__DADOS__*/')
    html = tpl.replace('/*__DADOS__*/null', blob)
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
    open(a.saida, 'w', encoding='utf-8').write(html)
    print('gravado', os.path.abspath(a.saida), len(html), 'bytes')


if __name__ == '__main__':
    main()
