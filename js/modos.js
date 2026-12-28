/* Casa em Dia: listas prontas para um momento. "Só 10 minutos" e o mutirão antes da visita. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { abertas, ativas, partilha } = CD.equilibrio;
  const { janelaAgora, bloqueado } = CD.disponibilidade;
  const { real } = CD.tempo;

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
      if (real(t) > minutos || t.quem === 'juntos' || (t.quem !== 'qualquer' && t.quem !== pessoa)) continue;
      if (dias > Math.min(7, CD.recorrencia.ciclo(t.freq) / 2)) continue; // cedo demais: ia vencer de novo logo
      const naHora = t.janela === 'qualquer' || t.janela === periodo || dias < 0;
      if (!naHora && dias > 0) continue;
      const valor = (dias < 0 ? 60 : dias === 0 ? 40 : 12) + (naHora ? 10 : 0) + (o.resp.includes(pessoa) ? 15 : 0) + real(t);
      candidatas.push({ t, minutos: real(t), valor, porque: dias < 0 ? 'atrasada' : dias === 0 ? 'hoje' : 'adianta' });
    }
    // Mochila: melhor[c] é a melhor escolha usando até c minutos.
    const melhor = Array.from({ length: minutos + 1 }, () => ({ valor: 0, itens: [] }));
    for (const c of candidatas) {
      for (let m = minutos; m >= c.minutos; m--) {
        const antes = melhor[m - c.minutos];
        if (antes.valor + c.valor > melhor[m].valor) melhor[m] = { valor: antes.valor + c.valor, itens: [...antes.itens, c] };
      }
    }
    const itens = melhor[minutos].itens.sort((a, b) => b.valor - a.valor);
    return {
      itens: itens.map((c) => ({ tarefa: c.t.id, nome: c.t.nome, minutos: c.minutos, porque: c.porque, resp: c.t.proxima.resp })),
      total: itens.reduce((s, c) => s + c.minutos, 0)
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
      .map((t) => ({ tarefa: t.id, nome: t.nome, comodo: t.comodo, minutos: real(t), fixa: t.quem !== 'qualquer' ? t.quem : '', ordem: ORDEM[t.comodo] + (t.proxima.data <= hoje ? -0.5 : 0) + (CD.recorrencia.ciclo(t.freq) > 20 ? 4 : 0) }));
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

  /* ---------- Energia do dia ---------- */
  /**
   * Cansado, normal ou disposto, só hoje. Menos energia: o que passa do teto vai para outra pessoa ou outro dia.
   * Mais energia: volta o que tinha sido adiado e, se couber, adianta até duas tarefas que já eram da pessoa.
   * Devolve quantas mudaram.
   */
  function energia(estado, pessoa, nivel, op) {
    const { EXCECOES } = CD.disponibilidade;
    const { hoje } = op;
    const retrato = () => Object.fromEntries(CD.equilibrio.abertas(estado).map((t) => [t.id, t.proxima.data + t.proxima.resp]));
    const antes = retrato();
    estado.excecoes = estado.excecoes.filter((x) => !(x.pessoa === pessoa && x.de === hoje && EXCECOES[x.tipo].energia));
    if (nivel !== 'normal') estado.excecoes.push({ id: `e-${pessoa}-${hoje}`, pessoa, tipo: nivel, de: hoje, ate: hoje, janelas: null, chega: '' });
    CD.rodizio.revisar(estado, op);
    if (nivel !== 'cansado') {
      let adiantadas = 0;
      const lista = CD.equilibrio.abertas(estado)
        .filter(({ proxima: o, manutencao }) => !manutencao && !o.fixo && o.data > hoje && String(o.resp) === pessoa)
        .sort((a, b) => (a.proxima.vence <= hoje ? 0 : 1) - (b.proxima.vence <= hoje ? 0 : 1) || (a.proxima.data < b.proxima.data ? -1 : 1));
      for (const t of lista) {
        const adiada = t.proxima.vence <= hoje;
        if (!adiada && (nivel !== 'disposto' || adiantadas >= 2 || t.proxima.data > CD.datas.somar(hoje, 2) || CD.recorrencia.ciclo(t.freq) < 7)) continue;
        const nova = CD.rodizio.distribuir(estado, t, hoje, { ...op, fixarData: true, preferir: pessoa });
        if (String(nova.resp) !== pessoa || nova.aviso) continue;
        CD.rodizio.por(t.proxima, { ...nova, ...(adiada ? {} : { motivo: { cod: 'adiantada' } }) });
        if (!adiada) adiantadas++;
      }
    }
    const depois = retrato();
    return Object.keys(depois).filter((id) => antes[id] !== depois[id]).length;
  }

  /* ---------- Sair de casa ---------- */
  const SAIDA = {
    saida: ['Fechar as janelas', 'Desligar o fogão e o gás', 'Apagar as luzes', 'Tirar aparelhos da tomada', 'Trancar as portas'],
    viagem: ['Fechar as janelas', 'Fechar o registro do gás', 'Fechar o registro da água', 'Tirar o lixo', 'Esvaziar o que estraga da geladeira', 'Regar as plantas', 'Tirar aparelhos da tomada', 'Separar documentos e remédios', 'Apagar as luzes', 'Trancar as portas']
  };
  /** Divide a conferência entre quem sai, um item para cada, na ordem. */
  function montarSaida(tipo, nomes, pessoas) {
    return nomes.map((nome, k) => ({ id: CD.modelo.novoId(), nome, por: pessoas.length ? pessoas[k % pessoas.length] : '', feito: false }));
  }

  CD.modos = { SAIDA, energia, montarSaida, montarRapido, montarMutirao };
})();
