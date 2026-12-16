"""Seções 16 a 22 do Ecossistema."""
VERSAO = "2026-12-16.1"
import json as _j1, os as _o1
DATA_V = _j1.load(open(_o1.path.join(_o1.path.dirname(_o1.path.abspath(__file__)), "estado.json"), encoding="utf-8"))["atualizado_em"]
from comp import *
from diagramas import fig

def s_regras():
    corpo = (
      '<p>Estas regras existem para que o histórico de cada lead e os números do Dash mostrem o que aconteceu de verdade. Quem trabalha pela página Hoje não precisa fazer nada diferente: tudo já é registrado no caminho certo. Quando alguém mexe direto no Agendor, a Bia ajuda a manter o combinado: reorganiza o que ficou fora do lugar e avisa, sem apagar histórico.</p>'
      + '<h3 class="mt">Regras de ouro</h3>'
      + grid([
        card("Tarefas", ul(["Tarefa de negócio sempre com o dono do negócio como responsável.", "Tarefa da cadência vence às 18h, em dia útil.", "Negócio aberto fora do SDR não fica sem tarefa.", "Tarefa de negócio ganho ou perdido é fechada."])),
        card("SDR", ul(["Ganho do SDR é qualificação, não venda.", "No Outbound, em regra, nada começa sozinho: só o botão Iniciar.", "Todo lead qualificado é distribuído, nem que seja para o próprio SDR.", "A distribuição é decisão do SDR, pela página Hoje: nenhuma regra automática por cidade ou região; a Bia não distribui sozinha (regra da gestão de 17/11/2026).", "Na página Hoje, a ação do SDR vale na hora e a tela nunca a mostra revertida por uma leitura atrasada; erro só quando o servidor confirma, com botão de repetir (regra da gestão de 17/11/2026; livro local de ações no ar na versão 2026-11-18.6B).", "Lead perdido, em regra, tem explicação.", "Ligação, em regra, tem resultado."])),
        card("Donos", ul(["A conta Sistema nunca é dona de negócio.", "Atribuição automática só para quem está ativo na equipe.", "Cada SDR só enxerga o que passou por ele.", "Com mais de um SDR, cada um só vê e só mexe nos negócios em que é o dono, e quem já via um registro nunca perde o acesso (os usuários permitidos só somam).", "O usuário de um SDR no Agendor é sempre Colaborador, nunca Administrador."])),
        card("Números e datas", ul(["A origem da empresa nunca muda nas voltas.", "Nas métricas, lead = só negócio do Arena (no dia a dia, lead é quem entra por anúncio, site, lista ou WhatsApp direto).", "Datas no formato dia/mês, em horário de Brasília."])),
        card("Processo", ul(["Mudou uma regra? Procure em todos os lugares onde ela aparece, inclusive este Ecossistema e a página Central.", "Nada vai ao ar sem a suíte de testes verde e sem auditoria independente quando a mudança é grande.", "Publicação só pelo roteiro único, com cópia de segurança antes. Servidor primeiro, página depois."])),
        card("Automação", ul(["Escreveu? Releia. Só se diz \"confirmado\" quando a leitura bate.", "Em simulação não há escrita nem WhatsApp.", "Se a leitura falhou, a automação não age.", "Cada tipo liga separado, com limite pequeno por padrão."])),
      ], 3)
      + '<h3 class="mt">O caminho da ligação</h3>'
      + '<p>A ligação é a tarefa mais importante da cadência. Cada ligação termina com o resultado registrado, e o time inteiro entende o que aconteceu.</p>'
      + fluxo([("A Bia cria a tarefa", "Ligar para quem decide, vence às 18h."), ("O SDR liga e registra na página Hoje", "Falou com quem decide, caixa postal, número errado...", "m"), ("Resultado guardado", "A página Hoje conclui a tarefa e escreve a nota no negócio.", "g")])
      + fluxo([("Concluiu direto no Agendor, sem resultado?", "Em 15 minutos a Bia devolve a tarefa à página Hoje, anula a concluída (o Dash não a conta) e avisa o SDR.", "x"), ("O SDR registra", "Ou escolhe \"Não houve ligação\", que fica anotado.", "g")])
      + ul(["Se a tarefa for apagada ou renomeada direto no Agendor, a Bia recria, restaura o nome e avisa. No máximo 3 devoluções da mesma ligação; na segunda, a gestão também recebe o aviso. Quem registrou pela página Hoje nunca recebe aviso."])
      + '<h3 class="mt">O caminho da perda</h3>'
      + fluxo([("O SDR escolhe o motivo", "E conta, em poucas palavras, o que aconteceu."), ("A Bia confere se está claro", "Pede mais detalhe se o texto for genérico, copiado ou sem sentido.", "m"), ("Perda registrada", "Com a explicação na nota do negócio.", "g")])
      + ul(["Só três motivos se explicam sozinhos: Já está sendo atendido(a)/cliente, Restrição de pagamento e Sem retorno. Os demais pedem uma frase curta. Em \"Duplicado\", informar qual é o negócio original.",
            "Perdido direto no Agendor: o lead aparece em vermelho no topo da página Hoje até o SDR contar o que houve; a gestão é avisada se passar de 24 horas. O lead nunca é reaberto.",
            "O lead só volta pela Recuperação depois da explicação."])
      + '<h3 class="mt">Mais proteções contra ação manual</h3>'
      + grid([
        card("Distribuição obrigatória", "<p>Sem distribuição, nenhuma automação age sobre o lead. Depois de duas horas, lembrete com a lista, até 3 leads por vez. O SDR que qualificou fica com acesso nos três níveis.</p>"),
        card("Dono sempre ativo", "<p>Tudo que a Bia atribui só vai para quem está ativo. Em dia útil, de manhã, ela procura negócios abertos cujo dono saiu da equipe ou que estão na conta Sistema e avisa. Não troca dono sozinha.</p>"),
        card("Cadência sem atalho", "<p>Tarefa pode ser adiada uma vez, até o próximo dia útil. Data empurrada direto no Agendor volta ao combinado. Lead arrastado para o fim antes da hora é devolvido. Nunca é fechado como \"Cadência esgotada\" sem cumprir a cadência.</p>"),
        card("Funil sem desvio", "<p>Lead movido à mão para outro funil volta à etapa de antes, com aviso. Excluir um negócio não dá para desfazer, mas a gestão e o SDR são avisados na hora. Congelar exige data (até 180 dias) e motivo; os dias congelados não contam.</p>"),
        card("Na dúvida, não mexe", "<p>O Pós-venda só ajusta data ou tarefa quando ninguém mexeu à mão. A garantia nunca troca o dono. Negócio congelado de propósito não gera cobrança.</p>"),
        card("Agendor sob limite", "<p>Nenhum lote administrativo (escrita ou varredura em massa) roda no Agendor entre 8h e 18h em dia útil. Em 07/12/2026 as rajadas de erro 429 derrubaram a página Hoje das 8h48 às 9h36. Resposta: sincronizador do Dash a cada 30 minutos em horário comercial (5 fora), no ar às 12h08 depois de varrer os vigias (o de 10h22 foi desfeito por alertar o vigia da Bia); fila do Agendor com prioridade (clique do SDR, leitura da página Hoje, Ana e Motor, varreduras e lotes); espelho coordenado das tarefas da página Hoje. Regras: mudar a cadência de um serviço exige varrer antes todos os vigias que o observam; filtro de data em /deals/{id}/tasks de no máximo 31 dias; observação de repasse só no formato único; /notify tem filtro de repetição (reenvio forçado só a pedido).</p>"),
        card("Regras de 07/12/2026 (tarde)", ul(["Toda contagem pública de lead ou loja é exata: nunca '<3', nunca oculta por máscara. A única proteção que fica é ocultar o valor em R$ de grupo com menos de 3 clientes.", "Atribuir representante nunca perde o clique: a intenção fica guardada e o segundo plano ou o vigia concluem; toda recusa deixa registro.", "Negócio e empresa podem ser renomeados pela administração em qualquer funil, no padrão 'Nome (N lojas)'.", "No computador da diretoria, uma bateria de testes por vez (8 GB de memória).", "Nunca afirmar que uma rota não existe sem procurar em todas as rotas.", "Antes de culpar o repositório por uma publicação travada do GitHub Pages, consultar o painel de status do GitHub."])),
        card("Listas e cadastros", "<p>Contato e telefone de lista vêm só do Agendor, nunca da Receita nem de planilha, quando o SDR mantém o cadastro. Cliente com mais de uma loja tem 1 cadastro por dono (agrupar por sócio e telefone antes de criar o lead); ainda pendente no gerador de listas.</p>"),
        card("Avisos longos", "<p>A Bia descarta mensagem repetida (semelhança de 60% ou mais em cerca de 1 hora). Lista longa vai em partes, cada uma com cabeçalho diferente.</p>"),
        card("Livro de mudanças", "<p>Toda mudança direta no Agendor nos leads do SDR (dono, etapa à mão, valor, tarefa da cadência apagada, funil, exclusão, congelamento) fica registrada com o quê, quando e em qual negócio. A gestão recebe um resumo agrupado, no máximo a cada 30 minutos. O livro registra e avisa; não desfaz o que não precisa.</p>"),
      ], 3))
    return sec("regras", "Plataforma", "Regras de ouro e proteções", "As regras que mantêm o histórico verdadeiro e as automações previsíveis.", corpo)

def s_seguranca():
    corpo = (
      '<p>O sistema foi feito para errar pouco e, quando errar, não piorar. Nenhuma senha, chave ou dado pessoal de cliente aparece neste guia.</p>'
      + '<h3 class="mt">O caminho de uma mudança até o ar</h3>' + fig("pipeline")
      + grid([
        card("Trava de segurança do ambiente", "<p>Um cinto de segurança no ambiente de desenvolvimento pede confirmação humana para ações sensíveis: gravar ou apagar segredos, escrever no Agendor, mandar mensagem a número que não seja o de teste da gestão, alterar a Meta, apagar em massa, mudar interruptores de emergência. <b>Publicar fora do roteiro único é bloqueado</b>.</p>", p="ok"),
        card("Deploy só pelo roteiro", "<p>A publicação do servidor só acontece pelo roteiro único, que exige a cópia de segurança, uma linha \"Varredura:\" dizendo o que foi conferido e uma linha \"Antirregressão:\". Sem elas, aborta. Ninguém contorna o roteiro.</p>", p="ok"),
        card("Auditoria independente", "<p>Um revisor separado lê o código sem poder alterá-lo e tenta quebrar a mudança: contradições entre regras, falhas silenciosas, limites da infraestrutura, volume de mensagens e formas de contornar o processo. Quem executa a mudança nunca audita a própria mudança. Os achados são conferidos no código, corrigidos com teste e a rodada seguinte revisa de novo.</p>", p="ok"),
        card("Antirregressão", "<p>Baseline de prints antes e depois com diff visual; conversas reais e fictícias como casos de teste; mutação das travas (quebrar de propósito para provar que o teste falha); teste de volta atrás; piloto antes de todos. Todo erro que escapou vira caso novo.</p>", p="ok"),
        card("Teste de fumaça", "<p>Depois de publicar, a versão no ar é conferida: o fluxo principal roda de ponta a ponta e a gestão recebe o resumo.</p>", p="ok"),
        card("Páginas: publicação protegida", "<p>O roteiro que publica uma página só roda se os testes passarem, leva somente o arquivo daquela página e aborta se o índice do repositório estiver vazio, se algum arquivo for apagado ou se a contagem de arquivos cair, antes ou depois do envio.</p>", p="ok"),
      ], 2)
      + '<h3 class="mt">Testes que protegem o futuro</h3>'
      + ul(["<b>Regras de negócio:</b> cada decisão tem casos de sucesso, de recusa e de erro.",
            "<b>Falhas do mundo real:</b> limite de chamadas, resposta perdida depois de gravar, leitura que falha, memória indisponível. A Bia nunca duplica nem finge que concluiu.",
            "<b>Comparação com a versão anterior:</b> a regra nova e a antiga rodam lado a lado para provar que uma melhoria não mudou o que não devia.",
            "<b>Horário e fuso:</b> datas testadas no fuso universal e no de Brasília.",
            "<b>Telas:</b> páginas abertas em navegador real, de celular a TV, claro e escuro, com prints olhados por uma pessoa.",
            "<b>Ambiente simulado:</b> os testes usam um Agendor e uma memória de mentira, com as peculiaridades reais. Nada de produção é tocado. Teste que envia WhatsApp usa só o número de teste da gestão."])
      + '<h3 class="mt">A varredura de todos os lugares</h3>'
      + '<p>Uma regra costuma morar em muitos lugares: código e testes, mensagens da Bia, páginas Hoje e Lista, Central, este Ecossistema, documentos e artefatos. Se um deles fica para trás, a regra antiga continua viva ou um texto passa a mentir. O roteiro de publicação não aceita a mudança sem a linha \"Varredura:\".</p>'
      + '<h3 class="mt">Mais proteções</h3>'
      + ul(["<b>Uma coisa de cada vez:</b> antes de criar algo, a Bia reserva o direito de fazer, para duas rotinas não agirem ao mesmo tempo.", "<b>Criação sem resposta:</b> a Bia procura se o negócio já existe antes de tentar de novo.", "<b>Aprovações e identidade:</b> avisos a representantes passam por aprovação e a identidade de quem pede cada ação é verificada.", "<b>Interruptores de emergência:</b> a gestão pode pausar a Bia inteira, só os avisos ou cada regra.", "<b>Segredos fora do código:</b> chaves e senhas ficam em cofre e nunca em páginas, documentos ou conversas.", "<b>Dados de clientes:</b> nenhum telefone, CNPJ ou nome de cliente é exibido em guias como este; pedido de não contatar é respeitado e registrado."]))
    return sec("seguranca", "Plataforma", "Segurança e engenharia", "Cinto de segurança, roteiro único de publicação, auditoria independente, antirregressão e fumaça.", corpo)

RESUMO_CAMADA = {
    "Nova tentativa": ["Falha passageira: repete com pausa crescente", "Aviso que falhou volta a cada 5 min, por até 24 h"],
    "Plano B": ["IA falhou: texto padrão seguro", "Voz falhou: voz reserva, depois texto", "Rota do Agendor bloqueada: rota alternativa"],
    "Só conta se saiu": ["\"Enviado\" só quando o WhatsApp aceitou", "Cada tentativa fica registrada"],
    "Falha da Meta na abertura da Ana": ["Reenvio por utilidade e tarefa humana em 24 h", "No ar desde 17/11/2026 (23h40); resultado em caso real a provar"],
    "Status visível": ["Fila por pessoa e avisos pendentes", "Saúde das rotinas na página Central e no Dash"],
    "Alerta sem barulho": ["Esgotou as tentativas: para e avisa a gestão", "Falha passageira só alerta na 2ª seguida"],
}

def camadas_cards(rows):
    cards = []
    for nome, texto, onde in rows:
        tops = RESUMO_CAMADA.get(nome, [texto])
        cards.append(card(nome, ul(tops) + f'<p class="peca-m">Onde aparece: {onde}</p>' + det("Texto completo", f'<p class="full">{texto}</p>')))
    return grid(cards, 3)

def s_observ():
    corpo = (
      '<p>Uma falha silenciosa é inaceitável. Cada ponto crítico tem um vigia, uma nova tentativa e um alerta para a gestão.</p>'
      + '<h3 class="mt">Do evento ao aviso enviado, passo a passo</h3>' + fig("avisos")
      + '<h3 class="mt">A camada de entrega</h3>'
      + camadas_cards([

        ["Nova tentativa", "Falha temporária é repetida com pausa crescente, com teto de tentativas. Aviso cujo envio falhou volta a cada 5 minutos por até 24 horas.", "Fila durável"],
        ["Plano B", "IA falhou: texto padrão seguro. Voz falhou: voz reserva e depois a da Bia, e por fim texto. Rota de saída do Agendor bloqueada: rota alternativa.", "Dentro da própria conversa"],
        ["Só conta se saiu", "\"Enviado\" só quando o WhatsApp aceitou.", "Registro de cada tentativa"],
        ["Falha da Meta na abertura da Ana", "Reenvio por utilidade e tarefa humana em 24 h: construído em 15/11/2026, não funcionou no caso real de 17/11/2026 e corrigido no pacote da Ana de 17/11/2026 (23h40): no ar; resultado em caso real ainda a provar (18/11/2026).", "Central e alerta à gestão"],
        ["Status visível", "Fila por pessoa, avisos pendentes e saúde das rotinas.", "Central e aba BIA do Dash"],
        ["Alerta sem barulho", "Se esgotar, a rotina para de insistir e avisa a gestão; falha passageira só alerta na segunda ocorrência seguida.", "WhatsApp da gestão"],
            ])
      + '<h3 class="mt">Os vigias</h3>'
      + grid([
        card("Avisos só à gestão (20/11/2026)", ul(["Erro de rotina em português, com botão para abrir a página Central; recusa do Agendor com o nome do negócio e botão para abrir no Agendor; Dash desatualizado; backup no máximo 1 por dia.", "Ana: conversas sem próximo toque com os nomes e botão Abrir Atendimento, ciclo de retornos explicado e resumo diário único da simulação.", "Lote 2 (20/11/2026): 18 avisos reescritos no mesmo formato; 11 avisos de ruído (tudo certo, voltou ao normal) ficam atrás de uma chave desligada, e ligada viram linha do bloco do dia das 18h05.", "Conversas paradas da Ana: título direto, nome ou telefone, parada há N dias e uma etiqueta fixa (só mandou um oi ou o texto do botão, mandou áudio ou arquivo, escreveu uma mensagem, ainda não escreveu); a fala do lead nunca aparece no aviso; desde 22/11/2026 (17h31) vai só à gestão, 1 por dia, e traz o botão \"Abrir a lista\" para a página Central (filtro Sem próximo toque); se o envio com botão falhar, reenvia em texto simples só à gestão ou tenta no ciclo seguinte (antes: no máximo 4 por 24 h).", "Conferência dos leads do site: quem tem abertura agendada só alerta 15 minutos depois do horário marcado.", "O SDR só recebe os avisos de sempre, das 7h às 21h; nenhum destinatário novo."])),
        card("Dados e rotinas", ul(["Negócio sem tarefa, cadastro incompleto, funil errado, duplicados, tarefa duplicada e congelados.", "Se os avisos do Agendor pararam de chegar, a Bia passa a conferir a cada 2 minutos até normalizar.", "Sincronização do Dash: alerta se parar por mais de 15 minutos."])),
        card("Infraestrutura", ul(["Agendor e automações do n8n nas últimas 24 horas, batimento cardíaco e autoteste.", "Webhook do número da Ana na Meta, a cada 5 minutos.", "Backups: alerta se uma parte passar de 30 horas sem sucesso."])),
        card("Coerência", ul(["Auditor de coerência: lê o que a Bia disse e confere no Agendor se foi feito de verdade; divergência vai à gestão.", ])),
        card("Custo", ul(["Dash, aba Agentes: gasto por modelo, por lead novo, por qualificado e projeção do mês.", "Alerta de custo diário e mensal."])),
      ], 2)
      + aviso("Limites declarados", ul(["Entrega recusada pela Meta, nos avisos da Bia: ainda sem reenvio automático (planejado).", "Reenvio por utilidade da abertura da Ana: no ar desde 17/11/2026 (23h40); resultado em caso real a provar.", "O custo real da Bia ainda não é medido por completo.", "A conferência do Agendor só vê tarefas abertas há menos de 31 dias nas buscas por filtro."]), "w"))
    return sec("observ", "Plataforma", "Observabilidade e entrega de avisos", "Vigias, nova tentativa, plano B e status visível na página Central.", corpo)

def s_duvidas():
    faq = [
      ("Por que meu lead não apareceu na página Hoje?", "Use a busca geral no topo: ela procura nos dois funis do SDR por nome, pessoa, CNPJ, telefone, número do negócio ou cidade. Na fila de espera o lead só aparece em \"Começar leads novos\". Lead que entrou depois das 17h30 só começa no próximo dia útil. Se ele não está em um funil do SDR, a página Hoje não o mostra."),
      ("Posso reabrir um lead que ganhei por engano?", "Sim: \"Reabrir lead\" e \"Tirar o Ganho e reabrir\", enquanto o lead ainda não foi entregue ao Arena. Depois do repasse, a Bia não desfaz."),
      ("Por que um lead perdido voltou para a fila?", "É uma das voltas ao SDR. A etiqueta no cartão e a caixa \"De onde veio este lead\" explicam. Ele só começa quando o SDR clica Iniciar."),
      ("Por que a Bia devolveu uma ligação para a página Hoje?", "Porque a ligação foi concluída ou apagada direto no Agendor sem dizer como foi. Abra a página Hoje: se ligou, conclua dizendo o resultado; se não ligou, toque em \"Não houve ligação\"."),
      ("Por que um lead perdido aparece em vermelho?", "Porque foi perdido sem explicação. Escreva em uma frase curta o que aconteceu. O lead continua perdido."),
      ("Por que não chegou a cobrança ao representante?", "O aviso precisa da aprovação da gestão, respeita o intervalo de 20 minutos entre avisos, só sai em dia útil e as cobranças começam às 9h. Lead ainda não distribuído também não gera cobrança."),
      ("A Ana pode prometer preço ou prazo?", "Não. Ela não fala preço, desconto, bonificação nem resultado garantido, e não promete que a Life B fará implantação ou reposição na loja."),
    ]
    gl = [["Agendor", "O sistema de clientes, negócios, tarefas e funis."], ["Ana", "A SDR Inbound virtual do WhatsApp."], ["Bia", "A assistente de operação, que escreve no Agendor e avisa a equipe."],
      ["SDR", "Quem faz o primeiro contato e qualifica o lead."], ["Representante (closer)", "Vendedor de campo: atende a carteira e fecha a venda."], ["Gestão", "Quem aprova, pausa e acompanha o conjunto."],
      ["Lead", "Negócio do Arena."], ["Qualificado", "Lead aprovado pelo SDR e entregue ao Arena (Ganho no SDR)."], ["Cadência", "Sequência de contatos em dias úteis."], ["Dia útil", "Segunda a sexta, sem feriado."],
      ["Fila de espera", "Leads do Outbound sem tarefa, esperando o Iniciar."], ["Fim da cadência", "Etapa depois da última tentativa; três dias úteis antes do fechamento automático."], ["Cadência esgotada", "Motivo usado só pela Bia para quem nunca respondeu."],
      ["Distribuir", "Escolher quem fica com o lead qualificado: um representante ou o próprio SDR."], ["Simulação", "A automação só observa e relata, sem escrever."], ["Com aprovação", "A automação só age depois que a gestão aprova."],
      ["Janela de 24 horas", "Período em que o WhatsApp permite resposta livre, contado da última mensagem do lead."], ["Webhook", "Aviso automático que um sistema manda a outro quando algo acontece."],
      ["RFM", "Recência, frequência e valor de compra do cliente."], ["LTV", "Quanto o cliente vale ao longo do tempo."], ["CNPJ", "Número da empresa na Receita Federal."], ["ERP", "Sistema de faturamento e pedidos da empresa."]]
    corpo = (
      '<h3>Perguntas frequentes</h3>' + "".join(det(q, f"<p>{a}</p>") for q, a in faq)
      + '<h3 class="mt">Quando entrar um novo SDR</h3>'
      + '<p>O sistema já está preparado para vários SDRs: cada um terá a própria página Hoje (projetojlbv.com.br/hoje/ seguido do nome) e só enxerga os leads em que é o dono. Veja a seção Vários SDRs.</p>'
      + ul(["A equipe técnica cadastra o SDR com um comando único (nome, telefone e conta no Agendor), com simulação antes, conferência depois e opção de desfazer.", "As regras de ligação com resultado, perda com explicação e dono ativo cobrem o novo SDR depois do cadastro.", "Ele passa a aparecer na lista de distribuição, com a opção \"Fico com este lead\".", "Se ele também vender, o painel de vendas dele é criado à parte."])
      + aviso("Situação atual: segundo SDR cadastrado, Sucesso do Cliente desligado", "A estrutura para vários SDRs está no ar e o segundo SDR já está cadastrado (30/11/2026). O fluxo do Sucesso do Cliente (qualificar cliente inativo para a Reativação) está no servidor desde 01/12/2026, desligado por chave, e nenhuma lista foi movida para ele. Para o SDR padrão tudo funciona como sempre.", "w")
      + '<h3 class="mt">Glossário</h3>' + tabela(["Termo", "Quer dizer"], gl, "", "Glossário"))
    return sec("duvidas", "Referência", "Dúvidas, novo SDR e glossário", "Respostas rápidas e o vocabulário da operação.", corpo)

import re as _re
def vis(v):
    """Versão para o leitor: identificadores técnicos de commit ficam só em HISTORICO.md e versoes.json."""
    return "Versão registrada no histórico interno" if _re.search(r"(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])\b[0-9a-f]{8}\b", v) else v

def s_versoes():
    import json, os
    d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "versoes.json"), encoding="utf-8"))
    rows = []
    for x in d["sistemas"]:
        v = x["verif"]
        est = pill("ok", "No ar") if x["estado"] == "no ar" else pill("te", "Em implantação")
        vf = "<ul class=\"vf\">" + "".join(f"<li><b>{k.capitalize() if k!='fumaca' else 'Fumaça'}:</b> {val}</li>" for k, val in v.items()) + "</ul>"
        rows.append([x["nome"], f"<b>{vis(x['versao'])}</b>" + (f"<br><span class=\"muted\">{x['nota']}</span>" if x["nota"] else ""), x["data"], est + "<br><span class=\"muted\">Fonte: " + x["fonte"] + "</span>", vf])
    ciclo = passos([("Varredura de todos os lugares", "A regra mudada é procurada no código, nas mensagens, nas páginas, na página Central, neste Ecossistema e nos documentos. O roteiro exige a linha \"Varredura:\"."),
        ("Testes", "Suíte principal (cerca de 12 mil verificações) e suítes dos módulos; nas páginas, testes de tela em navegador real, 5 larguras e dois temas."),
        ("Auditoria independente", "Revisor separado, que não corrige o próprio achado, tenta quebrar a mudança. Em páginas, inclui auditoria visual olhando os prints."),
        ("Antirregressão", "Linha \"Antirregressão:\" obrigatória: baseline, conversas reais como casos, mutação das travas, volta atrás testada."),
        ("Publicação pelo roteiro único", "Com cópia de segurança antes. Servidor primeiro, página depois."),
        ("Fumaça", "Depois de publicar, confere a versão no ar e roda o fluxo principal; a gestão recebe o resumo."),
        ("Rollback", "A versão anterior fica guardada e a volta atrás é testada. Registrada aqui, junto da versão e da data.")])
    corpo = (aviso("De onde vêm estes números", "Quando dá, a versão é lida ao vivo (rota de versão ou lista de versões do servidor). Quando não dá, vem do arquivo de dados desta página, atualizado pelo roteiro de deploy de cada sistema. \"A registrar\" significa que a leitura ainda não existe: nada é inventado. Posição de " + d["atualizado_em"] + ".", "n")
      + tabela(["Sistema", "Versão em produção", "Último deploy", "Estado", "Checklist de verificação do último deploy"], rows, "ver", "Versão de cada sistema e verificações do último deploy")
      + '<h3 class="mt">Deploys recentes e o que foi verificado em cada um</h3>' + tabela_curta(["Sistema", "Data", "Verificações"], [[x["sistema"], x["data"], "<ul class=\"vf\">" + "".join(f"<li><b>{k}:</b> {x[k]}</li>" for k in ("varredura", "testes", "auditor", "fumaca", "rollback")) + "</ul>"] for x in d.get("deploys", [])], "ver", "Deploys recentes")
      + '<h3 class="mt">O que se verifica em todo deploy</h3>' + ciclo
      + grid([card("Atualização automática pelo deploy", "<p>O roteiro de deploy de cada sistema chama a atualização do arquivo de versões depois de publicar (versão, data e resultado de cada verificação) e remonta esta página. Hoje o comando existe; ligá-lo em cada roteiro de deploy é o próximo passo.</p>", p="pl"),
              card("Documentação de cada verificação", "<p>Cada deploy deixa registro: o que foi varrido, quais testes rodaram e o resultado, quem auditou e o veredito, o resultado da fumaça e como voltar atrás. Os registros ficam nos documentos do projeto e as linhas de resumo aparecem aqui.</p>", p="ok")], 2)
      + '<h3 class="mt">Histórico de versões desta página</h3>' + tabela_curta(["Versão", "Data", "O que mudou"], [
        [VERSAO, "16/12/2026", "Estado de 16/12/2026: a página Hoje esconde o lead congelado direto no CRM (Bia 1270f2c4, 11h50); botão Congelar, lista Congelados, Descongelar, tarefas levadas ao dia da volta com nota, volta automática, chave de emergência e sem alarme de atraso para lead novo congelado (Bia 1127ab69, 13h31); lista de congelados lida do servidor no máximo a cada 5 minutos e a rotina que inicia leads sempre lê a lista atualizada (Bia 924e4dba, 13h49). Lista Congelados com os dados do lead e link Abrir no CRM: no ar às 15h40 (Bia 2e6e2976)."],
        ["2026-12-07.5", "07/12/2026", "Estado de 07/12/2026 (tarde): Bia com atribuição de representante que nunca perde o clique, recusas com registro e renomeação de negócio e empresa pela administração (15h33); página Hoje com empresa em raia única e campo salvo protegido (15h30 e 17h36); Central com selo Qualificada pela Ana (16h16); Painel do representante que mostra o guardado no aparelho (16h29); Sucesso do Cliente com contagens exatas (17h23 a 17h27); regras e pendências registradas. (Versão 2026-12-07.4 e anteriores seguem abaixo.)"],
        ["2026-12-07.4", "07/12/2026", "Estado de 07/12/2026 (início da tarde): pacote do expediente no ar (Bia, Ana, sincronizador do Dash a 30 minutos em horário comercial, página Hoje com faixa única de estado, Sucesso do Cliente); fila do Agendor com prioridade ligada; observação de repasse em formato único; regras e pendências registradas."],
        ["2026-12-07.3", "07/12/2026", "Estado de 07/12/2026 (fim da manhã): sincronizador do Dash voltou à versão anterior às 10h51; painel Como é calculado; regra de varrer todos os vigias antes de mudar cadência."],
        ["2026-12-07.2", "07/12/2026", "Estado de 07/12/2026 (manhã): Painel do Representante (página Sucesso do Cliente do representante, rota /cs ao vivo, CNPJ nunca sai) e sincronizador do Dash (30 minutos em horário comercial, 5 fora; incidente de limite de chamadas do Agendor); regras novas (sem lote administrativo de 8h às 18h, dado de lista só do Agendor, 1 cadastro por dono, filtro de mensagem repetida da Bia); pendências abertas registradas (Dash aba Sucesso, Recesso fase 1, Ana onda 3, caixa Como é calculado). (Versão 2026-12-07.1 e anteriores seguem abaixo.)"],
        ["2026-12-07.1", "07/12/2026", "Estado de 07/12/2026 (madrugada): Ana onda 2 do roteiro no ar (07a139af, 00h20: abertura sem pedir nome, portão do primeiro pedido aposentado, rede de segurança, 1ª resposta em 45 a 75 s, toques amarrados à última pergunta); Bia f671d815 (00h27: Central para 2 SDRs com identidade e botão Solicitar contato ao representante com chave desligada); Central ceb3aadd (00h30: início novo, Usuários com identidade do SDR); Hoje 99560ccc (00h10: venda direta e botão na página mestra); Sucesso do Cliente c3ad62e3 publicada e auditor concluído; Sucesso do Cliente do segundo SDR corrigido para ligado; regras novas de 07/12/2026 (venda direta conta como qualificado, inadimplência só pela planilha de 04/12/2026, só o SDR padrão escreve nas conversas da Ana, botão de contato só com chave; recesso e férias aguardando aprovação, BIA_KILL não para os crons). (Versão 2026-12-06.4 e anteriores seguem abaixo.)"],
        ["2026-12-06.4", "06/12/2026", "Estado de 06/12/2026 (noite): Ana com a onda 1 das 20 decisões do dono no ar (parar encerra tudo, descarte reabrível, compra pede CNPJ e decisor, teto de 12 trocas, divulgação repetida, 1º contato barrado em 24 h, assunto não lojista); onda 2 em preparação; venda direta do SDR de Sucesso do Cliente no ar na Bia, na página Hoje e no Dash (discriminada em LTV e em Qualificados); aviso Hoje lenta; página Sucesso do Cliente rodada 2 publicada (auditor final em curso)."],
        ["2026-12-06.3", "06/12/2026", "Estado de 06/12/2026 (fim de tarde): salvar campos otimista da página Hoje LIGADO, só Salvo no clique, relatório completo à diretoria quando a conferência não bate; sincronizador do Dash gravando só o que mudou."],
        ["2026-12-06.2", "06/12/2026", "Estado de 06/12/2026 (tarde): página Hoje com clique instantâneo no Salvar; sincronização dos negócios do Dash gravando só o que mudou (corte da fatura da Cloudflare); Bia com salvar campos otimista pronto e desligado por chave."],
        ["2026-12-06.1", "06/12/2026", "Estado de 06/12/2026: Bia (salvar campos otimista pronto e desligado por chave; aviso de venda fechada à diretoria) e página Hoje (resposta otimista na tela, proteção contra leitura atrasada, aviso de conferência com Tentar de novo)."],
        ["2026-12-04.1", "04/12/2026", "Estado de 04/12/2026: Bia (observação do SDR obrigatória no Ganho do Sucesso do Cliente; card ao representante com telefone fixo e sem Etapa; busca da página Hoje com ganhos e perdidos do próprio SDR; aviso de venda fechada à diretoria a cada venda pela raia Closer, em segundo plano), página Hoje (janela do Ganho da Reativação pede a Observação do SDR; botão da venda em verde; textos da raia Closer para Arena e Reativação) e página Sucesso do Cliente clicável (gaveta cifrada por loja, rotas do representante com data, filtro por rota)."],
        ["2026-12-02.1", "02/12/2026", "Estado de 02/12/2026: Bia (Subir lista: o aviso ao SDR traz o link da página Hoje do próprio responsável; contato que já existia na conta de outro SDR ganha acesso do responsável antes do negócio, que nasce com o dono certo; título repetido e renomeação de empresa para nome já existente sem alerta à diretoria) e Ana (pergunta do decisor em uma frase só, trava determinística contra a pergunta composta)."],
        ["2026-12-01.1", "01/12/2026", "Estado de 01/12/2026:Sucesso do Cliente do segundo SDR (qualificar cliente inativo cria o negócio na Reativação, nunca no Arena, com representante ou com ele; limite diário e fila de cards; página Hoje do segundo SDR sem as raias da Ana e com Closer; cadência própria), no ar e desligado por chave; segundo SDR cadastrado; Bia de 01/12/2026 (09h36), Ana de 30/11/2026 (14h58) e página Hoje 2026-12-01.1 lidas ao vivo; Central com Marcar perdido registrada. Seção Vários SDRs atualizada."],
        ["2026-11-30.1", "30/11/2026", "Estado de 30/11/2026: nova seção Vários SDRs (como o segundo SDR entra sem misturar leads, cota, avisos nem visibilidade; roteiro de cadastro; regras do dono de 29/11/2026 e 30/11/2026; o que ainda é fixo no SDR padrão e por quê; fases e publicações da Bia de 29/11/2026 e 30/11/2026); uma página por SDR na página Hoje; Bia 30/11/2026 (00h24) no ar e dormente até o cadastro; checklist e estado atualizados. Versões lidas ao vivo."],
        ["2026-11-24.1", "24/11/2026", "Estado de 24/11/2026: Ana com idioma do lead, \"queria uma informação\", sem dizer que viu perfil ou site, promessa barrada em qualquer idioma, CNPJ que o lead não mandou, sentinela com juiz tolerante, erro 131026 reconhecido por todas as falhas e toques só a quem conversou (despedida após não obrigada pronta e desligada); Bia com 429 do Agendor sem falso alarme e nota roxa de origem lida da nota do Agendor; página Hoje com refino visual e nota roxa; pacote da página Central pronto e NÃO publicado; regras: a Ana nunca cria negócio no Arena, a Observação do SDR é do SDR e a página Central só publica de 9h às 19h; decisões D121 a D132. Versões lidas ao vivo."],
        ["2026-11-22.1", "22/11/2026", "Estado de 22/11/2026: Ana repassa quem quer comprar, avisa a gestão de lead que escreve depois de encerrada, sentinela com texto aprovado e aviso das paradas apontando para a página Central; Bia com GS Engage desligado por padrão, aviso de conversa reaberta entregue, conferência dos leads sem falso alarme e backup completo; limites conhecidos registrados. Versões lidas ao vivo."],
        ["2026-11-21.1", "21/11/2026", "Estado de 21/11/2026 (madrugada): Ana com rotinas internas sem teto silencioso, sentinela com ponto de partida, que aguenta queda do servidor e com perda de alerta visível; Bia com a lista de conversas sem próximo toque; página Central com \"Mostrando N de M conversas\", Carregar mais e filtro Sem próximo toque. Versões lidas ao vivo."],
        ["2026-11-20.1", "20/11/2026", "Revisão geral contra o sistema no ar em 20/11/2026 (arte e regras). Arte: rótulo de seta sempre colado à sua própria seta, no computador e no celular (antes, nas cadências, \"qualifica\" caía sobre a seta de Perdido e, no celular, rótulos ficavam longe da seta); jornada do lead com Repasse da Ana e sem sugerir que perdido vira qualificado; teste novo que mede colisões no navegador. Regras: repasse blindado, lead do closer com controle completo, Reativação só com Serasa, Central versão final, origem do Dash, vigia do repasse em modo simulado."],
        ["2026-11-19.1", "19/11/2026", "Página mais larga, sem cabeçalho alto e com índice recolhível (tecla M); textos longos viram resumo com \"Ver mais\"; estado por peça em fichas com selo, versão, data e linha do tempo; figura dos 4 jeitos de entrada e dos 3 papéis (a Ana atende o inbound; lista é do SDR humano); representante e closer são o mesmo papel; botão Tela cheia (tecla F) com aviso quando o navegador recusa. Estado das peças atualizado em 19/11/2026 (Ana, Bia, Hoje e Central)."],
        ["2026-11-17.3", "17/11/2026", "Estado de 17/11/2026 (noite): página Hoje 17.5 e servidor da página Hoje no ar; página Central publicada (janela de 24 h, formulário, repasse, Passar ao SDR sem travar a tela); Dash com faixa de dados congelados e rosca sem corte no ar; servidores da Ana (23h40) e da Bia (23h51) no ar à noite; fase 2 do Dash em correção, com selo próprio; regras da gestão de 17/11/2026 (ação do SDR instantânea, arquivar com volta automática, distribuição manual, topo recolhível); slides novos de como o SDR e a equipe veem as páginas Hoje e Central."],
        ["2026-11-17.2", "17/11/2026", "Estado de 17/11/2026 (04h30): repasse manual da página Central e ficha com início agendado no ar no servidor; contador de chamadas ao Agendor e nota única de repasse preparados e desligados; página Central em implantação (9h às 19h)."],
        ["2026-11-17.1", "17/11/2026", "Estado atualizado para 17/11/2026 (Ana-2a, página Hoje e pacote da página Central em implantação); versões da Ana e da Bia atualizadas; textos sobre a ponte e a página Central ajustados ao que o código garante."],
        ["2026-11-16.2", "16/11/2026", "Rodada 2: seção e slides \"Quem é quem\" (glossário em linguagem simples); modo apresentação com todos os capítulos da página (índice navegável pela tecla G, fluxogramas encaixados em partes, texto que se ajusta sozinho); pacote 1 da Ana e limpeza de avisos da Bia no ar; Central nova ainda em implantação; cópia automática de avisos ao gestor desligada; sem códigos técnicos e contagens voláteis."],
        ["2026-11-16.1", "16/11/2026", "Página atualizada para 16/11/2026: funis Ana, SDR Inbound e Arena (a Ana ganha ao qualificar e o SDR Inbound nasce na etapa Ana qualificou), Hoje sem travas de horário, pacote da Ana no ar, Central nova em implantação, futuros marcados como planejado; novo modo apresentação em slides (tela cheia, sem rolagem, celular em pé); estado por componente em estado.json e data de atualização na página."],
        ["2026-11-15.1", "15/11/2026", "Versões reais de Ana, Bia e Central (lidas do servidor e do git); camada de entrega da Ana no ar; datas alinhadas a 15/11/2026; restaurados o mapa de infraestrutura, a grade de horários dos resumos e a nota do GS Engage legado; Hoje release 1 no ar; registro de deploys e verificações."],
        ["2026-11-14.1", "14/11/2026", "Página refeita, com fluxogramas, modo apresentação, status e checklist."],
        ["2026-11-09", "09/11/2026", "Versão anterior, de 20 seções."]], "", "Histórico"))
    return sec("versoes", "Plataforma", "Versões e verificações por deploy", "A versão de cada sistema, a data do último deploy e o checklist que foi feito.", corpo)

def s_sobre():
    corpo = (
      '<h3>Versão desta página</h3>'
      + f'<p><b>Versão {VERSAO}</b>, de {DATA_V}. A cada entrega que muda uma regra, um processo, uma automação ou o status de algo, esta página é atualizada, o número da versão sobe e uma linha é acrescentada abaixo. O histórico completo fica guardado junto do código da página.</p>'
      + tabela_curta(["Versão", "Data", "O que mudou"], [
        [VERSAO, "01/12/2026", "Estado atualizado em 01/12/2026: Sucesso do Cliente dentro da seção Vários SDRs (ver o histórico completo na seção Versões)."],
        ["2026-11-30.1", "30/11/2026", "Estado atualizado em 30/11/2026: seção Vários SDRs (ver o histórico completo na seção Versões)."],
        ["2026-11-24.1", "24/11/2026", "Estado atualizado em 24/11/2026 (ver o histórico completo na seção Versões)."],
        ["2026-11-22.1", "22/11/2026", "Estado atualizado em 22/11/2026 (ver o histórico completo na seção Versões)."],
        ["2026-11-21.1", "21/11/2026", "Estado atualizado em 21/11/2026."],
        ["2026-11-20.1", "20/11/2026", "Revisão geral de arte e de regras contra o sistema no ar. Estado atualizado em 20/11/2026."],
        ["2026-11-19.1", "19/11/2026", "Página larga, cabeçalho mínimo, índice recolhível (tecla M), fichas por peça, figura dos 4 jeitos de entrada e 3 papéis, botão Tela cheia (tecla F). Estado atualizado em 19/11/2026."],
        ["2026-11-17.3", "17/11/2026", "Estado de 17/11/2026 (noite): página Hoje 17.5 e servidor da página Hoje no ar; página Central publicada (janela de 24 h, formulário, repasse, Passar ao SDR sem travar a tela); Dash com faixa de dados congelados e rosca sem corte no ar; servidores da Ana (23h40) e da Bia (23h51) no ar à noite; fase 2 do Dash em correção, com selo próprio; regras da gestão de 17/11/2026 (ação do SDR instantânea, arquivar com volta automática, distribuição manual, topo recolhível); slides novos de como o SDR e a equipe veem as páginas Hoje e Central."],
        ["2026-11-17.2", "17/11/2026", "Estado de 17/11/2026 (04h30): repasse manual da página Central e ficha com início agendado no ar no servidor; contador de chamadas ao Agendor e nota única de repasse preparados e desligados; página Central em implantação (9h às 19h)."],
        ["2026-11-17.1", "17/11/2026", "Estado atualizado para 17/11/2026 (Ana-2a, página Hoje e pacote da página Central em implantação); versões da Ana e da Bia atualizadas; textos sobre a ponte e a página Central ajustados ao que o código garante."],
        ["2026-11-16.2", "16/11/2026", "Rodada 2: seção e slides \"Quem é quem\" (glossário em linguagem simples); modo apresentação com todos os capítulos da página (índice navegável pela tecla G, fluxogramas encaixados em partes, texto que se ajusta sozinho); pacote 1 da Ana e limpeza de avisos da Bia no ar; Central nova ainda em implantação; cópia automática de avisos ao gestor desligada; sem códigos técnicos e contagens voláteis."],
        ["2026-11-16.1", "16/11/2026", "Página atualizada para 16/11/2026: funis Ana, SDR Inbound e Arena (a Ana ganha ao qualificar e o SDR Inbound nasce na etapa Ana qualificou), Hoje sem travas de horário, pacote da Ana no ar, Central nova em implantação, futuros marcados como planejado; novo modo apresentação em slides (tela cheia, sem rolagem, celular em pé); estado por componente em estado.json e data de atualização na página."],
        ["2026-11-15.1", "15/11/2026", "Versões reais de Ana, Bia e Central (lidas do servidor e do git); camada de entrega da Ana no ar; datas alinhadas a 15/11/2026; restaurados o mapa de infraestrutura, a grade de horários dos resumos e a nota do GS Engage legado; Hoje release 1 no ar; registro de deploys e verificações."],
        ["2026-11-14.1", "14/11/2026", "Página refeita: seções navegáveis, status e checklist honestos, fluxogramas com tema claro e escuro, a página Central e suas conexões, modo apresentação e tela cheia, posição preservada ao atualizar e nenhum nome de pessoa. Entra o que mudou desde 09/11/2026: Ana com apresentação em capítulos, Bia com funil da Ana por nome, folga e vínculo de empresa, os 3 destinos, observabilidade e entrega garantida."],
        ["2026-11-09", "09/11/2026", "Versão anterior: 20 seções com vocabulário, funis etapa por etapa, cadência, Hoje e Lista, regras, voltas ao SDR, Bia, Dash, Painel do Representante, Ana, camada do Agendor, testes e segurança."],
      ], "", "Histórico de versões")
      + '<h3 class="mt">Sobre este guia</h3>'
      + '<p>Este guia reflete o sistema em <b>'+DATA_V+'</b>. Regras e prazos podem mudar depois. Em caso de dúvida, o que está ao vivo (aba BIA do Dash e o Agendor) vale mais do que este texto. A cada mudança de regra, esta página é atualizada junto.</p>'
      + '<h3 class="mt">Modo apresentação e tela cheia</h3>'
      + '<p>Toque em <b>Apresentar</b> no topo da página para ver a apresentação em slides: tela cheia, sem rolagem, no computador, no projetor, no tablet e no celular (em pé ou deitado). Os slides se ajustam sozinhos a qualquer tela.</p>'
      + tabela(["Tecla ou gesto", "O que faz"], [
        ["Seta para a direita, Espaço ou Page Down", "Próximo slide"], ["Seta para a esquerda ou Page Up", "Slide anterior"], ["Home e End", "Primeiro e último slide"],
        ["F", "Entra e sai da tela cheia"], ["T", "Alterna o tema claro e escuro"], ["Esc", "Sai da apresentação"],
        ["Deslizar (celular e tablet) ou clicar nas bordas", "Muda de slide"], ["Barra inferior e bolinhas laterais", "Anterior, próximo, tema, tela cheia, sair e ir a um slide"],
      ], "", "Atalhos do modo apresentação")
      + ul(["O indicador mostra o slide atual e o total, e a barra no alto mostra o progresso.", "Se você atualizar a página, ela volta para o mesmo slide (endereço #slide-3, por exemplo).", "O estado de cada componente (no ar, em implantação, planejado) e a data de atualização saem do arquivo estado.json, o mesmo que alimenta os slides."])
      + '<h3 class="mt">Navegação</h3>'
      + ul(["No computador, o índice fica à esquerda; no celular, no botão Menu.", "A busca do índice filtra as seções que contêm o termo.", "Tema claro, escuro ou automático pelo botão de tema no topo.", "Os desenhos dos fluxos se ajustam: versão larga no computador e versão em coluna no celular."]))
    return sec("sobre", "Referência", "Sobre esta página e o modo apresentação", "Como usar, atalhos e o que esta página garante.", corpo)
