# Página Sucesso do Cliente · Matriz (dash/cs/): esquemas dos JSONs

Fluxo: `rfm_agregado.json` (+ `status_agendor.json` + `snapshots/AAAA-MM.json`) -> `python3 tools/cs/gerar_pagina.py` -> `dash/cs/index.html` (único, autocontido, sem requisição externa).
O gerador valida com LISTA BRANCA de campos e recusa CNPJ, telefone, e-mail, URL ou campo desconhecido. Só números agregados.

## cs-rfm/1 (matriz e ondas)
```
{ "schema":"cs-rfm/1", "dados_ate":"AAAA-MM-DD", "historico_desde":"AAAA-MM-DD", "janela_valor_dias":365,
  "escopo":"texto curto", "fonte":"texto curto",
  "matriz": { "F|R": {"n":int, "valor_12m":R$} , ... 25 chaves "1|1".."5|5" (F=1..5 onde 5 é 5+; R=1..5, R5=0-60d, R1=151+) },
  "ondas_segmentos":[ {"onda":1|2|3, "seg":"hibernando|dormir|leais|atencao|risco|naoperder|perdidos|...",
                       "n":int, "valor_12m":R$ (opcional), "recuperavel_90d":{"central":R$,"baixo":R$,"alto":R$}} ] }
```
O segmento NÃO vem no arquivo: sai da grade fixa F×R (a mesma de dash/geral/rfm.js, conferida por teste).
Gerado hoje por `tools/cs/adaptar_rfm_resumo.py` (compras_dia.json + CSV da lista do Paulo). Quando o rfm_final.json existir: gerar no mesmo esquema (ou adaptar o script) e passar em `--rfm`.

## cs-status/1 (Agendor; gerado por script separado)
```
{ "schema":"cs-status/1", "exemplo":true|false, "atualizado_em":"AAAA-MM-DD", "desde":"AAAA-MM-DD",
  "segmentos": { "<seg>": { "na_fila":int, "em_cadencia":int, "respondeu":int, "perdido":int,
                            "reativou":{"n":int,"valor":R$}, "voltou_sozinho":{"n":int,"valor":R$} } } }
```
Regras: cada cliente da lista em UMA etapa (a soma das 6 etapas tem de ser igual ao `n` do segmento em `ondas_segmentos`; senão o gerador recusa).
`reativou` = pedido NOVO depois do contato do Paulo (n clientes e R$). `voltou_sozinho` = comprou sem ter sido contatado.
`exemplo:true` mostra o selo EXEMPLO e a faixa rosa em todo o funil. Com `exemplo:false` os selos somem. Sem o arquivo, a página mostra "ainda não carregados".
O arquivo atual `dados/status_agendor.exemplo.json` é DESENHO (percentuais fixos sobre o n real), não dado real.

## cs-snap/1 (retrato mensal)
`snapshots/AAAA-MM.json`: `{"schema":"cs-snap/1","mes":"AAAA-MM","dados_ate":"AAAA-MM-DD","matriz":{...igual à de cima...},"fluxo":null | [{"de":seg,"para":seg,"n":int}]}`.
`fluxo` (quem mudou de grupo, agregado) é calculado fora (comparando clientes entre dois meses, offline). Com 2+ retratos a página mostra a variação por grupo e o fluxo do mês mais novo.
Para tirar o retrato do mês: `adaptar_rfm_resumo.py --asof AAAA-MM-DD --saida ... --snapshot tools/cs/snapshots/AAAA-MM.json`.

## Testes
`CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_cs.mjs` (jsdom, totais, privacidade, gerador, isolamento), `python3 tools/cs/tests/t_contraste.py`, `node tools/cs/tests/shot.mjs <pasta>` (Chromium headless, 2 larguras x 2 temas, um por vez).
