/* Casa em Dia: o que dá para fazer com uma tarefa. Todas mudam o estado recebido; quem chama guarda a cópia para desfazer. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { pontos, partilha, ativas, creditosAbertos } = CD.equilibrio;
  const { distribuir, ocorrencia } = CD.rodizio;
  const LIMITE_HISTORICO = 6000;
  const LIMITE_CREDITOS = 200;

  const achar = (estado, id) => estado.tarefas.find((t) => t.id === id);

  /**
   * Nome da vez no histórico: sempre o mesmo para a mesma tarefa e o mesmo vencimento. Assim, se duas pessoas concluírem
   * a mesma vez em aparelhos diferentes, é uma conclusão só. `vez` só existe quando o vencimento se repete.
   */
  const idDaVez = (t, o) => `f-${t.id}-${o.vence}${o.vez ? `-${o.vez}` : ''}`;
  function agendar(estado, t, vence, op) {
    t.proxima = null;
    if (!vence) return;
    const o = ocorrencia(estado, t, vence, op);
    const usados = new Set(estado.historico.filter((h) => h.tarefa === t.id && h.vence === vence).map((h) => h.id));
    for (let n = 1; usados.has(idDaVez(t, o)); n++) o.vez = n;
    t.proxima = o;
  }
  function anotar(estado, registro) {
    estado.historico.push({ id: CD.modelo.novoId(), ...registro });
    // Em ordem de data: "fiz ontem" entra no lugar certo.
    for (let i = estado.historico.length - 1; i > 0 && estado.historico[i - 1].data > estado.historico[i].data; i--) {
      [estado.historico[i - 1], estado.historico[i]] = [estado.historico[i], estado.historico[i - 1]];
    }
    if (estado.historico.length > LIMITE_HISTORICO) estado.historico.splice(0, estado.historico.length - LIMITE_HISTORICO);
  }

  /* ---------- Créditos: quem segurou a vez do outro tem prioridade para receber de volta ---------- */
  /**
   * Registra que `para` assumiu uma vez de `de`. Desfazer a troca na mesma ocorrência cancela o crédito em vez de criar outro.
   * O esforço em si entra pelo histórico; o crédito só adianta a compensação e some quando ela acontece.
   */
  function creditar(estado, t, de, para, hoje) {
    if (!de || !para || de === para) return;
    const desta = (c) => c.tarefa === t.id && c.vence === t.proxima.vence && c.saldo > 0;
    const volta = estado.creditos.findIndex((c) => desta(c) && c.de === para && c.para === de);
    if (volta >= 0) { estado.creditos.splice(volta, 1); return; }
    const p = pontos(t);
    estado.creditos.push({ id: CD.modelo.novoId(), data: hoje, de, para, pontos: p, saldo: p, tarefa: t.id, nome: t.nome, vence: t.proxima.vence });
    if (estado.creditos.length > LIMITE_CREDITOS) estado.creditos.splice(0, estado.creditos.length - LIMITE_CREDITOS);
  }
  function abater(estado, pessoa, p, hoje) {
    for (const c of creditosAbertos(estado, hoje)) {
      if (c.de !== pessoa || p <= 0) continue;
      const parte = Math.min(c.saldo, p);
      c.saldo -= parte;
      p -= parte;
    }
  }

  /* ---------- Concluir e pular ---------- */
  /** op: por (ids), hoje, agora (minutos). Registra, abate créditos e agenda a próxima. */
  function concluir(estado, id, op) {
    const t = achar(estado, id);
    const o = t && t.proxima;
    if (!o) return null;
    const por = (op.por && op.por.length ? op.por : o.resp).filter((x) => estado.pessoas.some((p) => p.id === x));
    if (!por.length) return null;
    const p = pontos(t);
    anotar(estado, {
      id: idDaVez(t, o), tipo: 'feito', tarefa: t.id, nome: t.nome, comodo: t.comodo, data: op.hoje, hora: op.agora ? D.hora(op.agora) : '', por, resp: [...o.resp],
      pontos: p, minutos: t.minutos, janela: op.agora ? CD.disponibilidade.janelaAgora(op.agora) : o.janela,
      vence: o.vence, planejada: o.data, partilha: partilha(estado, op.hoje)
    });
    // Quem ia passar a vez acabou fazendo: o favor não aconteceu.
    estado.creditos = estado.creditos.filter((c) => !(c.tarefa === t.id && c.vence === o.vence && por.includes(c.de) && !por.includes(c.para)));
    for (const quem of por) abater(estado, quem, p, op.hoje);
    t.ultima = { data: op.hoje, por };
    agendar(estado, t, CD.recorrencia.proxima(t.freq, { vence: o.vence, feito: op.hoje }), { hoje: op.hoje, agora: op.agora });
    return t;
  }

  /** Tarefa que não está no quadro (as extras do mutirão): só entra no histórico. */
  function registrarExtra(estado, { nome, comodo, minutos, esforco = 'leve', por }, op) {
    const p = pontos({ minutos, esforco });
    anotar(estado, {
      tipo: 'feito', tarefa: '', nome, comodo, data: op.hoje, hora: D.hora(op.agora || 0), por: [por], resp: [por], pontos: p, minutos,
      janela: CD.disponibilidade.janelaAgora(op.agora || 0), vence: op.hoje, planejada: op.hoje, partilha: partilha(estado, op.hoje)
    });
    abater(estado, por, p, op.hoje);
  }

  /** Sem punição: não conta esforço nem atraso, e a próxima vem na data normal. */
  function pular(estado, id, op) {
    const t = achar(estado, id);
    const o = t && t.proxima;
    if (!o) return null;
    anotar(estado, {
      id: idDaVez(t, o), tipo: 'pulou', tarefa: t.id, nome: t.nome, comodo: t.comodo, data: op.hoje, hora: '', por: [], resp: [...o.resp],
      pontos: 0, minutos: 0, janela: o.janela, vence: o.vence, planejada: o.data, partilha: {}
    });
    estado.creditos = estado.creditos.filter((c) => !(c.tarefa === t.id && c.vence === o.vence)); // a vez não existiu, o favor também não
    agendar(estado, t, CD.recorrencia.proxima(t.freq, { vence: o.vence, feito: op.hoje, pulou: true }), { hoje: op.hoje, agora: op.agora });
    return t;
  }

  /* ---------- Mudar de data ou de mãos ---------- */
  function mover(estado, t, nova, op, extra = {}) {
    const o = t.proxima;
    const antes = o.resp.length === 1 ? o.resp[0] : null;
    Object.assign(o, nova, { fixo: true }, extra);
    if (antes && o.resp.length === 1) creditar(estado, t, antes, o.resp[0], op.hoje);
    return t;
  }

  /** O que aconteceria com "Hoje não consigo", para mostrar antes de escolher: { passar, reagendar }. */
  function alternativas(estado, id, op) {
    const t = achar(estado, id);
    const o = t.proxima;
    const atual = o.resp.length === 1 ? o.resp[0] : null;
    const dia = D.maior(o.data, op.hoje);
    const passar = atual && t.quem === 'qualquer' ? distribuir(estado, t, dia, { ...op, fixarData: true, evitar: atual }) : null;
    const reagendar = distribuir(estado, t, D.somar(dia, 1), { ...op, preferir: atual });
    return { passar: passar && passar.resp.length ? passar : null, reagendar: reagendar.resp.length ? reagendar : null };
  }

  /** "Hoje não consigo": passa a vez se o outro tem espaço hoje; se não tem, reagenda. Nunca despeja em quem não pode. */
  function naoConsigo(estado, id, modo, op) {
    const t = achar(estado, id);
    const { passar, reagendar } = alternativas(estado, id, op);
    const nova = modo === 'passar' ? passar || reagendar : reagendar || passar;
    if (!nova) return null;
    const de = t.proxima.resp[0];
    mover(estado, t, nova, op, { motivo: nova === passar ? { cod: 'cobriu', outro: de } : { cod: 'reagendada' } });
    return { tarefa: t, passou: nova === passar };
  }

  /** Leva para uma data escolhida, de preferência com a mesma pessoa. A data é respeitada mesmo sem espaço, com aviso. */
  function adiar(estado, id, data, op) {
    const t = achar(estado, id);
    const o = t.proxima;
    const nova = distribuir(estado, t, data, { ...op, fixarData: true, preferir: o.resp[0] });
    if (!nova.resp.length) {
      mover(estado, t, { data: D.maior(data, op.hoje), janela: o.janela, resp: o.resp, aviso: 'apertado' }, op, { motivo: { cod: 'escolhida' } });
      return t;
    }
    return mover(estado, t, nova, op, { motivo: { cod: String(nova.resp) === String(o.resp) ? 'escolhida' : nova.motivo.cod, outro: nova.motivo.outro, por: nova.motivo.por } });
  }

  /** Inverte o responsável da vez. Se o outro não pode no dia, vai para o primeiro dia em que pode. */
  function trocar(estado, id, op) {
    const t = achar(estado, id);
    const o = t.proxima;
    const atual = o.resp[0];
    if (o.resp.length !== 1 || ativas(estado).length < 2) return null;
    const livre = t.quem === 'qualquer' ? t : { ...t, quem: 'qualquer' }; // tarefa fixa também pode ser trocada, só desta vez
    const nova = distribuir(estado, livre, D.maior(o.data, op.hoje), { ...op, evitar: atual });
    if (!nova.resp.length) return null;
    return mover(estado, t, nova, op, { motivo: { cod: 'trocada', outro: atual, saiuDe: nova.motivo.saiuDe, porque: nova.motivo.porque } });
  }

  /** A manutenção tem tela e aviso próprios, e não entra nas atrasadas do dia a dia. */
  const atrasadas = (estado, hoje, eu = '') => CD.equilibrio.abertas(estado).filter((t) => t.proxima.data < hoje && !t.manutencao && CD.perfis.minha(t.proxima.resp, eu));

  /** Reagenda tudo que atrasou (com `op.eu`, só o que é da pessoa) a partir de `data`. O que passaria do teto de alguém segue para os dias seguintes. */
  function empurrar(estado, data, op) {
    const lista = atrasadas(estado, op.hoje, op.eu).sort((a, b) => pontos(b) - pontos(a));
    const destino = {};
    for (const t of lista) {
      const nova = distribuir(estado, t, data, { ...op, preferir: t.quem === 'qualquer' ? undefined : t.proxima.resp[0] });
      const [antes, depois] = [t.proxima.resp, nova.resp];
      Object.assign(t.proxima, nova, { fixo: true, motivo: { ...nova.motivo, saiuDe: nova.data !== data ? data : undefined } });
      if (antes.length === 1 && depois.length === 1) creditar(estado, t, antes[0], depois[0], op.hoje);
      destino[nova.data] = (destino[nova.data] || 0) + 1;
    }
    return { total: lista.length, destino };
  }

  /** Hora de aliviar? Só quando acumulou de verdade: 4 ou mais, ou mais de um dia inteiro de esforço. */
  function aliviar(estado, hoje, eu = '') {
    const lista = atrasadas(estado, hoje, eu);
    const soma = lista.reduce((s, t) => s + pontos(t), 0);
    const dia = Math.max(1, ...ativas(estado).map((p) => p.teto.uteis));
    if (lista.length < 4 && soma <= dia) return null;
    const frequentes = lista.filter((t) => CD.recorrencia.ciclo(t.freq) < 7);
    return { total: lista.length, minutos: lista.reduce((s, t) => s + t.minutos, 0), frequentes: frequentes.map((t) => t.id) };
  }

  /* ---------- Cadastro ---------- */
  /** Cria ou altera. A agenda só é refeita quando muda algo que mexe nela. `op.vence` marca à mão a próxima data. */
  function salvar(estado, dados, op) {
    const antiga = dados.id && achar(estado, dados.id);
    const t = CD.modelo.limparTarefa({ ...antiga, ...dados }, estado.pessoas);
    if (!t) return null;
    const retrato = (x) => JSON.stringify([x.quem, x.janela, x.minutos, x.esforco]);
    // Tarefa de uma vez só, já feita: corrigir o nome não a traz de volta. Só uma data nova traz.
    const novaData = !antiga || (!antiga.proxima && t.freq.tipo !== 'unica') || JSON.stringify(antiga.freq) !== JSON.stringify(t.freq);
    const novasRegras = antiga && retrato(antiga) !== retrato(t);
    const alvo = antiga ? Object.assign(antiga, t) : t;
    if (!antiga) estado.tarefas.push(t);
    if (op.vence) agendar(estado, alvo, op.vence, op);
    else if (novaData) {
      // Já feita hoje: a frequência nova começa a contar de amanhã.
      const ultima = alvo.ultima && alvo.ultima.data;
      const de = ultima === op.hoje && alvo.freq.tipo !== 'unica' ? D.somar(op.hoje, 1) : op.hoje;
      agendar(estado, alvo, CD.recorrencia.primeira(alvo.freq, de, ultima), op);
    }
    else if (novasRegras && alvo.proxima) agendar(estado, alvo, alvo.proxima.vence, op);
    return alvo;
  }
  function pausar(estado, id, pausada, op) {
    const t = achar(estado, id);
    t.pausada = pausada;
    if (!pausada) agendar(estado, t, t.proxima && t.proxima.data >= op.hoje ? t.proxima.vence : CD.recorrencia.primeira(t.freq, op.hoje, t.ultima && t.ultima.data), op);
    return t;
  }
  function excluir(estado, id) {
    const t = achar(estado, id);
    const vence = t.proxima && t.proxima.vence;
    estado.tarefas = estado.tarefas.filter((x) => x !== t);
    estado.dicas = estado.dicas.filter((d) => d.tarefa !== id);
    estado.creditos = estado.creditos.filter((c) => !(c.tarefa === id && c.vence === vence)); // favor já feito continua valendo
  }
  /** "Última vez feita" informada à mão, na Manutenção: recalcula o vencimento. */
  function ajustarUltima(estado, id, data, op) {
    const t = achar(estado, id);
    t.ultima = { data, por: (t.ultima && t.ultima.por) || [] };
    agendar(estado, t, CD.recorrencia.primeira(t.freq, op.hoje, data), op);
    return t;
  }

  CD.acoes = {
    achar, agendar, idDaVez, concluir, registrarExtra, pular, alternativas, naoConsigo, adiar, trocar, atrasadas, empurrar, aliviar,
    salvar, pausar, excluir, ajustarUltima, creditar
  };
})();
