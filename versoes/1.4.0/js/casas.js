/* Casa em Dia: pontos de partida por tipo de casa. Cada um é o modelo comum com o que sai, o que muda e o que entra. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const M = CD.modelo;
  const t = (nome, comodo, freq, minutos, esforco, janela, extra) => ({ nome, comodo, freq, minutos, esforco, janela, quem: 'qualquer', manutencao: false, ...extra });

  const CASAS = {
    casal: { nome: 'Casal', pessoas: 2 },
    sozinho: {
      nome: 'Moro só', pessoas: 1,
      muda: { 'Lavar a louça': { freq: { tipo: 'diaria' }, minutos: 10 }, 'Limpar o banheiro': { minutos: 30 }, 'Aspirar ou varrer': { freq: { tipo: 'semanal', dia: 6 }, minutos: 20 }, 'Passar pano': { freq: { tipo: 'quinzenal', dia: 6 }, minutos: 20 }, 'Lavar roupa': { freq: { tipo: 'semanal', dia: 6 } }, 'Dobrar e guardar roupa': { freq: { tipo: 'semanal', dia: 0 }, minutos: 15 }, 'Limpar a geladeira': { minutos: 25 } },
      entra: [t('Planejar as refeições da semana', 'cozinha', { tipo: 'semanal', dia: 0 }, 15, 'leve', 'qualquer')]
    },
    republica: {
      nome: 'República', pessoas: 3,
      sai: ['Trocar a roupa de cama', 'Lavar roupa', 'Dobrar e guardar roupa', 'Lavar os tênis', 'Backup dos arquivos'], // cada um cuida do seu
      muda: { 'Limpar o banheiro': { freq: { tipo: 'dias', dias: [3, 6] } }, 'Limpar a geladeira': { freq: { tipo: 'quinzenal', dia: 0 }, minutos: 30 } },
      entra: [
        t('Limpar o fogão e a pia', 'cozinha', { tipo: 'dias', dias: [2, 5] }, 15, 'leve', 'noite'),
        t('Organizar a sala', 'sala', { tipo: 'dias', dias: [1, 4] }, 10, 'leve', 'noite'),
        t('Repor papel, sabão e detergente', 'geral', { tipo: 'semanal', dia: 6 }, 20, 'leve', 'qualquer'),
        t('Dividir as contas do mês', 'geral', { tipo: 'mensal', dia: 5 }, 20, 'leve', 'noite')
      ]
    },
    familia: {
      nome: 'Família', pessoas: 3, crianca: true,
      muda: { 'Lavar roupa': { freq: { tipo: 'dias', dias: [2, 4, 6] } }, 'Dobrar e guardar roupa': { freq: { tipo: 'dias', dias: [0, 3, 5] } } },
      entra: [
        t('Pôr e tirar a mesa', 'cozinha', { tipo: 'diaria' }, 10, 'leve', 'noite'),
        t('Guardar os brinquedos', 'sala', { tipo: 'diaria' }, 10, 'leve', 'noite'),
        t('Preparar mochila e lanche', 'cozinha', { tipo: 'dias', dias: [0, 1, 2, 3, 4] }, 15, 'leve', 'noite'),
        t('Conferir a agenda da escola', 'geral', { tipo: 'dias', dias: [1, 3] }, 10, 'leve', 'noite'),
        t('Separar roupas e brinquedos para doar', 'quarto', { tipo: 'meses', n: 6 }, 40, 'medio', 'qualquer')
      ]
    }
  };

  /** As tarefas sugeridas para um tipo de casa, em cópia. */
  function tarefas(tipo) {
    const { sai = [], muda = {}, entra = [] } = CASAS[tipo] || CASAS.casal;
    const base = M.MODELO.filter((x) => !sai.includes(x.nome)).map((x) => ({ ...x, ...muda[x.nome] }));
    // A manutenção fica por último, como no modelo comum.
    return structuredClone([...base.filter((x) => !x.manutencao), ...entra, ...base.filter((x) => x.manutencao)]);
  }
  /** Acerta quem mora na casa: guarda quem já está, tira o que sobra do fim e completa o que falta. */
  function ajustarPessoas(estado, tipo) {
    const casa = CASAS[tipo];
    const padrao = M.estadoInicial(estado.criadoEm);
    estado.pessoas = estado.pessoas.slice(0, casa.pessoas).map((p) => ({ ...p, crianca: false }));
    while (estado.pessoas.length < casa.pessoas) {
      const k = estado.pessoas.length;
      const livre = padrao.pessoas.find((p) => !estado.pessoas.some((x) => x.id === p.id));
      estado.pessoas.push(livre || M.criarPessoa({ nome: `Pessoa ${k + 1}` }, k));
    }
    const ultima = estado.pessoas[estado.pessoas.length - 1];
    if (casa.crianca) Object.assign(ultima, { nome: /^Pessoa \d/.test(ultima.nome) ? 'Criança' : ultima.nome, crianca: true, teto: { uteis: 3, fds: 4 } });
    else if (casa.pessoas > 2 && ultima.nome === 'Criança') Object.assign(ultima, { nome: `Pessoa ${casa.pessoas}`, teto: { uteis: 8, fds: 14 } });
    combinar(estado, tipo);
  }
  /** A divisão de partida. Criança entra com uma parte pequena. */
  function combinar(estado, tipo) {
    const l = estado.pessoas;
    if (l.length === 2 && tipo === 'casal') { estado.meta = M.estadoInicial(estado.criadoEm).meta; if (l.every((p) => p.id in estado.meta.uteis)) return; }
    const adultos = l.filter((p) => !p.crianca);
    const resto = 100 - 10 * (l.length - adultos.length);
    const parte = Object.fromEntries(l.map((p) => [p.id, p.crianca && adultos.length ? 10 : Math.round(resto / Math.max(1, adultos.length))]));
    estado.meta = { uteis: { ...parte }, fds: { ...parte } };
  }

  CD.casas = { CASAS, tarefas, ajustarPessoas, combinar };
})();
