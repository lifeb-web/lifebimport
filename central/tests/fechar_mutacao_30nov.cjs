// Mutação do bloco FECHAR (30/11): cada mutante altera UMA regra em central/index.html e o jsdom (fechar_jsdom_30nov.cjs) TEM de falhar. Rodar: node central/tests/fechar_mutacao_30nov.cjs
const fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
const H = path.join(__dirname, "..", "index.html"); const html = fs.readFileSync(H, "utf8"); const T = path.join(__dirname, "fechar_jsdom_30nov.cjs");
const M = [
  ["motivo da perda deixa de ser obrigatório", "if(!mk){er.textContent='Escolha o motivo da perda.';return;}", "if(false){return;}"],
  ["lote em blocos de 50 (Agendor 429)", "FE_LOTE_MAX=5,", "FE_LOTE_MAX=50,"],
  ["equipe atendendo sem confirmar", "if((es.equipe||es.repassada)&&ckE&&!ckE.checked){", "if(false){"],
  ["pausada sem confirmar", "if(es.pausada&&ckP&&!ckP.checked){", "if(false){"],
  ["fechado não sai da lista Sem próximo toque", "P.itens=P.itens.filter(function(x){return x.fone!==fone;});if(P.map)delete P.map[fone];", ""],
  ["erro tratado como sucesso", "if(ar.ok){fecharModal();var ag=feAgendorTxt", "if(true){fecharModal();var ag=feAgendorTxt"],
  ["sem pausa entre blocos", "rel.feitos=Math.min(i+bloco.length,tot);if(i+FE_LOTE_MAX<fones.length)await feEspera(pausa);}", "rel.feitos=Math.min(i+bloco.length,tot);}"],
  ["falha no meio do lote continua às cegas", "rel.interrompido=true;break;}", "rel.interrompido=true;}"],
  ["pausadas marcadas por padrão", "if(x.elegivel&&(!x.pausada||FE_L.confPausadas))FE_L.sel[x.fone]=true;", "if(x.elegivel)FE_L.sel[x.fone]=true;"],
  ["checkbox de quem fica de fora liberado", "cb.disabled=!livre;", "cb.disabled=false;"],
  ["lote liberado para qualquer perfil", "return p==='robert'||p==='admin';", "return true;"],
  ["simulação sempre pede pausadas", "(FE_L.pausadas?'&incluirPausadas=1':'')", "'&incluirPausadas=1'"],
  ["execução sempre confirma pausadas", "confirmarPausadas:FE_L.pausadas&&FE_L.confPausadas}", "confirmarPausadas:true}"],
  /* 13/12/2026: o ganho foi LIGADO (Robert #5786) e passa por axGanho; os mutantes agora vigiam o desvio e a flag */
  ["Marcar ganho volta ao fechar antigo (sem axGanho)", "if(resultado==='ganho'&&feGanhoLigado()){axGanho(fonePar);return;}", ""],
  ["Marcar ganho desligado sem querer", "var FE_GANHO_LIGADO=true;", "var FE_GANHO_LIGADO=false;"],
  ["axFechar('ganho') abre mesmo com a flag desligada", "if(resultado==='ganho'&&!feGanhoLigado()){", "if(false){"],
  ["menu mostra Marcar ganho sem a flag", "(feEstado(v).fechada||!feGanhoLigado()?'-'", "(feEstado(v).fechada?'-'"],
  ["botão não desliga ao enviar", "cf.disabled=true;vo.disabled=true;var rot0", "var rot0"],  // (o mutante 'tirar só o guarda enviando' é EQUIVALENTE: acaoManual já barra o 2º pedido pela chave ACAO_VOO)
  ["sem conferência quando a resposta se perde", "conferir:function(){return feConferir(fone,resultado);}", "conferir:null"],
  ["ganho leva motivo", "if(perdido)corpo.motivo=mot;", "corpo.motivo=mot;"],
  ["ficha não é refeita depois de fechar", "AT.conv=null;await atBuscarConversa();atDesenharChat(false);}}catch(e){}\n  try{if(S.aba==='atend')atDesenharLista();}", "}}catch(e){}\n  try{if(S.aba==='atend')atDesenharLista();}"],
  ["órfãos com erro mostra número", "if(r.status===200&&j.ok){var d=j.detalhe||{};", "if(true){var d=j.detalhe||{};"],
  ["simulação com Agendor falho sem aviso", "if(s.crmFalhou){", "if(false){"],
  ["dias sem validação", "function feDiasOk(d){var n=Number(d);return Number.isInteger(n)&&n>=1&&n<=60?n:null;}", "function feDiasOk(d){return Number(d)||5;}"],
  ["desfazer sem aviso de toques", "NÃO voltam sozinhos", "voltam sozinhos"],
  ["Marcar perdido some da ficha", "bp.id='feBtnPerdido';", "bp.id='x1';"],
  ["lote desfazer sem blocos", "var r=await api('POST','/agentes/fechar/lote/desfazer',{fones:bloco}", "var r=await api('POST','/agentes/fechar/lote/desfazer',{fones:fones}"],
  ["jargão 'rep' na tela", "Já compra da Life B ou já é atendido por um representante.", "Já compra da Life B ou já é atendido por um rep."],
  ["fechamento desfeito ainda esconde botões", "var fc=v.fechadoCentral&&!v.fechadoCentral.desfeito?v.fechadoCentral:null;", "var fc=v.fechadoCentral?v.fechadoCentral:null;"],
];
let vivos = 0; const tmp = path.join(os.tmpdir(), "fechar_mut_" + process.pid + ".html");
for (const [nome, a, b] of M) { if (!html.includes(a)) { console.log("NÃO ACHOU:", nome); vivos++; continue; } fs.writeFileSync(tmp, html.replace(a, b)); const r = cp.spawnSync("nice", ["-n", "19", "node", T], { env: { ...process.env, CENTRAL_HTML: tmp }, encoding: "utf8", timeout: 120000 }); const morto = r.status !== 0; if (!morto) vivos++; console.log((morto ? "MORTO   " : "SOBREVIVEU ") + nome); }
try { fs.unlinkSync(tmp); } catch (e) {} console.log(`mutantes: ${M.length}, sobreviventes: ${vivos}`); process.exit(vivos ? 1 : 0);
