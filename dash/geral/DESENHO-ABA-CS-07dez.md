# Desenho: aba "Sucesso do Cliente" + venda direta em Vendas + filtro por SDR (07/12/2026)

Pedido do Robert (06/12, #4811 e #4819). Este documento vem ANTES do código (regra: mostrar o desenho antes de construir).
Todos os números dos mocks abaixo são EXEMPLOS de layout, não dado real. O que existe hoje no D1 está na seção 2.

## 1. O que muda, em 3 frases
1. **Nova aba "Sucesso do Cliente"** (botão ao lado de SDR) com os indicadores do Paulo (Agendor 1007805) que o D1 consegue sustentar. O que não está no D1 aparece escrito como "indisponível no Dash; ver página Sucesso do Cliente" (nunca 0 inventado).
2. **Venda direta do Paulo também em Vendas**: no cartão "Ganho no período" ganha uma linha própria "+ Venda direta · Paulo", entra no Total do cartão e na lista de ganhos com a etiqueta "venda direta · Paulo". Fica FORA do ranking de aquisição, do funil, do ticket, da conversão e da rosca de origem (nem de nenhuma fatia da rosca).
3. **Vendas separadas por SDR**: seletor "SDR: Todos | Felipe | Paulo | Outros" nas abas Vendas e LTV. "Todos" = comportamento de hoje, sem mudar nenhum número.

## 2. De onde vem cada número (provado lendo o código e a tabela ao vivo)

Fonte única: tabela D1 `dash_geral_deals` (leitura GET pela bridge, a mesma que o Dash já usa; nada de escrita).
Colunas reais (`COLUNAS` em `~/Desktop/bia-dash-sync-v2/src/deals_sync.js`, conferidas em 07/12 com um GET real, 2978 linhas):
`id, title, value, stage_id, stage_name, stage_seq, funnel_id, owner_id, owner_name, origin, origem_especial, status, created_at, updated_at, won_at, end_time, lost_at, closed_at, description, data_real_evento, campanha_ads, conjunto_ads, anuncio_ads, lost_reason_name, stale, frozen, synced_at`.

**NÃO existem no D1:** `person_id`, `org_id`, id do negócio de origem, origem 99670 (a coluna `origin` só guarda outbound/inbound; `origem_especial` só superagos/recuperacao), marcador de início de cadência (`sdrcad_ini_<id>`), fila de espera, contatos feitos.

| Cartão | Regra | Colunas | Status |
|---|---|---|---|
| Qualificados (passou ao representante) | funil 916712/916713, dono 1007805, `status=won`, `value` vazio/0 | funnel_id, owner_id, status, value, data do ganho = `data_real_evento`, senão `end_time` (BRT; nunca `won_at`) | D1 |
| R$ dos qualificados | soma de `value` desses negócios (esperado R$ 0,00, serve de prova) | value | D1 |
| Vendas diretas | mesma regra `ehVendaDireta` já copiada em 4 lugares (funil SDR, dono Paulo, ganho, `value` > 0) | idem | D1 |
| Vendas via representante após o passe | ganho com valor ≥ R$ 10 nos funis Reativação 909368 e Arena 890331, LIGADO a um negócio que o Paulo qualificou (ver ligação abaixo), ganho dentro do período | funnel_id, status, value, title, created_at, owner_name | D1, com ligação por NOME (aproximada) |
| Por representante | `owner_name` do negócio fechado | owner_name | D1 |
| Qualificado → venda | dos qualificados do período, quantos já têm pelo menos 1 venda via representante ligada (até hoje) | os dois acima | D1, aproximado |
| Tempo médio até qualificar | dias entre `created_at` e a data do ganho dos qualificados | created_at, data do ganho | D1, **aproximado** (created_at é a criação do negócio, não o início da cadência; os 45 negócios foram movidos em massa em 13/11 e 01/12) |
| Perdidos por motivo | funil SDR, dono Paulo, `status=lost`, agrupado por `lost_reason_name`, data = `data_real_evento`/`end_time`/`lost_at` | lost_reason_name | D1 |
| Em cadência agora, por etapa | funil SDR, dono Paulo, `status=ongoing`, não congelado, agrupado por `stage_name` (D1 a D10 e "Fim da cadência") | stage_name, frozen | D1 (foto de agora, não segue o período) |
| Lojas na fila / contatadas / taxa contato → qualificado | fila e marcadores vivem no KV do worker da Bia (`sdrcad_*`) e na página CS | nenhuma | **indisponível no Dash; ver página Sucesso do Cliente** |
| Comparativo com o piso histórico | o piso (retorno espontâneo em 93 dias) é calculado na página CS (`pisoHistorico()` em `dash/cs/index.html`) | nenhuma | **indisponível no Dash; link para a página CS** |

### Ligação "negócio fechado -> SDR que qualificou" (única regra, usada na aba e no filtro)
O D1 não guarda o negócio de origem. O sincronizador já usa o NOME do negócio para herdar origem (`origemTituloBase_` em `deals_sync.js`), então a mesma ideia:
1. Nome normalizado = minúsculas, sem acento, sem "(SDR)", sem o sufixo " — Reposição/Reativação ...", só letras e números.
2. Um negócio de Arena / Pós-venda 907387 / Reativação 909368 é "do SDR X" quando existe um negócio do funil SDR GANHO (qualificado) com o mesmo nome normalizado e dono X, e o negócio fechado foi criado a partir de 1 dia antes da qualificação (nunca antes: evita ligar uma venda de junho a uma qualificação de outubro). **Janela máxima de 90 dias** (auditoria 07/12): venda criada mais de 90 dias depois da qualificação fica "Sem SDR". Mais de um candidato: vale o qualificado mais recente antes da criação.
3. Venda direta é do Paulo por definição. Negócio de Arena cujo DONO é um SDR (Felipe vendendo) é do dono quando não há ligação.
4. Sem ligação nenhuma: "Outros" (representante sem passagem pelo SDR, base de clientes, nome diferente). **A tela diz quantos ficaram sem ligação** ("ligação por nome; X de Y sem SDR identificado"). Medido em 07/12 com a tabela ao vivo (141 ganhos do Arena): 21 ficam com Felipe (inclui os que o próprio Felipe vendeu), 0 com Paulo, 120 em Outros. Em todos os funis de venda (Arena, Pós-venda, Reativação, 621 negócios): Felipe 97, Paulo 6, Outros 518.
Limite honesto: nome diferente entre o SDR e o Arena (ex.: "Drogaria X - Anápolis" × "Drogaria X") não liga. Para ligar de verdade falta guardar o id do negócio de origem no D1 (ver seção 5).

## 3. Aba "Sucesso do Cliente": cartões

Obedece ao PERÍODO global (Hoje ... Total, mês, personalizado). O filtro Outbound/Inbound NÃO se aplica (a base do Paulo é clientes antigos, origem 99670): a aba avisa isso numa linha. Estado carregando/vazio/erro/atrasado iguais às outras abas.

Linha 1 (KPIs, 4 cartões, 2 colunas no celular):
1. **Qualificados** (passou ao representante): N · "R$ 0,00 (sem valor, passou ao representante)" · setinha vs período anterior.
2. **Vendas diretas**: N · R$ · setinha.
3. **Vendas via representante**: N · R$ · "de N qualificados ligados por nome".
4. **Tempo médio até qualificar**: X dias (aprox.) · "mediana Y · base N".

Linha 2:
5. **Qualificado → venda**: X% (V de Q) · rótulo "ligação por nome".
6. **Perdidos**: N, por motivo em barras (0 aparece como "Nenhum perdido no período").
7. **Em cadência agora**: total e por etapa (D1, D3, D5 ...).

Linha 3 (listas):
8. **Vendas via representante, por representante**: tabela representante · vendas · R$ · lojas (clique abre o negócio no Agendor).
9. **Qualificados e vendas diretas do período**: lista com data, loja, valor, etiqueta "venda direta · Paulo" quando for o caso, link do Agendor.

Rodapé da aba (cartão cinza, "o que este painel não mostra"): "Lojas na fila, contatadas e taxa contato → qualificado, e a comparação com o piso histórico, vivem no worker da Bia e na página Sucesso do Cliente (/dash/cs/). Indisponível no Dash." com botão para a página.

### Mock 1440 (desktop / telão; ASCII, valores de exemplo)
```
+--------------------------------------------------------------------------------------------+
| Sucesso do Cliente  ·  Paulo (SDR)                  Período: Este mês   [Origem: n/a aqui]  |
+--------------------+--------------------+--------------------+-----------------------------+
| QUALIFICADOS       | VENDAS DIRETAS     | VIA REPRESENTANTE  | TEMPO ATÉ QUALIFICAR (aprox)|
| 5  ▲ +2            | 1  · R$ 1.500,00   | 2  · R$ 12.400,00  | 8 dias                      |
| R$ 0,00 passou ao  | etiqueta venda     | de 5 qualificados  | mediana 6 · base 5          |
| representante      | direta · Paulo     | (ligação por nome) |                             |
+--------------------+--------------------+--------------------+-----------------------------+
| QUALIFICADO→VENDA  | PERDIDOS 0         | EM CADÊNCIA AGORA 81                              |
| 40% (2 de 5)       | Nenhum perdido no  | D1 36 ▇▇▇▇▇▇  D3 24 ▇▇▇▇  D5 26 ▇▇▇▇▇             |
| ligação por nome   | período            |                                                   |
+--------------------+--------------------+---------------------------------------------------+
| VIA REPRESENTANTE, POR REPRESENTANTE         | QUALIFICADOS E VENDAS DIRETAS DO PERÍODO        |
| Natanael   1   R$ 9.100                      | 04/12 Droga Silva ........... qualificado       |
| Washington 1   R$ 3.300                      | 04/12 Farma Plus ............ qualificado       |
|                                              | 05/12 Loja Y  R$ 1.500 ...... venda direta·Paulo|
+----------------------------------------------+-------------------------------------------------+
| Indisponível no Dash: lojas na fila, contatadas, contato→qualificado, piso histórico.        |
| Ver página Sucesso do Cliente  [abrir /dash/cs/]                                             |
+--------------------------------------------------------------------------------------------+
```

### Mock 390 (celular, uma coluna, mesma informação)
```
+------------------------------+
| Sucesso do Cliente · Paulo   |
| Este mês                     |
+--------------+---------------+
| QUALIFICADOS | VENDAS DIRETAS|
| 5  ▲ +2      | 1 · R$ 1.500  |
| R$ 0,00      | venda direta  |
+--------------+---------------+
| VIA REPRESENT| TEMPO (aprox) |
| 2 · R$ 12.400| 8 dias        |
+--------------+---------------+
| QUALIF.→VENDA 40% (2 de 5)   |
| PERDIDOS 0 · nenhum no período|
| EM CADÊNCIA AGORA 81         |
|  D1 36 | D3 24 | D5 26       |
| POR REPRESENTANTE (tabela)   |
| QUALIFICADOS/VENDAS (lista)  |
| Indisponível no Dash: fila,  |
| contatadas, piso histórico.  |
| [Ver página Sucesso do Cli.] |
+------------------------------+
```

## 4. Venda direta em Vendas e filtro por SDR

**Vendas (cartão "Ganho no período")**: abaixo de "+ Reposições" entra "+ Venda direta · Paulo R$ X (N)" e o "Total" soma os três. A lista de ganhos (toque no cartão) mostra a venda direta com a etiqueta. Valor puro do cartão (Ganho), funil, ticket médio, conversão, ranking de representantes e rosca NÃO mudam (teste garante). Na LTV ela continua como já estava (reposição com etiqueta).

**Filtro por SDR** (chips "SDR: Todos | Felipe | Paulo | Outros", logo abaixo da barra de origem; vale para Vendas, LTV, rosca e ranking): reduz as linhas ANTES de calcular, então tudo que a aba mostra passa a ser só daquele SDR (hero, funil, ranking, rosca, ticket, ganhos). "Outros" = ganhos sem ligação. Felipe + Paulo + Outros = Todos (teste de soma). Como a venda direta é do Paulo, ela aparece com "Paulo" e some com "Felipe" e "Outros".

## 5. Telão e o que fica de fora
- Telão: replicar a aba (mesmo motor `cs.js`, modo `tv`), o filtro SDR e a linha de venda direta, se o layout do telão comportar sem encolher fonte; o que não couber vai explícito no relatório.
- Fora desta rodada (precisa de dado novo, decisão do Robert): ligação exata por id (guardar `deal_origem_id` no D1 pelo `deals_sync.js`), tempo até qualificar pelo início real da cadência (exige gravar `sdrcad_ini` no D1), fila/contatadas do Paulo no D1. Qualquer um desses muda o sincronizador (produção), por isso NÃO foi feito sem pedido.

## 6. Observações de implementação (07/12)
- O Dash Geral não tem tema escuro (nenhum `prefers-color-scheme` no código); a aba segue só o tema claro, igual ao resto.
- Código: `dash/geral/cs.js` (motor + desenho, compartilhado), ligações em `index.html` e `telao/index.html`; testes em `tests/cs.test.mjs`.
- Venda via representante de dono SDR: o único caso real hoje (Droga Silva, Reativação 04/12, R$ 3.100) tem o próprio Paulo como dono; aparece com o nome dele.
- Auditoria 07/12: linha do Paulo dono do negócio rotulada "(SDR, dono do negócio)" com nota "negócio fechado pelo SDR fora do funil dele; conta como reposição"; datas da aba em dd/mm/aaaa; linha "SDR ligado pelo nome... X de Y" sob os chips de SDR (Vendas e LTV); título do modal de ganhos separa as vendas diretas.

## 08/12/2026 · decisão do Robert (#5081, #5082, #5083, #5085): regra do dono, sem ligação por nome
- "Não entendi a aba Sem SDR: como é possível não passar pelo SDR?" / "SDR ligado pelo nome do negócio (aproximado): você tá maluquinho" / "cabeçalho do Dash ficou grande demais" / "a coisa mais fácil é definir o SDR: o Paulo acabou de entrar, fez uma venda e está trabalhando só em Sucesso do Cliente; todo o resto histórico é do Felipe".
- Regra em vigor (cs.js `sdrDe`): **dono do negócio = Paulo → Paulo; qualquer outro → Felipe.** Nunca "Sem SDR". A ligação por nome (`indice`/`ligar`) fica no arquivo só como utilitário, fora de qualquer conta.
- Cabeçalho: a linha de chips "Todos os SDRs / Felipe / Paulo / Sem SDR" e a nota de cobertura saíram do Dash e do telão. A separação aparece como a linha **"Por SDR · Felipe R$ X · Paulo R$ Y"** no cartão Ganho no período (cs.js `vendasPorSdr`: Arena + Pós-venda + Reativação com valor ≥ R$ 10 + venda direta, no período; Felipe + Paulo = Total do cartão).
- Aba Sucesso do Cliente: "Vendas via representante (por nome)" virou **"Vendas do Paulo como closer"** (ganho com valor fora do funil SDR, dono Paulo); o cartão "Qualificado → venda" saiu (precisa do registro de repasse da Bia, que o D1 não tem; fica para um desenho futuro, a ser mostrado antes de construir).
