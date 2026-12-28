/* Casa em Dia: a pergunta de um toque depois de concluir, e onde o tempo na prática aparece ao lado do estimado. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const R = CD.resumos;
  const T = CD.tempo;
  const { esc, botao, comDesfazer, fecharJanela } = CD.ui;
  const { loja, app } = CD;

  /** "estimado: 20 min, na prática: ~30 min", ou só a duração quando não há o que comparar. */
  const resumo = (t) => (T.real(t) === t.minutos ? R.duracao(t.minutos) : `estimado: ${R.duracao(t.minutos)}, na prática: ${R.tempo(t)}`);

  /** Para o aviso de "feito". Nada, se a pessoa desligou nas preferências ou se esta conclusão já tem resposta. */
  function pergunta(registro) {
    const e = loja.estado;
    const h = e.historico.find((x) => x.id === registro);
    const eu = loja.eu();
    if (!h || !h.tarefa || h.tempo || (eu && !CD.perfis.prefsDe(e, eu.id).perguntarTempo)) return null;
    const responder = (r) => {
      // Fora da pilha do desfazer: voltar atrás na conclusão leva a resposta junto, em um toque só.
      loja.ajustar((x, op) => { CD.acoes.responderTempo(x, registro, r, op); });
      const t = CD.acoes.achar(loja.estado, h.tarefa);
      if (!t) return 'Anotado.';
      const n = T.respostasDe(loja.estado, t.id).length;
      if (n < T.MINIMO) return `Anotado. Com mais ${R.plural(T.MINIMO - n, 'resposta', 'respostas')}, o app ajusta o tempo.`;
      return T.real(t) === t.minutos ? 'Anotado. O tempo estimado está bom.' : `Anotado. Na prática: ${R.tempo(t)}.`;
    };
    return { texto: `Eram ${R.duracao(h.minutos)}. Como foi?`, respostas: Object.entries(T.RESPOSTAS).map(([r, rotulo]) => ({ rotulo, fazer: () => responder(r) })) };
  }

  /** Embaixo da duração, ao editar a tarefa. */
  function noFormulario(t) {
    const n = T.respostasDe(loja.estado, t.id).length;
    if (!n) return '';
    const faltam = T.MINIMO - n;
    const frase = faltam > 0 ? `${R.plural(n, 'resposta', 'respostas')} sobre o tempo. Com mais ${faltam}, o app passa a usar o da prática.`
      : T.real(t) === t.minutos ? `Na prática leva isso mesmo, por ${R.plural(n, 'resposta', 'respostas')}.` : `<b>Na prática: ${R.tempo(t)}</b>, por ${R.plural(n, 'resposta', 'respostas')}. É o que o rodízio usa. Mudar a duração aqui recomeça a conta.`;
    return `<div class="pratica"><p>${frase}</p>${botao('Zerar', 'tempo-zerar', { id: t.id }, { classe: 'sutil', extra: `aria-label="Zerar o tempo aprendido de ${esc(t.nome)}"` })}</div>`;
  }

  CD.telaTempo = { resumo, pergunta, noFormulario };
  app.registrar('', null, {
    'tempo-zerar': (d) => {
      fecharJanela();
      const t = loja.mudar('Zerar o tempo aprendido', (e, op) => CD.acoes.zerarTempo(e, d.id, op));
      comDesfazer(`${t.nome} volta aos ${R.duracao(t.minutos)} estimados.`);
    }
  });
})();
