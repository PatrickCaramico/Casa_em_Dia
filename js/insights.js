/* Casa em Dia: insights gentis. O histórico mostra um costume, e o app sugere ajustar o quadro a ele, nunca o contrário.
   No máximo um por dia. Cada um aceita em um toque ou some para sempre (`estado.dicas` guarda a resposta). */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const OLHAR = 6; // quantas vezes recentes contam
  const LIMITE = 500;

  const idDe = (tarefa, tipo) => `d-${tarefa}-${tipo}`;
  /** O valor que mais aparece e quantas vezes. */
  function comum(lista) {
    const n = new Map();
    for (const x of lista) n.set(x, (n.get(x) || 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1])[0] || [undefined, 0];
  }

  /** Atrasa sempre no mesmo dia da semana e acaba saindo em outro. */
  function dia(t, vezes) {
    const { freq } = t;
    const dias = freq.tipo === 'dias' ? freq.dias : ['semanal', 'quinzenal'].includes(freq.tipo) ? [freq.dia] : [];
    for (const de of dias) {
      const l = vezes.filter((h) => h.tipo === 'feito' && D.diaSemana(h.vence) === de).slice(-OLHAR);
      const tarde = l.filter((h) => h.data > h.vence && D.diferenca(h.vence, h.data) < 7);
      if (tarde.length < 3 || tarde.length < l.length * 0.6) continue;
      const [para, n] = comum(tarde.map((h) => D.diaSemana(h.data)));
      if (n < 2 || dias.includes(para)) continue;
      return { de, para, vezes: tarde.length, total: l.length, freq: freq.tipo === 'dias' ? { tipo: 'dias', dias: dias.map((x) => (x === de ? para : x)).sort() } : { ...freq, dia: para } };
    }
    return null;
  }
  /** Pulada quase sempre: talvez a casa não precise dela tão seguido. */
  function espacar(t, vezes) {
    const { freq } = t;
    const nova = { diaria: { tipo: 'intervalo', n: 2 }, intervalo: { tipo: 'intervalo', n: Math.min(365, Math.ceil(freq.n * 1.5)) }, semanal: { tipo: 'quinzenal', dia: freq.dia }, quinzenal: { tipo: 'mensal', dia: 1 } }[freq.tipo];
    const l = vezes.slice(-OLHAR);
    const puladas = l.filter((h) => h.tipo === 'pulou').length;
    return nova && l.length >= 5 && puladas >= 3 ? { vezes: puladas, total: l.length, freq: nova } : null;
  }
  /** O período preferido é um, mas ela quase sempre sai em outro. */
  function periodo(t, vezes) {
    if (t.janela === 'qualquer') return null;
    const l = vezes.filter((h) => h.tipo === 'feito' && h.hora).slice(-OLHAR);
    const [para, n] = comum(l.map((h) => h.janela));
    return l.length >= 5 && para !== t.janela && n >= l.length * 0.75 ? { vezes: n, total: l.length, janela: para } : null;
  }
  /** O tempo na prática ficou longe do estimado várias vezes seguidas. */
  const tempo = (t, vezes) => CD.tempo.distante(t, vezes);
  const TIPOS = { dia, espacar, periodo, tempo };

  /** A sugestão de hoje, ou null. `eu` limita ao que é da pessoa ou ainda de ninguém. */
  function deHoje(estado, hoje, eu = '') {
    if (estado.dicas.some((d) => d.em === hoje)) return null; // já respondeu uma hoje: chega
    const respostas = new Map(estado.dicas.map((d) => [d.id, d]));
    const porTarefa = new Map();
    for (const h of estado.historico) if (h.tarefa && h.tipo !== 'reaberta') { if (!porTarefa.has(h.tarefa)) porTarefa.set(h.tarefa, []); porTarefa.get(h.tarefa).push(h); }
    for (const [tipo, ver] of Object.entries(TIPOS)) {
      for (const t of CD.equilibrio.abertas(estado)) {
        if (t.manutencao || !CD.perfis.minha(t.proxima.resp, eu)) continue;
        const r = respostas.get(idDe(t.id, tipo));
        if (r && r.nunca) continue;
        // Aceitou antes: só conta o que aconteceu depois da mudança.
        const vezes = (porTarefa.get(t.id) || []).filter((h) => !r || h.data > r.em);
        const achado = ver(t, vezes);
        if (achado) return { tipo, tarefa: t.id, nome: t.nome, ...achado };
      }
    }
    return null;
  }

  function texto(d) {
    const nome = (n) => D.NOMES[n];
    const artigo = (n) => ([0, 6].includes(n) ? 'no' : 'na');
    if (d.tipo === 'dia') return { frase: `“${d.nome}” ficou para depois em ${d.vezes} das últimas ${d.total} vezes que caiu ${artigo(d.de)} ${nome(d.de)}, e costuma sair ${artigo(d.para)} ${nome(d.para)}. Quer mudar de vez?`, sim: `Mudar para ${nome(d.para)}` };
    if (d.tipo === 'espacar') return { frase: `“${d.nome}” foi pulada ${d.vezes} das últimas ${d.total} vezes. Talvez a casa não precise dela tão seguido.`, sim: `Passar para ${CD.recorrencia.descrever(d.freq).toLowerCase()}` };
    if (d.tipo === 'tempo') return { frase: `“${d.nome}” está estimada em ${CD.resumos.duracao(d.de)}, mas na prática tem levado cerca de ${CD.resumos.duracao(d.minutos)}. Quer atualizar o estimado?`, sim: `Mudar para ${CD.resumos.duracao(d.minutos)}` };
    const quando = CD.disponibilidade.janela(d.janela).quando;
    return { frase: `“${d.nome}” quase sempre sai ${quando}. Quer deixar esse período como o preferido?`, sim: `Preferir ${quando}` };
  }

  function responder(estado, tarefa, tipo, hoje, nunca) {
    const id = idDe(tarefa, tipo);
    estado.dicas = [...estado.dicas.filter((d) => d.id !== id), { id, tarefa, em: hoje, nunca }].slice(-LIMITE);
  }
  /** Aplica a sugestão. Devolve a tarefa, ou null se ela já não vale mais. */
  function aceitar(estado, tarefa, tipo, op) {
    const t = CD.acoes.achar(estado, tarefa);
    const r = estado.dicas.find((d) => d.id === idDe(tarefa, tipo));
    const achado = t && TIPOS[tipo](t, estado.historico.filter((h) => h.tarefa === tarefa && h.tipo !== 'reaberta' && (!r || h.data > r.em)));
    if (!achado) return null;
    responder(estado, tarefa, tipo, op.hoje, false);
    return CD.acoes.salvar(estado, { id: tarefa, ...(tipo === 'periodo' ? { janela: achado.janela } : tipo === 'tempo' ? { minutos: achado.minutos } : { freq: achado.freq }) }, op);
  }
  const ignorar = (estado, tarefa, tipo, hoje) => { responder(estado, tarefa, tipo, hoje, true); return true; };

  CD.insights = { deHoje, texto, aceitar, ignorar };
})();
