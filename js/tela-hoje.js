/* Casa em Dia: tela Hoje, com as ações rápidas de cada tarefa e as exceções de um toque. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const { esc, ico, avatar, avatares, acao, botao, vazio, janela, avisar, comDesfazer, $ } = CD.ui;
  const { JANELAS, EXCECOES, excecoesDe, energiaDe } = CD.disponibilidade;
  const MOTIVOS = Object.entries(EXCECOES).filter(([, x]) => !x.energia && !x.soRotina);
  const ENERGIA = { cansado: ['Cansado', 'bateria'], normal: ['Normal', 'relogio'], disposto: ['Disposto', 'sol'] };
  const { ativas, abertas, pontos, teto } = CD.equilibrio;
  const loja = CD.loja;
  const { minha } = CD.perfis;
  const dela = (id) => CD.acoes.achar(loja.estado, id);

  /* ---------- Tarefa ---------- */
  function linhaTarefa(e, t, op) {
    const o = t.proxima;
    const atraso = D.diferenca(o.data, op.hoje);
    const info = [o.aviso === 'urgente' ? '<b class="atraso">Urgente</b>' : '', atraso > 0 ? `<b class="atraso">${R.plural(atraso, 'dia', 'dias')} de atraso</b>` : '', R.tempo(t), CD.modelo.COMODOS[t.comodo], t.esforco === 'leve' ? '' : `esforço ${CD.modelo.ESFORCOS[t.esforco].toLowerCase()}`].filter(Boolean);
    return `<li class="tarefa" data-id="${t.id}">
      ${atraso > 0 || o.resp.length !== 1 ? `<span class="quem">${avatares(o.resp)}</span>` : ''}
      <div class="t-corpo"><button type="button" class="t-nome" ${acao('opcoes', { id: t.id })}>${esc(t.nome)}</button>
        <p class="t-info">${info.join(' · ')}</p><p class="t-motivo">${esc(R.textoMotivo(e, o, op.hoje))}</p></div>
      <button type="button" class="b-i" ${acao('opcoes', { id: t.id, por: 'menu' })} aria-label="Opções de ${esc(t.nome)}" aria-haspopup="dialog">${ico('opcoes')}</button>
      <button type="button" class="feito" ${acao('feito', { id: t.id })} aria-label="Feito: ${esc(t.nome)}">${ico('ok')}</button></li>`;
  }

  const linhaFeita = (h) => CD.telaConclusao.linha(h, (h.tarefa && dela(h.tarefa) || h).nome);

  const textoExcecao = (x, hoje) => x.rotina && x.tipo === 'presencial' ? `Fora até ${x.chega}` : `${EXCECOES[x.tipo].nome}${x.ate > hoje ? ` até ${D.relativa(x.ate, hoje)}` : ' hoje'}`;
  function painelPessoa(e, p, lista, op) {
    const minhas = lista.filter((t) => t.proxima.resp.length === 1 && t.proxima.resp[0] === p.id);
    const ex = excecoesDe(e, p.id, op.hoje).filter((x) => !EXCECOES[x.tipo].energia);
    const nivel = energiaDe(e, p.id, op.hoje);
    // Cada um diz a própria energia; no aparelho da casa, dá para dizer a de todos.
    const energia = loja.eu() && loja.eu().id !== p.id ? '' : `<div class="energia" role="group" aria-label="Energia ${esc(R.nome(e, p.id, 'de'))} hoje"><span>Energia hoje</span>${Object.entries(ENERGIA).map(([n, [rotulo, icone]]) => `<button type="button" ${acao('energia', { pessoa: p.id, n })} aria-pressed="${n === nivel}">${ico(icone)}${rotulo}</button>`).join('')}</div>`;
    const min = minhas.reduce((s, t) => s + CD.tempo.real(t), 0);
    const blocos = JANELAS.map((j) => {
      const l = minhas.filter((t) => t.proxima.janela === j.id).sort((a, b) => (b.proxima.aviso === 'urgente') - (a.proxima.aviso === 'urgente'));
      return l.length ? `<h3 class="periodo">${j.nome}</h3><ul class="tarefas">${l.map((t) => linhaTarefa(e, t, op)).join('')}</ul>` : '';
    }).join('');
    return `<section class="painel pessoa" data-cor="${p.cor}" aria-labelledby="p-${p.id}">
      <header>${avatar(p, 'grande')}<div><h2 id="p-${p.id}">${esc(p.nome)}</h2><p>${minhas.length ? `${R.plural(minhas.length, 'tarefa', 'tarefas')}, ${R.duracao(min)}` : 'Livre por hoje'}</p></div>
      <button type="button" class="b sutil modo${ex.length ? ' ligado' : ''}" ${acao('excecao', { pessoa: p.id })} aria-haspopup="dialog">${ico(ex.length ? EXCECOES[ex[ex.length - 1].tipo].icone : 'relogio')}<span>${ex.length ? esc(textoExcecao(ex[ex.length - 1], op.hoje)) : 'Rotina normal'}</span></button></header>
      ${energia}${blocos || '<p class="folga">Nada marcado. Descanso também é da rotina.</p>'}</section>`;
  }

  function resumoDoDia(e, op) {
    if (e.config.resumoVisto === op.hoje) return '';
    const itens = [];
    const ontem = D.somar(op.hoje, -1);
    const feitas = e.historico.filter((h) => h.data === ontem && h.tipo === 'feito').length;
    if (feitas) itens.push(`Ontem vocês fizeram ${R.plural(feitas, 'tarefa', 'tarefas')}.`);
    const semana = abertas(e).filter((t) => t.manutencao && t.proxima.data <= D.somar(op.hoje, 7));
    if (semana.length) itens.push(`<a href="#manutencao">Manutenção</a> por perto: ${esc(R.juntar(semana.map((t) => `${t.nome} (${t.proxima.data < op.hoje ? 'já venceu' : D.relativa(t.proxima.data, op.hoje)})`)))}.`);
    const maior = D.diferenca(e.config.backupEm || e.criadoEm, op.hoje);
    if (maior >= 30 && e.historico.length > 20) itens.push('Faz um mês sem backup. <a href="#ajustes">Baixar um agora</a> leva um toque.');
    if (!itens.length) return '';
    return `<aside class="resumo" aria-label="Resumo do dia"><div>${itens.map((i) => `<p>${i}</p>`).join('')}</div><button type="button" class="b-i" ${acao('resumo-visto')} aria-label="Dispensar resumo">${ico('fechar')}</button></aside>`;
  }

  function cartaoDica(e, op, eu) {
    const d = CD.insights.deHoje(e, op.hoje, eu);
    if (!d) return '';
    const t = CD.insights.texto(d);
    const dados = { id: d.tarefa, tipo: d.tipo };
    return `<aside class="resumo dica-dia" aria-label="Sugestão"><p>${esc(t.frase)}</p><div class="linha">${botao(t.sim, 'dica-sim', dados)}${botao('Não sugerir mais', 'dica-nao', dados, { classe: 'sutil' })}</div></aside>`;
  }

  /** Um detalhe novo na casa. Aparece até alguém dispensar, uma vez por aparelho. */
  function cartaoEnfeite(x) {
    const novos = x.ganhos.slice(loja.aparelho.enfeites);
    if (!novos.length) return '';
    return `<aside class="resumo" aria-label="Novidade na casa"><p>${x.semanas === 1 ? 'Uma semana' : `${x.semanas} semanas`} em dia, e a casa ganhou ${esc(R.juntar(novos.map((g) => g.nome.toLowerCase())))}.</p><button type="button" class="b-i" ${acao('enfeite-visto', { n: x.ganhos.length })} aria-label="Dispensar novidade">${ico('fechar')}</button></aside>`;
  }

  /** Na visão pessoal, o que é das outras pessoas fica recolhido no fim. */
  let casaAberta = false;
  function daCasa(e, eu, op) {
    const outros = ativas(e).filter((p) => p.id !== eu);
    const lista = R.deHoje(e, op.hoje);
    const tarde = CD.acoes.atrasadas(e, op.hoje).filter((t) => !minha(t.proxima.resp, eu));
    const n = lista.filter((t) => !minha(t.proxima.resp, eu)).length + tarde.length;
    return `<details class="da-casa"${casaAberta ? ' open' : ''}><summary>Da casa <small>${n ? `${R.plural(n, 'tarefa', 'tarefas')} ${esc(R.juntar(outros.map((p) => R.nome(e, p.id, 'de'))))}` : 'nada pendente hoje'}</small></summary>
      ${tarde.length ? `<section class="painel"><h3>De outros dias</h3><ul class="tarefas">${tarde.map((t) => linhaTarefa(e, t, op)).join('')}</ul></section>` : ''}
      <div class="pessoas">${outros.map((p) => painelPessoa(e, p, lista, op)).join('')}</div></details>`;
  }
  const ligar = (el) => { CD.provas.preencher(el); const d = $('.da-casa', el); if (d) d.addEventListener('toggle', () => { casaAberta = d.open; }); };

  function desenhar(e, op) {
    const { hoje } = op;
    const eu = loja.foco();
    const lista = R.deHoje(e, hoje).filter((t) => minha(t.proxima.resp, eu));
    const atrasadas = CD.acoes.atrasadas(e, hoje, eu).sort((a, b) => (a.proxima.data < b.proxima.data ? -1 : 1));
    const feitas = e.historico.filter((h) => h.data === hoje && h.tipo === 'feito' && minha(h.por, eu));
    const juntos = lista.filter((t) => t.proxima.resp.length !== 1);
    const total = lista.length + atrasadas.length + feitas.length;
    const luzes = [...feitas.map((h) => R.pessoa(e, h.por[0]).cor), ...Array(lista.length + atrasadas.length).fill('')];
    const saldo = R.fraseEquilibrio(e, hoje, CD.rodizio.projetar(e, 7, op));
    const passouTeto = ativas(e).filter((p) => !eu || p.id === eu).filter((p) => lista.filter((t) => t.proxima.resp.includes(p.id)).reduce((s, t) => s + pontos(t), 0) > teto(e, p, hoje));
    const alivio = CD.acoes.aliviar(e, hoje, eu);
    const enfeites = CD.enfeites.ver(e, hoje);
    const sabado = D.proximoDia(D.somar(hoje, 1), 6);

    return `${CD.ui.visao()}<section class="heroi"><div class="heroi-casa">${CD.casa.desenhar(luzes, enfeites.desenhos)}</div>
      <div class="heroi-texto"><p class="data">${R.maiuscula(D.nomeDia(hoje))}, ${D.longa(hoje)}</p><h1 tabindex="-1">${esc(eu ? R.fraseMinha(e, hoje, eu) : R.fraseDoDia(e, hoje))}</h1>
      ${total ? `<div class="progresso"><div class="trilho" role="progressbar" aria-label="${eu ? 'Seu progresso no dia' : 'Progresso do dia'}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${feitas.length}" aria-valuetext="${feitas.length} de ${total} feitas"><i style="width:${(feitas.length / total) * 100}%"></i></div><span>${feitas.length} de ${total}</span></div>` : ''}
      <p class="saldo ${saldo.tom}">${esc(saldo.texto)}</p>
      <div class="atalhos">${botao('Tenho 10 minutos', 'rapido', {}, { icone: 'relogio' })}${botao('Vem visita', 'mutirao', {}, { icone: 'visita' })}${botao('Vou sair', 'saida', {}, { icone: 'porta' })}${botao('Compartilhar', 'compartilhar', { tipo: 'dia' }, { icone: 'enviar' })}</div></div></section>
      ${CD.telaRotina.cartao(e, hoje)}${resumoDoDia(e, op)}${cartaoDica(e, op, eu) || cartaoEnfeite(enfeites)}${CD.telaModos.cartao(e)}
      ${passouTeto.length ? `<aside class="resumo atencao"><div><p>${esc(R.juntar(passouTeto.map((p) => R.maiuscula(R.nome(e, p.id)))))} ${passouTeto.length === 1 ? 'está' : 'estão'} acima do teto de hoje.</p></div>${botao('Aliviar o dia', 'aliviar-dia', {}, { classe: 'sutil' })}</aside>` : ''}
      ${atrasadas.length ? `<section class="painel atrasadas" aria-labelledby="atrasadas"><header><div><h2 id="atrasadas">De outros dias</h2><p>${alivio ? `Acumulou um pouco: ${R.duracao(alivio.minutos)} ao todo. Que tal aliviar a semana?` : 'Quando der. Nada aqui se multiplica.'}</p></div></header>
        <ul class="tarefas">${atrasadas.map((t) => linhaTarefa(e, t, op)).join('')}</ul>
        <div class="linha">${botao(`Empurrar tudo para ${D.relativa(sabado, hoje)}`, 'empurrar', { data: sabado }, { icone: 'adiar' })}${botao('Espalhar nos próximos dias', 'empurrar', { data: hoje, espalhar: 1 }, { classe: 'sutil' })}
        ${alivio && alivio.frequentes.length ? botao('Pular as de rotina', 'pular-rotina', {}, { classe: 'sutil' }) : ''}</div></section>` : ''}
      ${juntos.length ? `<section class="painel" aria-labelledby="juntos"><header><div><h2 id="juntos">${juntos.some((t) => !t.proxima.resp.length) ? 'Juntos ou a combinar' : 'Para fazer juntos'}</h2></div></header><ul class="tarefas">${juntos.map((t) => linhaTarefa(e, t, op)).join('')}</ul></section>` : ''}
      ${e.tarefas.length ? `<div class="pessoas${eu ? ' so-eu' : ''}">${ativas(e).filter((p) => !eu || p.id === eu).map((p) => painelPessoa(e, p, lista, op)).join('')}</div>` : vazio('O quadro está vazio', 'Comece pelo modelo pronto ou cole a sua lista.', botao('Escolher do modelo', 'do-modelo', {}, { classe: 'forte' }) + botao('Colar uma lista', 'colar', {}))}
      ${feitas.length ? `<section class="painel feitas" aria-labelledby="feitas"><header><div><h2 id="feitas">Feitas hoje</h2></div></header><ul>${feitas.map(linhaFeita).join('')}</ul></section>` : ''}${eu && e.tarefas.length ? daCasa(e, eu, op) : ''}`;
  }

  /* ---------- Concluir ---------- */
  /** `antes`: a mesma conclusão, com quem fez corrigido pelo aviso. Leva a resposta que já tinha e não pergunta de novo. */
  function feito(id, por, antes) {
    const t = dela(id);
    if (!t || !t.proxima) return;
    const quem = por || t.proxima.resp;
    if (!quem.length) return opcoes(id);
    const registro = CD.acoes.idDaVez(t, t.proxima);
    loja.mudar(`${t.nome} feita`, (e, op) => { const r = CD.acoes.concluir(e, id, { ...op, por: quem }); if (antes && antes.tempo) CD.acoes.responderTempo(e, registro, antes.tempo, op); return r; });
    const e = loja.estado;
    const outros = quem.length === 1 ? ativas(e).filter((p) => p.id !== quem[0]).slice(0, 2) : [];
    // O caso comum em um toque; se foi a outra pessoa, mais um toque corrige.
    const vez = t.pedeFoto && e.historico.filter((h) => h.tarefa === id && h.data === D.hoje()).at(-1);
    comDesfazer(`${t.nome}: feito por ${R.nomes(e, quem)}.`, [...(vez ? [{ rotulo: 'Juntar foto', fazer: () => CD.provas.juntar(vez.id) }] : []), ...outros.map((p) => ({ rotulo: `Foi ${R.nome(e, p.id)}`, fazer: () => { const { tempo = '' } = e.historico.find((h) => h.id === registro) || {}; loja.desfazer(); feito(id, [p.id], { tempo }); } }))], antes ? null : CD.telaTempo.pergunta(registro));
    const agora = $('.casa.pronta');
    if (agora) agora.classList.add('festa');
  }

  /* ---------- Opções de uma tarefa ---------- */
  function opcoes(id) {
    const e = loja.estado;
    const op = loja.op();
    const t = dela(id);
    if (!t || !t.proxima) return;
    const o = t.proxima;
    const alt = CD.acoes.alternativas(e, id, op);
    const atual = o.resp.length === 1 ? o.resp[0] : '';
    const sabado = D.proximoDia(D.somar(op.hoje, 1), 6);
    const grande = (icone, titulo, texto, nome, dados) => `<button type="button" class="opcao" ${acao(nome, { id, ...dados })}>${ico(icone)}<span><b>${esc(titulo)}</b><small>${esc(texto)}</small></span></button>`;
    const outra = atual && ativas(e).find((p) => p.id !== atual);
    janela({
      titulo: t.nome, classe: 'gaveta',
      corpo: `<p class="t-info">${[D.relativa(o.data, op.hoje), CD.disponibilidade.janela(o.janela).quando, CD.telaTempo.resumo(t), CD.recorrencia.descrever(t.freq)].join(' · ')}</p>
        <p class="t-motivo">${esc(R.textoMotivo(e, o, op.hoje))}</p>${t.obs ? `<p class="obs">${esc(t.obs)}</p>` : ''}
        ${o.data <= op.hoje || t.manutencao ? `<h3>Feito por</h3><div class="linha quem-fez">${ativas(e).map((p) => `<button type="button" class="b${o.resp.includes(p.id) ? ' forte' : ''}" ${acao('feito-por', { id, por: p.id })}>${avatar(p)}<span>${esc(p.nome)}</span></button>`).join('')}
        ${ativas(e).length > 1 ? `<button type="button" class="b" ${acao('feito-por', { id, por: ativas(e).map((p) => p.id).join(',') })}><span>${ativas(e).length === 2 ? 'Os dois' : 'Todo mundo'}</span></button>` : ''}</div>` : ''}
        ${o.data <= op.hoje ? `<h3>Hoje não consigo</h3><div class="opcoes">
          ${alt.passar ? grande('mao', `Passar ${R.nome(e, alt.passar.resp[0], 'para')}`, `Cabe hoje, ${CD.disponibilidade.janela(alt.passar.janela).quando}. Fica anotado para compensar depois.`, 'nao-consigo', { modo: 'passar' }) : outra && t.quem === 'qualquer' ? `<p class="dica">${esc(R.maiuscula(R.nome(e, outra.id)))} não tem espaço hoje, então o melhor é reagendar.</p>` : ''}
          ${alt.reagendar ? grande('semana', `Reagendar ${D.para(alt.reagendar.data, op.hoje)}`, `Com ${R.nomes(e, alt.reagendar.resp)}, ${CD.disponibilidade.janela(alt.reagendar.janela).quando}`, 'nao-consigo', { modo: 'reagendar' }) : ''}</div>` : ''}
        <h3>Adiar</h3><div class="linha">${botao('Amanhã', 'adiar', { id, data: D.somar(op.hoje, 1) })}${D.somar(op.hoje, 1) === sabado ? '' : botao('Fim de semana', 'adiar', { id, data: sabado })}
          <label class="campo-data"><span>Outra data</span><input type="date" min="${op.hoje}" data-adiar="${id}"></label></div>
        <div class="opcoes finais">${o.data > op.hoje ? grande('sol', 'Adiantar para hoje', 'Para quem quer fazer antes', 'mover-para', { data: op.hoje }) : ''}${grande('semana', 'Mover para outro dia', 'Mostra em quais dias cabe', 'mover', {})}${outra ? grande('trocar', 'Trocar', `Passa esta vez ${R.nome(e, outra.id, 'para')}`, 'trocar', {}) : ''}
          ${t.freq.tipo !== 'unica' ? grande('pular', 'Pular esta vez', `Próxima ${D.no(CD.recorrencia.proxima(t.freq, { vence: o.vence, feito: op.hoje, pulou: true }), op.hoje)}`, 'pular', {}) : ''}${grande('editar', 'Editar tarefa', 'Nome, frequência, duração e quem faz', 'editar', {})}</div>`,
      ligar: (el) => $('[data-adiar]', el).addEventListener('change', (ev) => { if (D.valida(ev.target.value) && ev.target.value >= op.hoje) app.acoes.adiar({ id, data: ev.target.value }); })
    });
  }

  /* ---------- Exceções ---------- */
  function excecao(pessoa) {
    const e = loja.estado;
    const { hoje } = loja.op();
    const p = R.pessoa(e, pessoa);
    const futuras = e.excecoes.filter((x) => x.pessoa === pessoa && x.ate >= hoje && !EXCECOES[x.tipo].energia);
    janela({
      titulo: `Como está o dia ${R.nome(e, pessoa, 'de')}?`, classe: 'gaveta', rotulo: 'Aplicar no período',
      corpo: `<div class="linha">${botao('Marcar um dia, com horários', 'rotina-dia', { pessoa }, { icone: 'semana' })}</div>${futuras.length ? `<ul class="excecoes">${futuras.map((x) => `<li>${ico(EXCECOES[x.tipo].icone)}<span><b>${EXCECOES[x.tipo].nome}</b> ${x.rotina && x.sai ? `das ${x.sai} às ${x.chega}, ` : ''}${x.de === x.ate ? D.relativa(x.de, hoje) : `de ${D.curta(x.de)} a ${D.curta(x.ate)}`}${x.janelas ? ` (${R.juntar(x.janelas.map((j) => CD.disponibilidade.janela(j).nome.toLowerCase()))})` : ''}</span>${x.rotina ? botao('Editar', 'rotina-dia', { pessoa, data: x.de }, { classe: 'sutil' }) : ''}${botao('Encerrar', x.rotina ? 'rotina-fim' : 'excecao-fim', { id: x.id }, { classe: 'sutil' })}</li>`).join('')}</ul>` : ''}
        <h3>Hoje, em um toque</h3><div class="modos">${MOTIVOS.map(([tipo, x]) => `<button type="button" class="opcao" ${acao('excecao-hoje', { pessoa, tipo })}>${ico(x.icone)}<span><b>${x.nome}</b><small>${x.dica}</small></span></button>`).join('')}</div>
        <details class="periodo-det"><summary>Escolher datas ou períodos do dia</summary><div class="grade">
          <label class="campo">O que muda<select name="tipo">${CD.ui.opcoes(Object.fromEntries(MOTIVOS.map(([k, x]) => [k, x.nome])), 'viagem')}</select></label>
          <label class="campo">De<input type="date" name="de" value="${hoje}"></label><label class="campo">Até<input type="date" name="ate" value="${hoje}"></label>
          <label class="campo">Chega às (se presencial)<input type="time" name="chega" value="${CD.disponibilidade.chegadaDeCostume(p)}"></label></div>
          <fieldset class="marcas"><legend>Vale para</legend>${JANELAS.map((j) => CD.ui.marcar('janelas', j.nome, true, j.id)).join('')}</fieldset></details>
        <p class="dica">A rotina normal não muda. Quando a exceção acaba, o rodízio retoma de onde parou.</p>`,
      enviar: (f, form) => {
        const [de, ate] = [f.get('de'), f.get('ate')];
        if (!D.valida(de) || !D.valida(ate) || ate < de) { $('details', form).open = true; avisar('Confira as datas: o fim vem depois do começo.'); form.elements.ate.focus(); return false; }
        const js = f.getAll('janelas');
        if (!js.length) { avisar('Marque pelo menos um período do dia.'); return false; }
        aplicarExcecao({ pessoa, tipo: f.get('tipo'), de, ate, janelas: js.length === 4 ? null : js, chega: f.get('tipo') === 'presencial' ? f.get('chega') : '' });
      },
      ligar: (el) => { const pe = $('footer', el); const d = $('details', el); pe.hidden = true; d.addEventListener('toggle', () => { pe.hidden = !d.open; }); }
    });
  }
  function aplicarExcecao(x) {
    const nome = EXCECOES[x.tipo].nome;
    const { mudou } = app.revisarCom(`${nome} (${R.pessoa(loja.estado, x.pessoa).nome})`, (e, op) => {
      CD.rotina.substituir(e, x, op);
      // No mesmo período, a nova substitui a anterior em vez de acumular.
      e.excecoes = e.excecoes.filter((y) => !(y.pessoa === x.pessoa && y.de === x.de && y.ate === x.ate && String(y.janelas) === String(x.janelas)));
      e.excecoes.push({ id: CD.modelo.novoId(), janelas: null, chega: '', ...x });
    });
    comDesfazer(`${nome} anotado. ${mudou.length ? `${R.plural(mudou.length, 'tarefa mudou', 'tarefas mudaram')} de dia ou de mãos.` : 'Nada precisou mudar.'}`);
  }

  const app = CD.app;
  const comTarefa = (d, rotulo, fazer, texto) => {
    const t = dela(d.id);
    CD.ui.fecharJanela();
    const r = loja.mudar(`${rotulo} ${t.nome}`, (e, op) => fazer(e, op));
    if (!r) return avisar('Ninguém tem espaço nos próximos dias. Escolha uma data em Adiar.');
    const depois = dela(d.id);
    comDesfazer(texto(depois.proxima, depois, r));
  };
  const comQuem = (o) => (o.resp.length ? `com ${R.nomes(loja.estado, o.resp)}` : 'a combinar');

  app.registrar('hoje', { titulo: 'Hoje', desenhar, ligar }, {
    feito: (d) => feito(d.id),
    'feito-por': (d) => { CD.ui.fecharJanela(); feito(d.id, d.por.split(',')); },
    opcoes: (d) => opcoes(d.id),
    'nao-consigo': (d) => comTarefa(d, 'Hoje não consigo:', (e, op) => CD.acoes.naoConsigo(e, d.id, d.modo, op), (o, t) => `Tudo bem. ${t.nome} fica ${D.para(o.data, D.hoje())}, ${comQuem(o)}.`),
    adiar: (d) => comTarefa(d, 'Adiar', (e, op) => CD.acoes.adiar(e, d.id, d.data, op), (o, t) => `${t.nome} fica ${D.para(o.data, D.hoje())}, ${comQuem(o)}.${o.aviso === 'apertado' ? ' O dia ficou apertado: talvez valha outra data.' : ''}`),
    trocar: (d) => comTarefa(d, 'Trocar', (e, op) => CD.acoes.trocar(e, d.id, op), (o, t) => `${t.nome} agora está ${comQuem(o)}, ${D.relativa(o.data, D.hoje())}.`),
    pular: (d) => comTarefa(d, 'Pular', (e, op) => CD.acoes.pular(e, d.id, op), (o, t) => `${t.nome} pulada desta vez. Volta ${D.no(o.data, D.hoje())}.`),
    empurrar: (d) => {
      const r = loja.mudar('Reagendar as atrasadas', (e, op) => CD.acoes.empurrar(e, d.espalhar ? D.somar(op.hoje, 1) : d.data, { ...op, eu: loja.foco() }));
      const partes = Object.entries(r.destino).sort().map(([data, n]) => `${n} ${D.para(data, D.hoje())}`);
      comDesfazer(`Reagendadas: ${R.juntar(partes)}.${partes.length > 1 && !d.espalhar ? ' O que passaria do teto seguiu para os dias seguintes.' : ''}`);
    },
    'pular-rotina': () => {
      const ids = CD.acoes.aliviar(loja.estado, D.hoje(), loja.foco()).frequentes;
      loja.mudar('Pular as de rotina', (e, op) => { ids.forEach((id) => CD.acoes.pular(e, id, op)); return true; });
      comDesfazer(`${R.plural(ids.length, 'tarefa pulada', 'tarefas puladas')}. A próxima vez vem na data normal.`);
    },
    'aliviar-dia': () => {
      const n = loja.mudar('Aliviar o dia', (e, op) => {
        let movidas = 0;
        for (const p of ativas(e).filter((x) => !loja.foco() || x.id === loja.foco())) {
          const minhas = () => R.deHoje(e, op.hoje).filter((t) => t.proxima.resp.includes(p.id)).sort((a, b) => CD.recorrencia.ciclo(b.freq) - CD.recorrencia.ciclo(a.freq));
          // Sai primeiro o que é menos frequente; o de todo dia fica.
          while (minhas().length > 1 && minhas().reduce((s, t) => s + pontos(t), 0) > teto(e, p, op.hoje)) { if (!CD.acoes.naoConsigo(e, minhas()[0].id, 'reagendar', op)) break; movidas++; }
        }
        return movidas || null;
      });
      if (n) comDesfazer(`${R.plural(n, 'tarefa foi', 'tarefas foram')} para outro dia.`); else avisar('Hoje só tem o essencial, não achei o que mover.');
    },
    energia: (d) => {
      if (energiaDe(loja.estado, d.pessoa, D.hoje()) === d.n) return;
      const n = loja.mudar('Energia do dia', (e, op) => ({ n: CD.modos.energia(e, d.pessoa, d.n, op) })).n;
      const mudou = n ? `${R.plural(n, 'tarefa mudou', 'tarefas mudaram')} de dia ou de mãos.` : 'O dia já cabia.';
      comDesfazer({ cansado: `Dia mais leve, sem culpa. ${mudou}`, normal: `Energia normal. ${mudou}`, disposto: n ? `Boa! ${R.plural(n, 'tarefa veio', 'tarefas vieram')} para hoje.` : 'Boa! Nada para adiantar: aproveite.' }[d.n]);
    },
    excecao: (d) => excecao(d.pessoa),
    'excecao-hoje': (d) => { CD.ui.fecharJanela(); const { hoje } = loja.op(); aplicarExcecao({ pessoa: d.pessoa, tipo: d.tipo, de: hoje, ate: hoje }); },
    'excecao-fim': (d) => {
      CD.ui.fecharJanela();
      app.revisarCom('Encerrar exceção', (e, op) => {
        const x = e.excecoes.find((y) => y.id === d.id);
        if (x.de < op.hoje) x.ate = D.somar(op.hoje, -1); else e.excecoes = e.excecoes.filter((y) => y !== x);
      });
      comDesfazer('Rotina normal de volta.');
    },
    'enfeite-visto': (d) => loja.noAparelho({ enfeites: Number(d.n) }),
    'dica-sim': (d) => {
      const t = loja.mudar('Aceitar a sugestão', (e, op) => CD.insights.aceitar(e, d.id, d.tipo, op));
      if (t) comDesfazer(`Combinado. ${t.nome}: ${d.tipo === 'tempo' ? `estimada em ${R.duracao(t.minutos)}` : CD.recorrencia.descrever(t.freq).toLowerCase()}${d.tipo === 'periodo' ? `, de preferência ${CD.disponibilidade.janela(t.janela).quando}` : ''}. Próxima ${D.no(t.proxima.data, D.hoje())}.`);
    },
    'dica-nao': (d) => { loja.mudar('Ignorar a sugestão', (e, op) => CD.insights.ignorar(e, d.id, d.tipo, op.hoje)); comDesfazer('Tudo bem, essa não aparece mais.'); },
    'resumo-visto': () => loja.ajustar((e, op) => { e.config.resumoVisto = op.hoje; })
  });
})();
