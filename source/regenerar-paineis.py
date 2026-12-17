#!/usr/bin/env python3
"""Regenera rep/dash/*/index.html a partir de source/dashboard-rep-template.html.
Reaproveita REP_NAME/REP_DISPLAY/REP_TOKEN que já estão em cada página (não mexe em token nenhum).
Uso: python3 source/regenerar-paineis.py [--template ARQ] [--saida DIR]
Sem --saida sobrescreve rep/dash/*/index.html (nunca faz git add/commit/push)."""
import os, re, sys, glob
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
tpl_path = args[args.index('--template') + 1] if '--template' in args else os.path.join(raiz, 'source', 'dashboard-rep-template.html')
saida = args[args.index('--saida') + 1] if '--saida' in args else None
tpl = open(tpl_path, encoding='utf-8').read()
n = 0
for pg in sorted(glob.glob(os.path.join(raiz, 'rep', 'dash', '*', 'index.html'))):
    cur = open(pg, encoding='utf-8').read()
    if 'const REP_DISPLAY' not in cur:
        print('pulada (formato legado, não vem do template):', pg); continue
    g = lambda r: re.search(r, cur).group(1)
    name = g(r"const REP_NAME\s*=\s*'([^']+)'")
    disp = g(r"const REP_DISPLAY\s*=\s*'([^']*)'")
    tok = g(r"const REP_TOKEN\s*=\s*'([^']+)'")
    html = tpl.replace('__REP_NAME__', name).replace('__REP_TOKEN__', tok).replace('__REP_DISPLAY__', disp)
    assert '__REP_' not in html, pg
    dest = pg if not saida else os.path.join(saida, os.path.basename(os.path.dirname(pg)), 'index.html')
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, 'w', encoding='utf-8').write(html)
    n += 1
print(n, 'páginas geradas')
