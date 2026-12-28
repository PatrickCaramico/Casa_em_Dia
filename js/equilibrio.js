/* Casa em Dia: quanto esforço cada um fez e quanto falta para o combinado.
   Um ponto equivale a 10 minutos de tarefa leve. Média pesa 1,5 e pesada pesa 2. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const PESOS = { leve: 1, medio: 1.5, pesado: 2 };
  const MEMORIA = 28; // dias que contam para o equilíbrio: o que passou disso fica no histórico, sem cobrança
  const HORIZONTE = 14; // até aqui a próxima vez já ganha responsável; mais longe, ele é escolhido perto da data

  const pontos = (t) => Math.max(0.5, Math.round((CD.tempo.real(t) / 10) * PESOS[t.esforco] * 2) / 2);
  const ativas = (estado) => estado.pessoas.filter((p) => p.ativa);
  const abertas = (estado) => estado.tarefas.filter((t) => !t.pausada && t.proxima);

  /** A parte de cada um em uma data, de 0 a 1. Quem viaja ou está doente sai da conta: os dias em que o outro segurou a casa não viram dívida. */
  function partilha(estado, data) {
    const pessoas = ativas(estado);
    const presentes = pessoas.filter((p) => !CD.disponibilidade.bloqueado(estado, p.id, data));
    const lista = presentes.length ? presentes : pessoas;
    const meta = estado.meta[D.fimDeSemana(data) ? 'fds' : 'uteis'];
    const total = lista.reduce((s, p) => s + (meta[p.id] || 0), 0);
    return Object.fromEntries(pessoas.map((p) => [p.id, !lista.includes(p) ? 0 : total ? (meta[p.id] || 0) / total : 1 / lista.length]));
  }

  const teto = (estado, pessoa, data) =>
    pessoa.teto[D.fimDeSemana(data) ? 'fds' : 'uteis'] * CD.disponibilidade.doDia(estado, pessoa, data).tetoFator;

  /** Feito e combinado de cada pessoa entre duas datas. O combinado é o do dia em que a tarefa foi feita. */
  function medir(estado, de, ate) {
    const r = Object.fromEntries(estado.pessoas.map((p) => [p.id, { feito: 0, alvo: 0, vezes: 0, minutos: 0 }]));
    let total = 0;
    for (const h of estado.historico) {
      if (h.tipo !== 'feito' || h.data < de || h.data > ate) continue;
      const soma = h.pontos * h.por.length;
      total += soma;
      for (const id of h.por) if (r[id]) { r[id].feito += h.pontos; r[id].vezes++; r[id].minutos += h.minutos; }
      for (const [id, parte] of Object.entries(h.partilha)) if (r[id]) r[id].alvo += parte * soma;
    }
    return { total, pessoas: r };
  }

  const creditosAbertos = (estado, hoje) => estado.creditos.filter((c) => c.saldo > 0 && D.diferenca(c.data, hoje) <= MEMORIA);

  /**
   * Quantos pontos faltam para cada pessoa chegar ao combinado (negativo: já fez mais que a parte dela).
   * Soma o que foi feito, o que já está marcado e os favores em aberto. `menos` tira uma tarefa da conta, a que está sendo distribuída.
   */
  function espaco(estado, hoje, menos) {
    const { pessoas } = medir(estado, D.somar(hoje, 1 - MEMORIA), hoje);
    const r = Object.fromEntries(ativas(estado).map((p) => [p.id, pessoas[p.id].alvo - pessoas[p.id].feito]));
    const limite = D.somar(hoje, HORIZONTE);
    for (const t of abertas(estado)) {
      const o = t.proxima;
      if (t.id === menos || !o.resp.length || o.data > limite) continue;
      const p = pontos(t);
      for (const id of o.resp) if (id in r) r[id] -= p;
      for (const [id, parte] of Object.entries(partilha(estado, o.data))) if (id in r) r[id] += parte * p * o.resp.length;
    }
    for (const c of creditosAbertos(estado, hoje)) {
      if (c.de in r) r[c.de] += c.saldo;
      if (c.para in r) r[c.para] -= c.saldo;
    }
    return r;
  }

  CD.equilibrio = { PESOS, MEMORIA, HORIZONTE, pontos, ativas, abertas, partilha, teto, medir, creditosAbertos, espaco };
})();
