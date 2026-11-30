# PUBLICAR (página): Central, fechamento dos itens abertos (23/11/2026)

NÃO publicado. Documento completo (antes/depois, riscos, o que não verifiquei, reversão, propostas) em `/tmp/bia_central_fim/PUBLICAR-CENTRAL-FIM-23nov.md`, com MAPA, MATRIZ e PROPOSTAS na mesma pasta. Esta pasta é pública no site: este arquivo não tem dado sensível.

Branch `central-fim` (base `origin/gh-pages` 41bad8c6; a página no ar é idêntica ao b9a5e334, conferido byte a byte). Mudou só `central/index.html` e `central/tests/`.

## O que muda para quem usa a Central
1. Conversa e ficha mostram o status da Meta em palavras (faixa, cartão "Status da Meta nas mensagens da Ana" e tique que explica ao tocar).
2. Cada instrução da ficha diz se teve efeito (aplicada, guardada, sem efeito, não entendida) e há o cartão "Orientação sem efeito".
3. "Cancelar toques" e os controles com motivo (chaves, parada de emergência, modo da Ana, filas, desfazer) conferem o servidor quando a resposta se perde, em vez de afirmar "nada mudou".
4. Visual: tabelas "Todas as chaves" e "Usuários" deixam de cortar as colunas entre 621 e 1280 px; contraste AA em pílulas, tags, ticks e dicas; placeholders curtos no celular.

## Reversão
`git revert` dos commits da branch ou republicar `git show 41bad8c6:central/index.html`. Não há servidor para reverter (src/ da Bia e da Ana intocado).

## Testes
`central/tests/entrega_meta_23nov.cjs`, `instrucao_efeito_23nov.cjs`, `cancelar_toques_23nov.cjs`, `controles_painel_23nov.cjs`, `links_dominio_23nov.cjs`, `tela_cheia_fica_23nov.cjs`, `central_matriz_visual.cjs` (468 combinações), `mutacao_23nov.cjs` (36 mutantes, 36 mortos). Como rodar: no cabeçalho de cada arquivo (`CENTRAL_URL=http://127.0.0.1:<porta>/central/ node central/tests/<teste>.cjs <playwright-core> <chromium>`, servidor estático na raiz do repositório de páginas, `TZ=UTC`, `nice 19`, uma suíte por vez, sob `mkdir /tmp/chromium.lock`).

## Publicação (só das 9h às 19h, só pelo script de publicação da página, depois de auditor visual independente)
Depois: `tools/ecossistema/pos_deploy.sh central <versão> ...` com o texto de PROPOSTAS-CENTRAL-23nov.md, seção D.
