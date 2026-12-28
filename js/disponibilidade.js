/* Casa em Dia: quem pode fazer o quê em cada período do dia.
   Estar em casa não é estar livre: no home office o horário é protegido e só cabe tarefa rápida, no intervalo. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;

  /** `tempo`: quantos minutos de casa cabem, no máximo, em um período livre. */
  const JANELAS = [
    { id: 'manha', nome: 'Manhã', quando: 'de manhã', inicio: 360, fim: 720, tempo: 120 },
    { id: 'almoco', nome: 'Almoço', quando: 'no almoço', inicio: 720, fim: 840, tempo: 40 },
    { id: 'tarde', nome: 'Tarde', quando: 'à tarde', inicio: 840, fim: 1080, tempo: 120 },
    { id: 'noite', nome: 'Noite', quando: 'à noite', inicio: 1080, fim: 1350, tempo: 90 }
  ];
  const DE_DIA = ['manha', 'almoco', 'tarde'];
  const DESCANSO = 30; // minutos entre chegar em casa e a primeira tarefa
  const CHEGA_TARDE = 19 * 60; // de 19h em diante, a noite é curta e sem nada pesado
  const TEMPO_DE_QUEM_CHEGA_TARDE = 45;
  const VEZES_DE_QUEM_CHEGA_TARDE = 2; // na rotina marcada para um dia, no máximo duas tarefas nessa noite
  const ACORDADO = 8 * 60; // antes de sair, só conta das 8h em diante, e até meia hora antes da saída

  const EXCECOES = {
    home: { nome: 'Home office', icone: 'casa', dica: 'só tarefas rápidas durante o dia' },
    presencial: { nome: 'Presencial', icone: 'predio', dica: 'fora até a noite' },
    viagem: { nome: 'Viagem', icone: 'mala', dica: 'não recebe nada' },
    doente: { nome: 'Doente', icone: 'termometro', dica: 'não recebe nada' },
    ferias: { nome: 'Férias em casa', icone: 'sol', dica: 'livre o dia todo' },
    puxado: { nome: 'Dia puxado', icone: 'bateria', dica: 'só o leve, e metade do teto' },
    // Só na rotina de um dia (js/rotina.js), que tem tela própria.
    casa: { nome: 'Em casa', icone: 'casa', dica: 'livre o dia todo', soRotina: true },
    folga: { nome: 'Folga', icone: 'sol', dica: 'em casa, com metade do teto', soRotina: true },
    visita: { nome: 'Visita em casa', icone: 'visita', dica: 'só tarefas leves e rápidas' },
    // A energia do dia usa o mesmo caminho das exceções, mas tem botões próprios.
    cansado: { nome: 'Cansado', icone: 'bateria', dica: 'menos esforço e nada pesado', energia: true },
    disposto: { nome: 'Disposto', icone: 'sol', dica: 'cabe um pouco mais', energia: true }
  };
  const BLOQUEIAM = ['viagem', 'doente'];
  const DIZEM_ONDE = ['home', 'presencial', 'viagem', 'ferias']; // onde a pessoa está: a rotina marcada para o dia vale no lugar destas

  const janela = (id) => JANELAS.find((j) => j.id === id);
  const janelaAgora = (min) => (JANELAS.find((j) => min < j.fim) || JANELAS[3]).id;

  function excecoesDe(estado, pessoaId, data) {
    const l = estado.excecoes.filter((e) => e.pessoa === pessoaId && e.de <= data && data <= e.ate);
    return l.some((e) => e.rotina) ? l.filter((e) => e.rotina || !DIZEM_ONDE.includes(e.tipo)) : l;
  }
  const energiaDe = (estado, pessoaId, data) => (excecoesDe(estado, pessoaId, data).find((e) => EXCECOES[e.tipo].energia) || { tipo: 'normal' }).tipo;
  const bloqueado = (estado, pessoaId, data) =>
    excecoesDe(estado, pessoaId, data).some((e) => BLOQUEIAM.includes(e.tipo) && !e.janelas);

  /** A hora em que a pessoa costuma chegar nos dias em que sai; serve para "Presencial" num dia que não era. */
  function chegadaDeCostume(pessoa) {
    const horas = pessoa.rotina.map((r) => r.chega).filter(Boolean).sort();
    return horas[Math.floor(horas.length / 2)] || '19:00';
  }

  /**
   * O dia de uma pessoa: para cada período, a situação e os limites do que cabe nele.
   * As exceções são aplicadas por cima da rotina, que nunca é alterada: quando acabam, tudo volta sozinho.
   */
  function doDia(estado, pessoa, data) {
    const rotina = pessoa.rotina[D.diaSemana(data)];
    const excecoes = excecoesDe(estado, pessoa.id, data);
    const dia = { chega: rotina.chega, tetoFator: 1, excecoes, janelas: {} };
    for (const j of JANELAS) dia.janelas[j.id] = { situacao: rotina[j.id], tempo: 0, maximo: 0, pesado: true, soLeve: false };

    for (const e of excecoes) {
      const vale = (id) => !e.janelas || e.janelas.includes(id);
      const por = (ids, situacao) => ids.filter(vale).forEach((id) => { dia.janelas[id].situacao = situacao; });
      if (e.tipo === 'home') { por(DE_DIA, 'home'); por(['noite'], 'livre'); if (!e.janelas) dia.chega = ''; }
      if (e.tipo === 'presencial' && e.sai) { por(JANELAS.map((j) => j.id), 'livre'); dia.sai = e.sai; dia.chega = e.chega; dia.rotina = true; }
      else if (e.tipo === 'presencial') { por(DE_DIA, 'fora'); por(['noite'], 'livre'); if (!e.janelas) dia.chega = e.chega || chegadaDeCostume(pessoa); }
      if (e.tipo === 'folga') dia.tetoFator = Math.min(dia.tetoFator, 0.5);
      if (['ferias', 'casa', 'folga'].includes(e.tipo)) { por(JANELAS.map((j) => j.id), 'livre'); if (!e.janelas) dia.chega = ''; }
      if (e.tipo === 'puxado') { if (!e.janelas) dia.tetoFator = 0.5; JANELAS.filter((j) => vale(j.id)).forEach((j) => { dia.janelas[j.id].soLeve = true; }); }
      if (e.tipo === 'cansado') { dia.tetoFator = Math.min(dia.tetoFator, 0.6); for (const j of JANELAS) Object.assign(dia.janelas[j.id], { pesado: false, cansado: true }); }
      if (e.tipo === 'disposto' && dia.tetoFator === 1) dia.tetoFator = 1.4;
      if (e.tipo === 'visita') JANELAS.filter((j) => vale(j.id)).forEach((j) => { Object.assign(dia.janelas[j.id], { soLeve: true, rapida: true }); });
    }
    // Viagem e doença valem mais que qualquer outra exceção do mesmo dia.
    for (const e of excecoes.filter((x) => BLOQUEIAM.includes(x.tipo))) for (const j of JANELAS) if (!e.janelas || e.janelas.includes(j.id)) dia.janelas[j.id].situacao = 'fora';

    const curto = estado.config.minutosHome;
    for (const j of JANELAS) {
      const x = dia.janelas[j.id];
      let tempo = j.tempo;
      if (dia.chega) {
        const chega = D.minutos(dia.chega);
        const antes = dia.sai ? Math.min(j.fim, D.minutos(dia.sai) - DESCANSO) - Math.max(ACORDADO, j.inicio) : 0;
        tempo = Math.min(tempo, Math.max(0, antes, j.fim - Math.max(chega + DESCANSO, j.inicio)));
        if (chega >= CHEGA_TARDE && j.id === 'noite') { tempo = Math.min(tempo, TEMPO_DE_QUEM_CHEGA_TARDE); x.pesado = false; x.chegouTarde = true; if (dia.rotina) x.vezes = VEZES_DE_QUEM_CHEGA_TARDE; }
        if (tempo === 0) x.situacao = 'fora';
      }
      if (x.situacao === 'fora') tempo = 0;
      if (x.situacao === 'home') { tempo = Math.min(tempo, curto); x.pesado = false; }
      x.tempo = tempo;
      x.maximo = x.rapida ? Math.min(tempo, 15) : tempo;
    }
    return dia;
  }

  /** Por que a tarefa não cabe neste período, ou '' quando cabe. `ocupado` e `vezes`: minutos e tarefas já comprometidos nele. */
  function impede(x, tarefa, ocupado = 0, vezes = 0) {
    if (x.situacao === 'fora') return 'fora';
    if (x.soLeve && tarefa.esforco !== 'leve') return 'puxado';
    if (!x.pesado && tarefa.esforco === 'pesado') return x.situacao === 'home' ? 'home' : x.cansado ? 'cansado' : 'cansaco';
    const minutos = CD.tempo.real(tarefa);
    if (minutos > x.maximo) return x.situacao === 'home' ? 'home' : 'tempo';
    if (ocupado + minutos > x.tempo || vezes >= (x.vezes || Infinity)) return 'cheio';
    return '';
  }

  /** Modelos de rotina da tela de boas-vindas. O índice é o dia da semana, com domingo no 0. */
  function rotinaModelo(tipo, chega = '20:00') {
    const livre = () => ({ manha: 'livre', almoco: 'livre', tarde: 'livre', noite: 'livre', chega: '' });
    const util = {
      home: () => ({ manha: 'home', almoco: 'home', tarde: 'home', noite: 'livre', chega: '' }),
      fora: () => ({ manha: 'fora', almoco: 'fora', tarde: 'fora', noite: 'livre', chega }),
      livre
    }[tipo] || livre;
    return Array.from({ length: 7 }, (_, d) => (d === 0 || d === 6 ? livre() : util()));
  }

  CD.disponibilidade = { DIZEM_ONDE, DESCANSO, CHEGA_TARDE, JANELAS, EXCECOES, BLOQUEIAM, janela, janelaAgora, excecoesDe, energiaDe, bloqueado, doDia, impede, rotinaModelo, chegadaDeCostume };
})();
