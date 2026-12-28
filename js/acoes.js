/* Casa em Dia: o que dá para fazer com uma tarefa. Todas mudam o estado recebido; quem chama guarda a cópia para desfazer. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { pontos, partilha, ativas, creditosAbertos } = CD.equilibrio;
  const { distribuir, ocorrencia, por: porNoLugar } = CD.rodizio;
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
    if (vence) t.proxima = numerar(estado, t, ocorrencia(estado, t, vence, op));
    encerrarReabertas(estado, t);
  }
  /** Uma vez reaberta não ocupa o nome: concluir de novo usa o mesmo registro. */
  function numerar(estado, t, o) {
    const usados = new Set(estado.historico.filter((h) => h.tarefa === t.id && h.vence === o.vence && h.tipo !== 'reaberta').map((h) => h.id));
    for (let n = 1; usados.has(idDaVez(t, o)); n++) o.vez = n;
    return o;
  }
  /** Este registro é desta vez? Os de antes da sincronização têm nome sorteado, e aí vale o vencimento. */
  const ehDaVez = (t, o, h) => (h.id.startsWith(`f-${t.id}-`) ? h.id === idDaVez(t, o) : h.vence === o.vence);
  /** A tarefa seguiu para outra vez: o que foi reaberto antes já não está esperando no quadro. */
  function encerrarReabertas(estado, t) {
    for (const h of estado.historico) if (h.pendente && h.tarefa === t.id && !(t.proxima && ehDaVez(t, t.proxima, h))) delete h.pendente;
  }
  /** O vencimento seguinte ao de um registro, pulando os que já foram feitos ou pulados: reabrir e concluir de novo não repete nenhum. */
  function seguinte(estado, t, h) {
    const outros = new Map(estado.historico.filter((x) => x.tarefa === t.id && x.tipo !== 'reaberta' && x.id !== h.id).map((x) => [x.vence, x]));
    const depois = (x) => CD.recorrencia.proxima(t.freq, { vence: x.vence, feito: x.data, pulou: x.tipo === 'pulou' });
    let v = depois(h);
    while (v && outros.has(v)) {
      const w = depois(outros.get(v));
      if (!w || w <= v) break;
      v = w;
    }
    return v;
  }
  const emOrdem = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.vence < b.vence ? -1 : a.vence > b.vence ? 1 : 0);
  /** O registro mais recente da tarefa que ainda vale. `so` limita a um tipo. */
  const ultimo = (estado, t, so) => estado.historico.filter((h) => h.tarefa === t.id && (so ? h.tipo === so : h.tipo !== 'reaberta')).reduce((a, b) => (a && emOrdem(a, b) > 0 ? a : b), null);
  function refazerUltima(estado, t) {
    const h = ultimo(estado, t, 'feito');
    t.ultima = h ? { data: h.data, por: [...h.por] } : null;
  }
  function anotar(estado, registro) {
    const r = { id: CD.modelo.novoId(), quando: Date.now(), ...registro };
    // Concluir de novo o que foi reaberto: o mesmo registro, com o que já estava anotado nele.
    const k = estado.historico.findIndex((h) => h.id === r.id);
    if (k >= 0) { const [velho] = estado.historico.splice(k, 1); if (velho.passos) r.passos = velho.passos; }
    estado.historico.push(r);
    // Em ordem de data: "fiz ontem" entra no lugar certo.
    for (let i = estado.historico.length - 1; i > 0 && estado.historico[i - 1].data > estado.historico[i].data; i--) {
      [estado.historico[i - 1], estado.historico[i]] = [estado.historico[i], estado.historico[i - 1]];
    }
    if (estado.historico.length > LIMITE_HISTORICO) estado.historico.splice(0, estado.historico.length - LIMITE_HISTORICO);
    return r;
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
  /** O efeito de uma conclusão nos favores. Fica anotado no registro, para `estornar` conseguir voltar atrás. */
  function compensar(estado, h, hoje) {
    // Quem ia passar a vez acabou fazendo: o favor não aconteceu.
    const sai = (c) => h.tarefa && c.tarefa === h.tarefa && c.vence === h.vence && h.por.includes(c.de) && !h.por.includes(c.para);
    const favores = estado.creditos.filter(sai);
    if (favores.length) { h.favores = favores; estado.creditos = estado.creditos.filter((c) => !sai(c)); }
    const abateu = [];
    for (const quem of h.por) {
      let p = h.pontos;
      for (const c of creditosAbertos(estado, hoje)) {
        if (c.de !== quem || p <= 0 || c.data > h.data) continue;
        const parte = Math.min(c.saldo, p);
        c.saldo -= parte;
        p -= parte;
        abateu.push({ id: c.id, pontos: parte });
      }
    }
    if (abateu.length) h.abateu = abateu;
  }
  function estornar(estado, h) {
    for (const f of h.favores || []) if (!estado.creditos.some((c) => c.id === f.id)) estado.creditos.push(f);
    for (const a of h.abateu || []) { const c = estado.creditos.find((x) => x.id === a.id); if (c) c.saldo = Math.min(c.pontos, c.saldo + a.pontos); }
    delete h.favores;
    delete h.abateu;
  }

  /* ---------- Concluir e pular ---------- */
  /** op: por (ids), hoje, agora (minutos). Registra, abate créditos e agenda a próxima. */
  function concluir(estado, id, op) {
    const t = achar(estado, id);
    const o = t && t.proxima;
    if (!o) return null;
    const por = (op.por && op.por.length ? op.por : o.resp).filter((x) => estado.pessoas.some((p) => p.id === x));
    if (!por.length) return null;
    const h = anotar(estado, {
      id: idDaVez(t, o), tipo: 'feito', tarefa: t.id, nome: t.nome, comodo: t.comodo, data: op.hoje, hora: op.agora ? D.hora(op.agora) : '', por, resp: [...o.resp],
      pontos: pontos(t), minutos: CD.tempo.real(t), janela: op.agora ? CD.disponibilidade.janelaAgora(op.agora) : o.janela,
      vence: o.vence, planejada: o.data, partilha: partilha(estado, op.hoje)
    });
    compensar(estado, h, op.hoje);
    t.ultima = { data: op.hoje, por };
    agendar(estado, t, seguinte(estado, t, h), { hoje: op.hoje, agora: op.agora });
    return t;
  }

  /** Tarefa que não está no quadro (as extras do mutirão): só entra no histórico. */
  function registrarExtra(estado, { nome, comodo, minutos, esforco = 'leve', por }, op) {
    const h = anotar(estado, {
      tipo: 'feito', tarefa: '', nome, comodo, data: op.hoje, hora: D.hora(op.agora || 0), por: [por], resp: [por], pontos: pontos({ minutos, esforco }), minutos,
      janela: CD.disponibilidade.janelaAgora(op.agora || 0), vence: op.hoje, planejada: op.hoje, partilha: partilha(estado, op.hoje)
    });
    compensar(estado, h, op.hoje);
  }

  /** Sem punição: não conta esforço nem atraso, e a próxima vem na data normal. */
  function pular(estado, id, op) {
    const t = achar(estado, id);
    const o = t && t.proxima;
    if (!o) return null;
    const h = anotar(estado, {
      id: idDaVez(t, o), tipo: 'pulou', tarefa: t.id, nome: t.nome, comodo: t.comodo, data: op.hoje, hora: '', por: [], resp: [...o.resp],
      pontos: 0, minutos: 0, janela: o.janela, vence: o.vence, planejada: o.data, partilha: {}
    });
    estado.creditos = estado.creditos.filter((c) => !(c.tarefa === t.id && c.vence === o.vence)); // a vez não existiu, o favor também não
    agendar(estado, t, seguinte(estado, t, h), { hoje: op.hoje, agora: op.agora });
    return t;
  }

  /* ---------- Reabrir e corrigir o que já foi feito ---------- */
  const LIMITE_PASSOS = 10;
  const passo = (h, p) => { h.passos = [...(h.passos || []), p].slice(-LIMITE_PASSOS); };
  const retrato = (h) => ({ por: [...h.por], data: h.data, hora: h.hora });
  /** O que a casa já ganhou não se perde: guarda a melhor contagem antes de mexer no passado. */
  const guardarConquista = (estado, hoje) => { estado.conquistas = Math.max(estado.conquistas || 0, CD.enfeites.semanas(estado, hoje)); };

  /**
   * Põe de volta no quadro a vez de um registro reaberto, no lugar da próxima que estava marcada: a tarefa segue com uma só aberta.
   * Volta para hoje, ou para a data em que estava marcada quando `h.pendente` é 'original'.
   */
  function abrirVez(estado, t, h, op) {
    const quando = { hoje: op.hoje, agora: op.agora };
    let lugar;
    if (h.pendente === 'original') {
      lugar = distribuir(estado, t, h.planejada, { ...quando, fixarData: D.diferenca(op.hoje, h.planejada) <= CD.equilibrio.HORIZONTE });
      if (lugar.motivo.cod === 'ninguem') { const resp = h.resp.filter((x) => ativas(estado).some((p) => p.id === x)); if (resp.length) lugar = { ...lugar, resp, motivo: { cod: 'escolhida' } }; }
      lugar = { ...lugar, data: h.planejada, fixo: true };
    } else {
      lugar = distribuir(estado, t, op.hoje, { ...quando, fixarData: true });
      if (!lugar.resp.length) lugar = distribuir(estado, t, op.hoje, quando); // hoje ninguém pode: o primeiro dia que cabe, com o motivo
    }
    const o = { vence: h.vence, fixo: false, ...lugar };
    const base = `f-${t.id}-${h.vence}`;
    if (h.id.startsWith(`${base}-`)) o.vez = Number(h.id.slice(base.length + 1));
    t.proxima = h.id.startsWith(base) ? o : numerar(estado, t, o);
    encerrarReabertas(estado, t);
  }

  /**
   * "Não foi feita de verdade": o registro fica, marcado como reaberto e fora das contas, e a tarefa volta para o quadro.
   * op: eu (quem reabre); original (volta para a data em que estava marcada; na manutenção é o padrão, para seguir vencida).
   */
  function reabrir(estado, id, op) {
    const h = estado.historico.find((x) => x.id === id);
    if (!h || h.tipo === 'reaberta') return null;
    guardarConquista(estado, op.hoje);
    estornar(estado, h);
    estado.creditos = estado.creditos.filter((c) => !(h.tarefa && c.tarefa === h.tarefa && c.vence === h.vence));
    passo(h, { o: 'reaberta', por: op.eu || '', em: op.hoje, antes: retrato(h), ...(h.tipo === 'pulou' ? { pulou: true } : {}) });
    Object.assign(h, { tipo: 'reaberta', quando: Date.now() });
    delete h.tempo; // não foi feita: a resposta sobre o tempo também não vale
    let t = h.tarefa && achar(estado, h.tarefa);
    if (t) CD.tempo.medir(estado, t);
    if (!t) {
      // Extra do mutirão ou tarefa já excluída: volta como tarefa de uma vez só. O nome fixo evita duas, uma de cada aparelho.
      const peso = h.minutos ? (h.pontos * 10) / h.minutos : 1;
      t = CD.modelo.limparTarefa({ id: `r-${h.id}`.slice(0, 80), nome: h.nome, comodo: h.comodo, minutos: h.minutos || 15, esforco: peso >= 1.75 ? 'pesado' : peso >= 1.25 ? 'medio' : 'leve', freq: { tipo: 'unica', data: op.hoje } }, estado.pessoas);
      estado.tarefas.push(t);
      agendar(estado, t, op.hoje, { hoje: op.hoje, agora: op.agora });
      return t;
    }
    if (t.ultima && t.ultima.data === h.data) refazerUltima(estado, t);
    for (const i of estado.mutirao ? estado.mutirao.itens : []) if (i.tarefa === t.id) i.feito = false;
    t.pausada = false;
    h.pendente = (op.original === undefined ? t.manutencao : op.original) ? 'original' : 'hoje';
    abrirVez(estado, t, h, op);
    return t;
  }

  /* ---------- Tempo na prática ---------- */
  /** Refaz o tempo aprendido. Se ele mudou, a próxima vez é redistribuída, a não ser que alguém já tenha escolhido o lugar dela. */
  function remedir(estado, t, op) {
    const antes = CD.tempo.real(t);
    CD.tempo.medir(estado, t);
    const o = t.proxima;
    if (CD.tempo.real(t) !== antes && o && !o.fixo && !t.pausada && o.data >= op.hoje) agendar(estado, t, o.vence, { hoje: op.hoje, agora: op.agora });
    return t;
  }
  /** Quanto levou esta conclusão, perto do esperado: 'menos', 'igual', 'mais', ou '' para tirar a resposta. */
  function responderTempo(estado, id, resposta, op) {
    const h = estado.historico.find((x) => x.id === id);
    const t = h && h.tipo === 'feito' && h.tarefa && achar(estado, h.tarefa);
    if (!t || (h.tempo || '') === resposta) return null;
    if (resposta) h.tempo = resposta; else delete h.tempo;
    return remedir(estado, t, op);
  }
  /** Volta ao tempo estimado e recomeça a aprender. */
  function zerarTempo(estado, id, op) {
    const t = achar(estado, id);
    for (const h of CD.tempo.respostasDe(estado, id)) delete h.tempo;
    return remedir(estado, t, op);
  }

  /** Corrige quem fez, quando e quanto demorou, sem reabrir: { por, data, hora, tempo }. Pontos, favores e a próxima vez acompanham. */
  function corrigir(estado, id, novo, op) {
    const h = estado.historico.find((x) => x.id === id);
    const por = novo.por.filter((x) => estado.pessoas.some((p) => p.id === x));
    if (!h || h.tipo !== 'feito' || !por.length || !D.valida(novo.data) || novo.data > op.hoje) return null;
    const mudouQuem = String([...por].sort()) !== String([...h.por].sort());
    const mudouData = novo.data !== h.data;
    const respondeu = novo.tempo !== undefined && !!responderTempo(estado, id, novo.tempo, op);
    if (!mudouQuem && !mudouData && novo.hora === h.hora) return respondeu ? h : null;
    guardarConquista(estado, op.hoje);
    const t = h.tarefa && achar(estado, h.tarefa);
    const batia = t && t.ultima && t.ultima.data === h.data;
    const mandava = t && ultimo(estado, t) === h;
    passo(h, { o: 'corrigida', por: op.eu || '', em: op.hoje, antes: retrato(h) });
    if (mudouQuem) estornar(estado, h);
    if (novo.hora && novo.hora !== h.hora) h.janela = CD.disponibilidade.janelaAgora(D.minutos(novo.hora));
    Object.assign(h, { por, data: novo.data, hora: novo.hora });
    if (mudouData) { h.partilha = partilha(estado, h.data); estado.historico.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0)); }
    if (mudouQuem) compensar(estado, h, op.hoje);
    if (!t) return h;
    CD.tempo.medir(estado, t);
    if (batia || !t.ultima || h.data > t.ultima.data) refazerUltima(estado, t);
    // A próxima só é refeita se saiu desta conclusão, e nunca no lugar de uma vez reaberta.
    const agora = ultimo(estado, t);
    if (t.proxima && (mandava ? batia : agora === h) && !estado.historico.some((x) => x.pendente && x.tarefa === t.id && ehDaVez(t, t.proxima, x))) {
      const vence = mudouData ? seguinte(estado, t, agora) : t.proxima.vence;
      if (vence && (vence !== t.proxima.vence || !t.proxima.fixo)) agendar(estado, t, vence, { hoje: op.hoje, agora: op.agora });
    }
    return h;
  }

  /**
   * Depois de juntar com outro aparelho: uma reabertura que ninguém atendeu precisa estar no quadro, mesmo que a tarefa tenha
   * vindo do outro lado já na vez seguinte. Se alguém concluiu depois dela, a conclusão mais recente vale.
   */
  function retomarReaberta(estado, t, op) {
    const minhas = estado.historico.filter((h) => h.tarefa === t.id);
    const h = minhas.filter((x) => x.tipo === 'reaberta' && x.pendente).reduce((a, b) => (a && a.quando >= b.quando ? a : b), null);
    if (!h || (t.proxima && ehDaVez(t, t.proxima, h)) || minhas.some((x) => x.tipo !== 'reaberta' && x.quando > h.quando)) return false;
    if (t.ultima && t.ultima.data === h.data) refazerUltima(estado, t);
    abrirVez(estado, t, h, op);
    return true;
  }

  /* ---------- Mudar de data ou de mãos ---------- */
  function mover(estado, t, nova, op, extra = {}) {
    const o = t.proxima;
    const antes = o.resp.length === 1 ? o.resp[0] : null;
    porNoLugar(o, { ...nova, fixo: true, ...extra });
    if (antes && o.resp.length === 1) creditar(estado, t, antes, o.resp[0], op.hoje);
    return t;
  }

  /** Quando a vez vai mais para a frente por escolha de alguém, o motivo guarda de que dia ela saiu: o detalhe daquele dia mostra "adiada". */
  const deOnde = (o, data) => (data > o.data ? { saiuDe: o.data, porque: 'adiada' } : {});
  /** Leva para um lugar já conferido (veja CD.dias.encaixe). */
  function levar(estado, id, nova, op) {
    const t = achar(estado, id);
    const [antes, o] = [t.proxima.resp, t.proxima];
    const mudou = antes.length > 0 && String(antes) !== String(nova.resp);
    return mover(estado, t, { data: nova.data, janela: nova.janela, resp: [...nova.resp], aviso: nova.aviso || '' }, op, { motivo: { cod: mudou ? 'trocada' : 'escolhida', ...(mudou ? { outro: antes[0] } : {}), ...deOnde(o, nova.data) } });
  }
  /** Passa a vez para uma pessoa, no mesmo dia. */
  function passarPara(estado, id, quem, op) {
    const t = achar(estado, id);
    const nova = distribuir(estado, { ...t, quem }, D.maior(t.proxima.data, op.hoje), { hoje: op.hoje, agora: op.agora, fixarData: true });
    return nova.resp.length ? levar(estado, id, nova, op) : null;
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
    mover(estado, t, nova, op, { motivo: nova === passar ? { cod: 'cobriu', outro: de } : { cod: 'reagendada', ...deOnde(t.proxima, nova.data) } });
    return { tarefa: t, passou: nova === passar };
  }

  /** Leva para uma data escolhida, de preferência com a mesma pessoa. A data é respeitada mesmo sem espaço, com aviso. */
  function adiar(estado, id, data, op) {
    const t = achar(estado, id);
    const o = t.proxima;
    const nova = distribuir(estado, t, data, { ...op, fixarData: true, preferir: o.resp[0] });
    if (!nova.resp.length) {
      mover(estado, t, { data: D.maior(data, op.hoje), janela: o.janela, resp: o.resp, aviso: 'apertado' }, op, { motivo: { cod: 'escolhida', ...deOnde(o, data) } });
      return t;
    }
    return mover(estado, t, nova, op, { motivo: { cod: String(nova.resp) === String(o.resp) ? 'escolhida' : nova.motivo.cod, outro: nova.motivo.outro, por: nova.motivo.por, ...deOnde(o, nova.data) } });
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
      porNoLugar(t.proxima, { ...nova, fixo: true, motivo: { ...nova.motivo, saiuDe: nova.data !== data ? data : undefined } });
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
    return { total: lista.length, minutos: lista.reduce((s, t) => s + CD.tempo.real(t), 0), frequentes: frequentes.map((t) => t.id) };
  }

  /* ---------- Cadastro ---------- */
  /** Cria ou altera. A agenda só é refeita quando muda algo que mexe nela. `op.vence` marca à mão a próxima data. */
  function salvar(estado, dados, op) {
    const antiga = dados.id && achar(estado, dados.id);
    const t = CD.modelo.limparTarefa({ ...antiga, ...dados }, estado.pessoas);
    if (!t) return null;
    const regras = (x) => JSON.stringify([x.quem, x.janela, x.minutos, x.esforco]);
    // Tarefa de uma vez só, já feita: corrigir o nome não a traz de volta. Só uma data nova traz.
    const novaData = !antiga || (!antiga.proxima && t.freq.tipo !== 'unica') || JSON.stringify(antiga.freq) !== JSON.stringify(t.freq);
    const novasRegras = antiga && regras(antiga) !== regras(t);
    if (antiga && antiga.minutos !== t.minutos) CD.tempo.esquecer(estado, antiga); // a duração foi dita de novo: vale ela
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
    achar, agendar, idDaVez, seguinte, reabrir, corrigir, retomarReaberta, responderTempo, zerarTempo, concluir, registrarExtra, pular, alternativas, naoConsigo, adiar, levar, passarPara, trocar, atrasadas, empurrar, aliviar,
    salvar, pausar, excluir, ajustarUltima, creditar
  };
})();
