#!/usr/bin/env python3
"""Contraste (WCAG) do texto sobre a cor mais forte das celulas (58% da cor do grupo sobre o fundo do cartao), claro e escuro."""
import re, sys
SEG = ['#2f9e6b','#5fae8c','#4f93d4','#a3a85c','#b9bf78','#dcb25a','#cfa08f','#df6d72','#d4485a','#a4aaa8','#7f8c89']
def rgb(h): return [int(h[i:i+2],16) for i in (1,3,5)]
def lum(c):
    f=lambda v:(v/255/12.92) if v/255<=.03928 else ((v/255+.055)/1.055)**2.4
    r,g,b=map(f,c); return .2126*r+.7152*g+.0722*b
def cr(a,b):
    la,lb=sorted((lum(a),lum(b)),reverse=True); return (la+.05)/(lb+.05)
ruim=0
for nome,card,txt in (('claro','#ffffff','#1a1626'),('escuro','#1c1829','#ece9f5')):
    for c in SEG:
        for al in ((.18,.58) if nome=='claro' else (.18,.40)):
            m=[round(x*al+y*(1-al)) for x,y in zip(rgb(c),rgb(card))]
            r=cr(m,rgb(txt))
            if r<4.5: ruim+=1; print('baixo',nome,c,al,round(r,2))
print('contraste ok' if not ruim else f'{ruim} combinacoes abaixo de 4.5'); sys.exit(1 if ruim else 0)
