/* Casa em Dia: a casa de exemplo. Um casal inventado, cinco semanas de história, um dia com rotina diferente e o que a casa já ganhou. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const SEMANAS = 5;
  const HORAS = { manha: 565, almoco: 770, tarde: 935, noite: 1230 };

  /** As tarefas do exemplo. São também as que "Começar com estas tarefas" leva para a casa nova, sem o histórico. */
  function tarefas() {
    const t = (nome, comodo, freq, minutos, janela) => ({ nome, comodo, freq, minutos, esforco: 'leve', janela, quem: 'qualquer', manutencao: false });
    return [
      ...CD.casas.tarefas('casal').filter((x) => !['Organizar a despensa', 'Lavar os tênis', 'Backup dos arquivos'].includes(x.nome)),
      t('Pôr e tirar a mesa', 'cozinha', { tipo: 'diaria' }, 10, 'noite'),
      t('Planejar as refeições da semana', 'cozinha', { tipo: 'semanal', dia: 0 }, 15, 'qualquer'),
      t('Limpar o fogão', 'cozinha', { tipo: 'dias', dias: [2, 5] }, 10, 'noite'),
      t('Dar uma ordem na sala', 'sala', { tipo: 'dias', dias: [1, 2, 4, 5] }, 10, 'qualquer')
    ];
  }

  function montar({ hoje, agora }, prefs = {}) {
    const inicio = D.somar(D.segunda(hoje), -7 * SEMANAS);
    const e = CD.modelo.estadoInicial(inicio);
    const { rotinaModelo } = CD.disponibilidade;
    e.boasVindas = false;
    if (prefs.tema) e.config.tema = prefs.tema === 'hora' ? 'escuro' : prefs.tema;
    Object.assign(e.pessoas[0], { nome: 'Bia', artigo: 'a', avatar: 'cachos', cor: 'rosa', rotina: rotinaModelo('home'), prefs: { ...e.pessoas[0].prefs, ...prefs } });
    Object.assign(e.pessoas[1], { nome: 'Caio', artigo: 'o', avatar: 'barba', cor: 'azul', rotina: rotinaModelo('fora', '19:30') });
    e.meta = { uteis: { p1: 55, p2: 45 }, fds: { p1: 50, p2: 50 } };
    tarefas().forEach((t, k) => CD.acoes.salvar(e, t, { hoje: inicio, agora: 0, ...(t.manutencao ? { vence: D.somar(inicio, 12 + k * 3) } : {}) }));
    for (let data = inicio; data <= hoje; data = D.somar(data, 1)) {
      CD.rodizio.revisar(e, { hoje: data, agora: 0 });
      const doDia = CD.equilibrio.abertas(e).filter((t) => t.proxima.data <= data && t.proxima.resp.length)
        .sort((a, b) => HORAS[a.proxima.janela] - HORAS[b.proxima.janela]);
      // Hoje fica pela metade: há o que ver feito e o que concluir.
      const fazer = data < hoje ? doDia : doDia.slice(0, Math.max(1, Math.min(3, Math.floor(doDia.length / 2))));
      fazer.forEach((t, k) => {
        const registro = CD.acoes.idDaVez(t, t.proxima);
        const hora = data < hoje ? HORAS[t.proxima.janela] + k * 7 : Math.max(1, agora - 20 * (fazer.length - k));
        CD.acoes.concluir(e, t.id, { por: t.proxima.resp, hoje: data, agora: hora });
        // A louça vem demorando mais que o estimado: mostra o tempo na prática.
        if (t.nome === 'Lavar a louça' && D.diferenca(data, hoje) < 6) CD.acoes.responderTempo(e, registro, D.diferenca(data, hoje) > 1 ? 'mais' : 'igual', { hoje: data, agora: hora });
      });
    }
    let fora = D.somar(hoje, 2);
    while (D.fimDeSemana(fora)) fora = D.somar(fora, 1);
    CD.rotina.definir(e, { pessoa: 'p1', data: fora, tipo: 'presencial', sai: '08:00', chega: '19:00' }, { hoje, agora });
    CD.compras.acabou(e, 'Café, Esponja, Leite', hoje);
    const item = (nome, ok) => ({ nome, ok });
    e.projetos.push(CD.modelo.limparProjeto({ nome: 'Pendurar os quadros da sala', comodo: 'sala', status: 'fazendo', custo: 60, criadoEm: inicio, itens: [item('Ganchos', true), item('Nível', false)] }));
    return e;
  }
  CD.exemplo = { tarefas, montar };
})();
