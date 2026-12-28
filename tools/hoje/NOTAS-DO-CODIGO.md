# Notas longas do código da página Hoje (hoje/felipe/index.html)

Comentários longos movidos para cá para manter a página abaixo de 150 KB comprimida (teste de peso em tests/sdr_hoje.pagina.mjs). No código fica `// nota N em tools/hoje/NOTAS-DO-CODIGO.md`.

## Nota 8 (movida em 09/12/2026)
Antes de: `function hoje2CartaoValido(j, id) { return !!(j && j.ok && j.fonte === 'espelho' && typeof j.idadeS `

// Hoje 2.0: cartão em 2 tempos. 1) /hoje2/lead/:id (um pedido só ao banco próprio) pinta pessoa, telefone, empresa e tarefas quase na hora; 2) /lead/:id completo continua em segundo plano e troca tudo (campos, notas, histórico). Qualquer problema no 1º tempo: segue só com o 2º (caminho normal), sem aviso de erro.

## Nota 7 (movida em 09/12/2026)
Antes de: `// Só conta como "na raia do dia" quem ainda tem cartão PENDENTE hoje: se o de hoje já foi feito (ca`

// 07/12 (Robert #5003, Felipe): quem tem tarefa HOJE e também tarefa atrasada aparecia em DUAS raias (a do dia e a 'Atrasadas'). Agora a empresa fica só na raia do dia, com o aviso das atrasadas no próprio cartão; a raia 'Atrasadas' lista só quem não tem nada hoje. Nada some: as tarefas atrasadas continuam no lead.

## Nota 6 (movida em 09/12/2026)
Antes de: `function closerMarca(i) { try { i._closer = true; S.hint = S.hint || {}; S.hint[i.dealId] = { p: Num`

// (2) o painel abre NA HORA com o que o /dados já tem (empresa, etapa, valor, última atividade, tarefa) e carrega o resto por trás (esqueleto, sem pulo); (3) dicas de pessoa/empresa na leitura (1 rodada no servidor) e pré-carga dos 3 primeiros quando a raia é aberta, e do lead ao passar o mouse.

## Nota 5 (movida em 09/12/2026)
Antes de: `var CLOSER_PARADA_MS = 3 * 86400000;`

// Contrato com o servidor (ainda não existe; ver PENDENCIA-CLOSER-SERVIDOR.md): d.closer = { donoId: <id do Felipe>, itens: [{ dealId, donoId, empresa, subtitulo, pessoa, fone, cidade, link, venceEm (ISO da tarefa aberta mais antiga), vencida (bool), ultimaAtividadeEm (ISO) }] }. Sem d.closer.donoId e d.closer.itens a raia fica OCULTA (nada é inventado nem varrido).

## Nota 4 (movida em 09/12/2026)
Antes de: `function espelhoCoord() { return !!(S && S.dados && S.dados.espelhoCoord === true); }`

// 07/12 (espelho coordenado): quando o servidor manda `espelhoCoord === true` a página para de forçar o Agendor: só 'Atualizar', a volta à aba após mais de 2 min e o pós-ação pedem frescoTarefas=1; o poll com lead aberto passa de 10 s para 30 s e lê o espelho (/dados simples). Sem o sinal, tudo igual a antes.

## Nota 3 (movida em 09/12/2026)
Antes de: `S.livro = Object.create(null); var LIVRO_TETO_MS = 15 * 60000, LIVRO_CAUDA_MS = 90000, LIVRO_PODA_MS`

// A entrada NUNCA sai por tempo: só por confirmação observada ou falha definitiva. Depois de observada, fica 90 s como lápide SÓ contra leituras INICIADAS antes da observação (fotos velhas em voo); leitura iniciada DEPOIS vale como verdade (o servidor já aplica sobreposição) e remove a entrada: se a tarefa foi reaberta no Agendor, a tela mostra aberta. Sem confirmação em 15 min do envio: faixa avisando (nunca reverte em silêncio).

## Nota 2 (movida em 09/12/2026)
Antes de: `// A entrada NUNCA sai por tempo: só por confirmação observada ou falha definitiva. Depois de observ`

// 'confirmada' (o servidor aceitou) e 'falhou' (recusa definitiva: deixa de valer e a tarefa reabre SÓ ela). Toda resposta de lead (e o cartão do Hoje 2.0) passa por livroLead: primeiro OBSERVA (se o servidor já mostra o efeito, a entrada vira 'obs'), depois APLICA o livro por cima do que veio.

## Nota 1 (movida em 09/12/2026)
Antes de: `var SDR_SLUG = (function () { try { var m = /^\/hoje\/([a-z0-9][a-z0-9-]{1,29})\/?/.exec(location.pa`

// 29/11 multi-SDR: cada SDR tem o próprio endereço /hoje/<slug>/ e as próprias chaves no navegador (sh_<slug>_...), para dois SDRs no mesmo aparelho nunca verem a fila, os rascunhos e a caixa de saída um do outro. O Felipe (padrão e qualquer caminho sem slug) mantém 'sh_' exatamente como sempre foi: nada migra.

## Nota 12 (movida em 09/12/2026)
Antes de: `function notaPendTira(L, id) { L.notasPend = (L.notasPend || []).filter(function (q) { return q.id !`

// 01/12 Hoje RAPIDA fase 1: a NOTA limpa a caixa na hora e aparece como 'salvando…'; o envio vai pela caixa de saída (sobrevive a aba fechada/rede caída, x-idem, ordem por lead). O botão NÃO desliga. Recusa definitiva: o texto volta para a caixa (se ela estiver vazia) com aviso.

## Nota 11 (movida em 09/12/2026)
Antes de: `// 17/11 (.3): NUNCA recarrega a página aqui (antes: location.reload() com o lead aberto, em ciclo).`

// 12/11 (Robert, lead 46964046): o cartão ATRASADA veio de um instantâneo (até alguns minutos de idade) e o Agendor já não tem a tarefa aberta (ex.: a automação fechou ao mudar de etapa). Em vez de deixar "2 tarefas atrasadas" sem tarefa nenhuma ao abrir, avisa e atualiza a lista na hora.

## Nota 10 (movida em 09/12/2026)
Antes de: `if (S.timerAux) clearInterval(S.timerAux); S.timerAux = setInterval(function () { if (!document.hidd`

// 27/11 (OTIMIZACAO, provado em 30 min simulados: 0 chamadas): "leads esperando representante" e "perdas sem contexto" so atualizavam ao abrir a pagina, e a pagina fica aberta o dia todo. Agora a cada 5 min (2 leituras pequenas), em relogio proprio (o de 60 s nao muda).

## Nota 9 (movida em 09/12/2026)
Antes de: `// nota 6 em tools/hoje/NOTAS-DO-CODIGO.md`

// 17.7 (19/11, Robert #3465/#3466: 'a raia Closer está PÉSSIMA, demorando pra abrir cada lead'). Causa provada: o servidor respondia 404 'fora do SDR' ao abrir negócio do Arena (o lead nunca abria). Agora: (1) a raia nasce MINIMIZADA (a escolha fica neste aparelho, sh_closer);

## Nota 16 (movida em 09/12/2026)
Antes de: `function marcarAbertoNaLista(dealId, feito) {`

// 12/11 (Felipe/Robert): abrir o lead pela LATERAL da Hoje também marca "Você abriu às HH:MM" no cartão (antes só o clique no Agendor marcava, e quem abria pela lateral perdia o controle de quais já abriu). Fica verde sozinho quando o Agendor confirmar o resultado.

## Nota 15 (movida em 09/12/2026)
Antes de: `var BG_MAX = 80;`

// ---- 19/11 (PESQUISA): motor de busca LOCAL (instantâneo, sem rede): normaliza (acento, caixa, pontuação), todas as palavras precisam casar, ranking e destaque. Entrada hostil (10 mil letras, emoji, símbolos de regex, HTML) é só texto: nada vira regex nem HTML.

## Nota 14 (movida em 09/12/2026)
Antes de: `var FONES_KEY = (SH_P+'fones'), FONES_TTL = 86400000, FONES_MAX = 3000;`

// O sh_ultimo continua SEM telefone. Este mapa é a decisão EXPLÍCITA (dono, 18/11): validade de 24 h por entrada, teto de 3.000, ligado à senha (identificador aleatório do aparelho, nada derivado da senha), apagado no sair()/senha trocada. Nunca CPF/CNPJ/e-mail.

## Nota 13 (movida em 09/12/2026)
Antes de: `var EST_IDS = { rede: 1, agendor: 1, fila: 1, offline: 1 };`

// Regra de 14/11 (a tela nunca cita o fornecedor): o texto diz 'Sistema lento', não 'Agendor lento' (semForn trocaria de qualquer jeito). Avisos de AÇÃO (desfazer, erro de um lead, versão, sessão) continuam faixas próprias: são transitórios, não estado.

## Nota 15 (28/12/2026): linha "Em espera" no pé de cada raia
Funções `espItens`, `espRodape`, `espTxt`, `irAoCartao`, `naTela` (antes de `desenharBlocos`) e o chip/selo em `desenharTopo`. Só usa o que o `/dados` já traz (`espera`, `semLugar`); servidor antigo (sem esses campos) = página idêntica à anterior.
- Lugar: rodapé da própria raia (fora da área que rola), fechada por padrão; aberta/fechada vive em `S.espAb` (só na sessão). Raia que só tem espera não vira faixa fina nem some.
- Nunca repete lead que já tem cartão (blocos, Iniciados hoje, Atrasadas) e some na hora o que o SDR tirou (`S.ocultos`, via `visivel`).
- Selo "sem lugar": só mostra o zero verde se `semLugar.completo === true` e `n` inteiro; incompleto = "conferindo"; desligado/ausente = nada. Na barra compacta vira "0 ✓" (a barra é apertada); o chip "N em espera" só aparece com o cabeçalho expandido.
- "Esconder feitos (N)": o número é de quem foi escondido (raias + Iniciados hoje). A tecla H já ignora campo de texto e lista de escolha (`digitando`).
- "Ir ao cartão" (busca): limpa o texto da busca, fecha o painel, abre a raia/linha, rola (de novo aos 150 e 400 ms: os cartões vizinhos ganham altura real depois do 1º desenho) e destaca por 2 s. O painel da busca nesta página NÃO cobre as raias: com a busca aberta as colunas saem de cena (`#s-dia.buscando #blocos{display:none}`).
- Comentários longos que saíram para a página caber no teto de 175 KB: `COMENTARIOS-REMOVIDOS-28dez.md`.
