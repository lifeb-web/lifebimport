#!/usr/bin/env python3 -I
"""Concorrentes Life B no domínio, com senha (Robert #5701, 11/12/2026: "coloca isso no nosso domínio com senha").

O repositório do site é PÚBLICO, então a página vai inteira CIFRADA: quem abre /concorrentes/ só vê o pedido de senha;
o conteúdo (HTML das 4 abas + as planilhas CSV) está em concorrentes/pagina.enc, cifrado com AES-256-GCM, chave
PBKDF2-SHA256 (600 mil iterações) da senha do Keychain `concorrentes-chave` (aleatória, 16 letras/números + hífens).
Mesmo esquema da gaveta da página Sucesso do Cliente (tools/cs/cifrar_detalhe.py). Sal e IV novos a cada publicação.

Uso (a partir da raiz do site):
  python3 -I tools/concorrentes/cifrar_pagina.py --pasta "<Dropbox>/Inteligencia de Concorrentes/publicado_4abas_pronto" --saida concorrentes/pagina.enc [--senha X]
Entra: index.html (página juntada pelo juntar.py) + *.csv da mesma pasta (as planilhas viram download local depois de decifrar).
Teste: node tools/concorrentes/tests/t_concorrentes.mjs <url> <senha>
"""
import argparse, base64, glob, hashlib, json, os, re, subprocess, sys, datetime

def senha_keychain():
    r = subprocess.run(["security", "find-generic-password", "-s", "concorrentes-chave", "-w"], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else ""

def cpf_valido(d):
    if len(set(d)) == 1: return False
    for n in (9, 10):
        s = sum(int(d[i]) * (n + 1 - i) for i in range(n)); r = (s * 10) % 11 % 10
        if r != int(d[n]): return False
    return True

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--pasta", required=True); ap.add_argument("--saida", required=True); ap.add_argument("--senha"); a = ap.parse_args()
    senha = a.senha or senha_keychain()
    if not senha or len(senha) < 16: sys.exit("sem senha (Keychain concorrentes-chave vazio ou curta demais, mínimo 16)")
    html = open(os.path.join(a.pasta, "index.html"), encoding="utf-8").read()
    if "Concorrentes Life B" not in html: sys.exit("index.html não parece a página juntada (sem o título 'Concorrentes Life B')")
    csvs = {}
    for f in sorted(glob.glob(os.path.join(a.pasta, "*.csv"))):
        nome = os.path.basename(f); txt = open(f, encoding="utf-8").read()
        cab = txt.split("\n", 1)[0].lower()
        # trava: nada de celular, preço B2B da Belliz por produto, CPF
        if "celular" in cab: sys.exit(f"RECUSADO: {nome} tem coluna de celular")
        if nome.startswith(("catalogo_belliz", "curva_abc_belliz")) and re.search(r"preco_(unitario|lista|caixa)", cab): sys.exit(f"RECUSADO: {nome} tem preço B2B por produto")
        csvs[nome] = txt
    tudo = html + "".join(csvs.values())
    cpfs = [m for m in re.findall(r"(?<![\d./-])(\d{3}\.?\d{3}\.?\d{3}-?\d{2})(?![\d./-])", tudo) if cpf_valido(re.sub(r"\D", "", m))]
    if cpfs: sys.exit(f"RECUSADO: {len(cpfs)} CPF(s) válidos no conteúdo")
    # o HTML decifrado ganha as planilhas e um tratador de clique que baixa o CSV da memória (o site não tem os CSVs abertos)
    extra = ("<script>window.__CSV=" + json.dumps(csvs, ensure_ascii=False).replace("</", "<\\/") + ";"
             "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href$=\".csv\"]');if(!a)return;"
             "var n=a.getAttribute('href').split('/').pop();if(!window.__CSV[n])return;e.preventDefault();"
             "var b=new Blob(['\\ufeff'+window.__CSV[n]],{type:'text/csv;charset=utf-8'}),u=URL.createObjectURL(b),l=document.createElement('a');"
             "l.href=u;l.download=n;document.body.appendChild(l);l.click();setTimeout(function(){URL.revokeObjectURL(u);l.remove()},1000)});</script>")
    corpo = html + extra
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    salt = os.urandom(16); iv = os.urandom(12); iters = 600000
    chave = hashlib.pbkdf2_hmac("sha256", senha.encode("utf-8"), salt, iters, dklen=32)
    ct = AESGCM(chave).encrypt(iv, corpo.encode("utf-8"), None)
    b64 = lambda b: base64.b64encode(b).decode("ascii")
    out = {"schema": "concorrentes-enc/1", "kdf": "PBKDF2-SHA256", "iter": iters, "salt": b64(salt), "iv": b64(iv), "ct": b64(ct),
           "atualizado_em": datetime.datetime.now().strftime("%d/%m/%Y %H:%M"), "planilhas": len(csvs)}
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True); json.dump(out, open(a.saida, "w", encoding="utf-8"))
    print(f"pagina.enc: {len(corpo)} bytes de conteúdo, {len(csvs)} planilhas, {len(ct)} bytes cifrados -> {a.saida}")

if __name__ == "__main__": main()
