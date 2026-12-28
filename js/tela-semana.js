/* Casa em Dia: a semana que vem por aí (ou a que passou) e a divisão combinada. O detalhe de cada dia é js/tela-dia.js. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const X = CD.dias;
  const { esc, ico, avatar, avatares, acao, botao, vazio, comDesfazer, $, $$ } = CD.ui;
  const { ativas, medir, creditosAbertos, MEMORIA } = CD.equilibrio;
  const { loja, app } = CD;
  const CABEM = 4; // tarefas no cartão; o resto vira "+3 tarefas"
  const ADIANTE = 3; // semanas à frente: mais longe que isso, a previsão é chute
  const semana = { n: 0, previsao: [] }; // 0: de hoje em diante; -1: os 7 dias antes de hoje

  /** Barra única dividida entre as pessoas, com um risco onde a meta coloca a divisa. */
  function divisao(e, hoje) {
    if (ativas(e).length > 1 && R.comecando(e, hoje)) return '<div class="divisao comeco" aria-hidden="true"><div><span></span></div></div>';
    const m = medir(e, D.somar(hoje, 1 - MEMORIA), hoje);
    if (m.total < 1) return '<p class="folga">A divisão aparece aqui depois das primeiras tarefas feitas.</p>';
    const lista = e.pessoas.filter((p) => p.ativa || m.pessoas[p.id].feito);
    const pct = (n) => Math.round((n / m.total) * 100);
    let soma = 0;
    const metas = lista.slice(0, -1).map((p) => { soma += (m.pessoas[p.id].alvo / m.total) * 100; return `<i class="meta" style="left:${soma}%"></i>`; }).join('');
    return `<div class="divisao" aria-hidden="true"><div>${lista.map((p) => `<span data-cor="${p.cor}" style="flex-grow:${m.pessoas[p.id].feito}" title="${esc(p.nome)}: ${pct(m.pessoas[p.id].feito)}%"></span>`).join('')}</div>${metas}</div>
      <ul class="legenda">${lista.map((p) => `<li data-cor="${p.cor}"><i class="ponto"></i><b>${esc(p.nome)}</b> ${pct(m.pessoas[p.id].feito)}% <small>combinado ${pct(m.pessoas[p.id].alvo)}%</small></li>`).join('')}</ul>`;
  }

  /** Barrinhas de esforço do dia. O detalhe do dia usa as mesmas. */
  const barras = (c) => `<div class="cargas">${c.map(({ p, pontos: n, teto: t }) => `<div class="carga" data-cor="${p.cor}" title="${esc(p.nome)}: ${R.decimal(n)} de ${R.decimal(t)} pontos"><span class="so-leitor">${esc(p.nome)}: ${R.decimal(n)} de até ${R.decimal(t)} pontos</span><i style="width:${Math.min(100, (n / t) * 100)}%"></i></div>`).join('')}</div>`;
  /** Feriado e aniversário: só contexto. */
  const contexto = (e, data) => [CD.feriados.feriado(data), ...CD.feriados.aniversarios(e, data).map((p) => `Aniversário ${R.nome(e, p.id, 'de')}`)].filter(Boolean);
  const nomeDoDia = (data, hoje) => (data === hoje ? 'Hoje' : R.maiuscula(D.nomeDia(data)));

  function cartao(e, data, op, eu) {
    const { hoje } = op;
    const passou = data < hoje;
    const todas = X.itens(e, data, op, semana.previsao);
    const minhas = todas.filter((x) => CD.perfis.minha(x.resp, eu));
    const pend = X.pendentes(minhas);
    const feitas = minhas.filter((x) => x.tipo === 'feita');
    const l = passou ? [...pend, ...feitas] : pend;
    const atraso = pend.some((x) => x.tipo === 'atrasada');
    const rotinas = CD.rotina.rotinas(e, data);
    const fora = ativas(e).filter((p) => CD.disponibilidade.bloqueado(e, p.id, data));
    const sinais = [atraso ? ['aviso', 'Tem tarefa atrasada', 'atraso'] : null, rotinas.length || fora.length ? ['relogio', 'Rotina diferente', ''] : null, !l.length ? ['sol', passou ? 'Nada registrado' : 'Dia livre', ''] : null].filter(Boolean);
    const total = [pend.length ? `${R.plural(pend.length, passou ? 'em aberto' : 'tarefa', passou ? 'em aberto' : 'tarefas')} · ${R.duracao(X.minutos(pend))}` : '', feitas.length ? `${R.plural(feitas.length, 'feita', 'feitas')}${passou ? ` · ${R.duracao(X.minutos(feitas))}` : ''}` : ''].filter(Boolean).join(' · ');
    const linha = (x) => {
      const miolo = `<span class="quem">${avatares(x.resp)}</span><span><b>${esc(x.nome)}</b><small>${x.tipo === 'feita' ? `feita${x.registro.hora ? ` às ${x.registro.hora}` : ''}` : x.tipo === 'atrasada' ? 'de outro dia' : CD.disponibilidade.janela(x.janela).nome}, ${R.duracao(x.minutos)}</small></span>`;
      if (x.tipo === 'feita') return `<li><span class="item-dia">${miolo}</span></li>`;
      return `<li${x.aberta ? ` draggable="true" data-mover="${x.tarefa}"` : ''}><button type="button" class="item-dia" ${acao(x.aberta ? 'opcoes' : 'editar', { id: x.tarefa, dia: data })}>${miolo}</button></li>`;
    };
    const resto = l.length - CABEM;
    return `<section class="dia${data === hoje ? ' hoje' : ''}${passou ? ' passou' : ''}" data-dia="${data}" aria-labelledby="d-${data}"><header><h2 id="d-${data}"><button type="button" class="abrir-dia" ${acao('abrir-dia', { data })} aria-haspopup="dialog">${nomeDoDia(data, hoje)}<span class="so-leitor">, ${D.longa(data)}: ver o dia</span></button></h2>
        <span class="sinais">${sinais.map(([i, t, c]) => `<span class="${c}" title="${t}">${ico(i)}<span class="so-leitor">${t}</span></span>`).join('')}<time datetime="${data}">${D.partes(data)[2]}/${D.partes(data)[1]}</time></span></header>
      ${contexto(e, data).map((t) => `<p class="contexto">${esc(t)}</p>`).join('')}
      ${barras(X.cargas(e, data, todas))}
      ${total ? `<p class="total-dia">${total}</p>` : ''}
      ${rotinas.map((x) => `<p class="dica">${esc(R.fraseRotina(e, x))}</p>`).join('')}
      ${fora.length ? `<p class="dica">${esc(R.juntar(fora.map((p) => p.nome)))} de folga do quadro</p>` : ''}
      ${l.length ? `<ul>${l.slice(0, CABEM).map(linha).join('')}</ul>` : `<p class="folga">${passou ? 'Nada registrado' : 'Livre'}</p>`}
      ${resto > 0 ? `<button type="button" class="b sutil mais-do-dia" ${acao('abrir-dia', { data, mais: 1 })} aria-haspopup="dialog">+${R.plural(resto, 'tarefa', 'tarefas')}<span class="so-leitor"> em ${nomeDoDia(data, hoje)}</span></button>` : ''}</section>`;
  }

  const comeco = (hoje) => D.somar(hoje, semana.n * 7);
  /** A semana mais antiga com alguma coisa registrada. */
  const primeira = (e, hoje) => (e.historico.length ? Math.min(0, Math.floor(D.diferenca(hoje, e.historico[0].data) / 7)) : 0);
  /** Passa a mostrar a semana que tem esta data. Devolve false se ela está fora do que o app mostra. */
  function mostrar(data) {
    const { hoje } = loja.op();
    const n = Math.floor(D.diferenca(hoje, data) / 7);
    if (n > ADIANTE || n < primeira(loja.estado, hoje)) return false;
    const mudou = semana.n !== n;
    semana.n = n;
    if (mudou) app.desenhar();
    return true;
  }
  const NOMES = { '-1': 'Semana passada', 0: 'Semana', 1: 'Semana que vem' };

  function desenhar(e, op) {
    const { hoje } = op;
    if (!e.tarefas.length && !e.historico.length) return `<h1 tabindex="-1">Semana</h1>${vazio('Ainda não há tarefas', 'Escolha algumas do modelo e a semana se organiza sozinha.', botao('Escolher do modelo', 'do-modelo', {}, { classe: 'forte' }))}`;
    semana.n = Math.max(primeira(e, hoje), semana.n);
    semana.previsao = CD.rodizio.projetar(e, 7 * (Math.max(0, semana.n) + 1), op);
    const eu = loja.foco();
    const de = comeco(hoje);
    const datas = Array.from({ length: 7 }, (_, k) => D.somar(de, k));
    const passado = semana.n < 0;
    const seta = (n, rotulo, icone, pode) => `<button type="button" class="b-i ${icone}" ${acao('semana-ir', { n })} aria-label="${rotulo}"${pode ? '' : ' disabled'}>${ico('seta')}</button>`;
    const topo = `<div class="titulo"><div class="qual-semana">${seta(-1, 'Semana anterior', 'para-tras', semana.n > primeira(e, hoje))}<div><h1 tabindex="-1">${NOMES[semana.n] || (passado ? `${-semana.n} semanas atrás` : `Daqui a ${semana.n} semanas`)}</h1><p>${D.curta(de)} a ${D.curta(D.somar(de, 6))}</p></div>${seta(1, 'Próxima semana', 'para-frente', semana.n < ADIANTE)}${semana.n ? botao('Voltar para esta semana', 'semana-ir', { n: 0 }, { classe: 'sutil' }) : ''}</div>${CD.ui.visao()}</div>`;
    const dias = `<div class="dias">${datas.map((d) => cartao(e, d, op, eu)).join('')}</div>`;
    if (passado) {
      const feitas = datas.flatMap((d) => X.itens(e, d, op, []).filter((x) => x.tipo === 'feita' && CD.perfis.minha(x.resp, eu)));
      return `${topo}<p class="dica">${feitas.length ? `${R.plural(feitas.length, 'tarefa feita', 'tarefas feitas')}, ${R.duracao(X.minutos(feitas))}.` : 'Nada registrado nesta semana.'} Aqui é só para ver. Para corrigir ou reabrir, vá ao <a href="#historico">Histórico</a>.</p>${dias}`;
    }
    const porDia = datas.map((data) => ({ data, l: X.pendentes(X.itens(e, data, op, semana.previsao)).filter((x) => CD.perfis.minha(x.resp, eu)) }));
    const s = semana.n === 0 && X.sugestao(e, op, semana.previsao);
    const nomeDia = s && nomeDoDia(s.data, hoje);
    const resumo = `<section class="resumo-semana" aria-label="Resumo da semana"><p><b>${esc(X.frase(e, porDia, hoje, eu))}</b>${s ? ` ${nomeDia} está ${/^(Sábado|Domingo|Hoje)$/.test(nomeDia) ? 'pesado' : 'pesada'} ${esc(R.nome(e, s.de, 'para'))}: dá para passar ${esc(s.nome)} ${esc(R.nome(e, s.para, 'para'))}.` : ''}</p>${s ? botao(`Passar ${R.nome(e, s.para, 'para')}`, 'semana-passar', { id: s.tarefa, para: s.para }, { icone: 'trocar' }) : ''}</section>`;
    if (semana.n > 0) return `${topo}${resumo}<p class="dica">Previsão se tudo correr como planejado até lá.</p>${dias}`;
    const frase = R.fraseEquilibrio(e, hoje, semana.previsao);
    const favores = creditosAbertos(e, hoje);
    return `${topo}${resumo}
      <section class="painel equilibrio" aria-labelledby="eq"><header><div><h2 id="eq">${esc(frase.texto)}</h2><p>${frase.tom === 'comeco' ? 'A divisão aparece quando os dois lados tiverem tarefas feitas, ou depois de duas semanas completas.' : 'Esforço das últimas 4 semanas. O risco marca o combinado.'}</p></div><div class="linha">${botao('Folha para a geladeira', 'geladeira', {}, { icone: 'foto', classe: 'sutil' })}${botao('Compartilhar', 'compartilhar', { tipo: 'semana' }, { icone: 'enviar', classe: 'sutil' })}</div></header>
        ${divisao(e, hoje)}
        ${favores.length ? `<div class="favores"><h3>Compensando</h3><ul>${favores.slice(-5).map((c) => `<li>${avatar(R.pessoa(e, c.para))}<span>${esc(R.maiuscula(R.nome(e, c.para)))} segurou ${esc(c.nome)} ${esc(R.nome(e, c.de, 'para'))}. As próximas voltam aos poucos.</span></li>`).join('')}</ul></div>` : ''}</section>
      <p class="dica">Toque em um dia para ver tudo. As barrinhas mostram o esforço de cada um diante do teto do dia.<span class="so-mouse"> Arraste uma tarefa para outro dia.</span></p>${dias}`;
  }

  /* ---------- Setas entre os dias, e arrastar de um dia para outro ---------- */
  function ligar(el) {
    el.onkeydown = (ev) => {
      const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      if (!passo || !ev.target.closest('.abrir-dia') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      ev.preventDefault();
      const l = $$('.abrir-dia', el);
      const alvo = l[l.indexOf(ev.target.closest('.abrir-dia')) + passo];
      if (alvo) alvo.focus();
    };
    let levando = '';
    const limpar = () => $$('.dia.alvo', el).forEach((d) => d.classList.remove('alvo'));
    const destino = (ev) => { const d = levando && ev.target.closest('.dia'); return d && !d.classList.contains('passou') ? d : null; };
    el.ondragstart = (ev) => { const li = ev.target.closest && ev.target.closest('[data-mover]'); if (!li) return; levando = li.dataset.mover; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', $('b', li).textContent); };
    el.ondragover = (ev) => { const d = destino(ev); if (!d) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; if (!d.classList.contains('alvo')) { limpar(); d.classList.add('alvo'); } };
    el.ondragend = () => { levando = ''; limpar(); };
    el.ondrop = (ev) => { const d = destino(ev); if (!d) return; ev.preventDefault(); const id = levando; levando = ''; limpar(); app.acoes['mover-para']({ id, data: d.dataset.dia }); };
  }

  CD.telaSemana = { semana, mostrar, barras, contexto };
  app.registrar('semana', { titulo: 'Semana', desenhar, ligar }, {
    'semana-ir': (d) => { semana.n = Number(d.n) ? Math.min(ADIANTE, semana.n + Number(d.n)) : 0; app.desenhar(); const h = $('#tela h1'); if (h && !$('#tela').contains(document.activeElement)) h.focus(); },
    'semana-passar': (d) => {
      const { nome } = CD.acoes.achar(loja.estado, d.id);
      if (loja.mudar(`Passar ${nome}`, (e, op) => CD.acoes.passarPara(e, d.id, d.para, op))) comDesfazer(`${nome} agora está com ${R.pessoa(loja.estado, d.para).nome}.`);
    }
  });
})();
