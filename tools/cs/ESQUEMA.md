# Página Sucesso do Cliente · Matriz (dash/cs/): esquemas dos JSONs

Fluxo: `rfm_agregado.json` (+ `status_agendor.json` + `snapshots/AAAA-MM.json`) -> `python3 tools/cs/gerar_pagina.py` -> `dash/cs/index.html` (único, autocontido, sem requisição externa).
O gerador valida com LISTA BRANCA de campos e recusa CNPJ, telefone, e-mail, URL ou campo desconhecido. Só números agregados.

## cs-rfm/2 (matriz, lista, ondas, taxas, lotes)
```
{ "schema":"cs-rfm/2", "dados_ate":"AAAA-MM-DD", "historico_desde":"AAAA-MM-DD", "erp_desde":"AAAA-MM-DD",
  "janela_valor_dias":365, "janela_meses":24, "f_mensal_menor_pct":6, "escopo":"texto", "fonte":"texto",
  "matriz":        { "F|R": {"n":int, "valor_12m":R$}, ... 25 chaves "1|1".."5|5" },   // carteira GO/DF inteira (F=5 e 5+; R5=0-60d ... R1=151+)
  "lista_matriz":  { "F|R": {"n":int, "central":R$} , ... },                           // so os clientes da lista do Paulo (265), por celula
  "ondas_segmentos":[ {"onda":1|2|3, "seg":"...", "n":int, "valor_12m":R$, "recuperavel_90d":{"central","baixo","alto"}} ],
  "taxas": { "<seg>": {"voltaram":int,"n":int,"taxa_bruta":0-1,"taxa_usada":0-1} },     // backtest real (7 datas, 93 dias)
  "calibracao":1.05, "fonte_carteira":{"so_erp","erp_bruno","so_bruno"}, "fonte_lista":{...igual...},
  "lotes":[ {"id","nome","regra","matriz":{"F|R":{"n","central"}}} ], "lotes_uniao_n":int }
```
Tudo AGREGADO. O segmento sai da grade fixa F x R (a mesma de dash/geral/rfm.js, conferida por teste).
Gerado por `python3 -I tools/cs/adaptar_rfm_final.py --saida tools/cs/dados/rfm_agregado.json --snapshot tools/cs/snapshots/AAAA-MM.json`
a partir de `reativ_faixas/{rfm_final.json, rfm_final_resumo.json, compras_comb.json, ultima_compra.json}` (scripts `rfm5_comb.py`/`rfm6_final.py`
em `Mineração Leads SDR/Ferramenta/pos_subida/`). O adaptador RECUSA se a carteira ou a lista difere do resumo oficial.
Carteira = GO/DF com compra na janela de 24 meses; F = dias de compra (ERP) ou meses com faturamento (historico mensal do Bruno);
Lote 1 = (a) lista do Paulo, carteira do Washington, F>=4; (b) lista do Paulo, cidade Anapolis; `lotes_uniao_n` = clientes distintos nos dois.

## cs-status/1 (Agendor; gerado por script separado)
```
{ "schema":"cs-status/1", "atualizado_em":"AAAA-MM-DD", "desde":"AAAA-MM-DD",
  "segmentos": { "<seg>": { "na_fila":int, "em_cadencia":int, "respondeu":int, "qualificado":int, "perdido":int,
                            "reativou":{"n":int,"valor":R$}, "voltou_sozinho":{"n":int,"valor":R$} } } }
```
Regras: cada cliente da lista em UMA etapa (a soma das 7 etapas tem de ser igual ao `n` do segmento em `ondas_segmentos`; senão o gerador recusa).
`qualificado` (04/12/2026) = o Paulo marcou **Ganho** no Agendor: qualificou e PASSOU ao representante. NAO e venda (regra do Robert: ganho no GS = qualificacao).
Ate 04/12 o Ganho era contado como `reativou` (errado); corrigido em status_lote1.py, adaptar_status_agendor.py, gerar_pagina.py (ETAPAS_N) e template.html (ETAPAS).
`reativou` = pedido NOVO no ERP depois do contato do Paulo (n clientes e R$). `voltou_sozinho` = comprou sem ter sido contatado.
SEM dados reais, NAO existe arquivo: a pagina mostra "O funil comeca quando o Paulo iniciar o primeiro lote". NUNCA colocar numero de exemplo (o campo `exemplo` e recusado).
Gerado a partir do `status_agendor.json` de `tools/cs/comprou_para_cadencia.py` (branch cs-protecao-30nov; versao 1: totais/por_segmento/negocios) por
`python3 -I tools/cs/adaptar_status_agendor.py --status status_agendor.json --planos <saida>.jsonl --rfm tools/cs/dados/rfm_agregado.json --saida tools/cs/dados/status_agendor.json`
(descarta dealId; fora_do_paulo_ainda vira na_fila; "desconhecido" recusa; R$ de reativou/voltou_sozinho vem do plano .jsonl). Depois: `gerar_pagina.py --rfm ... --status ... --snapshots tools/cs/snapshots`.

## cs-snap/1 (retrato mensal)
`snapshots/AAAA-MM.json`: `{"schema":"cs-snap/1","mes":"AAAA-MM","dados_ate":"AAAA-MM-DD","matriz":{...igual à de cima...},"fluxo":null | [{"de":seg,"para":seg,"n":int}]}`.
`fluxo` (quem mudou de grupo, agregado) é calculado fora (comparando clientes entre dois meses, offline). Com 2+ retratos a página mostra a variação por grupo e o fluxo do mês mais novo.
O retrato do mês sai do `adaptar_rfm_final.py --snapshot` (mesmo critério). 2026-11 = 1ª foto (1.151 clientes, janela de 24 meses); retratos de meses anteriores com outro critério NÃO são comparáveis.

## cs-detalhe/2 (por cliente, INTERNO; nunca vai em claro para o HTML) e cs-detalhe-enc/1 (o que vai)
Gerado por `~/.lifeb/paulo/py/cs_detalhe.py` (so leitura: status_lote1_<data>.json + estado_negocios_paulo_<data>.json + Registro de Anapolis + censos das rotas + rfm_final/cadastro para o representante):
```
{ "schema":"cs-detalhe/2", "atualizado_em":"AAAA-MM-DD HH:MM", "fontes":[...],
  "clientes":[ { "id":"c"+9hex (sha1 do CNPJ; nunca o CNPJ), "nome", "cidade", "uf", "F":"F3", "R":"R1", "seg", "lote", "onda", "ultima":"dd/mm/aaaa", "dias",
                 "status": na_fila|em_cadencia|fim_cadencia|congelado|qualificado|perdido|com_paulo_estado_nao_lido|pronto_para_subir|ativo_representante|segurado|segurado_inadimplente|com_felipe|fora|dono_outro|erro,
                 "fonte_estado", "dealId":"digitos ou vazio", "rep":"nome do representante", "rep_k":"slug igual ao cubo", "lista":"nome da lista na Hoje", "rota":"k da rota ou vazio", "na_lista_paulo":bool } ] }
```
Sem CNPJ, telefone, R$ por cliente ou URL (guarda no gerador e no cifrador). Links Agendor/Hoje sao montados no navegador pelo `dealId`.
`tools/cs/cifrar_detalhe.py` cifra esse arquivo (AES-256-GCM, chave PBKDF2-SHA256 600 mil iteracoes da senha do Keychain `cs-detalhe-chave`) em
`tools/cs/dados/detalhe.enc` = `{"schema":"cs-detalhe-enc/1","kdf":"PBKDF2-SHA256","iter":600000,"salt":b64,"iv":b64,"ct":b64,"n":int,"atualizado_em"}`.
O blob e PUBLICO (esta no HTML): a unica defesa contra tentativa de senhas offline e a senha ser ALEATORIA e longa (20+ caracteres, gerada) e o sal/IV mudarem a cada publicacao.
NUNCA trocar por uma senha humana curta; se o Robert quiser outra senha, gerar outra aleatoria (python3 -c "import secrets,string;print(''.join(secrets.choice(string.ascii_letters+string.digits) for _ in range(20)))").
So esse blob entra no HTML (`--detalhe`); a pagina decifra no navegador (WebCrypto) depois de "Entrar" com a senha. Teste de ida e volta: `node tools/cs/tests/t_detalhe_enc.mjs`.

## cs-rotas/1 (rotas do Washington: datas, cidades, contagens)
Gerado por `cs_detalhe.py` em `~/.lifeb/cs/dados/rotas_publico.json` e copiado para `tools/cs/dados/rotas.json` (`--rotas`):
```
{ "schema":"cs-rotas/1", "atualizado_em":"AAAA-MM-DD HH:MM",
  "rotas":[ { "k":"rota-07-11-12", "nome":"Rota 07 a 11/12", "periodo":"07/12/2026 a 11/12/2026", "inicio":"2026-12-07", "fim":"2026-12-11",
              "cidades":["Mara Rosa",...], "cidades_k":["mara-rosa",...] (chaves iguais ao cubo), "listas_hoje":["Rota 07 a 11/12 · Mara Rosa a Nova Veneza"],
              "n_negocios_paulo":int, "por_status":{"na_fila":int,"em_cadencia":int,"fim_cadencia":int,"congelado":int (OPCIONAL: ausente = 0),"qualificado":int,"perdido":int,"outro":int} (soma = n_negocios_paulo),
              "n_ativos_representante":int, "n_conhecidos":int, "nota":"texto curto" } ] }
```
So contagens; a pagina mostra "<3" para 1 ou 2. O filtro "Rota" da pagina aplica `cidades_k` ao cubo (mesmos numeros que marcar as cidades uma a uma).

## Testes
`CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_cs.mjs` (jsdom, totais, privacidade, gerador, isolamento), `python3 tools/cs/tests/t_contraste.py`, `python3 -I tools/cs/tests/t_status.py`, `node tools/cs/tests/shot.mjs <pasta>` (Chromium headless, 2 larguras x 2 temas, um por vez),
`CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_filtros.mjs` (cubo, filtros, privacidade), `node tools/cs/tests/t_detalhe_enc.mjs` (cifra ida e volta),
`CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_como.mjs` (painel "Como é calculado": abre/fecha, 7 linhas = taxas do JSON, sem número à mão).
`CS_JSDOM=/tmp/jsd/node_modules node tools/cs/tests/t_gaveta.mjs` (gaveta clicavel: nada nominal sem senha, decifra, celula abre N lojas, links Agendor/Hoje, Esc, filtros de cidade e rota).

## Cubo e filtros (01/12/2026, cs-rfm/2 com `cubo`)
`cubo` = `{reps, cidades, ufs, min_clientes_rs:3, carteira:[[rep,cid,uf,F,R,n,v,nv]], lista:[[rep,cid,uf,F,R,n]], descartados, cobertura}` (indices nas listas; -1 = agrupado).
Regra dura: linha com R$ so existe com 3+ clientes (`nv>=3`). Linha com 1-2 clientes traz so a contagem; o R$ dela sobe para uma linha agrupada (rep+UF+F+R, depois rep+F+R, depois F+R, depois grupo da grade) que so existe com 3+ clientes. O que nao alcanca 3 fica sem R$ proprio e a pagina estima pela media da celula (marcado com ~). A lista so tem contagens: o R$ recuperavel e clientes x media do grupo (central/n de ondas_segmentos). Gerador RECUSA violacao. Testes: tools/cs/tests/t_filtros.mjs (recontagem independente, somas, hash, privacidade em todas as combinacoes rep x cidade x UF).
Atualizar: mesmo fluxo de sempre (adaptar_rfm_final.py ja grava o cubo).
Anti-diferenca (01/12 tarde): o R$ da matriz e do retrato do mes = EXATAMENTE a soma do cubo publicado (o R$ dos 5 clientes de grupos <3 nao entra em nenhum numero publico); o gerador recusa se a diferenca for diferente de zero. Contagens (n) de linhas com 1-2 clientes ficam publicadas (sem R$): decisao de produto para os filtros funcionarem.

## Retratos IMUTAVEIS, arredondamento e diferenca entre versoes (01/12 noite)
- `snapshots/PUBLICADOS.json` guarda o SHA-256 de cada retrato na 1a publicacao. O gerador RECUSA retrato alterado, apagado ou sem registro; o adaptador RECUSA reescrever. Correcao = NOVO retrato (`AAAA-MM-r2.json`, campo `revisao`).
- Todo R$ publicado (cubo, matriz, ondas) e multiplo de R$ 500 (grupo com menos de 10 clientes) ou R$ 100. A matriz = soma dos grupos ja arredondados.
- O R$ que sobra de 1-2 clientes numa celula e somado ao maior grupo (3+) da MESMA celula (o total da celula nao muda).
- O gerador compara a matriz nova com o retrato publicado do mesmo mes: contagens iguais e R$ so com diferenca de arredondamento; senao recusa.

## Terceira rodada (01/12 noite): contagens mascaradas e historico no conjunto de diferenciacao
- Tela: contagem de grupo com 1-2 clientes aparece SEMPRE como "<3" (texto, aria-label e data-*); `data-central`/`data-c` valem 0 quando n<3.
- Matriz = total real da celula arredondado pelo passo da CELULA; diferenca para versao exata ja publicada <= meio passo (R$ 250 se n<10, R$ 50 nas demais).
- `snapshots/historico_publicado.json` = matrizes das versoes ja publicadas (c66aaa1e, 0f77b787). O gerador compara a matriz nova com TODAS (celulas de vazamento conhecido e inevitavel listadas) e com TODAS as revisoes de retrato do mes (`????-??*.json`). Retrato novo (nao legado) tem de estar arredondado.
- No JSON bruto embutido, as linhas do cubo com 1-2 clientes ainda trazem a contagem exata (sem R$): so some se o Robert aceitar perder exatidao dos filtros em cidades pequenas.

## Quarta rodada (01/12 noite): cota apertada
- Matriz = round(total EXATO da celula) pelo passo da celula (100 se algum grupo da celula tem 10+ clientes, senao 500); a SOMA dos grupos do cubo e IGUAL a matriz (arredondamento por difusao de erro, TOL_SOMA = 0,011). O adaptador faz a conta da fonte exata; o teste t_filtros.mjs recomputa do zero (compras_comb + cadastro) e exige igualdade nas 25 celulas.
- `vazado_conhecido` so existe em historico_publicado.json (vazamento ja consumado em 0f77b787: 2|2, 2|3, 3|2), vale so nas comparacoes historicas e so se o SHA-256 do conteudo de cada versao bate com PINADOS (no codigo). A pagina nova nao tem isencao.
- Teste de mutacao (t_filtros.mjs 8c): afrouxar TOL_SOMA, abrir a isencao ou desligar PINADO_ATIVO faz o mutante ACEITAR uma adulteracao que o gerador real RECUSA.

## CONGELADO (17/12/2026, pedido do diretor #7135)
Negocio ABERTO do Paulo congelado nunca conta como "em andamento": vira o estado `congelado` (a etapa que ele tinha antes fica so em `status_antes` no arquivo local `estado_negocios_paulo_<data>.json`).
Duas fontes, as duas valem (regra unica em `tools/cs/congelado.py`, testada em `tests/t_congelado.py` e `tests/t_congelado.mjs`):
1. Agendor: `frozen:true` e `freezing:{frozenAt, unfreezeAt, description, reason}` (so leitura na API v3; a tabela D1 do Dash so tem o flag `frozen`, as datas e o motivo vem de 1 GET por negocio congelado, 1 por segundo, retry em 429, cache do dia em `congelados_agendor_<data>.json`).
2. Botao Congelar da Hoje: chave KV `sdr_hoje_cong_<dealId>` (`ate`, `motivo`, `obs`, `em`). Vale so enquanto `ate` > hoje (Brasilia); data vencida = nao esta congelado. NUNCA usar `sdr_cong_<id>`.
Camada cifrada (cs-detalhe/3): loja congelada ganha `"cong":{"fonte":"hoje|agendor|ambos","desde":"AAAA-MM-DD","ate":"AAAA-MM-DD ou vazio","motivo":"texto sem CNPJ/telefone/e-mail/URL"}`.
Sem `ate` = selo "Congelado no Agendor"; com `ate` = "Congelado até dd/mm/aaaa". Publico (so contagens): `rotas[].por_status.congelado`, `segmentos[seg].congelado` (cs-status/1) e `congelado` no cs-trabalho/1. Todos OPCIONAIS: dado antigo (sem a chave) vale 0.
Os scripts de dados (`~/.lifeb/paulo/py/*.congelados-17dez`) so podem entrar DEPOIS que este codigo estiver no gh-pages (o gerador antigo recusa a chave nova em `por_status`).
