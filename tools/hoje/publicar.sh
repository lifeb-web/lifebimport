#!/bin/bash
# Publica a página Hoje SÓ se a bateria passar (regra do Robert 12/11: mesa de trabalho confiável). Uso: tools/hoje/publicar.sh "mensagem"
set -e
MSG="$1"; [ -z "$MSG" ] && { echo "❌ passe a mensagem do commit"; exit 1; }
[ -n "$BIA" ] && [ -f "$BIA/tests/sdr_hoje.pagina.mjs" ] || { echo "❌ defina BIA = pasta de um checkout ATUAL do gs-agendor-worker (worktree em origin/main, com tests/sdr_hoje.pagina.mjs). Não há mais padrão: o checkout do Desktop foi abandonado e testaria com código velho. Ex.: BIA=\$HOME/lifeb-git/gs-agendor-worker tools/hoje/publicar.sh \"mensagem\""; exit 1; }
# 09/12/2026 (Robert #5227/#5228: "vou ficar pedindo pra ele dar F5?"): a página só se atualiza sozinha nos SDRs quando PAGINA_VERSAO muda, e ela estava parada em 2026-12-01.2
# desde 01/12 (nenhuma publicação subia o número). Agora TODA publicação carimba a versão: AAAA-MM-DD.N (N sobe dentro do mesmo dia). A página aberta percebe em até 5 min:
# recarrega sozinha se o SDR está parado há 2 min sem nada aberto, senão mostra "Nova versão disponível: Atualizar".
PAGV="$(cd "$(dirname "$0")/../.." && pwd)/hoje/felipe/index.html"
python3 -I - "$PAGV" <<'PY'
import re, sys, datetime
p = sys.argv[1]; s = open(p, encoding="utf-8").read()
m = re.search(r"var PAGINA_VERSAO = '(\d{4}-\d{2}-\d{2})\.(\d+)'", s)
if not m: sys.exit("❌ não achei PAGINA_VERSAO na página")
hoje = (datetime.datetime.utcnow() - datetime.timedelta(hours=3)).strftime("%Y-%m-%d")
nova = f"{hoje}.{int(m.group(2)) + 1}" if m.group(1) == hoje else f"{hoje}.1"
s = s[:m.start()] + f"var PAGINA_VERSAO = '{nova}'" + s[m.end():]
open(p, "w", encoding="utf-8").write(s); print("🔖 versão da página:", m.group(1) + "." + m.group(2), "->", nova)
PY
PAG="$(cd "$(dirname "$0")/../.." && pwd)/hoje/felipe/index.html"
echo "🧪 1/2 testes da página no jsdom (146+)"; (cd "$BIA" && JSDOM_DIR="${JSDOM_DIR:-/private/tmp/jsd}" TZ=UTC PAGINA="$PAG" node tests/sdr_hoje.pagina.mjs | tail -2)
(cd "$BIA" && JSDOM_DIR="${JSDOM_DIR:-/private/tmp/jsd}" TZ=UTC PAGINA="$PAG" node tests/sdr_hoje.pagina.mjs | grep -q "0 falhou") || { echo "❌ ABORTADO: testes da página falharam"; exit 1; }
echo "🧪 1b/2 testes novos da linha Em espera e da busca por todos os telefones"; for T in hoje_pagina_espera_28dez hoje_busca_tels_28dez; do (cd "$BIA" && JSDOM_DIR="${JSDOM_DIR:-/private/tmp/jsd}" TZ=UTC PAGINA="$PAG" node tests/$T.pagina.mjs | tail -2 | tee /tmp/publicar_$T.txt | tail -1); grep -q " 0 falhou" /tmp/publicar_$T.txt || { echo "❌ ABORTADO: $T falhou ou não rodou (precisa existir em $BIA/tests; está na branch test/hoje-pagina-em-espera)"; exit 1; }; done
echo "🖼️ 2/2 teste VISUAL (5 telas, 340 leads): celular e computador"; (cd "$BIA" && PW_DIR="$HOME/.npm/_npx/e41f203b7505f1fb" TZ=UTC PAGINA="$PAG" node tests/hoje_visual.mjs | tail -3)
(cd "$BIA" && PW_DIR="$HOME/.npm/_npx/e41f203b7505f1fb" TZ=UTC PAGINA="$PAG" node tests/hoje_visual.mjs | grep -q " 0 falhou") || { echo "❌ ABORTADO: o teste visual achou problema (prints em /tmp/hoje_prints)"; exit 1; }
cd "$(dirname "$0")/../.."; git add hoje/felipe/index.html hoje/index.html; if [ -f tools/hoje/slugs.txt ]; then while read -r SL; do case "$SL" in ""|\#*|felipe) continue;; esac; echo "$SL" | grep -Eq '^[a-z0-9][a-z0-9-]{1,29}$' || { echo "❌ slug inválido em slugs.txt: $SL"; exit 1; }; mkdir -p "hoje/$SL"; cp hoje/felipe/index.html "hoje/$SL/index.html"; git add "hoje/$SL/index.html"; echo "📄 cópia para /hoje/$SL/"; done < tools/hoje/slugs.txt; fi; git commit -q -m "$MSG

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"; git push -q origin HEAD:gh-pages; echo "✅ Hoje publicada (testes + visual passaram)"
