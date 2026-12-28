/* Casa em Dia: conquistas leves. Cada semana que termina sem nada para trás conta um ponto, e a casa ganha detalhes.
   O que foi ganho não se perde: uma semana difícil só não soma. Não há placar entre as pessoas. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  /** [semanas em dia, código do desenho em js/casa.js, nome] */
  const LISTA = [
    [1, 'flores', 'Flores no jardim'], [2, 'gato', 'Um gato na porta'], [4, 'arvore', 'Uma árvore'], [6, 'banco', 'Um banco para descansar'],
    [9, 'luzes', 'Varal de luzes'], [13, 'passarinho', 'Um passarinho no telhado'], [20, 'lua', 'Lua cheia, ou sol no tema claro']
  ];
  /** Só na época, para quem já tem uma semana em dia. */
  function daEpoca(hoje) {
    const dia = hoje.slice(5);
    if (dia >= '12-01' || dia <= '01-06') return ['natal', 'Luzes de Natal'];
    if (dia >= '06-01' && dia <= '07-31') return ['junina', 'Bandeirinhas de festa junina'];
    return null;
  }

  /** Quantas semanas já encerradas tiveram algo feito e nada deixado para a seguinte. */
  function semanas(estado, hoje) {
    const ativas = new Set();
    const sujas = new Set();
    const atual = D.segunda(hoje);
    const ficou = (planejada, ate) => { for (let s = D.segunda(planejada); D.somar(s, 6) < ate && s < atual; s = D.somar(s, 7)) sujas.add(s); };
    for (const h of estado.historico) {
      if (h.tipo === 'reaberta') continue;
      if (h.tipo === 'feito') ativas.add(D.segunda(h.data));
      if (h.tarefa && h.data > h.planejada) ficou(h.planejada, h.data);
    }
    for (const t of CD.equilibrio.abertas(estado)) if (t.proxima.data < hoje) ficou(t.proxima.data, hoje);
    return [...ativas].filter((s) => s < atual && !sujas.has(s)).length;
  }
  /** O que a casa tem hoje: { semanas, ganhos: [nomes], desenhos: [códigos], proximo: { nome, faltam } | null }. */
  function ver(estado, hoje) {
    const n = Math.max(semanas(estado, hoje), estado.conquistas || 0); // reabrir uma tarefa não tira o que a casa já ganhou
    const tem = LISTA.filter(([x]) => n >= x);
    const epoca = n >= 1 ? daEpoca(hoje) : null;
    const prox = LISTA.find(([x]) => n < x);
    return {
      semanas: n, ganhos: tem.map(([x, , nome]) => ({ nome, com: x })), epoca: epoca ? epoca[1] : '',
      desenhos: [...tem.map(([, d]) => d), ...(epoca ? [epoca[0]] : [])], proximo: prox ? { nome: prox[2], faltam: prox[0] - n } : null
    };
  }
  CD.enfeites = { LISTA, semanas, ver };
})();
