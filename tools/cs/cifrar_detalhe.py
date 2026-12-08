#!/usr/bin/env python3 -I
"""Cifra a camada POR CLIENTE da página Sucesso do Cliente (modo B: nomes só com chave; os números continuam públicos).
Entrada: clientes_detalhe.json (esquema cs-detalhe/3, gerado por ~/.lifeb/paulo/py/cs_detalhe.py; sem telefone, e-mail ou URL; o CNPJ só é aceito no campo 'cnpj', porque a camada só sai CIFRADA).
Saída: tools/cs/dados/detalhe.enc = JSON {"schema":"cs-detalhe-enc/1","kdf":"PBKDF2-SHA256","iter":600000,"salt":b64,"iv":b64,"ct":b64,"n":<clientes>,"atualizado_em":...}
Cifra: AES-256-GCM (WebCrypto no navegador decifra: crypto.subtle.deriveKey(PBKDF2) + decrypt(AES-GCM)). Chave = senha do Keychain `cs-detalhe-chave`
(ou --senha <texto>, só para teste). Sem dependência externa: usa `cryptography` se existir; senão falha com instrução (nunca cifra fraco).
Uso: python3 -I tools/cs/cifrar_detalhe.py --entrada ~/.lifeb/cs/dados/clientes_detalhe.json --saida tools/cs/dados/detalhe.enc [--senha X]
Teste de ida e volta: node tools/cs/tests/t_detalhe_enc.mjs (decifra com a mesma senha e compara o JSON).
Sal estável (08/12): rodar duas vezes com a mesma --saida mantém o 'salt' (conferir com python3 -c "import json;print(json.load(open('tools/cs/dados/detalhe.enc'))['salt'])" antes e depois)."""
import argparse, base64, hashlib, json, os, re, subprocess, sys, datetime

def senha_keychain():
    r = subprocess.run(["security", "find-generic-password", "-s", "cs-detalhe-chave", "-w"], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else ""

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--entrada", required=True); ap.add_argument("--saida", required=True); ap.add_argument("--senha"); a = ap.parse_args()
    senha = a.senha or senha_keychain()
    if not senha or len(senha) < 12: sys.exit("sem senha (Keychain cs-detalhe-chave vazio ou curta demais, mínimo 12)")
    dados = json.load(open(a.entrada, encoding="utf-8"))
    if dados.get("schema") not in ("cs-detalhe/1", "cs-detalhe/2", "cs-detalhe/3"): sys.exit("entrada não é cs-detalhe/1, /2 nem /3")
    texto = json.dumps(dados, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    for pat in (r"\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}", r"\(?\d{2}\)?\s?9?\d{4}-?\d{4}", r"https?://", r"@"):
        if re.search(pat, re.sub(r'"cnpj":"[\d./-]*"', '"cnpj":""', re.sub(r'"dealId":"\d+"', "", texto.decode("utf-8")))): sys.exit("RECUSADO: a entrada tem padrão proibido (CNPJ/telefone/URL/e-mail): " + pat)
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except ImportError:
        sys.exit("falta o pacote python 'cryptography' (pip3 install cryptography); não cifro com nada mais fraco")
    # Revisão de segurança 04/12: o blob fica num HTML público, então quem baixar pode tentar senhas offline. Defesas: senha ALEATÓRIA de 20+ caracteres
    # (gerada por `secrets`; nunca uma senha humana curta), IV novo a cada publicação, 600 mil iterações (~0,5 s para decifrar no celular).
    # 08/12/2026 (Robert #5086 "esse login nunca dura"): o SAL passa a ser ESTÁVEL entre publicações. A página guarda no IndexedDB a CryptoKey derivada
    # de senha+sal (login de 30 dias); com sal novo a cada rodada (2x por dia) a chave guardada parava de abrir o blob e o Paulo/Robert tinham de entrar
    # de novo a cada publicação. Reaproveitar o sal do detalhe.enc anterior mantém a chave guardada válida; a senha continua aleatória de 20+ caracteres,
    # o IV continua novo (nunca repete com a mesma chave) e o custo do ataque offline não depende de trocar o sal a cada publicação.
    salt = None
    try:
        ant = json.load(open(a.saida, encoding="utf-8"))
        if ant.get("schema") == "cs-detalhe-enc/1" and ant.get("kdf") == "PBKDF2-SHA256" and ant.get("salt"):
            cand = base64.b64decode(ant["salt"])
            if len(cand) == 16: salt = cand
    except Exception:
        salt = None
    novo_sal = salt is None
    if novo_sal: salt = os.urandom(16)
    iv = os.urandom(12); iters = 600000
    chave = hashlib.pbkdf2_hmac("sha256", senha.encode("utf-8"), salt, iters, dklen=32)
    ct = AESGCM(chave).encrypt(iv, texto, None)
    b64 = lambda b: base64.b64encode(b).decode("ascii")
    out = {"schema": "cs-detalhe-enc/1", "kdf": "PBKDF2-SHA256", "iter": iters, "salt": b64(salt), "iv": b64(iv), "ct": b64(ct), "n": len(dados.get("clientes") or []), "atualizado_em": dados.get("atualizado_em") or datetime.datetime.now().strftime("%Y-%m-%d %H:%M")}
    os.makedirs(os.path.dirname(a.saida), exist_ok=True); json.dump(out, open(a.saida, "w", encoding="utf-8"))
    print(f"detalhe.enc: {out['n']} clientes, {len(ct)} bytes cifrados, {iters} iterações, sal {'NOVO (não havia detalhe.enc anterior)' if novo_sal else 'reaproveitado (login guardado continua valendo)'} -> {a.saida}")

if __name__ == "__main__": main()
