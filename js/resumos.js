/* Casa em Dia: frases, estatísticas e textos para compartilhar. A linguagem é de parceria: nunca aponta culpado. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { janela, JANELAS } = CD.disponibilidade;
  const { real } = CD.tempo;
  const { ativas, abertas, medir, pontos, MEMORIA } = CD.equilibrio;

  /* ---------- Nomes ---------- */
  const pessoa = (estado, id) => estado.pessoas.find((p) => p.id === id) || { id, nome: 'Alguém', artigo: '', cor: 'ciano' };
  /** "a Lara", "da Lara", "para a Lara"; sem artigo, "Lara", "de Lara", "para Lara". */
  function nome(estado, id, prep = '') {
    const { nome: n, artigo: a } = pessoa(estado, id);
    if (prep === 'de') return a ? `d${a} ${n}` : `de ${n}`;
    if (prep) return `${prep} ${a ? `${a} ` : ''}${n}`;
    return a ? `${a} ${n}` : n;
  }
  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
  const nomes = (estado, ids) => juntar(ids.map((id) => pessoa(estado, id).nome));
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  function duracao(min) {
    if (min < 60) return `${min} min`;
    return `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
  }
  /** O tempo de uma tarefa como aparece nas listas: o til avisa que é o da prática, e não o estimado. */
  const tempo = (t) => `${real(t) === t.minutos ? '' : '~'}${duracao(real(t))}`;
  const decimal = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

  /* ---------- Por que esta pessoa ---------- */
  function textoMotivo(estado, o, hoje) {
    if (!o) return '';
    const quando = janela(o.janela).quando;
    const m = o.motivo;
    const pratica = m.real ? ` Na prática ela leva ~${duracao(m.real)}, e isso mudou a escolha.` : '';
    if (m.cod === 'ninguem') return `Ninguém tem espaço nos próximos dias. Escolha uma data ou ajuste a rotina.${pratica}`;
    if (m.cod === 'longe' && !o.resp.length) return 'Ainda está longe: o app escolhe quem faz quando faltarem duas semanas.';
    if (!o.resp.length) return 'Ainda sem responsável.';
    const id = o.resp[0];
    const outro = m.outro && nome(estado, m.outro);
    const vez = `Vez ${nome(estado, id, 'de')}`;
    const barrado = {
      fora: `${outro} está fora`, home: `${outro} está em horário de trabalho`, cansaco: `${outro} chega tarde e esta é pesada`,
      tempo: `não cabe no tempo que ${outro} tem no dia`, cheio: `${outro} já está com o período cheio`, teto: `${outro} já chegou ao teto do dia`, puxado: `${outro} está num dia mais leve`, cansado: `${outro} está com menos energia hoje`, crianca: `${outro} fica só com as leves e rápidas`
    };
    let t = {
      juntos: `Para fazer juntos: dá para todo mundo ${quando}.`,
      fixa: `Tarefa fixa ${nome(estado, id, 'de')}.`,
      so: `${vez}: ${barrado[m.por] || barrado.cheio}.`,
      credito: `${vez}: ${outro} segurou uma vez, e agora compensa.`,
      equilibrio: `${vez}: está com menos esforço que o combinado e pode ${quando}.`,
      rodizio: `${vez}: ${outro} fez da última vez.`,
      cobriu: `${maiuscula(nome(estado, id))} cobriu a vez ${m.outro ? nome(estado, m.outro, 'de') : ''}. O app compensa nas próximas.`,
      trocada: `Vez trocada com ${outro}. O app compensa nas próximas.`,
      reagendada: 'Reagendada com calma, na primeira data que cabe.',
      escolhida: 'Data escolhida por vocês.',
      combinada: 'Escolha de vocês para este dia.',
      chegada: `Espera ${nome(estado, id)} chegar: ${quando}${m.hora ? `, a partir das ${m.hora}` : ''}, com calma.`,
      primeiro: `Ninguém em casa na hora marcada: fica com quem chega primeiro, ${nome(estado, id)}${m.hora ? `, a partir das ${m.hora}` : ''}.`,
      adiantada: `Adiantada: ${nome(estado, id)} está com energia de sobra hoje.`
    }[m.cod] || `${vez}: pode ${quando} e está dentro do combinado.`;
    if (m.saiuDe) {
      const dia = D.relativa(m.saiuDe, hoje);
      t += ` Era ${/^\d/.test(dia) ? 'dia ' : ''}${dia}; ${{ teto: 'mudou para ninguém passar do teto', tempo: 'mudou porque não cabia no dia', equilibrio: 'mudou para dividir melhor', noite: 'mudou para não pesar a noite de quem chega', vazia: 'a casa estará vazia, e isto não conta como atraso', fora: 'mudou porque quem faz estará fora', escolha: 'vocês deixaram para outro dia', adiada: 'vocês adiaram' }[m.porque] || 'mudou de data'}.`;
    }
    t += pratica;
    if (o.aviso === 'grande') t += ' Sozinha já passa do teto do dia: que tal dividir ou fazer juntos?';
    if (o.aviso === 'apertado') t += ' O dia ficou apertado.';
    return t;
  }

  /* ---------- Rotina de um dia ---------- */
  const situacaoDoDia = (x) => ({ casa: 'em casa', home: 'de home office', folga: 'de folga', viagem: 'em viagem' }[x.tipo] || `fora de casa, das ${x.sai} às ${x.chega}`);
  const fraseRotina = (estado, x) => `${pessoa(estado, x.pessoa).nome} ${situacaoDoDia(x)}`;

  /* ---------- O que mudou em uma conclusão ---------- */
  /** "feita por Lara, reaberta por Patrick hoje": uma frase por anotação, da mais antiga para a mais nova. */
  function notas(estado, h, hoje) {
    const por = (ids) => (ids.length ? ` por ${nomes(estado, ids)}` : '');
    const quando = (x) => `${D.no(x.data, hoje)}${x.hora ? ` às ${x.hora}` : ''}`;
    const passos = h.passos || [];
    return passos.map((p, k) => {
      const autor = `${por(p.por ? [p.por] : [])} ${D.no(p.em, hoje)}`;
      if (p.o === 'corrigida') return `corrigida${autor} (antes:${p.antes.por.length ? ` ${nomes(estado, p.antes.por)},` : ''} ${quando(p.antes)})`;
      const feita = p.pulou ? 'pulada' : `feita${por(p.antes.por)}`;
      return h.tipo === 'reaberta' && k === passos.length - 1 ? `${feita}, reaberta${autor}` : `antes, ${feita} ${quando(p.antes)} e reaberta${autor}`;
    });
  }

  /* ---------- Frases ---------- */
  const deHoje = (estado, hoje) => abertas(estado).filter((t) => t.proxima.data === hoje && !t.manutencao);
  /** "Hoje são 4 tarefas leves; a Lara só tem uma, à noite." */
  function fraseDoDia(estado, hoje) {
    const lista = deHoje(estado, hoje);
    const atraso = CD.acoes.atrasadas(estado, hoje).length;
    const feitas = estado.historico.filter((h) => h.data === hoje && h.tipo === 'feito').length;
    if (!lista.length) {
      if (atraso) return `Nada novo para hoje. ${atraso === 1 ? 'Ficou uma tarefa' : `Ficaram ${atraso} tarefas`} de outros dias, sem pressa.`;
      return feitas ? 'Tudo feito por hoje. Casa em dia!' : 'Nada marcado para hoje. Aproveitem.';
    }
    const n = lista.length;
    const leves = lista.every((t) => t.esforco === 'leve');
    let frase = n === 1 ? `Hoje é só uma tarefa${leves ? ' leve' : ''}` : `Hoje são ${n} tarefas${leves ? ' leves' : `, cerca de ${duracao(lista.reduce((s, t) => s + real(t), 0))}`}`;
    const por = ativas(estado).map((p) => ({ p, l: lista.filter((t) => t.proxima.resp.includes(p.id)) }));
    const menos = por.reduce((a, b) => (b.l.length < a.l.length ? b : a), por[0]);
    if (por.length > 1 && n > 1 && por.some((x) => x.l.length > menos.l.length)) {
      const quem = nome(estado, menos.p.id);
      const periodos = [...new Set(menos.l.map((t) => janela(t.proxima.janela).quando))];
      if (!menos.l.length) frase += `; ${quem} está de folga`;
      else frase += `; ${quem} só tem ${menos.l.length === 1 ? 'uma' : menos.l.length}${periodos.length === 1 ? `, ${periodos[0]}` : ''}`;
    } else if (n === 1 && lista[0].proxima.resp.length === 1) frase += `, com ${nome(estado, lista[0].proxima.resp[0])}`;
    return `${frase}.`;
  }

  /** A mesma frase, dita para quem está usando: "Você tem 2 tarefas leves hoje, cerca de 25 min." */
  function fraseMinha(estado, hoje, eu) {
    const minha = (t) => CD.perfis.minha(t.proxima.resp, eu);
    const lista = deHoje(estado, hoje).filter(minha);
    const atraso = CD.acoes.atrasadas(estado, hoje).filter(minha).length;
    if (!lista.length) {
      if (atraso) return `Nada novo para você hoje. ${atraso === 1 ? 'Ficou uma tarefa' : `Ficaram ${atraso} tarefas`} de outros dias, sem pressa.`;
      return estado.historico.some((h) => h.data === hoje && h.tipo === 'feito' && h.por.includes(eu)) ? 'Sua parte de hoje está feita!' : 'Você está livre hoje. Aproveite.';
    }
    if (lista.length === 1) return `Hoje você só tem uma: ${lista[0].nome}.`;
    return `Hoje você tem ${lista.length} tarefas${lista.every((t) => t.esforco === 'leve') ? ' leves' : ''}, cerca de ${duracao(lista.reduce((s, t) => s + real(t), 0))}.`;
  }

  /** Ainda não há o que comparar: pouca coisa feita, ou só um lado registrou e não se passaram duas semanas completas. */
  function comecando(estado, hoje) {
    const { total, pessoas } = medir(estado, D.somar(hoje, 1 - MEMORIA), hoje);
    if (total < 5) return true;
    const primeira = estado.historico.find((h) => h.tipo === 'feito');
    return ativas(estado).some((p) => !pessoas[p.id].feito) && !(primeira && D.somar(primeira.data, 14) <= D.segunda(hoje));
  }
  /** Como anda a divisão. `previsao` (de projetar) diz em que dia a compensação aparece. */
  function fraseEquilibrio(estado, hoje, previsao = []) {
    const { total, pessoas } = medir(estado, D.somar(hoje, 1 - MEMORIA), hoje);
    if (ativas(estado).length < 2) return { tom: 'bom', texto: 'Uma pessoa só na casa: o app cuida da agenda.' };
    if (comecando(estado, hoje)) return { tom: 'comeco', texto: 'Ainda juntando as primeiras semanas. O combinado entra em cena com mais histórico.' };
    const sobra = ativas(estado).map((p) => ({ id: p.id, n: pessoas[p.id].feito - pessoas[p.id].alvo })).sort((a, b) => b.n - a.n);
    const [mais] = sobra;
    if (mais.n <= Math.max(3, total * 0.08)) return { tom: 'bom', texto: 'Tudo dentro do combinado.' };
    // O dia em que os outros mais aliviam quem fez a mais.
    const dias = {};
    for (const x of previsao) if (x.data > hoje && x.resp.length) dias[x.data] = (dias[x.data] || 0) + (x.resp.includes(mais.id) ? -x.pontos : x.pontos);
    const [dia] = Object.entries(dias).sort((a, b) => b[1] - a[1])[0] || [];
    return { tom: 'puxado', texto: `Semanas mais puxadas ${nome(estado, mais.id, 'para')}${dia && dias[dia] > 0 ? `, compensando ${D.no(dia, hoje)}` : '. As próximas tarefas já compensam'}.` };
  }

  /* ---------- Números ---------- */
  function porSemana(estado, hoje, quantas = 8) {
    const atual = D.segunda(hoje);
    return Array.from({ length: quantas }, (_, k) => {
      const inicio = D.somar(atual, -7 * (quantas - 1 - k));
      return { inicio, fim: D.somar(inicio, 6), ...medir(estado, inicio, D.somar(inicio, 6)) };
    });
  }
  /** Semanas seguidas que terminaram sem nada atrasado, contando para trás. A atual só entra se está limpa até agora, e não quebra a sequência antes de acabar. */
  function sequencia(estado, hoje) {
    const feitas = estado.historico.filter((h) => h.tipo === 'feito');
    if (!feitas.length) return 0;
    const comeco = D.segunda(feitas[0].data);
    let n = 0;
    for (let s = D.segunda(hoje); s >= comeco; s = D.somar(s, -7)) {
      const domingo = D.somar(s, 6);
      const limite = domingo < hoje ? domingo : D.somar(hoje, -1);
      const ficou = estado.historico.some((h) => h.planejada <= limite && h.data > limite && h.tarefa && h.tipo !== 'reaberta') || abertas(estado).some((t) => t.proxima.data <= limite);
      if (ficou && s < D.segunda(hoje)) break;
      if (!ficou) n++;
    }
    return n;
  }
  function maisAtrasadas(estado, quantas = 5) {
    const mapa = new Map();
    for (const h of estado.historico) {
      const dias = D.diferenca(h.planejada, h.data);
      if (h.tipo !== 'feito' || dias <= 0 || !h.tarefa) continue;
      const x = mapa.get(h.tarefa) || { nome: h.nome, vezes: 0, dias: 0 };
      x.nome = h.nome; x.vezes++; x.dias += dias;
      mapa.set(h.tarefa, x);
    }
    return [...mapa.values()].map((x) => ({ ...x, media: x.dias / x.vezes })).sort((a, b) => b.vezes - a.vezes || b.dias - a.dias).slice(0, quantas);
  }
  /** Os números de um mês ('AAAA-MM'). */
  function doMes(estado, mes) {
    const de = `${mes}-01`;
    const ate = D.somarMeses(de, 0, 31);
    const feitas = estado.historico.filter((h) => h.tipo === 'feito' && h.data >= de && h.data <= ate);
    const conta = new Map();
    for (const h of feitas) conta.set(h.nome, (conta.get(h.nome) || 0) + 1);
    const [favorita] = [...conta].sort((a, b) => b[1] - a[1]);
    const noDia = feitas.filter((h) => h.data <= h.planejada).length;
    return {
      mes, titulo: `${maiuscula(D.MESES[Number(mes.slice(5)) - 1])} de ${mes.slice(0, 4)}`, tarefas: feitas.length, minutos: feitas.reduce((s, h) => s + h.minutos * h.por.length, 0),
      noDia: feitas.length ? Math.round((noDia / feitas.length) * 100) : 0, favorita: favorita ? { nome: favorita[0], vezes: favorita[1] } : null, ...medir(estado, de, ate)
    };
  }

  /* ---------- Textos para o WhatsApp: só entra o que a pessoa marcou ---------- */
  const linha = (estado, x, op) => `• ${x.nome}${op.nomes && x.resp.length ? ` (${nomes(estado, x.resp)})` : ''}${op.tempo ? `, ${duracao(x.minutos)}` : ''}`;
  const comoLinha = (t) => ({ nome: t.nome, resp: t.proxima.resp, minutos: real(t), janela: t.proxima.janela, data: t.proxima.data });

  function textoDia(estado, hoje, op) {
    const l = deHoje(estado, hoje).map(comoLinha);
    const saida = [`*Casa em Dia: ${D.curta(hoje)}*`];
    for (const j of JANELAS) {
      const deste = l.filter((x) => x.janela === j.id);
      if (deste.length) saida.push('', `*${j.nome}*`, ...deste.map((x) => linha(estado, x, op)));
    }
    if (!l.length) saida.push('', 'Nada pendente para hoje.');
    if (op.atrasadas) {
      const a = CD.acoes.atrasadas(estado, hoje).map(comoLinha);
      if (a.length) saida.push('', '*De outros dias, quando der*', ...a.map((x) => linha(estado, x, op)));
    }
    if (op.feitas) {
      const f = estado.historico.filter((h) => h.data === hoje && h.tipo === 'feito');
      if (f.length) saida.push('', '*Já feitas*', ...f.map((h) => linha(estado, { nome: h.nome, resp: h.por, minutos: h.minutos }, op)));
    }
    return saida.join('\n');
  }
  function textoSemana(estado, hoje, previsao, op) {
    const saida = ['*Casa em Dia: próximos 7 dias*'];
    const dias = [...new Set(previsao.map((x) => x.data))];
    for (const d of dias) {
      const l = previsao.filter((x) => x.data === d && (op.atrasadas || x.planejada >= hoje));
      if (l.length) saida.push('', `*${maiuscula(D.curta(d))}*`, ...l.map((x) => linha(estado, x, op)));
    }
    if (op.equilibrio) saida.push('', fraseEquilibrio(estado, hoje, previsao).texto);
    return saida.join('\n');
  }
  function textoMes(estado, mes, op) {
    const r = doMes(estado, mes);
    const saida = [`*Casa em Dia: ${r.titulo}*`, '', `${plural(r.tarefas, 'tarefa feita', 'tarefas feitas')}${op.tempo ? `, ${duracao(r.minutos)} de cuidado com a casa` : ''}`];
    if (r.tarefas) saida.push(`${r.noDia}% no dia planejado`);
    if (r.favorita) saida.push(`Mais repetida: ${r.favorita.nome} (${r.favorita.vezes}x)`);
    if (op.nomes && r.total) for (const p of ativas(estado)) saida.push(`${p.nome}: ${plural(r.pessoas[p.id].vezes, 'tarefa', 'tarefas')}`);
    return saida.join('\n');
  }

  /** O dia em dados simples, para outros programas lerem. O formato está no README; mudou, sobe `formato`. */
  function diaEmDados(estado, hoje) {
    const linhaDe = (t, situacao) => ({
      nome: t.nome, comodo: CD.modelo.COMODOS[t.comodo], periodo: janela(t.proxima.janela).nome, minutos: real(t), responsaveis: t.proxima.resp.map((id) => pessoa(estado, id).nome),
      situacao, data: t.proxima.data, diasDeAtraso: Math.max(0, D.diferenca(t.proxima.data, hoje))
    });
    const feitas = estado.historico.filter((h) => h.data === hoje && h.tipo === 'feito');
    const pendentes = deHoje(estado, hoje);
    const atrasadas = CD.acoes.atrasadas(estado, hoje);
    return {
      app: 'casa-em-dia', tipo: 'dia', formato: 1, data: hoje, frase: fraseDoDia(estado, hoje),
      resumo: { pendentes: pendentes.length, atrasadas: atrasadas.length, feitas: feitas.length },
      tarefas: [
        ...atrasadas.map((t) => linhaDe(t, 'atrasada')), ...pendentes.map((t) => linhaDe(t, 'pendente')),
        ...feitas.map((h) => ({ nome: h.nome, comodo: CD.modelo.COMODOS[h.comodo], periodo: janela(h.janela).nome, minutos: h.minutos, responsaveis: h.por.map((id) => pessoa(estado, id).nome), situacao: 'feita', data: hoje, diasDeAtraso: 0 }))
      ]
    };
  }

  CD.resumos = {
    pessoa, nome, nomes, maiuscula, juntar, plural, duracao, tempo, decimal, textoMotivo, situacaoDoDia, fraseRotina, notas, deHoje, fraseDoDia, fraseMinha, comecando, fraseEquilibrio, porSemana, sequencia, maisAtrasadas, doMes,
    diaEmDados, textoDia, textoSemana, textoMes, pontos
  };
})();
