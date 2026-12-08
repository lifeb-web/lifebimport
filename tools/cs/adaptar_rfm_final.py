#!/usr/bin/env python3
"""Adaptador DEFINITIVO (substitui adaptar_rfm_resumo.py): gera o esquema AGREGADO 'cs-rfm/2' (ver tools/cs/ESQUEMA.md)
a partir de rfm_final.json (lista do Paulo, 265) + compras_comb.json (historico combinado ERP + Bruno mensal) +
ultima_compra.json (UF) + rfm_final_resumo.json (conferencia).

Carteira = GO/DF com compra na janela de 24 meses (mesma regra de rfm6_final.py: foto24). F = dias de compra (ERP) ou
meses com faturamento (historico mensal do Bruno), 5 = 5 ou mais. R pela grade fixa do Dash Geral.
SAIDA: so numeros agregados. Le CNPJ/nome em memoria; NUNCA grava CNPJ, nome, telefone, dealId, cidade de cliente.
Uso: python3 -I tools/cs/adaptar_rfm_final.py --saida tools/cs/dados/rfm_agregado.json [--snapshot tools/cs/snapshots/2026-11.json]
"""
import argparse, datetime, json, os, re, sys

PASTA = '/Users/robertmarques/mineracao-dados/reativ_faixas_retrato_2026-11/'   # 08/12/2026: a matriz publicada é o RETRATO de nov/2026 (imutável); lê a cópia congelada dos dados de 30/11. Os dados vivos (reativ_faixas/) seguem para 'comprou'.
GRADE = {5: {1: 'naoperder', 2: 'naoperder', 3: 'leais', 4: 'leais', 5: 'campeoes'},
         4: {1: 'risco', 2: 'risco', 3: 'leais', 4: 'leais', 5: 'campeoes'},
         3: {1: 'risco', 2: 'risco', 3: 'atencao', 4: 'potenciais', 5: 'potenciais'},
         2: {1: 'perdidos', 2: 'hibernando', 3: 'dormir', 4: 'potenciais', 5: 'potenciais'},
         1: {1: 'perdidos', 2: 'hibernando', 3: 'dormir', 4: 'promissores', 5: 'novos'}}
NOME_SEG = {'Campeões': 'campeoes', 'Leais': 'leais', 'Potenciais leais': 'potenciais', 'Novos': 'novos',
            'Promissores': 'promissores', 'Precisam de atenção': 'atencao', 'Quase dormindo': 'dormir',
            'Em risco': 'risco', 'Não pode perder': 'naoperder', 'Hibernando': 'hibernando', 'Perdidos': 'perdidos'}
FONTE = {'só ERP (Omie+Winthor)': 'so_erp', 'ERP + histórico mensal do Bruno': 'erp_bruno', 'só histórico mensal do Bruno': 'so_bruno'}


NMIN = 3  # nenhuma celula com R$ pode ter menos de 3 clientes
REP_NOMES = {'WASHINGTON': ('washington', 'Washington'), 'NATANAEL SOUZA': ('natanael', 'Natanael Souza'),
             'IRAMAR OLIVEIRA': ('iramar', 'Iramar Oliveira'), 'JANETH PESSOA': ('janeth', 'Janeth Pessoa'),
             'SAMILA BANDEIRA': ('samilla', 'Sâmilla Bandeira'), 'FLAVIA TEIXEIRA': ('flavia', 'Flávia Teixeira'),
             'EDGARD NETO': ('edgard', 'Edgard Neto'), 'ANDERSON SOUTO SILVA': ('anderson', 'Anderson Souto Silva'),
             'PATRICIA DOURADO': ('patricia', 'Patrícia Dourado'), 'FABIANA GOMES': ('fabiana', 'Fabiana Gomes'),
             'GRANDES CONTAS DF': ('grandes-contas', 'Grandes Contas (DF)')}
REP_OUTROS = ('outros', 'Outros (sem representante de campo)')
PALAVRAS = {'GOIAS': 'Goiás', 'GOIANIA': 'Goiânia', 'ANAPOLIS': 'Anápolis', 'BRASILIA': 'Brasília', 'ABADIANIA': 'Abadiânia',
  'AGUAS': 'Águas', 'ALEXANIA': 'Alexânia', 'ARAGOIANIA': 'Aragoiânia', 'CATALAO': 'Catalão', 'GOIANAPOLIS': 'Goianápolis',
  'GOIANESIA': 'Goianésia', 'GOUVELANDIA': 'Gouvelândia', 'ITABERAI': 'Itaberaí', 'ITAUCU': 'Itauçu', 'JARAGUA': 'Jaraguá',
  'JATAI': 'Jataí', 'LUZIANIA': 'Luziânia', 'MINACU': 'Minaçu', 'MOSSAMEDES': 'Mossâmedes', 'MUTUNOPOLIS': 'Mutunópolis',
  'NEROPOLIS': 'Nerópolis', 'IGUACU': 'Iguaçu', 'PARAUNA': 'Paraúna', 'PIRENOPOLIS': 'Pirenópolis', 'QUIRINOPOLIS': 'Quirinópolis',
  'SANCLERLANDIA': 'Sanclerlândia', 'FE': 'Fé', 'SAO': 'São', 'SIMAO': 'Simão', 'SILVANIA': 'Silvânia', 'SIMOLANDIA': 'Simolândia',
  'TEREZOPOLIS': 'Terezópolis', 'TURVELANDIA': 'Turvelândia', 'URUACU': 'Uruaçu', 'VALPARAISO': 'Valparaíso',
  'BURITINOPOLIS': 'Buritinópolis', 'BRITANIA': 'Britânia', 'CAIAPONIA': 'Caiapônia', 'CROMINIA': 'Cromínia',
  'DOVERLANDIA': 'Doverlândia', 'FIRMINOPOLIS': 'Firminópolis', 'HIDROLANDIA': 'Hidrolândia', 'IPORA': 'Iporá',
  'ITAPIRAPUA': 'Itapirapuã', 'ITARUMA': 'Itarumã', 'CRIXAS': 'Crixás', 'PORTELANDIA': 'Portelândia',
  'SERRANOPOLIS': 'Serranópolis', 'PARANAIGUARA': 'Paranaiguara', 'DE': 'de', 'DO': 'do', 'DA': 'da'}


def rep_de(nome):
    return REP_NOMES.get(semacento(nome).upper(), REP_OUTROS)


def cidade_de(nome, uf):
    t = semacento(nome).upper()
    if not t:
        return ('sem-cidade', 'Sem cidade no cadastro', uf)
    nm = ' '.join(PALAVRAS.get(w, w.capitalize()) for w in t.split())
    return (t.lower().replace(' ', '-'), nm, uf)


def monta_cubo(itens, nmedidas):
    """itens: (rep, cidade, uf, F, R, medidas[nmedidas]). Retorna linhas [rep,cid,uf,F,R,n,*medidas,nv].
    Linha com n>=3 sai com R$ e nv=n. Linha com n<3 sai SO com a contagem (R$=0, nv=0) e o R$ dela vai para uma linha
    'agrupada' (cidade/UF/representante = -1), que so existe com 3+ clientes: nivel 1 (rep,UF,F,R), nivel 2 (rep,F,R),
    nivel 3 (F,R). O que nao alcancar 3 clientes nem no nivel 3 e descartado do R$ (a contagem fica) e contado em 'descartados'."""
    cel = {}
    for rep, cid, uf, F, R, ms in itens:
        a = cel.setdefault((rep, cid, uf, F, R), [0] + [0.0] * nmedidas)
        a[0] += 1
        for i, m in enumerate(ms):
            a[i + 1] += m
    linhas = []; pend = []
    for (rep, cid, uf, F, R), a in cel.items():
        if a[0] >= NMIN:
            linhas.append([rep, cid, uf, F, R, a[0]] + [round(x, 2) for x in a[1:]] + [a[0]])
        else:
            linhas.append([rep, cid, uf, F, R, a[0]] + [0] * nmedidas + [0])
            pend.append((rep, cid, uf, F, R, a))
    descartados = 0

    def subir(pend, chave, fazer):
        grupos = {}
        for p in pend:
            grupos.setdefault(chave(p), []).append(p)
        resto = []
        for k, g in grupos.items():
            n = sum(x[5][0] for x in g)
            if n >= NMIN:
                soma = [sum(x[5][i + 1] for x in g) for i in range(nmedidas)]
                big = max(g, key=lambda x: x[5][0])
                linhas.append(fazer(k, big) + [0] + [round(x, 2) for x in soma] + [n])
            else:
                resto += g
        return resto
    seg = lambda p: GRADE[p[3]][p[4]]
    # nivel 1: (representante, UF, F, R) | 2: (representante, F, R) | 3: (F, R) | 4: grupo (segmento) da grade; o que nao alcancar 3 clientes ai fica SEM R$ proprio (a pagina estima pela media da celula).
    # No nivel 4 o R$ fica na celula do maior membro (a contagem nunca muda: linha agrupada tem n=0).
    p1 = subir(pend, lambda p: (p[0], p[2], p[3], p[4]), lambda k, g: [k[0], -1, k[1], k[2], k[3]])
    p2 = subir(p1, lambda p: (p[0], p[3], p[4]), lambda k, g: [k[0], -1, -1, k[1], k[2]])
    p3 = subir(p2, lambda p: (p[3], p[4]), lambda k, g: [-1, -1, -1, k[0], k[1]])
    # nivel 4: o que sobrou na celula (F,R) e somado ao MAIOR grupo (3+ clientes) da MESMA celula: o total da celula continua exato
    # e nenhum R$ de 1-2 clientes fica isolado (o grupo que recebe o R$ passa a ter nv maior que n).
    sobra = []
    for pp in p3:
        alvos = [l for l in linhas if l[3] == pp[3] and l[4] == pp[4] and l[-1] >= NMIN and l[6] > 0]
        if not alvos:
            sobra.append(pp); continue
        t = max(alvos, key=lambda l: l[-1])
        for i in range(nmedidas):
            t[6 + i] = round(t[6 + i] + pp[5][i + 1], 2)
        t[-1] += pp[5][0]
    p4 = subir(sobra, lambda p: seg(p), lambda k, g: [-1, -1, -1, g[3], g[4]])
    descartados = sum(x[5][0] for x in p4)
    linhas.sort(key=lambda l: (l[0], l[1], l[2], l[3], l[4]))
    return linhas, descartados


def arred_g(v, n):
    g = 500 if n < 10 else 100
    return float(round(v / g) * g)


def faixa_r(d):
    return 5 if d <= 60 else 4 if d <= 90 else 3 if d <= 120 else 2 if d <= 150 else 1


def semacento(t):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD', t or '') if unicodedata.category(c) != 'Mn').lower().strip()


def vazia():
    return {f'{f}|{r}': {'n': 0, 'central': 0} for f in range(1, 6) for r in range(1, 6)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--saida', required=True)
    ap.add_argument('--snapshot')
    ap.add_argument('--pasta', default=PASTA)
    a = ap.parse_args()
    P = a.pasta
    fin = json.load(open(P + 'rfm_final.json', encoding='utf-8'))
    resumo = json.load(open(P + 'rfm_final_resumo.json', encoding='utf-8'))
    cad = json.load(open(P + 'ultima_compra.json'))['cad']
    CB = json.load(open(P + 'compras_comb.json')); comb = CB['comb']; srcs = CB['src']
    asof = datetime.date.fromisoformat(fin['referencia'])
    lo = (asof - datetime.timedelta(days=730)).isoformat(); c12 = (asof - datetime.timedelta(days=365)).isoformat()
    ref = asof.isoformat()

    # carteira GO/DF (24 meses)
    matriz = {f'{f}|{r}': {'n': 0, 'valor_12m': 0.0} for f in range(1, 6) for r in range(1, 6)}
    itens_c = []
    por_cnpj = {}; fonte_cart = {'so_erp': 0, 'erp_bruno': 0, 'so_bruno': 0}
    for c, v in comb.items():
        if c not in cad or cad[c]['uf'] not in ('GO', 'DF'):
            continue
        L = [x for x in v if lo < x[0] <= ref]
        if not L:
            continue
        F = min(5, len(L)); R = faixa_r((asof - datetime.date.fromisoformat(L[-1][0])).days)
        v12 = sum(x[1] for x in L if x[0] > c12)
        m = matriz[f'{F}|{R}']; m['n'] += 1; m['valor_12m'] += v12
        por_cnpj[c] = (F, R, v12)
        itens_c.append((rep_de(cad[c]['rca']), cidade_de(cad[c]['cidade'], cad[c]['uf']), cad[c]['uf'], F, R, [v12]))
        s = srcs.get(c, 'mine'); fonte_cart[{'mine': 'so_erp', 'mine+bruno': 'erp_bruno', 'bruno': 'so_bruno'}[s]] += 1
    for m in matriz.values():
        m['valor_12m'] = round(m['valor_12m'], 2)
    # conferencia com o resumo oficial (distribuicao por segmento em 30/11)
    dist = {}
    for k, m in matriz.items():
        f, r = map(int, k.split('|')); dist[GRADE[f][r]] = dist.get(GRADE[f][r], 0) + m['n']
    for nome, (_antes, depois) in resumo['dist'].items():
        if dist.get(NOME_SEG[nome], 0) != depois:
            sys.exit(f'ERRO: carteira difere do resumo oficial em {nome}: {dist.get(NOME_SEG[nome], 0)} x {depois}')
    total = sum(m['n'] for m in matriz.values())

    # lista do Paulo (agregada)
    lista_m = vazia(); segs = {}; wash = vazia(); anap = vazia(); fonte_lista = {'so_erp': 0, 'erp_bruno': 0, 'so_bruno': 0}
    itens_l = []
    for c in fin['clientes']:
        itens_l.append((rep_de(c['representante']), cidade_de(c['cidade'], c['uf']), c['uf'], c['F'], c['R'], [c['recuperavel_90d'], c['recuperavel_baixa'], c['recuperavel_alta']]))
        k = f"{c['F']}|{c['R']}"
        if c['cnpj'] in por_cnpj and por_cnpj[c['cnpj']][:2] != (c['F'], c['R']):
            sys.exit('ERRO: F/R de um cliente da lista difere da recontagem (rodar rfm6_final.py de novo?)')
        lista_m[k]['n'] += 1; lista_m[k]['central'] += c['recuperavel_90d']
        seg = c['segmento_chave']
        S = segs.setdefault(seg, {'onda': c['onda'], 'n': 0, 'valor_12m': 0.0, 'central': 0, 'baixo': 0, 'alto': 0})
        S['n'] += 1; S['central'] += c['recuperavel_90d']; S['baixo'] += c['recuperavel_baixa']; S['alto'] += c['recuperavel_alta']
        S['valor_12m'] += por_cnpj.get(c['cnpj'], (0, 0, 0.0))[2]
        fonte_lista[FONTE[c['fonte_historico']]] += 1
        if semacento(c['representante']) == 'washington' and c['F'] >= 4:
            wash[k]['n'] += 1; wash[k]['central'] += c['recuperavel_90d']
        if semacento(c['cidade']) == 'anapolis':
            anap[k]['n'] += 1; anap[k]['central'] += c['recuperavel_90d']
    segs_onda = [{'onda': S['onda'], 'seg': seg, 'n': S['n'], 'valor_12m': round(S['valor_12m'], 2),
                  'recuperavel_90d': {'central': S['central'], 'baixo': S['baixo'], 'alto': S['alto']}}
                 for seg, S in sorted(segs.items(), key=lambda kv: (kv[1]['onda'], -kv[1]['central'] / kv[1]['n']))]
    for s in segs_onda:  # conferencia com o resumo oficial (n)
        oficial = [v for k, v in resumo['tot'].items() if NOME_SEG[k] == s['seg']][0]
        if oficial[0] != s['n']:
            sys.exit('ERRO: n da lista difere do resumo oficial em ' + s['seg'])
    for s_ in segs_onda:
        s_['valor_12m'] = arred_g(s_['valor_12m'], s_['n'])
        for q_ in ('central', 'baixo', 'alto'):
            s_['recuperavel_90d'][q_] = arred_g(s_['recuperavel_90d'][q_], s_['n'])
    taxas = {NOME_SEG[k]: {'voltaram': v['voltaram'], 'n': v['n'], 'taxa_bruta': v['taxa_bruta'], 'taxa_usada': v['taxa_usada']}
             for k, v in fin['taxas'].items()}

    def soma_m(m):
        return {k: {'n': v['n']} for k, v in m.items()}
    lotes = [
        {'id': 'washington_f5f4', 'nome': 'Washington: linhas F5 e F4', 'matriz': soma_m(wash),
         'regra': 'Clientes da lista do Paulo na carteira do Washington com 4 ou mais compras (linhas F5+ e F4).'},
        {'id': 'anapolis', 'nome': 'Anápolis', 'matriz': soma_m(anap),
         'regra': 'Clientes da lista do Paulo com cidade Anápolis, de qualquer linha.'}]
    uniao = sum(1 for c in fin['clientes'] if (semacento(c['representante']) == 'washington' and c['F'] >= 4) or semacento(c['cidade']) == 'anapolis')

    # CUBO agregado (representante x cidade x UF x F x R); privacidade: ver monta_cubo
    reps = {}; cids = {}
    for it in itens_c + itens_l:
        reps[it[0][0]] = it[0][1]; cids[it[1][0]] = (it[1][1], it[1][2])
    rk = sorted(reps, key=lambda k: (k == 'outros', reps[k])); ck = sorted(cids, key=lambda k: (k == 'sem-cidade', cids[k][0]))
    ri = {k: i for i, k in enumerate(rk)}; ci = {k: i for i, k in enumerate(ck)}; ufs = ['GO', 'DF']
    def idx(itens):
        return [(ri[r[0]], ci[c[0]], ufs.index(u), F, R, ms) for r, c, u, F, R, ms in itens]
    lin_c, desc_c = monta_cubo(idx(itens_c), 1)
    # lista: SO contagens (nenhum R$ por celula; o R$ recuperavel e calculado na pagina = clientes x media do grupo)
    cel_l = {}
    for r_, c_, u_, F_, R_, _ms in idx(itens_l):
        cel_l[(r_, c_, u_, F_, R_)] = cel_l.get((r_, c_, u_, F_, R_), 0) + 1
    lin_l = sorted([list(k) + [n] for k, n in cel_l.items()]); desc_l = 0
    # ANTI-DIFERENCA: todo R$ publico da matriz vem SO do cubo publicado (sem o R$ dos clientes que nao alcancaram 3 no grupo),
    # senao (matriz - soma do cubo) isolaria o R$ de 1-2 clientes. A diferenca publicada tem de ser ZERO.
    # ARREDONDAMENTO: R$ publicado em multiplos de 500 (grupo com menos de 10 clientes) ou 100 (demais); impede isolar 1-2 clientes
    # por diferenca entre versoes. A matriz e a SOMA dos grupos ja arredondados.
    def arred(v, n):
        g = 500 if n < 10 else 100
        return float(round(v / g) * g)
    # ARREDONDAMENTO EXATO: a matriz = round(total real da celula) pelo passo da celula (500 se nenhum grupo da celula tem 10+
    # clientes, senao 100); os grupos sao arredondados por difusao de erro e a SOMA dos grupos fica IGUAL a matriz (sem tolerancia).
    real_cel = {}; grupos_cel = {}
    for l_ in lin_c:
        k_ = f'{l_[3]}|{l_[4]}'
        real_cel[k_] = real_cel.get(k_, 0.0) + l_[6]
        if l_[6] > 0:
            grupos_cel.setdefault(k_, []).append(l_)
    for k_, m_ in matriz.items():
        gs = grupos_cel.get(k_, [])
        passo = 100 if any(g_[7] >= 10 for g_ in gs) else 500
        alvo = float(round(real_cel.get(k_, 0.0) / passo) * passo)
        carry = 0.0
        for g_ in sorted(gs, key=lambda g_: -g_[6]):
            st = 500 if g_[7] < 10 else 100
            want = g_[6] + carry
            r_ = max(0.0, float(round(want / st) * st))
            carry = want - r_
            g_[6] = r_
        if gs:
            delta = alvo - sum(g_[6] for g_ in gs)
            ab = max(gs, key=lambda g_: (g_[7] >= 10, g_[6])) if passo == 100 else max(gs, key=lambda g_: g_[6])
            ab[6] = float(ab[6] + delta)
            assert ab[6] >= 0 and abs(ab[6] / (500 if ab[7] < 10 else 100) - round(ab[6] / (500 if ab[7] < 10 else 100))) < 1e-9, ('absorvedor fora do passo', k_, ab, delta)
        m_['valor_12m'] = alvo
    cubo = {'reps': [{'k': k, 'nome': reps[k]} for k in rk], 'cidades': [{'k': k, 'nome': cids[k][0], 'uf': cids[k][1]} for k in ck],
            'ufs': ufs, 'min_clientes_rs': NMIN,
            'carteira': lin_c, 'lista': lin_l, 'descartados': {'carteira': desc_c, 'lista': desc_l},
            'cobertura': {'clientes': len(itens_c),
                          'com_cidade': sum(1 for i in itens_c if i[1][0] != 'sem-cidade'),
                          'com_representante_de_campo': sum(1 for i in itens_c if i[0][0] != 'outros'),
                          'com_uf': len(itens_c)}}

    saida = {
        'schema': 'cs-rfm/2', 'dados_ate': ref, 'historico_desde': (asof - datetime.timedelta(days=729)).isoformat(),
        'erp_desde': '2025-08-21', 'janela_valor_dias': 365, 'janela_meses': 24, 'f_mensal_menor_pct': 6,
        'escopo': 'Carteira GO/DF com compra nos últimos 24 meses, cliente = CNPJ, pelos dois ERPs (Omie e Winthor) mais o histórico mensal do Bruno',
        'fonte': 'ERPs até ' + ref + ' e histórico mensal 2024 a ago/2025 (planilha do Bruno)',
        'matriz': matriz, 'lista_matriz': soma_m(lista_m), 'ondas_segmentos': segs_onda, 'taxas': taxas,
        'calibracao': fin['calibracao'], 'fonte_carteira': fonte_cart, 'fonte_lista': fonte_lista,
        'lotes': lotes, 'lotes_uniao_n': uniao, 'cubo': cubo,
    }
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
    json.dump(saida, open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('gravado', a.saida, '| carteira', total, '| lista', sum(s['n'] for s in segs_onda), '| lotes', [sum(v['n'] for v in l['matriz'].values()) for l in lotes], 'uniao', uniao, '| cubo', len(lin_c), len(lin_l), 'descartados', desc_c, desc_l, cubo['cobertura'])
    if a.snapshot:
        import hashlib
        reg_p = os.path.join(os.path.dirname(os.path.abspath(a.snapshot)), 'PUBLICADOS.json')
        reg = json.load(open(reg_p, encoding='utf-8')) if os.path.exists(reg_p) else {}
        nome_s = os.path.basename(a.snapshot)
        if os.path.exists(a.snapshot) or nome_s in reg:
            sys.exit(f'ERRO: o retrato {nome_s} ja foi publicado e e IMUTAVEL. Correcao entra como NOVO retrato (ex.: AAAA-MM-r2.json com "revisao": 2), nunca reescrevendo o anterior.')
        os.makedirs(os.path.dirname(os.path.abspath(a.snapshot)), exist_ok=True)
        snap = {'schema': 'cs-snap/1', 'mes': ref[:7], 'dados_ate': ref, 'matriz': matriz, 'fluxo': None}
        m_ = re.search(r'-r(\d+)\.json$', nome_s)
        if m_:
            snap['revisao'] = int(m_.group(1))
        json.dump(snap, open(a.snapshot, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        reg[nome_s] = hashlib.sha256(open(a.snapshot, 'rb').read()).hexdigest()
        json.dump(reg, open(reg_p, 'w', encoding='utf-8'), indent=1)
        print('gravado', a.snapshot, '(imutavel a partir de agora)')


if __name__ == '__main__':
    main()
