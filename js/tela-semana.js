/* Casa em Dia: a semana que vem por aí e a divisão combinada. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const { esc, avatar, avatares, acao, botao, vazio } = CD.ui;
  const { ativas, medir, teto, creditosAbertos, MEMORIA } = CD.equilibrio;

  /** Barra única dividida entre as pessoas, com um risco onde a meta coloca a divisa. */
  function divisao(e, hoje) {
    const m = medir(e, D.somar(hoje, 1 - MEMORIA), hoje);
    if (m.total < 1) return '<p class="folga">A divisão aparece aqui depois das primeiras tarefas feitas.</p>';
    const lista = e.pessoas.filter((p) => p.ativa || m.pessoas[p.id].feito);
    const pct = (n) => Math.round((n / m.total) * 100);
    let soma = 0;
    const metas = lista.slice(0, -1).map((p) => { soma += (m.pessoas[p.id].alvo / m.total) * 100; return `<i class="meta" style="left:${soma}%"></i>`; }).join('');
    return `<div class="divisao" aria-hidden="true"><div>${lista.map((p) => `<span data-cor="${p.cor}" style="flex-grow:${m.pessoas[p.id].feito}" title="${esc(p.nome)}: ${pct(m.pessoas[p.id].feito)}%"></span>`).join('')}</div>${metas}</div>
      <ul class="legenda">${lista.map((p) => `<li data-cor="${p.cor}"><i class="ponto"></i><b>${esc(p.nome)}</b> ${pct(m.pessoas[p.id].feito)}% <small>combinado ${pct(m.pessoas[p.id].alvo)}%</small></li>`).join('')}</ul>`;
  }

  function desenhar(e, op) {
    const { hoje } = op;
    if (!e.tarefas.length) return `<h1 tabindex="-1">Semana</h1>${vazio('Ainda não há tarefas', 'Escolha algumas do modelo e a semana se organiza sozinha.', botao('Escolher do modelo', 'do-modelo', {}, { classe: 'forte' }))}`;
    const previsao = CD.rodizio.projetar(e, 7, op);
    const frase = R.fraseEquilibrio(e, hoje, previsao);
    const favores = creditosAbertos(e, hoje);
    const eu = CD.loja.foco();
    const dias = Array.from({ length: 7 }, (_, k) => {
      const data = D.somar(hoje, k);
      const todas = previsao.filter((x) => x.data === data);
      const l = todas.filter((x) => CD.perfis.minha(x.resp, eu));
      const cargas = ativas(e).map((p) => ({ p, n: todas.filter((x) => x.resp.includes(p.id)).reduce((s, x) => s + x.pontos, 0), t: teto(e, p, data) }));
      const fora = ativas(e).filter((p) => CD.disponibilidade.bloqueado(e, p.id, data));
      return `<section class="dia${k === 0 ? ' hoje' : ''}" aria-labelledby="d-${data}"><header><h2 id="d-${data}">${k === 0 ? 'Hoje' : R.maiuscula(D.nomeDia(data))}</h2><time datetime="${data}">${D.partes(data)[2]}/${D.partes(data)[1]}</time></header>
        <div class="cargas">${cargas.map(({ p, n, t }) => `<div class="carga" data-cor="${p.cor}" title="${esc(p.nome)}: ${R.decimal(n)} de ${R.decimal(t)} pontos"><span class="so-leitor">${esc(p.nome)}: ${R.decimal(n)} de até ${R.decimal(t)} pontos</span><i style="width:${Math.min(100, (n / t) * 100)}%"></i></div>`).join('')}</div>
        ${CD.rotina.rotinas(e, data).map((x) => `<p class="dica">${esc(R.fraseRotina(e, x))}</p>`).join('')}
        ${fora.length ? `<p class="dica">${esc(R.juntar(fora.map((p) => p.nome)))} de folga do quadro</p>` : ''}
        ${l.length ? `<ul>${l.map((x) => `<li><button type="button" class="item-dia" ${acao(x.planejada === (CD.acoes.achar(e, x.tarefa).proxima || {}).data ? 'opcoes' : 'editar', { id: x.tarefa, dia: data })}><span class="quem">${avatares(x.resp)}</span><span><b>${esc(x.nome)}</b><small>${x.planejada < hoje ? 'de outro dia' : CD.disponibilidade.janela(x.janela).nome}, ${R.duracao(x.minutos)}</small></span></button></li>`).join('')}</ul>` : '<p class="folga">Livre</p>'}</section>`;
    }).join('');
    return `<div class="titulo"><h1 tabindex="-1">Semana</h1>${CD.ui.visao()}</div>
      <section class="painel equilibrio" aria-labelledby="eq"><header><div><h2 id="eq">${esc(frase.texto)}</h2><p>Esforço das últimas 4 semanas. O risco marca o combinado.</p></div><div class="linha">${botao('Folha para a geladeira', 'geladeira', {}, { icone: 'foto', classe: 'sutil' })}${botao('Compartilhar', 'compartilhar', { tipo: 'semana' }, { icone: 'enviar', classe: 'sutil' })}</div></header>
        ${divisao(e, hoje)}
        ${favores.length ? `<div class="favores"><h3>Compensando</h3><ul>${favores.slice(-5).map((c) => `<li>${avatar(R.pessoa(e, c.para))}<span>${esc(R.maiuscula(R.nome(e, c.para)))} segurou ${esc(c.nome)} ${esc(R.nome(e, c.de, 'para'))}. As próximas voltam aos poucos.</span></li>`).join('')}</ul></div>` : ''}</section>
      <p class="dica">Previsão se tudo correr como planejado. As barrinhas mostram o esforço de cada um diante do teto do dia.</p>
      <div class="dias">${dias}</div>`;
  }
  CD.app.registrar('semana', { titulo: 'Semana', desenhar });
})();
