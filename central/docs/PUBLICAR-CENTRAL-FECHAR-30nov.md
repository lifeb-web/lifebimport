# PUBLICAR: Central, fechar o lead (Marcar perdido/ganho, desfazer, Encerrar sem resposta em lote, órfãos de CRM) (30/11/2026)

Status: CONSTRUTOR. NADA foi publicado, deployado, enviado ou escrito em produção (Agendor, KV, D1, WhatsApp). Só mocks; só leitura de `/admin/paradas` e `/tmp/par.json`. Relatório completo: `Bia/auditorias/CENTRAL-FECHAR-LEAD-30nov.md`. Complementa `PUBLICAR-CENTRAL-FIM-23nov.md` (branches `central-fim` e `bia-central-fim`, não publicadas): a branch da página abaixo JÁ CONTÉM os commits de `central-fim`.

## Branches (commits locais, sem push) — RODADA 2 (depois da reauditoria), rebaseadas
- Servidor (Bia + Ana): worktree `/private/tmp/central_fechar`, branch `central-fechar-30nov`, rebaseada sobre **origin/main ad0c929** (inclui os deploys 5c1220fa e 0658bdf1). HEAD final: `git -C /private/tmp/central_fechar rev-parse --short HEAD` (o hash exato está no relatório `Bia/auditorias/CENTRAL-FECHAR-LEAD-30nov.md`, seção Rodada 2; um documento não consegue conter o hash do próprio commit).
- Página: worktree `/private/tmp/central_fechar_pg2`, branch `central-fechar-30nov-pub`, **UM commit só com `central/`** sobre **origin/gh-pages 2a783f1b** (`git diff --name-only origin/gh-pages HEAD` lista só `central/...`; conferido). Inclui o pacote `central-fim` de 23/11 (ainda não publicado). A linha do Ecossistema (commit 02551d0b na branch antiga `central-fechar-30nov`) NÃO está aqui: publicar à parte.
- `central/` do gh-pages continua igual ao de 41bad8c6 (diff vazio), então não há conflito.

## Ordem de publicação (só com liberação do dono; Central só das 9h às 19h em dia útil)
1. **Bia** (`deploy.sh`, cópia limpa de origin/main + auditor). Teste novo com 100+ verificações: `tests/central_fechar_30nov.test.mjs` (391), sem `TESTE_MINIMO_NA`.
2. **Ana** (`agente-sdr/deploy.sh`), só depois da Bia.
3. **Página, comandos exatos** (a branch já é só `central/` sobre o gh-pages atual):
```
cd ~/Desktop/lifebimport-jlbv-pages
git fetch origin gh-pages
git rev-parse --short origin/gh-pages          # esperado 2a783f1b; se mudou: git diff 2a783f1b origin/gh-pages --stat | tail  (se tocou central/, PARAR e refazer)
git worktree list | grep central_fechar_pg2      # /private/tmp/central_fechar_pg2 [central-fechar-30nov-pub]
git -C /private/tmp/central_fechar_pg2 diff --name-only origin/gh-pages HEAD | grep -v '^central/' ; echo "(acima: tem de estar VAZIO)"
git -C /private/tmp/central_fechar_pg2 merge-base --is-ancestor origin/gh-pages HEAD && echo "fast-forward possivel"
# bateria (uma por vez, TZ=UTC, nice 19; Chromium sob mkdir /tmp/chromium.lock ... rmdir): central/tests/fechar_jsdom_30nov.cjs, fechar_mutacao_30nov.cjs, boot_jsdom, hub_jsdom, janela_jsdom, papeis_jsdom, usuarios_jsdom, links_dominio_23nov; Chromium: dados_editaveis, fechar_visual_30nov, central_matriz_visual
git -C /private/tmp/central_fechar_pg2 push origin HEAD:gh-pages      # fast-forward
curl -s https://projetojlbv.com.br/central/ | cmp - /private/tmp/central_fechar_pg2/central/index.html   # repetir até o cache do Pages igualar
```
4. Ecossistema (02551d0b) à parte, pelo `tools/ecossistema/publicar.sh`.
5. Depois do deploy, com o Robert por perto: UM fechamento com lead de teste do próprio Robert, conferir no Agendor (status, motivo, nota "[Central]") e Desfazer; só então o lote, com 1 a 2 leads.
6. **Marcar ganho continua BLOQUEADO**: no servidor pela chave KV `CENTRAL_GANHO_LIGADO` (ausente = 409 `ganho_nao_liberado` para TODOS os perfis, inclusive o Robert) e na página por `FE_GANHO_LIGADO=false` (sem gancho de console). Para liberar, depois da decisão do Robert: gravar `CENTRAL_GANHO_LIGADO=1` no KV E trocar a constante da página para `true` e publicar.

## Rodada 2 da auditoria: o que mudou
N1 a lista `nc_<fone>` só é gravada DEPOIS que o Agendor confirmou (Agendor falhou = nada em `nc_`, a lista da Bia nem é chamada, conversa intacta); se a gravação falhar depois do Agendor, a conversa fecha, o aviso LGPD diz qual lista falhou e o Robert é avisado. N2 ganho bloqueado no servidor (flag desligada) e sem gancho de console na página. N3 mensagens específicas quando o vínculo aponta para outro negócio ("OUTRO negócio (id)") ou o negócio é de outro telefone, com o caminho que resolve (feche pelo Agendor).

## O que muda para quem usa (antes e depois)
| Situação | Antes | Depois |
|---|---|---|
| Lead que não vai comprar | só dava para pausar/arquivar; a Ana seguia com toques e o negócio ficava aberto no Agendor | **Marcar perdido** (ficha e menu): motivo, observação, 2ª tela de confirmação; a Ana para, toques cancelados, negócio perdido com motivo, nota "[Central]" no Agendor |
| Lead atendido com sucesso | sem botão | **Marcar ganho**: fecha o negócio da Ana como ganho e para a Ana (não cria negócio no Felipe; para isso, Passar ao Felipe) |
| Errou | sem volta | **Desfazer o fechamento** na ficha (reabre negócio e conversa; toques cancelados não voltam) |
| Lista "Sem próximo toque" | só olhar | **Encerrar sem resposta** (Robert e Administrador): simular, escolher, confirmar, executar de 5 em 5 com pausa, relatório, desfazer; e **Contar negócios abertos sem conversa** (só leitura) |
| Aviso "conversas paradas" ao Robert | "2) Chamar o lead você mesmo" | "2) Chamar o lead você mesmo ou usar Marcar perdido/ganho" |

## Novas rotas
- Página -> Bia (todas com login; "quem" sempre do login): `POST /central/agentes/conversa/fechar`, `.../desfazer-fechar` (todos os perfis, como a anotação); `GET /central/agentes/fechar/simular?dias=&incluirPausadas=1`, `POST .../fechar/lote/executar|desfazer`, `GET .../crm/orfaos` (só `robert` e `admin`; quem não vê conversas ocultas nunca fecha oculta: pedido inteiro recusado, lista de ocultas ilegível = 503).
- Bia -> Ana: `POST /admin/conversa/fechar`, `/admin/conversa/desfazer-fechar`, `GET /admin/fechar/simular`, `POST /admin/fechar/lote/executar|desfazer`, `GET /admin/crm/orfaos`.
- Ana -> Bia (chave da ponte): `POST /agente/fechar`, `POST /agente/orfaos-crm`.

## Reversão
Bia/Ana: `deploy.sh` da versão anterior (a versão no ar antes do deploy). Página: `git checkout a72554d3 -- central/` e publicar (a página volta a ser a de 41bad8c6). Conversas já fechadas continuam fechadas (estado `central_perdido`/`central_ganho` é lido por quem tem o código novo; a versão antiga da Ana trataria como "encerrada": silêncio). Para reabrir antes de reverter: Desfazer o fechamento.

## Janela e riscos
Ver relatório (seção Riscos). O mais importante: o lote usa o Agendor (429): só rode de dia útil, de 5 em 5; a simulação lê no máximo 20 negócios por bloco (cache da Bia).
