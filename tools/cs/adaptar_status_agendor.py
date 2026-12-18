#!/usr/bin/env python3
"""Converte o status_agendor.json de comprou_para_cadencia.py (branch cs-protecao-30nov, versao 1) no esquema
'cs-status/1' da pagina (ver ESQUEMA.md). So AGREGADO: descarta 'negocios' (dealId) e qualquer campo nominal.

Entradas:  --status status_agendor.json   (por_segmento: nome do segmento -> contagens por status)
           --planos  <saida>.jsonl        (plano do script: dealId, status, classificacao, valor) para o R$ de reativou/voltou_sozinho
           --rfm     tools/cs/dados/rfm_agregado.json
Regras:  fora_do_paulo_ainda (na lista, ainda nao movido) conta como 'na_fila'; 'desconhecido' (negocio nao lido) RECUSA a conversao
         (nao esconde dado ruim); a soma das etapas de cada segmento tem de bater com o n da lista (o gerador confere de novo).
Sem negocio nenhum do Paulo (totais todos zero) NAO gera arquivo: a pagina mostra 'O funil comeca quando o Paulo iniciar o primeiro lote'.
Uso: python3 -I tools/cs/adaptar_status_agendor.py --status status_agendor.json --planos plano_cs.jsonl --rfm tools/cs/dados/rfm_agregado.json --saida tools/cs/dados/status_agendor.json
"""
import argparse, json, os, sys

NOME_SEG = {'Campeões': 'campeoes', 'Leais': 'leais', 'Potenciais leais': 'potenciais', 'Novos': 'novos',
            'Promissores': 'promissores', 'Precisam de atenção': 'atencao', 'Quase dormindo': 'dormir',
            'Em risco': 'risco', 'Não pode perder': 'naoperder', 'Hibernando': 'hibernando', 'Perdidos': 'perdidos'}
CHAVES = set(NOME_SEG.values())


def chave_seg(x):
    return NOME_SEG.get(x, x if x in CHAVES else None)


def converter(status, planos, rfm, hoje):
    if status.get('versao') != 1:
        raise SystemExit('ERRO: status_agendor.json com versao desconhecida')
    tot = status.get('totais', {})
    if not any(v for k, v in tot.items() if k not in ('fora_do_paulo_ainda',)):
        return None  # nenhum negocio do Paulo ainda
    n_lista = {s['seg']: s['n'] for s in rfm['ondas_segmentos']}
    seg_do_deal = {n['dealId']: chave_seg(n['segmento']) for n in status.get('negocios', [])}
    valor = {}
    for p in planos:
        if p.get('status') in ('informar', 'ja_feito') and p.get('classificacao') in ('reativou', 'voltou_sozinho'):
            seg = seg_do_deal.get(p.get('dealId'))
            if seg:
                valor[(seg, p['classificacao'])] = valor.get((seg, p['classificacao']), 0) + float(p.get('valor') or 0)
    out = {}
    for nome, c in status['por_segmento'].items():
        seg = chave_seg(nome)
        if seg is None:
            raise SystemExit(f'ERRO: segmento desconhecido no status: {nome!r}')
        if c.get('desconhecido'):
            raise SystemExit(f'ERRO: {c["desconhecido"]} negocio(s) "desconhecido" em {nome}: ler de novo o Agendor antes de publicar')
        # 'qualificado' (04/12/2026): Ganho no Agendor = o Paulo qualificou e PASSOU ao representante; NAO e venda (regra do Robert: ganho no GS = qualificacao).
        # 'reativou' continua reservado ao pedido novo medido no ERP depois do contato.
        out[seg] = {'na_fila': c.get('na_fila', 0) + c.get('fora_do_paulo_ainda', 0), 'em_cadencia': c.get('em_cadencia', 0), 'fim_cadencia': c.get('fim_cadencia', 0), 'congelado': c.get('congelado', 0),   # 17/12 (diretor #7135): congelado (Agendor ou botao da Hoje) nunca e em andamento; status velho sem a chave = 0
                    # 09/12 (Robert #5254): Fim da cadência separado
                    'respondeu': c.get('respondeu', 0), 'qualificado': c.get('qualificado', 0), 'perdido': c.get('perdido', 0),
                    'reativou': {'n': c.get('reativou', 0), 'valor': round(valor.get((seg, 'reativou'), 0), 2)},
                    'voltou_sozinho': {'n': c.get('voltou_sozinho', 0), 'valor': round(valor.get((seg, 'voltou_sozinho'), 0), 2)}}
        soma = sum(out[seg][k] for k in ('na_fila', 'em_cadencia', 'fim_cadencia', 'congelado', 'respondeu', 'qualificado', 'perdido')) + out[seg]['reativou']['n'] + out[seg]['voltou_sozinho']['n']
        if seg in n_lista and soma != n_lista[seg]:
            raise SystemExit(f'ERRO: {nome}: etapas somam {soma} mas a lista tem {n_lista[seg]} (negocios sem deal? conferir linhas_da_lista_sem_negocio)')
    return {'schema': 'cs-status/1', 'atualizado_em': str(status.get('gerado_em', hoje))[:10], 'segmentos': out}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--status', required=True); ap.add_argument('--planos', required=True); ap.add_argument('--rfm', required=True)
    ap.add_argument('--saida', required=True); ap.add_argument('--desde')
    a = ap.parse_args()
    status = json.load(open(a.status, encoding='utf-8')); rfm = json.load(open(a.rfm, encoding='utf-8'))
    planos = [json.loads(l) for l in open(a.planos, encoding='utf-8') if l.strip()]
    r = converter(status, planos, rfm, rfm['dados_ate'])
    if r is None:
        print('nenhum negocio do Paulo no Agendor: nada gravado (a pagina mostra o estado "funil ainda nao comecou")'); return
    if a.desde:
        r['desde'] = a.desde
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
    json.dump(r, open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('gravado', a.saida)


if __name__ == '__main__':
    main()
