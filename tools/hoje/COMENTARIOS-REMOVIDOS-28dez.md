# Comentários removidos da mestra da Hoje (28/12/2026)

Tirados de `hoje/felipe/index.html` só para a página caber no teto de 175.000 bytes (gzip) depois da linha Em espera. O código não mudou. Cada item: o fim da linha de código onde o comentário estava (`...`) e o texto. Para restaurar: voltar o comentário ao fim da linha (`// texto`).

- …`out(atualizarSelo, 0); } catch (e0) { logFalha('selo: agendar', e0); }` → motivo: 'rede' (sem internet), 'lento' (o servidor não respondeu a tempo) ou 'servidor' (erro 5xx): o aviso diz a verdade, em vez de culpar sempre a conexão

- …`function livroAdd(e, antes) {` → chamado quando a ação entra na fila (concluirComDesfazer, enviarAcao) ou, de reserva, quando a fila (sh_saida) já tem uma ação que o livro não conhece

- …`function livroObserva(lead, dealId, t0) {` → o servidor mostra o efeito da ação? então ela está confirmada (lápide de 90 s). t0 = quando a leitura COMEÇOU (sem t0: resposta de escrita, vale como atual)

- …`function livroTela(L, onde) {` → chamado em todo desenho do lead: se o que está na tela tem uma tarefa que o livro dá como feita/adiada mas aparece aberta, corrige na hora e registra a regressão

- …`function jaSalvo(corpo, j) {` → 409 "conflito" em que o valor atual é exatamente o que esta ação enviava: é a própria gravação (reenvio depois da janela da idempotência, ou duas abas)

- …`rmados : []).map(function (x) { return String(x).split('.').pop(); });` → o servidor devolve 'empresa.endereco.numero'; aqui se compara o último trecho // o que esta ação gravou passa a ser o valor CONFIRMADO: as próximas da fila (mesmo lead) esperam esse valor como base

- …`h (e) { logFalha('rascunho ilegível: não conta', e); return false; } }` → 17.5 (auditor): só rascunho com conteúdo e dentro da validade (3 dias, igual lerRascunho/contarRascunhos) segura o teto de 3 min e a recarga por versão

- …`ber(m[4]), m[5] ? m[5].toUpperCase().charCodeAt(0) - 64 : 0] : null; }` → 17.6A: sufixo de letra opcional ('17.6' < '17.6A' < '17.6B' < '17.7'); sem isso a página 17.6A não saberia comparar e nunca avisaria de versão mais nova

- …`function falhaDePagina(msg, rota) {` → 17/11 (.3): reporta sempre; a faixa vermelha só para erro do próprio código (render/seguro) ou 3+ erros globais em 60 s; erros benignos do navegador/extensão/rede nunca

- …`async function minDescobre(manual) {` → UMA chamada leve no carregamento: o servidor diz o modo. Só em 'live' o Minerar aparece (sombra, off ou rota inexistente: some e a página lembra por 10 min). Sem botão piscando: nada aparece antes de saber.

- …`if (!j || !j.ok) {` → 10/12 (auditoria): falhar não some em silêncio: linha discreta 'Mineração indisponível agora' + 'Tentar de novo' (e tenta de novo sozinha a cada 30 s)

- …`function minOficial(o) {` → 15/12: ficha oficial da loja (Receita Federal pelo CNPJá): situação, MEI de hoje, dono e as outras empresas do mesmo dono. Sem e-mail e sem capital social, de propósito.

- …`function minRefazer(id, d) {` → 10/12 (auditoria): depois de uma mineração completa o botão some por 30 dias; este link pede de novo (o servidor aceita 'forcar' do SDR; conta no limite do dia). Confirmação na própria página, nunca confirm().

- …`var JANELA_COLUNA = 250;` → Hoje 2.0: lista janelada. Uma coluna nunca desenha mais que 250 cartões de uma vez (o resto entra por "Mostrar mais"); 10 mil leads não travam a tela.

- …`cos'); var rolagem = {}; var y0 = window.scrollY || 0; var anc = null;` → anc = ancora: o 1o cartao visivel e sua distancia do topo da janela (a altura dos cartoes novos e so estimada, entao a posicao em pixels nao se repete; o cartao sim)

- …`if (alvoRol.length || y0 > 0) {` → os cartoes tem content-visibility:auto: a altura certa so aparece depois do 1o desenho; reaplica a rolagem enquanto o usuario nao tocou em nada (nunca briga com o dedo)

- …`function mesclar(j, manual) {` → junta camada por camada, guardando a MAIS NOVA de cada uma: nunca regride, e a tarefa finalizada nunca deixa de ficar verde por causa de outra camada mais velha

- …`'sem telefone'; } catch (e) { logFalha('fone-aguarda: texto', e); } }` → /dados falhou ou passou de 15 s: a MESMA linha reservada passa a dizer 'sem telefone' (sem mudar a altura); quando o /dados chegar o cartão é redesenhado normalmente

- …`function carregarAuto(modo) {` → chamadas automáticas (relógio de 60 s, volta à aba, outra aba): com lead/atividade aberto a fila NÃO muda por baixo (Robert #2660); entra ao fechar (sem faixa; só o ponto no botão Fechar)

- …`de'); } } } } catch (e) { logFalha('ponto da fila: só visual', e); } }` → 17.5 (auditor): o status (role=status) é escrito UMA vez para o leitor de tela, sem aparecer na tela // 17.5 (Robert #3047): indicador discreto (pseudo-elemento, não mexe no layout)

- …`function avisaFilaMudou() { S.filaMudou = true; pontoFila(true); }` → 17.5 (Robert #3047): a faixa 'Há atualização da fila' SAIU (aparecia a cada tarefa, inclusive as do próprio Felipe). Com lead aberto a mudança só fica marcada; a fila entra ao fechar o lead ou pelo teto de 3 min

- …`rInicial(ult); S.conferindo = true; dadosP = carregar(false, false); }` → 17/11: com a senha já salva, pinta o dado guardado AGORA e dispara o dia em paralelo com a conferência do /status (antes: status, depois tela, depois dia)

- …`function mostrarNaoIniciados(lista) {` → 10/12 (#5494): a lista de quem foi iniciado saiu (os leads já aparecem na raia certa). Só aparece quem NÃO pôde ser iniciado, com o motivo; não some sozinha e tem ×

- …`S.filaIniciados = Object.create(null);` → 14/11 (auditor E4): quem acabou de ser iniciado some da fila na hora, mesmo que o retrato do servidor ainda seja velho (2º clique nunca reenvia os mesmos)

- …`function baseDe(L, k) {` → o valor que a página LEU do servidor (é o `base` do envio). A Observação do SDR abre vazia na tela, mas a base é o que está gravado no negócio (senão o 2º salvamento vira 'alguém alterou' contra o próprio texto)

- …`.length) || Date.now() - o.ts > 600000) { L.otimista = null; return; }` → 07/12 (Robert #5034, Empório União): 2 min → 10 min; um retrato atrasado do servidor (espelho/leitura em camadas) não pode apagar o que o SDR acabou de salvar enquanto ele ainda está no lead

- …`L.ultimoEnvio.valores[d.k] = d.v; gravarLocal(L.lead, d.k, d.v); }); }` → 06/12 (Fase A2): o que foi enviado vence leitura velha por 10 min (reaplicarOtimista) e fica guardado para o "salvar de novo" do aviso de conferência

- …`to ? confirmarGanho : salvarCampos)(L); } : null); notaAvisos(L, j); }` → 06/12 (Fase A2, Robert #4669): resposta otimista do servidor (aceito, conferindo) mostra "Salvo ✓ (conferindo…)"; se a conferência não bater, a próxima leitura do lead traz `conferencia` e carregarLead avisa

- …`ito && j.ok !== false && j._status < 300) acompanharAtrib(arenaId, r);` → 01/12: o servidor aceitou e confere por trás; a tela já mostra 'Agora é de X'; aqui só se acompanha até confirmar (ou avisar a falha, nunca em silêncio)

- …`if (on && Array.isArray(on.resumo) && on.resumo.length) {` → 23/11 (Robert #3945/#3951): a nota roxa lê a NOTA DE ORIGEM do Agendor (feita pelo servidor), NUNCA o campo Observação do SDR (nem o contextoAuto que vem dele)
