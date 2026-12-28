/* Casa em Dia: tudo o que há em um dia (pendente, feito, pulado e adiado), a frase da semana e o que cabe em cada data.
   Só regra, sem tela: o cartão da Semana e o detalhe do dia usam a mesma conta, então nunca discordam. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { JANELAS, bloqueado } = CD.disponibilidade;
  const { ativas, abertas, pontos, teto } = CD.equilibrio;
  const R = CD.resumos;
  const ordem = (j) => JANELAS.findIndex((x) => x.id === j);
  const PENDE = ['atrasada', 'pendente'];

  /**
   * Os itens de um dia. `previsao` vem de projetar, a partir de hoje. tipo: atrasada, pendente, feita, pulada ou adiada.
   * `aberta`: é a vez que está no quadro agora, então dá para agir. As outras são repetições previstas, que ainda não existem.
   */
  function itens(estado, data, op, previsao) {
    const { hoje } = op;
    const l = [];
    if (data >= hoje) {
      const vistas = new Set();
      for (const x of previsao) {
        const primeira = !vistas.has(x.tarefa);
        vistas.add(x.tarefa);
        if (x.data !== data) continue;
        const { proxima } = CD.acoes.achar(estado, x.tarefa) || {};
        l.push({ ...x, tipo: x.planejada < hoje ? 'atrasada' : 'pendente', aberta: primeira && !!proxima && proxima.vence === x.vence });
      }
    } else {
      for (const t of abertas(estado)) if (t.proxima.data === data) l.push({ ...t.proxima, tipo: 'atrasada', aberta: true, tarefa: t.id, nome: t.nome, comodo: t.comodo, minutos: CD.tempo.real(t), esforco: t.esforco, pontos: pontos(t), planejada: data });
    }
    for (const h of estado.historico) {
      const deste = h.tipo === 'feito' ? h.data === data : h.tipo === 'pulou' && D.maior(h.planejada, h.data) === data;
      if (deste) l.push({ tipo: h.tipo === 'feito' ? 'feita' : 'pulada', registro: h, tarefa: h.tarefa, nome: h.nome, janela: h.janela, resp: h.tipo === 'feito' ? h.por : h.resp, minutos: h.minutos, pontos: h.pontos });
    }
    for (const t of abertas(estado)) {
      const o = t.proxima;
      if (o.motivo.saiuDe === data && o.data > data) l.push({ tipo: 'adiada', aberta: true, tarefa: t.id, nome: t.nome, janela: o.janela, resp: o.resp, minutos: CD.tempo.real(t), pontos: 0, para: o.data });
    }
    return l.sort((a, b) => (b.tipo === 'atrasada') - (a.tipo === 'atrasada') || ordem(a.janela) - ordem(b.janela));
  }
  const pendentes = (l) => l.filter((x) => PENDE.includes(x.tipo));
  const minutos = (l) => l.reduce((s, x) => s + x.minutos, 0);

  /** Esforço de cada pessoa no dia, com o que já foi feito, diante do teto. */
  const cargas = (estado, data, l) => ativas(estado).map((p) => {
    const dela = l.filter((x) => x.resp.includes(p.id) && (PENDE.includes(x.tipo) || x.tipo === 'feita'));
    return { p, pontos: dela.reduce((s, x) => s + x.pontos, 0), minutos: minutos(dela), teto: teto(estado, p, data) };
  });

  /* ---------- Levar para outro dia ---------- */
  const sozinho = (t, resp) => (resp.length === 1 ? { ...t, quem: resp[0] } : t);
  /** O lugar da tarefa nesse dia com quem já está com ela, ou null se não cabe. */
  function cabeEm(estado, id, data, op) {
    const t = CD.acoes.achar(estado, id);
    const n = CD.rodizio.distribuir(estado, sozinho(t, t.proxima.resp), data, { hoje: op.hoje, agora: op.agora, fixarData: true });
    return n.resp.length ? n : null;
  }
  /**
   * O que acontece ao levar uma tarefa para `data`. { lugar } quando cabe. Senão: `por` (o motivo), `outro` (quem pode nesse dia),
   * `depois` (o próximo dia que cabe, com a mesma pessoa) e `forcar` (dá para manter mesmo assim; em viagem ou doença, não).
   */
  function encaixe(estado, id, data, op) {
    const lugar = cabeEm(estado, id, data, op);
    if (lugar) return { lugar };
    const t = CD.acoes.achar(estado, id);
    const o = t.proxima;
    const quando = { hoje: op.hoje, agora: op.agora };
    const carga = CD.rodizio.cargas(estado, op.hoje, id);
    const motivos = o.resp.length ? JANELAS.filter((j) => data > op.hoje || op.agora < j.fim).map((j) => CD.rodizio.barra(estado, sozinho(t, o.resp), o.resp, data, j.id, carga)) : [];
    const por = !o.resp.length ? 'ninguem' : motivos.every((m) => m === 'fora') ? (motivos.length ? 'fora' : 'tarde') : ['teto', 'cheio', 'cansaco', 'puxado', 'cansado'].find((m) => motivos.includes(m)) || 'tempo';
    const outro = o.resp.length === 1 && t.quem === 'qualquer' ? CD.rodizio.distribuir(estado, t, data, { ...quando, fixarData: true, evitar: o.resp[0] }) : null;
    let depois = null;
    for (let k = 1; k <= 14 && !depois; k++) depois = cabeEm(estado, id, D.somar(data, k), op);
    return { por, outro: outro && outro.resp.length ? outro : null, depois, forcar: o.resp.length > 0 && !o.resp.some((x) => bloqueado(estado, x, data)) };
  }

  /* ---------- A semana em uma frase ---------- */
  /** Alguém com o dia pesado, e uma tarefa que outra pessoa pode pegar sem ficar pior que ela. */
  function sugestao(estado, op, previsao) {
    for (let k = 0; k < 7; k++) {
      const data = D.somar(op.hoje, k);
      const l = itens(estado, data, op, previsao);
      const c = cargas(estado, data, l);
      for (const x of [...c].sort((a, b) => b.pontos / b.teto - a.pontos / a.teto)) {
        const menos = Math.min(...c.filter((y) => y !== x).map((y) => y.pontos));
        if (!(x.pontos > x.teto || (x.pontos >= x.teto * 0.8 && x.pontos - menos >= 3))) continue;
        const podem = pendentes(l).filter((i) => {
          const t = i.aberta && String(i.resp) === x.p.id && CD.acoes.achar(estado, i.tarefa);
          return t && t.quem === 'qualquer' && !t.proxima.fixo && t.proxima.data === data;
        }).sort((a, b) => b.pontos - a.pontos);
        for (const i of podem) {
          const n = CD.rodizio.distribuir(estado, CD.acoes.achar(estado, i.tarefa), data, { hoje: op.hoje, agora: op.agora, fixarData: true, evitar: x.p.id });
          const quem = n.resp.length === 1 && c.find((y) => y.p.id === n.resp[0]);
          if (quem && quem.pontos + i.pontos < x.pontos) return { data, de: x.p.id, para: quem.p.id, tarefa: i.tarefa, nome: i.nome };
        }
      }
    }
    return null;
  }
  /** "Semana leve: 9 tarefas, sábado é o dia cheio." `dias`: [{ data, l }], só com o que está pendente. */
  function frase(estado, dias, hoje, eu = '') {
    const n = dias.reduce((s, d) => s + d.l.length, 0);
    if (!n) return eu ? 'Semana livre para você.' : 'Semana livre: nada marcado.';
    const pessoas = ativas(estado).filter((p) => !eu || p.id === eu);
    const cabe = dias.reduce((s, d) => s + pessoas.reduce((x, p) => x + teto(estado, p, d.data), 0), 0);
    const soma = dias.reduce((s, d) => s + d.l.reduce((x, i) => x + i.pontos * (eu ? 1 : Math.max(1, i.resp.length)), 0), 0);
    const tom = soma <= cabe * 0.4 ? 'Semana leve' : soma >= cabe * 0.75 ? 'Semana cheia' : 'Semana normal';
    const porDia = dias.map((d) => ({ data: d.data, m: minutos(d.l) })).sort((a, b) => b.m - a.m);
    const cheio = porDia[0].m >= 1.5 * (minutos(dias.flatMap((d) => d.l)) / dias.length) && porDia[0].m > (porDia[1] ? porDia[1].m : 0);
    const nomeDia = porDia[0].data === hoje ? 'hoje' : D.nomeDia(porDia[0].data);
    return `${tom}: ${R.plural(n, 'tarefa', 'tarefas')}${cheio ? `, ${nomeDia} é o dia cheio` : n > 1 ? ', bem espalhadas' : ''}.`;
  }

  /** O dia para mandar a quem não está com o app aberto. */
  function texto(estado, data, l, op) {
    const saida = [`*Casa em Dia: ${D.curta(data)}*`, ...CD.rotina.rotinas(estado, data).map((x) => R.fraseRotina(estado, x))];
    const linha = (x) => `• ${x.nome}${op.nomes && x.resp.length ? ` (${R.nomes(estado, x.resp)})` : ''}${op.tempo && x.minutos ? `, ${R.duracao(x.minutos)}` : ''}`;
    for (const j of JANELAS) {
      const p = pendentes(l).filter((x) => x.janela === j.id);
      if (p.length) saida.push('', `*${j.nome}*`, ...p.map(linha));
    }
    const feitas = l.filter((x) => x.tipo === 'feita');
    if (feitas.length) saida.push('', '*Já feitas*', ...feitas.map(linha));
    if (!pendentes(l).length && !feitas.length) saida.push('', 'Dia livre.');
    return saida.join('\n');
  }

  CD.dias = { itens, pendentes, minutos, cargas, cabeEm, encaixe, sugestao, frase, texto };
})();
