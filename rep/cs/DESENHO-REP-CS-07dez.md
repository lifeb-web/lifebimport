# Link do Washington: lojas qualificadas pelo Paulo (Sucesso do Cliente), 07/12/2026

Pedido do Robert (07/12): "um link com os já qualificados pro Washington, estilo Painel do Rep, só de Sucesso do Cliente, porque ele já está em rota".
Estado: CONSTRUÍDO e testado localmente. Não publicado, sem deploy.

## O que ele vê
Página `https://projetojlbv.com.br/rep/cs/` (celular primeiro, claro/escuro automático, sem rolagem lateral em 390 px).
- Cabeçalho "Sucesso do Cliente · lojas qualificadas pelo Paulo", seletor de rota (padrão: a rota em curso hoje, horário de Brasília), botão Atualizar, "N lojas · atualizado às hh:mm".
- Agrupado por cidade, na ordem da rota. Cidade da rota sem loja aparece com "Nenhuma loja qualificada nesta cidade ainda".
- Opção "Fora das rotas": lojas cuja cidade não está em nenhuma rota.
- Cartão por loja: nome; endereço (link para o mapa); telefones (toque liga; botão WhatsApp só em celular/WhatsApp, fixo só liga); contato e cargo; "Passou ao representante em dd/mm/aaaa"; valor (só se houver); "Nota do Paulo" expansível.
- Erros honestos: sem dados = mensagem clara e "Tentar de novo" (nunca "0 lojas" de mentira); Agendor fora com cache = "Mostrando dados de hh:mm (o Agendor não respondeu)"; sem internet = cópia do último acesso no aparelho, rotulada com a hora.

## Critério de "qualificada" (igual ao da página dash/cs e de estado_negocios_paulo.py)
Negócio cujo DONO é o Paulo (Agendor id 1007805) e cujo status é GANHO (`dealStatus.id = 2`). No Sucesso do Cliente, Ganho = "qualificou e passou ao representante", NÃO é venda.
Os negócios do Paulo moram no funil "SDR · Outbound" (916712), origem SUCESSO DO CLIENTE; não existe funil próprio chamado Sucesso do Cliente. Negócio com "teste" no título é ignorado.
Prova (07/12/2026, leitura ao vivo): as 4 lojas da rota 07 a 11/12 (negócios 47490750, 47490825, 47490860, 47490870) batem com o `estado_negocios_paulo` (status `qualificado`) e com "Passou 4" do rotas.json.

## De onde vem cada campo (worker `lifeb-rep-painel`, `GET /cs`, código em `src/cs.js`)
| Campo | Fonte no Agendor |
|---|---|
| lista de qualificadas | `GET /deals?dealStatus=2` (3 páginas hoje; o Agendor ignora `?funnel=` e `?owner=`, o dono é filtrado em código) |
| nome | empresa (`/organizations/{id}`), sem o sufixo "(SDR)" |
| cidade, UF, CEP, endereço | endereço da empresa; se faltar, o da pessoa |
| telefones | contato da pessoa + da empresa (whatsapp, celular, fixo), sem repetir |
| contato | nome e cargo da pessoa |
| quando passou | `wonAt` do negócio do Paulo, dia de Brasília |
| valor | `value` do negócio, só se > 0 |
| nota do Paulo | tarefa mais recente com "Obs. do SDR:" ou "[Hoje] Nota do SDR ...": primeiro no negócio do Paulo, depois no negócio do representante criado no repasse (id vem da chave `sdr_repasse_feito_<id>` do KV da Bia, só leitura). Notas automáticas ([Origem], [SUCL], Anotação da Bia) nunca entram |
| rota da loja | cidade da loja nas rotas publicadas em `https://projetojlbv.com.br/tools/cs/dados/rotas.json` (cache 1 h; se o site cair, cache velho; se não houver, cópia embutida no worker). `rota=auto` = rota cujo período contém hoje; entre rotas = a próxima; depois de todas = a última |

Nunca devolve CNPJ nem e-mail (testado). Leituras: camelCase; `GET /deals/{id}/tasks` sempre com `updatedDateGt` (30 dias).

## Agendor milindroso
- Mesmo `agFetch` do painel: freio global (AgThrottleDO), retry com backoff em 429/5xx.
- Cache KV `cs_lojas_v1`: servido direto por 3 min; mais velho que isso serve o que tem e atualiza por trás (stale-while-revalidate, 3 dias de validade); Atualizar reconsulta (mínimo 20 s entre consultas).
- Pessoa/empresa usam o cache de contato de 25 min já existente. Leitura que falhou numa loja não apaga a nota boa que já estava no cache.
- Lista parcial (menos que o `totalCount`) vira erro, nunca "poucas lojas".
- Custo de uma recarga completa: 3 chamadas de lista + 3 a 4 por loja. A 1ª carga sem cache leva cerca de 24 s com 7 lojas (medido ao vivo); depois é instantâneo.

## Acesso (mesmo mecanismo do Painel do Rep)
O Painel do Rep do Washington guarda o token dele no próprio HTML publicado (`REP_TOKEN`) e o envia no cabeçalho `Authorization: Bearer` (nunca na URL). Esta página copia exatamente isso: o Washington só abre o link, sem digitar nada.
Limite honesto: quem ler o código-fonte da página enxerga o token (é o mesmo que já está público em /rep/dash/washington/). Alternativa mais fechada, pronta no código: deixar `REP_TOKEN` vazio e mandar o link com `#t=<token>` (o token fica só no aparelho e some da barra de endereço). Decisão do Robert.
`/cs` aceita só os tokens de Washington, Felipe e Sistema.

## Limites e o que ficou de fora
- A nota do Paulo só é lida quando foi escrita nos últimos 30 dias (limite do Agendor para tarefas por data de atualização).
- Passa a 1.500 negócios Ganho no Agendor (conta inteira, hoje cerca de 290): o worker avisa com erro em vez de listar parcial; aí é preciso reduzir a janela.
- Sem pré-aquecimento por cron: a 1ª abertura do dia depois de 3 dias parado pode levar uns 25 s. Se o Robert quiser, dá para incluir `/cs` no cron do painel.
- Só leitura: o Washington não marca nada nesta página (visita, venda, nota); isso continua no Painel do Rep normal.
- Fora desta primeira versão: lojas "em cadência" do Paulo (ainda não qualificadas) e lojas que o Paulo perdeu; foto da fachada; botão de rota/GPS (o link do mapa abre o aplicativo do celular).
- Tarefa de deploy e do primeiro acesso do Washington é do Robert (ver relatório).

## Testes
- Worker: `node tests/cs.test.mjs` (56, fixtures no formato real do Agendor lidas em 07/12/2026 e sanitizadas) + suíte antiga `node tests/test.mjs` (743, sem alteração).
- Página: `CS_JSDOM=/private/tmp/jsd/node_modules node tools/rep-cs/t_rep_cs.mjs` (44: 0, 1 e 30 lojas, cidade sem rota, erro do servidor, sem rede, 401, escape de HTML, 390 px sem rolagem lateral claro e escuro no Chromium).

## Desfazer
Worker: remover o bloco `/cs` do `src/index.js` (3 linhas) e redeployar, ou reverter o commit. Página: apagar `rep/cs/` do gh-pages.
