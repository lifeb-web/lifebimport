#!/usr/bin/env python3
"""Gera dash/cs/index.html (HTML UNICO e autocontido) a partir de:
  --rfm       rfm agregado (esquema cs-rfm/1)            [obrigatorio]
  --status    status_agendor.json (esquema cs-status/1)  [opcional]
  --snapshots pasta com AAAA-MM.json (cs-snap/1)         [opcional]
  --detalhe   detalhe.enc (cs-detalhe-enc/1, CIFRADO)      [opcional; gaveta clicavel por cliente, nomes so com a senha]
  --rotas     rotas.json (cs-rotas/1)                      [opcional; rotas do Washington: datas, cidades, contagens]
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
ETAPAS_N = ['na_fila', 'em_cadencia', 'fim_cadencia', 'congelado', 'respondeu', 'qualificado', 'perdido']   # 09/12 (Robert #5254): fim_cadencia = 'Tentativas acabaram' (etapa Fim da cadência), separado de em_cadencia
ETAPAS_N_ANTIGAS = ['na_fila', 'em_cadencia', 'respondeu', 'qualificado', 'perdido']   # qualificado (04/12): Ganho = passou ao representante, nao venda
ETAPAS_V = ['reativou', 'voltou_sozinho']
DATA_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
MES_RE = re.compile(r'^\d{4}-\d{2}$')
PROIBIDO = [re.compile(p) for p in (r'\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}', r'\d{11,}', r'\(?\d{2}\)?\s?9?\d{4}-?\d{4}',
                                    r'@', r'https?://')]


TOL_SOMA = 0.011          # matriz = soma dos grupos do cubo (sem tolerancia por numero de grupos)
PINADO_ATIVO = True       # versoes publicadas so valem se o conteudo bate com o SHA-256 fixado abaixo
PINADOS = {
    "c66aaa1e": "f6a84d1d5d4c1ae98a9639305a387e649df659d40c701bb60151106a1bd30e4f",
    "a0c53ad3": "05173b0805ac41e7f96cf0c0cf5a1638f5f71f014715bbc07743fab1500dd65d",
    "0f77b787": "bc2c8fefd9b00529f30c1f3e3052826e3d818593ecb24bd21dec3045788a18a0"
}


def canon(o):
    """JSON canonico para o SHA-256 (numero inteiro escrito como 26770.0 ou 26770 da o mesmo hash)."""
    if isinstance(o, float) and o == int(o):
        return int(o)
    if isinstance(o, dict):
        return {k: canon(v) for k, v in o.items()}
    if isinstance(o, list):
        return [canon(v) for v in o]
    return o


def sha_versao(v):
    import hashlib
    return hashlib.sha256(json.dumps(canon({'id': v['id'], 'matriz': v['matriz'], 'vazado_conhecido': v.get('vazado_conhecido', [])}), sort_keys=True, separators=(',', ':')).encode()).hexdigest()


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
        so_chaves(c, ['n'], f'{onde}.{k}', ['n'])   # SO contagem: nenhum R$ por celula de lista/lote
        num(c['n'], f'{onde}.{k}.n', True)


def passos_cubo(c):
    """Passo de arredondamento por celula: 100 se algum grupo da celula tem 10+ clientes com R$, senao 500."""
    p = {}
    for l in c['carteira']:
        if l[6] > 0:
            k = f'{l[3]}|{l[4]}'
            p[k] = 100 if (l[7] >= 10 or p.get(k) == 100) else 500
    return p


def valida_cubo(c, matriz, lista_matriz):
    """Cubo agregado (representante x cidade x UF x F x R). REGRA DURA: linha com R$ so existe com 3+ clientes."""
    so_chaves(c, ['reps', 'cidades', 'ufs', 'min_clientes_rs', 'carteira', 'lista', 'descartados', 'cobertura'], 'cubo',
              ['reps', 'cidades', 'ufs', 'carteira', 'lista'])
    nmin = c.get('min_clientes_rs', 3)
    if nmin < 3:
        raise Erro('cubo: min_clientes_rs deve ser >= 3')
    for i, r in enumerate(c['reps']):
        so_chaves(r, ['k', 'nome'], f'cubo.reps[{i}]', ['k', 'nome']); texto(r['k'], 'cubo.rep.k'); texto(r['nome'], 'cubo.rep.nome')
    for i, r in enumerate(c['cidades']):
        so_chaves(r, ['k', 'nome', 'uf'], f'cubo.cidades[{i}]', ['k', 'nome', 'uf']); texto(r['k'], 'cubo.cid.k'); texto(r['nome'], 'cubo.cid.nome')
        if r['uf'] not in c['ufs']:
            raise Erro('cubo: UF desconhecida')
    nr, nc, nu = len(c['reps']), len(c['cidades']), len(c['ufs'])
    def dims(l, onde):
        r, ci, u, F, R = l[:5]
        if not (-1 <= r < nr and -1 <= ci < nc and -1 <= u < nu and 1 <= F <= 5 and 1 <= R <= 5):
            raise Erro(f'{onde}: indice fora do intervalo')
        for v in l[5:]:
            num(v, onde, False)
    tot = {}
    for i, l in enumerate(c['carteira']):
        o = f'cubo.carteira[{i}]'
        if len(l) != 8:
            raise Erro(o + ': esperado [rep,cid,uf,F,R,n,v,nv]')
        dims(l, o); n, v, nv = l[5:]
        if v > 0 and nv < nmin:
            raise Erro(f'{o}: R$ de grupo com menos de {nmin} clientes')
        if n > 0 and 0 < n < nmin and v != 0:
            raise Erro(f'{o}: R$ numa celula com n<{nmin}')
        if n > 0 and n >= nmin and nv < n:
            raise Erro(o + ': nv deve ser pelo menos n')
        if v > 0:
            g = 500 if nv < 10 else 100
            if abs(v / g - round(v / g)) > 1e-6:
                raise Erro(f'{o}: R$ publicado precisa ser multiplo de {g} (arredondamento anti-diferenca)')
        k = f'{l[3]}|{l[4]}'; t = tot.setdefault(k, [0, 0.0]); t[0] += n; t[1] += v
    for k, m in matriz.items():
        if tot.get(k, [0, 0.0])[0] != m['n']:
            raise Erro(f'cubo.carteira: contagem da celula {k} nao soma a matriz')
    # R$ publicado = arredondado. A matriz tem de ser IGUAL a soma dos grupos do cubo (o adaptador arredonda os grupos por difusao
    # de erro para fechar exato) e multiplo do passo da celula. (A igualdade com round(total real) e verificada no adaptador e no teste
    # independente que recomputa da fonte exata: o gerador nao tem acesso aos dados privados.)
    for k, m in matriz.items():
        passo = passos_cubo(c).get(k, 500)
        if abs(m['valor_12m'] / passo - round(m['valor_12m'] / passo)) > 1e-6:
            raise Erro(f'matriz {k}: R$ precisa ser multiplo de {passo}')
        if abs(tot.get(k, [0, 0.0])[1] - m['valor_12m']) > TOL_SOMA:
            raise Erro(f'cubo.carteira: R$ da celula {k} nao e igual a soma dos grupos da matriz: subtracao isolaria clientes')
    totl = {}
    for i, l in enumerate(c['lista']):
        o = f'cubo.lista[{i}]'
        if len(l) != 6:
            raise Erro(o + ': esperado [rep,cid,uf,F,R,n] (so contagem)')
        dims(l, o); totl[f'{l[3]}|{l[4]}'] = totl.get(f'{l[3]}|{l[4]}', 0) + l[5]
    for k, m in lista_matriz.items():
        if totl.get(k, 0) != m['n']:
            raise Erro(f'cubo.lista: celula {k} nao soma lista_matriz')


def valida_rfm(d):
    so_chaves(d, ['schema', 'dados_ate', 'historico_desde', 'erp_desde', 'janela_valor_dias', 'janela_meses',
                  'f_mensal_menor_pct', 'escopo', 'fonte', 'matriz', 'lista_matriz', 'ondas_segmentos', 'taxas',
                  'calibracao', 'fonte_carteira', 'fonte_lista', 'lotes', 'lotes_uniao_n', 'cubo'], 'rfm',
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
    if 'cubo' in d:
        valida_cubo(d['cubo'], d['matriz'], d['lista_matriz'])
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
        g_ = 500 if s['n'] < 10 else 100
        for v_ in [r['baixo'], r['central'], r['alto']] + ([s['valor_12m']] if 'valor_12m' in s else []):
            if abs(v_ / g_ - round(v_ / g_)) > 1e-6:
                raise Erro(f'{o}: R$ publicado precisa ser multiplo de {g_}')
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
        if isinstance(e, dict) and 'fim_cadencia' not in e:
            e['fim_cadencia'] = 0   # 09/12: status no formato antigo (antes de 'Tentativas acabaram') continua valido; conta 0 nessa etapa
        if isinstance(e, dict) and 'congelado' not in e:
            e['congelado'] = 0   # 17/12 (diretor #7135): status gerado antes de existir 'Congelado' continua valido; conta 0 nessa etapa
        so_chaves(e, ETAPAS_N + ETAPAS_V, o, ETAPAS_N + ETAPAS_V)
        total = 0
        for k in ETAPAS_N:
            num(e[k], f'{o}.{k}', True); total += e[k]
        for k in ETAPAS_V:
            so_chaves(e[k], ['n', 'valor'], f'{o}.{k}', ['n', 'valor'])
            num(e[k]['n'], f'{o}.{k}.n', True); num(e[k]['valor'], f'{o}.{k}.valor'); total += e[k]['n']
        if total != n_lista[seg]:
            raise Erro(f'{o}: etapas somam {total} mas a lista tem {n_lista[seg]} clientes (cada cliente em UMA etapa)')


B64_RE = re.compile(r'^[A-Za-z0-9+/]+=*$')


def valida_detalhe_enc(d):
    """Camada por cliente CIFRADA (cs-detalhe-enc/1, de cifrar_detalhe.py). So chega ao HTML o blob (base64) e os parametros da cifra:
    nenhum nome, cidade, dealId ou estado em claro. A pagina decifra no navegador com a senha (WebCrypto PBKDF2 + AES-GCM)."""
    so_chaves(d, ['schema', 'kdf', 'iter', 'salt', 'iv', 'ct', 'n', 'atualizado_em'], 'detalhe', ['schema', 'kdf', 'iter', 'salt', 'iv', 'ct', 'n'])
    if d['schema'] != 'cs-detalhe-enc/1' or d['kdf'] != 'PBKDF2-SHA256':
        raise Erro('detalhe: schema cs-detalhe-enc/1 com kdf PBKDF2-SHA256')
    num(d['iter'], 'detalhe.iter', True); num(d['n'], 'detalhe.n', True)
    if d['iter'] < 100000:
        raise Erro('detalhe.iter: minimo 100000 iteracoes')
    for k, tam in (('salt', 16), ('iv', 12)):
        if not isinstance(d[k], str) or not B64_RE.match(d[k]) or len(d[k]) != ((tam + 2) // 3) * 4:
            raise Erro(f'detalhe.{k}: base64 de {tam} bytes')
    if not isinstance(d['ct'], str) or not B64_RE.match(d['ct']) or len(d['ct']) < 64:
        raise Erro('detalhe.ct: base64 do texto cifrado')
    if 'atualizado_em' in d and not re.match(r'^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$', str(d['atualizado_em'])):
        raise Erro('detalhe.atualizado_em: AAAA-MM-DD [HH:MM]')


def ok0(v):
    return isinstance(v, int) and not isinstance(v, bool) and v >= 0


def tudo_ou_nada(partes, total):
    """Regra de 07/12/2026 (Robert #4997/#5022): contagem de lead/loja e SEMPRE exata (0, 1, 2, ...), nunca mascarada. Aqui so se confere que cada parte e inteiro >= 0
    e que a soma nao passa do total. A unica protecao que fica e a de R$ (minimo de 3 clientes por grupo), feita em outros pontos."""
    if not isinstance(total, int) or isinstance(total, bool) or not all(ok0(v) for v in partes):
        return False
    return ok0(total - sum(partes))


def valida_inad(d, rotas):
    """Agregado PUBLICO de inadimplentes (cs-rotas/2): so contagens, datas e cidades; contagens EXATAS (07/12). Nenhum nome, CNPJ ou valor."""
    so_chaves(d, ['planilha_data', 'planilha_hora', 'tabela_anterior_data', 'clientes_na_planilha', 'total', 'inadimplentes', 'novos', 'regularizaram', 'a_conferir',
                  'fora_lista_paulo', 'fora_sem_cnpj_no_cadastro', 'sem_celula', 'por_celula', 'por_rota', 'por_cidade', 'fontes'], 'inadimplencia',
              ['planilha_data', 'tabela_anterior_data', 'total', 'inadimplentes', 'novos', 'regularizaram', 'a_conferir', 'fora_lista_paulo'])
    for k in ('planilha_data', 'tabela_anterior_data'):
        if not DATA_RE.match(d[k]):
            raise Erro(f'inadimplencia.{k}: data AAAA-MM-DD')
    for k in ('clientes_na_planilha', 'total', 'inadimplentes', 'novos', 'regularizaram', 'a_conferir', 'fora_lista_paulo', 'fora_sem_cnpj_no_cadastro'):
        if k in d:
            num(d[k], 'inadimplencia.' + k, True)
    if d['total'] != d['inadimplentes'] + d['novos']:
        raise Erro('inadimplencia: total precisa ser inadimplentes + novos')
    ks = {r['k'] for r in rotas}
    # quebras por rota, cidade e celula: TUDO OU NADA (null = so o total e "com a senha"); publicada, nenhuma parte nem o resto pode ser 1 ou 2
    por_rota = d.get('por_rota'); por_cel = d.get('por_celula'); por_cid = d.get('por_cidade'); sem = d.get('sem_celula')
    if por_rota is not None:
        for k, v in por_rota.items():
            if k not in ks:
                raise Erro('inadimplencia.por_rota: rota desconhecida ' + k)
        if not tudo_ou_nada(list(por_rota.values()), d['total']):
            raise Erro('inadimplencia.por_rota: partes inteiras >= 0 e soma <= total')
    if por_cel is not None:
        for k in por_cel:
            if not re.match(r'^[1-5]\|[1-5]$', k):
                raise Erro('inadimplencia.por_celula: chave F|R')
        if sem is None or not tudo_ou_nada(list(por_cel.values()) + [sem], d['total']):
            raise Erro('inadimplencia.por_celula: celulas e sem_celula inteiras >= 0 e soma <= total')
    elif sem is not None:
        raise Erro('inadimplencia.sem_celula: sem por_celula nao se publica')
    if por_cid is not None:
        for i, c in enumerate(por_cid):
            so_chaves(c, ['k', 'nome', 'uf', 'n'], f'inadimplencia.por_cidade[{i}]', ['k', 'nome', 'uf', 'n'])
            texto(c['nome'], 'inadimplencia.por_cidade.nome')
            if not re.match(r'^[a-z0-9-]+$', str(c['k'])) or not re.match(r'^[A-Z]{2}$', str(c['uf'])):
                raise Erro(f'inadimplencia.por_cidade[{i}]: k em minusculas/hifen e UF com 2 letras')
        if not tudo_ou_nada([c['n'] for c in por_cid], d['total']):
            raise Erro('inadimplencia.por_cidade: cidades inteiras >= 0 e soma <= total')
    if 'planilha_hora' in d and not re.match(r'^(\d{2}:\d{2})?$', str(d['planilha_hora'])):
        raise Erro('inadimplencia.planilha_hora: HH:MM ou vazio')
    if 'fontes' in d:
        so_chaves(d['fontes'], ['atual', 'cadastro_codigos', 'anterior'], 'inadimplencia.fontes', [])
        for k, v in d['fontes'].items():
            texto(v, 'inadimplencia.fontes.' + k)


def cont(v, onde):
    """Contagem publica de rota/resultado: inteiro >= 0 EXATO (07/12: nunca "<3")."""
    num(v, onde, True)


def valida_resultados(d, rotas):
    """Resultados PUBLICOS (so contagens): passaram ao representante (Ganho no Agendor, NAO e venda) e compraram depois de subir a lista. R$ so com 3+ lojas e arredondado a R$ 100."""
    so_chaves(d, ['desde', 'pedidos_ate', 'passou', 'comprou', 'valor_comprou', 'por_rota', 'vendeu_n', 'vendeu_valor', 'vendeu_por_rota'], 'resultados', ['desde', 'passou', 'comprou'])
    for k in ('desde', 'pedidos_ate'):
        if k in d and d[k] and not DATA_RE.match(d[k]):
            raise Erro(f'resultados.{k}: data AAAA-MM-DD')
    cont(d['passou'], 'resultados.passou'); cont(d['comprou'], 'resultados.comprou')
    v = d.get('valor_comprou')
    if v is not None:
        num(v, 'resultados.valor_comprou')
        if not isinstance(d['comprou'], int) or d['comprou'] < 3 or abs(v / 100 - round(v / 100)) > 1e-6:
            raise Erro('resultados.valor_comprou: so com 3+ lojas e multiplo de R$ 100')
    ks = {r['k'] for r in rotas}
    # vendas fechadas (negocio Ganho com valor no Agendor): contagem EXATA (07/12); R$ so com vendeu_n >= 3 e multiplo de R$ 100.
    if 'vendeu_n' in d:
        n = d['vendeu_n']
        if not ok0(n):
            raise Erro('resultados.vendeu_n: inteiro >= 0 exato (nunca "<3")')
        vv = d.get('vendeu_valor')
        if vv is not None:
            num(vv, 'resultados.vendeu_valor')
            if not (isinstance(n, int) and n >= 3) or abs(vv / 100 - round(vv / 100)) > 1e-6:
                raise Erro('resultados.vendeu_valor: so com 3+ lojas e multiplo de R$ 100')
    elif d.get('vendeu_valor') is not None:
        raise Erro('resultados.vendeu_valor: sem vendeu_n')
    vpr = d.get('vendeu_por_rota')
    if vpr is not None:
        for k, q in vpr.items():
            if k not in ks:
                raise Erro('resultados.vendeu_por_rota: rota desconhecida ' + k)
            if not ok0(q):
                raise Erro(f'resultados.vendeu_por_rota.{k}: inteiro >= 0 exato')
        n = d.get('vendeu_n')
        if not ok0(n) or sum(vpr.values()) > n:
            raise Erro('resultados.vendeu_por_rota: soma das rotas passa do total')
    pr = d.get('por_rota')
    if pr is not None:   # passou/comprou por rota: tudo ou nada tambem
        for k, q in pr.items():
            if k not in ks:
                raise Erro('resultados.por_rota: rota desconhecida ' + k)
            so_chaves(q, ['passou', 'comprou'], 'resultados.por_rota.' + k, ['passou', 'comprou'])
        for campo in ('passou', 'comprou'):
            if not tudo_ou_nada([q[campo] for q in pr.values()], d[campo]):
                raise Erro(f'resultados.por_rota.{campo}: partes inteiras >= 0 e soma <= total')


def mascara_contagens(d):
    """O arquivo tools/cs/dados/rotas.json e PUBLICO (gh-pages). Regra de 07/12/2026 (Robert #4997/#5022): TODA contagem sai EXATA (0, 1, 2, ...), nunca "<3" e nunca null por mascara.
    A unica protecao que resta e a de R$: valor_comprou so com comprou >= 3; vendeu_valor so com vendeu_n >= 3 (anti-diferenca de R$ como antes). Roda ANTES de validar."""
    q = d.get('resultados')
    if q:
        if isinstance(q.get('comprou'), int) and q['comprou'] < 3: q['valor_comprou'] = None
    mascara_vendas(d)


def mascara_vendas(d):
    """So R$ (07/12/2026): vendeu_valor some quando vendeu_n < 3. A contagem vendeu_n e vendeu_por_rota ficam exatas."""
    r = d.get('resultados')
    if not r: return
    n = r.get('vendeu_n')
    if isinstance(n, int) and not isinstance(n, bool) and n < 3: r['vendeu_valor'] = None


def valida_rotas(d):
    """Rotas do Washington (cs-rotas/1, de cs_detalhe.py): nome, periodo, cidades e CONTAGENS por estado. Nada nominal de cliente."""
    so_chaves(d, ['schema', 'atualizado_em', 'rotas', 'inadimplencia', 'resultados'], 'rotas', ['schema', 'rotas'])
    if d['schema'] not in ('cs-rotas/1', 'cs-rotas/2'):
        raise Erro('rotas: schema deve ser cs-rotas/1 ou cs-rotas/2')
    if 'inadimplencia' in d:
        valida_inad(d['inadimplencia'], d['rotas'])
    if 'resultados' in d:
        valida_resultados(d['resultados'], d['rotas'])
    if 'atualizado_em' in d and not re.match(r'^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$', str(d['atualizado_em'])):
        raise Erro('rotas.atualizado_em: AAAA-MM-DD [HH:MM]')
    vistos = set()
    for i, r in enumerate(d['rotas']):
        o = f'rotas[{i}]'
        so_chaves(r, ['k', 'quem', 'nome', 'periodo', 'inicio', 'fim', 'cidades', 'cidades_k', 'listas_hoje', 'n_negocios_paulo', 'por_status', 'n_ativos_representante', 'n_conhecidos', 'nota'], o,
                  ['k', 'nome', 'periodo', 'cidades', 'cidades_k', 'listas_hoje', 'n_negocios_paulo', 'por_status'])
        for k in ('k', 'quem', 'nome', 'periodo', 'nota'):
            if k in r:
                texto(r[k], f'{o}.{k}')
        if not re.match(r'^[a-z0-9-]+$', r['k']) or r['k'] in vistos:
            raise Erro(f'{o}.k: chave unica em letras minusculas, digitos e hifen')
        vistos.add(r['k'])
        for k in ('inicio', 'fim'):
            if k in r and r[k] and not DATA_RE.match(r[k]):
                raise Erro(f'{o}.{k}: data AAAA-MM-DD')
        for k in ('cidades', 'cidades_k', 'listas_hoje'):
            if not isinstance(r[k], list) or len(r[k]) > 40:
                raise Erro(f'{o}.{k}: lista curta')
            for x in r[k]:
                texto(x, f'{o}.{k}[]')
        for k in ('n_negocios_paulo', 'n_ativos_representante', 'n_conhecidos'):
            if k in r:
                cont(r[k], f'{o}.{k}')
        so_chaves(r['por_status'], ['na_fila', 'em_cadencia', 'fim_cadencia', 'congelado', 'qualificado', 'perdido', 'outro'], f'{o}.por_status')   # 17/12: congelado opcional (rotas.json antigo sem a chave continua valido)
        for k, v in r['por_status'].items():
            cont(v, f'{o}.por_status.{k}')
        if all(isinstance(x, int) for x in [*r['por_status'].values(), r['n_negocios_paulo']]) and sum(r['por_status'].values()) != r['n_negocios_paulo']:
            raise Erro(f'{o}: por_status nao soma n_negocios_paulo')


def valida_snap(d, nome):
    so_chaves(d, ['schema', 'mes', 'dados_ate', 'matriz', 'fluxo', 'revisao'], nome, ['schema', 'mes', 'dados_ate', 'matriz'])
    if d['schema'] != 'cs-snap/1' or not MES_RE.match(d['mes']) or not DATA_RE.match(d['dados_ate']):
        raise Erro(f'{nome}: schema cs-snap/1, mes AAAA-MM, dados_ate AAAA-MM-DD')
    esperado = d['mes'] + ('-r%d' % d['revisao'] if d.get('revisao') else '') + '.json'
    if os.path.basename(nome) != esperado:
        raise Erro(f'{nome}: nome do arquivo deve ser {esperado}')
    valida_matriz(d['matriz'], nome + '.matriz')
    for i, f in enumerate(d.get('fluxo') or []):
        so_chaves(f, ['de', 'para', 'n'], f'{nome}.fluxo[{i}]', ['de', 'para', 'n'])
        if f['de'] not in SEGS or f['para'] not in SEGS:
            raise Erro(f'{nome}.fluxo[{i}]: segmento desconhecido')
        num(f['n'], f'{nome}.fluxo[{i}].n', True)


def confere_registro(pasta):
    """Retratos sao IMUTAVEIS: o SHA-256 de cada arquivo tem de bater com PUBLICADOS.json (registrado na 1a publicacao)."""
    import hashlib
    rp = os.path.join(pasta, 'PUBLICADOS.json')
    reg = json.load(open(rp, encoding='utf-8')) if os.path.exists(rp) else {}
    for f in sorted(glob.glob(os.path.join(pasta, '????-??*.json'))):
        n = os.path.basename(f)
        if n not in reg:
            raise Erro(f'{n}: retrato sem registro em PUBLICADOS.json (use adaptar_rfm_final.py --snapshot)')
        if hashlib.sha256(open(f, 'rb').read()).hexdigest() != reg[n]:
            raise Erro(f'{n}: retrato ja publicado foi ALTERADO. Retratos sao imutaveis; correcao entra como novo retrato (-r2).')
    for n in reg:
        if not os.path.exists(os.path.join(pasta, n)):
            raise Erro(f'{n}: retrato publicado foi APAGADO')


def compara_matrizes(onde, antiga, nova, passos, conhecidos=()):
    """Matriz ja publicada x matriz nova: contagens iguais e R$ so com diferenca de MEIO PASSO da celula."""
    for k, m in nova.items():
        o = antiga[k]
        if o['n'] != m['n']:
            raise Erro(f'{onde}: contagem da celula {k} difere da versao ja publicada')
        if k in conhecidos:
            continue
        tol = passos.get(k, 500) / 2 + 0.011
        if abs(o['valor_12m'] - m['valor_12m']) > tol:
            raise Erro(f'{onde}: R$ da celula {k} difere da versao ja publicada em {abs(o["valor_12m"] - m["valor_12m"]):.2f} (> meio passo {tol:.0f}): a diferenca isolaria clientes')


def confere_retrato(f, snap, rfm, legado):
    """Retratos (TODAS as revisoes) do mesmo mes x matriz nova. Retrato novo (nao legado) tem de estar arredondado pelo mesmo passo."""
    if os.path.basename(f) not in legado:
        for k, m in snap['matriz'].items():
            p = 500 if m['n'] < 10 else 100
            if abs(m['valor_12m'] / p - round(m['valor_12m'] / p)) > 1e-6:
                raise Erro(f'{f}: retrato novo precisa ter R$ arredondado (multiplo de {p}) na celula {k}')
    if snap['mes'] == rfm['dados_ate'][:7]:
        compara_matrizes(f, snap['matriz'], rfm['matriz'], passos_cubo(rfm['cubo']))


def confere_historico(pasta, rfm):
    """Versoes ja publicadas (historico do Git/Pages) = conjunto de diferenciacao. A isencao 'vazado_conhecido' (vazamento JA
    consumado em 0f77b787) so vale DENTRO destas comparacoes historicas e so se o conteudo da versao bate com o SHA-256 fixado
    no codigo (PINADOS). Nunca vale para a pagina nova: a pagina nova nao tem isencao."""
    import hashlib
    hp = os.path.join(pasta, 'historico_publicado.json')
    if not os.path.exists(hp):
        return []
    h = json.load(open(hp, encoding='utf-8'))
    ids = [v['id'] for v in h['versoes']]
    if PINADO_ATIVO and sorted(ids) != sorted(PINADOS):
        raise Erro('historico_publicado.json: tem de conter exatamente as versoes fixadas ' + ', '.join(sorted(PINADOS)))
    passos = passos_cubo(rfm['cubo'])
    for v in h['versoes']:
        if PINADO_ATIVO:
            sha = sha_versao(v)
            if PINADOS.get(v['id']) != sha:
                raise Erro(f'historico_publicado.json: versao {v["id"]} nao bate com o SHA-256 fixado (adulterada)')
        if h['mes'] == rfm['dados_ate'][:7]:
            compara_matrizes('versao publicada ' + v['id'], v['matriz'], rfm['matriz'], passos, v.get('vazado_conhecido', []))
    return h.get('snapshots_exatos_legado', [])


def funil_trabalho(claro):
    """Funil do trabalho do Paulo (07/12/2026, Robert #4972): TODOS os clientes com negocio do Paulo no Agendor (dealId), nao so os 57 da lista RFM.
    Fonte: camada por loja em claro (clientes_detalhe.json), onde o estado vivo do Agendor+KV (estado_negocios_paulo) ja manda em cima do status RFM (cs_detalhe.py).
    Cada cliente numa etapa so, na ordem: comprou (pedido novo no ERP depois da lista) > passou ao representante (Ganho) > perdido > em cadencia > na fila.
    Segurados e clientes com o SDR ficam em 'fora' (nao sao trabalho do Paulo agora). Saida PUBLICA: so contagens EXATAS (07/12: sem mascara)."""
    d = json.load(open(claro, encoding='utf-8'))
    deals = [c for c in d['clientes'] if c.get('dealId')]
    if any('do_paulo' in c for c in d['clientes']): deals = [c for c in deals if c.get('do_paulo')]   # 23/12/2026: so negocio cujo dono e o Paulo (D1); dealId de planilha com dono outro fica fora
    fila = ('na_fila', 'com_paulo_estado_nao_lido', 'pronto_para_subir')
    c = {'na_fila': 0, 'em_cadencia': 0, 'fim_cadencia': 0, 'congelado': 0, 'passou': 0, 'comprou': 0, 'perdido': 0, 'fora': 0}
    cp = {'nos': 0, 'sdr': 0, '?': 0}
    for x in deals:
        st = x.get('status')
        if x.get('comprou'): c['comprou'] += 1
        elif st == 'qualificado': c['passou'] += 1
        elif st == 'perdido': c['perdido'] += 1
        elif st == 'em_cadencia': c['em_cadencia'] += 1
        elif st == 'fim_cadencia': c['fim_cadencia'] += 1
        elif st == 'congelado':   # 17/12 (diretor #7135): congelado (Agendor ou botao da Hoje) NUNCA conta como em andamento
            c['congelado'] += 1
            por = (x.get('cong') or {}).get('por')   # 23/12 (fatia 3): 'nos' = coordenacao/lote ou Agendor; 'sdr' = botao Congelar da Hoje; ausente = dado antigo
            if por in ('nos', 'sdr'): cp[por] += 1
            else: cp['?'] += 1
        elif st in fila: c['na_fila'] += 1
        else: c['fora'] += 1
    m = lambda v: v
    fonte = ''
    for f in d.get('fontes') or []:
        mm = re.match(r'estado_negocios_paulo_.*\(gerado (\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})\)', f)
        if mm: fonte = f'{mm.group(1)}-{mm.group(2)}-{mm.group(3)} {mm.group(4)}'
    if not fonte: raise Erro('funil do trabalho: a camada por loja nao traz o horario da leitura do Agendor (estado_negocios_paulo)')
    out = {'schema': 'cs-trabalho/1', 'fonte_agendor': fonte, 'total': len(deals), **{k: m(v) for k, v in c.items()}}
    # 23/12/2026 (fatia 3): congelados separados "por nos" (coordenacao/lote ou Agendor) e "pelo SDR na pagina". So aparece quando TODO congelado tem a origem (dado completo); senao a pagina nao mostra a divisao (nunca chuta).
    if c['congelado'] and cp['?'] == 0: out['congelado_nos'] = cp['nos']; out['congelado_sdr'] = cp['sdr']
    # 23/12/2026 (fatia 3): lojas em negociacao com o SDR (lidas da Bia por negociando_entrada.py). SO contagens aqui (publico); a lista com nome da loja fica na camada cifrada. Sem o dado (ou com mais de 26 h) a chave nao existe e a pagina diz "nao lido".
    ng = d.get('negociando')
    its = ng.get('itens') if isinstance(ng, dict) else None
    if isinstance(ng, dict) and ng.get('schema') == 'cs-negociando/1' and ng.get('ativo') is True and isinstance(its, list) and ng.get('total') == len(its) \
       and ng.get('parados') == sum(1 for i in its if i.get('parado')) and ng.get('vencidos') == sum(1 for i in its if i.get('vencido')) and re.match(r'^\d{4}-\d{2}-\d{2}$', str(ng.get('lido_dia') or '')):
        # ativo:false, totais que nao batem com a lista ou sem a data da leitura = NAO lido (a chave nao existe); nunca vira zero. Sem hora: so a data da leitura (muda 1 vez por dia).
        out['negociando'] = {'total': ng['total'], 'parados': ng['parados'], 'vencidos': ng['vencidos'], 'lido_dia': ng['lido_dia']}
    # 23/12/2026 (Robert, opcao A): total de negocios ABERTOS do Paulo no Agendor e contagem por etapa (nome da etapa), igual a tabela D1 da mesma rodada. So aparece quando a camada traz o campo 'aberto'.
    if any('aberto' in x for x in deals):
        ab = [x for x in deals if x.get('aberto')]
        pe = {}
        for x in ab: pe[str(x.get('etapa') or 'Sem etapa')] = pe.get(str(x.get('etapa') or 'Sem etapa'), 0) + 1
        out['abertos'] = len(ab); out['por_etapa'] = dict(sorted(pe.items(), key=lambda kv: (-kv[1], kv[0])))
    return out


def rede_final(dados, html, claro):
    """Antes de gravar: o DATA publico inteiro (tudo menos o bloco cifrado) nao pode ter padrao de CNPJ/telefone/e-mail/URL, e (se a camada em claro foi dada)
    nenhum nome de loja, dealId ou CNPJ dela pode aparecer no HTML fora do blob cifrado. Se aparecer, sai sem gravar."""
    pub = {k: v for k, v in dados.items() if k != 'detalhe_cifrado'}
    txt = json.dumps(pub, ensure_ascii=False)
    for p in PROIBIDO:
        if p.search(txt):
            sys.exit('REDE FINAL: padrao proibido no DATA publico (' + p.pattern + '); nao gravei')
    if claro:
        cl = json.load(open(claro, encoding='utf-8'))['clientes']
        ct = (dados.get('detalhe_cifrado') or {})
        fora = html
        for k in ('ct', 'salt', 'iv'):
            if ct.get(k):
                fora = fora.replace(str(ct[k]), '')
        digitos = re.sub(r'\D', '', fora)
        for c in cl:
            for nome in (c.get('nome'),):
                if nome and len(nome) >= 6 and nome in fora:
                    sys.exit('REDE FINAL: nome de loja no HTML fora do bloco cifrado; nao gravei')
            if c.get('dealId') and re.search(r'(?<!\d)' + re.escape(str(c['dealId'])) + r'(?!\d)', fora):
                sys.exit('REDE FINAL: dealId no HTML fora do bloco cifrado; nao gravei')
            cn = re.sub(r'\D', '', str(c.get('cnpj') or ''))
            if cn and (str(c.get('cnpj')) in fora or re.search(r'(?<!\d)' + cn + r'(?!\d)', fora)):
                sys.exit('REDE FINAL: CNPJ no HTML fora do bloco cifrado; nao gravei')
        # 23/12/2026 (fatia 3): a lista de negociacoes (nome da loja e proximo passo) e so da camada cifrada
        norm = lambda x: re.sub(r'\s+', ' ', str(x or '')).strip().lower()
        fora_n = norm(fora)
        for i in (json.load(open(claro, encoding='utf-8')).get('negociando') or {}).get('itens') or []:
            for campo in ('empresa', 'passo'):
                v = norm(i.get(campo))
                if len(v) >= 6 and v in fora_n:
                    sys.exit('REDE FINAL: ' + campo + ' de negociacao no HTML fora do bloco cifrado; nao gravei')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--rfm', required=True)
    ap.add_argument('--status')
    ap.add_argument('--snapshots')
    ap.add_argument('--detalhe', help='camada por cliente CIFRADA (cs-detalhe-enc/1, de cifrar_detalhe.py): gaveta clicavel, nomes so com a senha')
    ap.add_argument('--conferido', help='conferido.json {"conferido_em": "AAAA-MM-DD HH:MM"}: hora da ultima rodada da rotina sem erro (23/12/2026); a pagina mostra "Conferido em" e conta a idade dela')
    ap.add_argument('--rotas', help='rotas do Washington (cs-rotas/1, de cs_detalhe.py): datas, cidades e contagens')
    ap.add_argument('--claro', help='camada por loja EM CLARO (clientes_detalhe.json): so para a REDE FINAL; recusa gravar se algum nome, dealId ou CNPJ dela aparecer fora do bloco cifrado')
    ap.add_argument('--trabalho', help='funil do trabalho do Paulo (cs-trabalho/1, PUBLICO, versionado). Com --claro o gerador recalcula e REGRAVA este arquivo; sem --claro so le (regeneracao do HTML a partir do repositorio)')
    ap.add_argument('--saida', default=os.path.join(AQUI, '..', '..', 'dash', 'cs', 'index.html'))
    a = ap.parse_args()
    try:
        rfm = json.load(open(a.rfm, encoding='utf-8')); valida_rfm(rfm)
        status = None
        if a.status:
            status = json.load(open(a.status, encoding='utf-8')); valida_status(status, rfm)
        detalhe = None
        if a.detalhe:
            detalhe = json.load(open(a.detalhe, encoding='utf-8')); valida_detalhe_enc(detalhe)
        rotas = None
        if a.rotas:
            rotas = json.load(open(a.rotas, encoding='utf-8')); mascara_contagens(rotas); valida_rotas(rotas)
            json.dump(rotas, open(a.rotas, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)   # regrava o arquivo PUBLICO ja mascarado (gh-pages serve tools/cs/dados/rotas.json)
        snaps = []
        if a.snapshots:
            confere_registro(a.snapshots)
            legado = confere_historico(a.snapshots, rfm)
            for f in sorted(glob.glob(os.path.join(a.snapshots, '????-??*.json'))):
                s = json.load(open(f, encoding='utf-8')); valida_snap(s, f); snaps.append(s)
                confere_retrato(f, s, rfm, legado)
    except Erro as e:
        sys.exit('ERRO DE ESQUEMA/PRIVACIDADE: ' + str(e))
    try:
        trabalho = None
        if a.trabalho and a.claro:
            trabalho = funil_trabalho(a.claro)
            json.dump(trabalho, open(a.trabalho, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        elif a.trabalho:
            trabalho = json.load(open(a.trabalho, encoding='utf-8'))
        if trabalho is not None:
            so_chaves(trabalho, ['schema', 'fonte_agendor', 'total', 'na_fila', 'em_cadencia', 'fim_cadencia', 'congelado', 'passou', 'comprou', 'perdido', 'fora', 'abertos', 'por_etapa', 'congelado_nos', 'congelado_sdr', 'negociando'], 'trabalho', ['schema', 'fonte_agendor', 'total', 'na_fila', 'em_cadencia', 'fim_cadencia', 'passou', 'comprou', 'perdido', 'fora'])   # congelado opcional (trabalho.json antigo no repo)
            if 'abertos' in trabalho or 'por_etapa' in trabalho:   # 23/12/2026: abertos = soma da contagem por etapa; nomes de etapa curtos e sem digitos longos (nada de CNPJ/telefone)
                pe = trabalho.get('por_etapa')
                if not isinstance(pe, dict) or not isinstance(trabalho.get('abertos'), int) or isinstance(trabalho.get('abertos'), bool) or trabalho['abertos'] < 0 or trabalho['abertos'] > trabalho['total']:
                    raise Erro('trabalho.abertos/por_etapa: inteiro entre 0 e o total e dicionario etapa->contagem')
                if sum(pe.values()) != trabalho['abertos'] or any((not isinstance(v, int)) or isinstance(v, bool) or v < 0 for v in pe.values()) or any((not isinstance(k, str)) or len(k) > 60 or re.search(r'\d{6,}|@|https?:', k) for k in pe):
                    raise Erro('trabalho.por_etapa: soma tem de dar abertos, contagens inteiras, nomes curtos sem numero longo')
            if 'congelado_nos' in trabalho or 'congelado_sdr' in trabalho:   # 23/12/2026: a divisao tem de somar o total de congelados
                if not all(isinstance(trabalho.get(k), int) and not isinstance(trabalho.get(k), bool) and trabalho[k] >= 0 for k in ('congelado_nos', 'congelado_sdr')) or trabalho['congelado_nos'] + trabalho['congelado_sdr'] != trabalho.get('congelado'):
                    raise Erro('trabalho.congelado_nos/congelado_sdr: inteiros que somam o total de congelados')
            if 'negociando' in trabalho:   # 23/12/2026: so contagens (nunca nome de loja nem passo na parte publica)
                g = trabalho['negociando']; so_chaves(g, ['total', 'parados', 'vencidos', 'lido_dia'], 'trabalho.negociando', ['total', 'parados', 'vencidos', 'lido_dia'])
                if any((not isinstance(g[k], int)) or isinstance(g[k], bool) or g[k] < 0 for k in ('total', 'parados', 'vencidos')) or g['parados'] > g['total'] or g['vencidos'] > g['total'] or not re.match(r'^\d{4}-\d{2}-\d{2}$', str(g['lido_dia'])):
                    raise Erro('trabalho.negociando: total, parados e vencidos inteiros (parados e vencidos <= total) e lido_dia AAAA-MM-DD (so a data, sem hora)')
            if trabalho['schema'] != 'cs-trabalho/1' or not re.match(r'^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$', trabalho['fonte_agendor']):
                raise Erro('trabalho: schema cs-trabalho/1 e fonte_agendor AAAA-MM-DD HH:MM')
    except Erro as e:
        sys.exit('ERRO DE ESQUEMA/PRIVACIDADE: ' + str(e))
    conferido = None
    if a.conferido:
        cj = json.load(open(a.conferido, encoding='utf-8'))
        if set(cj) != {'conferido_em'} or not re.match(r'^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$', str(cj['conferido_em'])):
            sys.exit('ERRO DE ESQUEMA/PRIVACIDADE: conferido.json: so conferido_em AAAA-MM-DD HH:MM')
        conferido = cj['conferido_em']
    dados = {'rfm': rfm, 'status': status, 'snapshots': snaps, 'detalhe_cifrado': detalhe, 'rotas': rotas, 'trabalho': trabalho}
    if conferido: dados['conferido'] = conferido
    blob = json.dumps(dados, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    tpl = open(os.path.join(AQUI, 'template.html'), encoding='utf-8').read()
    if '/*__DADOS__*/' not in tpl:
        sys.exit('template sem marcador /*__DADOS__*/')
    html = tpl.replace('/*__DADOS__*/null', blob)
    rede_final(dados, html, a.claro)
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
    open(a.saida, 'w', encoding='utf-8').write(html)
    print('gravado', os.path.abspath(a.saida), len(html), 'bytes')


if __name__ == '__main__':
    main()
