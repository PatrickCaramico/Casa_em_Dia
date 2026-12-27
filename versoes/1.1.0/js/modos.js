/* Casa em Dia: listas prontas para um momento. "Só 10 minutos" e o mutirão antes da visita. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { abertas, ativas, partilha } = CD.equilibrio;
  const { janelaAgora, bloqueado } = CD.disponibilidade;

  /**
   * O que dá para adiantar em `minutos`, sem começar nada que não caiba.
   * Entre todas as combinações que cabem, fica a mais valiosa: atrasada vale mais que a de hoje, que vale mais que a dos próximos dias.
   */
  function montarRapido(estado, pessoa, minutos, { hoje, agora }) {
    const periodo = janelaAgora(agora);
    const candidatas = [];
    for (const t of abertas(estado)) {
      const o = t.proxima;
      const dias = D.diferenca(hoje, o.data);
      if (t.minutos > minutos || t.quem === 'juntos' || (t.quem !== 'qualquer' && t.quem !== pessoa)) continue;
      if (dias > Math.min(7, CD.recorrencia.ciclo(t.freq) / 2)) continue; // cedo demais: ia vencer de novo logo
      const naHora = t.janela === 'qualquer' || t.janela === periodo || dias < 0;
      if (!naHora && dias > 0) continue;
      const valor = (dias < 0 ? 60 : dias === 0 ? 40 : 12) + (naHora ? 10 : 0) + (o.resp.includes(pessoa) ? 15 : 0) + t.minutos;
      candidatas.push({ t, valor, porque: dias < 0 ? 'atrasada' : dias === 0 ? 'hoje' : 'adianta' });
    }
    // Mochila: melhor[c] é a melhor escolha usando até c minutos.
    const melhor = Array.from({ length: minutos + 1 }, () => ({ valor: 0, itens: [] }));
    for (const c of candidatas) {
      for (let m = minutos; m >= c.t.minutos; m--) {
        const antes = melhor[m - c.t.minutos];
        if (antes.valor + c.valor > melhor[m].valor) melhor[m] = { valor: antes.valor + c.valor, itens: [...antes.itens, c] };
      }
    }
    const itens = melhor[minutos].itens.sort((a, b) => b.valor - a.valor);
    return {
      itens: itens.map((c) => ({ tarefa: c.t.id, nome: c.t.nome, minutos: c.t.minutos, porque: c.porque, resp: c.t.proxima.resp })),
      total: itens.reduce((s, c) => s + c.t.minutos, 0)
    };
  }

  /** O que uma visita repara, com ou sem cadastro no quadro. */
  const EXTRAS = [
    { nome: 'Recolher o que está espalhado', comodo: 'sala', minutos: 10 },
    { nome: 'Dar um jeito no lavabo e trocar a toalha', comodo: 'banheiro', minutos: 5 },
    { nome: 'Liberar a pia e a bancada', comodo: 'cozinha', minutos: 10 },
    { nome: 'Arejar a casa e afofar as almofadas', comodo: 'sala', minutos: 5 },
    { nome: 'Gelar água e separar os copos', comodo: 'cozinha', minutos: 5 }
  ];
  const ORDEM = { banheiro: 0, sala: 1, cozinha: 2, geral: 3, quarto: 5, lavanderia: 6 };

  /**
   * Divide o mutirão pelo tempo de cada um. `tempos`: { pessoa: minutos }.
   * Entram primeiro os cômodos que a visita usa. Cada tarefa vai para quem tem mais tempo sobrando em relação ao que ofereceu.
   */
  function montarMutirao(estado, tempos, { hoje }) {
    const pessoas = ativas(estado).filter((p) => tempos[p.id] > 0 && !bloqueado(estado, p.id, hoje));
    const doQuadro = abertas(estado).filter((t) => !t.manutencao && t.comodo !== 'lavanderia' && t.quem !== 'juntos')
      .filter((t) => !t.ultima || D.diferenca(t.ultima.data, hoje) >= Math.min(2, CD.recorrencia.ciclo(t.freq)))
      .map((t) => ({ tarefa: t.id, nome: t.nome, comodo: t.comodo, minutos: t.minutos, fixa: t.quem !== 'qualquer' ? t.quem : '', ordem: ORDEM[t.comodo] + (t.proxima.data <= hoje ? -0.5 : 0) + (CD.recorrencia.ciclo(t.freq) > 20 ? 4 : 0) }));
    const temLouca = doQuadro.some((t) => /louça/i.test(t.nome));
    const extras = EXTRAS.filter((e) => !(temLouca && /pia/.test(e.nome))).map((e, k) => ({ tarefa: '', fixa: '', ordem: k === 0 ? -1 : ORDEM[e.comodo] + 0.4, ...e }));
    const sobra = Object.fromEntries(pessoas.map((p) => [p.id, tempos[p.id]]));
    const itens = [];
    const ficaram = [];
    for (const c of [...extras, ...doQuadro].sort((a, b) => a.ordem - b.ordem || b.minutos - a.minutos)) {
      const cabe = pessoas.filter((p) => sobra[p.id] >= c.minutos && (!c.fixa || c.fixa === p.id));
      if (!cabe.length) { ficaram.push(c.nome); continue; }
      const quem = cabe.reduce((a, b) => (sobra[b.id] / tempos[b.id] > sobra[a.id] / tempos[a.id] + 1e-9 ? b : a));
      sobra[quem.id] -= c.minutos;
      itens.push({ id: CD.modelo.novoId(), tarefa: c.tarefa, nome: c.nome, comodo: c.comodo, minutos: c.minutos, por: quem.id, feito: false });
    }
    return { itens, ficaram };
  }

  CD.modos = { montarRapido, montarMutirao };
})();
