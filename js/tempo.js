/* Casa em Dia: quanto cada tarefa leva de verdade. Depois de concluir, quem quiser diz se foi mais rápido, como esperado ou
   se demorou mais, e a duração usada nas contas se aproxima do real aos poucos.
   A resposta fica no registro da conclusão, então segue o mesmo caminho dela: backup, sincronização, reabrir e desfazer.
   É por tarefa, nunca por pessoa: não guarda quem respondeu e não compara ninguém. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const RESPOSTAS = { menos: 'Foi mais rápido', igual: 'Como esperado', mais: 'Demorou mais' };
  const MINIMO = 3; // respostas até o aprendido começar a valer: uma sozinha não vira o jogo
  const PASSO = Math.log(1.25); // "demorou mais" leva a +25%; "mais rápido", a -20%
  const [PISO, TETO] = [0.4, 2.5]; // limites em relação ao estimado: além disso, quem precisa mudar é o estimado
  const [MENOR, MAIOR] = [0.7, 1.4]; // daqui para fora, o estimado está longe do real
  /** Minutos redondos, com saltos que uma pessoa consegue sentir: menores que isso, a resposta seria chute. */
  const GRADE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300, 360, 420, 480];

  /** A duração que vale nas contas: a aprendida, quando existe, ou a estimada. */
  const real = (t) => t.real || t.minutos;

  /**
   * Refaz a conta desde o estimado, uma resposta por vez. As primeiras pesam um terço do passo cada uma e só valem juntas.
   * Depois, cada resposta anda um passo a partir do que estava valendo: o passo encolhe quando elas se contradizem ou
   * confirmam, e volta a crescer quando três seguidas apontam para o mesmo lado. É isso que faz parar sem ficar indo e vindo.
   * Devolve o que valia depois de cada resposta.
   */
  function repetir(minutos, respostas) {
    const [de, ate] = [Math.max(1, minutos * PISO), Math.min(480, minutos * TETO)];
    const grade = [...GRADE.filter((g) => g >= de && g <= ate), minutos];
    const redondo = (x) => grade.reduce((a, b) => (Math.abs(Math.log(b) - x) < Math.abs(Math.log(a) - x) - 1e-9 ? b : a), minutos);
    const valendo = [];
    let [x, atual, passo, lado, seguidas] = [Math.log(minutos), minutos, PASSO, 0, 0];
    respostas.forEach((r, k) => {
      const s = r === 'mais' ? 1 : r === 'menos' ? -1 : 0;
      if (k < MINIMO) x += (s * PASSO) / MINIMO;
      else if (!s) { x = Math.log(atual); passo *= 0.7; seguidas = 0; }
      else {
        seguidas = s === lado ? seguidas + 1 : 1;
        if (lado && s !== lado) passo /= 2; else if (seguidas >= 3) passo *= 2;
        passo = Math.min(PASSO, Math.max(PASSO / 4, passo));
        x += s * passo;
      }
      if (s) lado = s;
      x = Math.min(Math.log(ate), Math.max(Math.log(de), x));
      if (k + 1 >= MINIMO) atual = redondo(x);
      valendo.push(atual);
    });
    return valendo;
  }

  const comResposta = (h) => h.tipo === 'feito' && h.tarefa && h.tempo in RESPOSTAS;
  /** Na ordem em que foram feitas. O desempate é fixo para dois aparelhos chegarem ao mesmo número. */
  const chave = (h) => `${h.data} ${h.hora || ''} ${h.id}`;
  const emOrdem = (l) => [...l].sort((a, b) => (chave(a) < chave(b) ? -1 : 1)).map((h) => h.tempo);
  function por(t, registros) {
    delete t.real;
    if (registros.length < MINIMO) return t;
    t.real = repetir(t.minutos, emOrdem(registros)).at(-1);
    return t;
  }
  const respostasDe = (estado, id) => estado.historico.filter((h) => h.tarefa === id && comResposta(h));
  /** `t.real` é só uma cópia pronta desta conta: não vai para a nuvem, e é refeita sempre que o quadro é lido. */
  const medir = (estado, t) => por(t, respostasDe(estado, t.id));
  function medirTudo(estado) {
    const porTarefa = new Map();
    for (const h of estado.historico) if (comResposta(h)) { if (!porTarefa.has(h.tarefa)) porTarefa.set(h.tarefa, []); porTarefa.get(h.tarefa).push(h); }
    for (const t of estado.tarefas) por(t, porTarefa.get(t.id) || []);
    return estado;
  }
  function esquecer(estado, t) {
    for (const h of respostasDe(estado, t.id)) delete h.tempo;
    delete t.real;
  }

  const longe = (valor, minutos) => valor >= minutos * MAIOR || valor <= minutos * MENOR;
  /** O real ficou longe do estimado várias vezes seguidas? Devolve { de, minutos, vezes } ou null. */
  function distante(t, registros) {
    const l = repetir(t.minutos, emOrdem(registros.filter(comResposta)));
    let n = 0;
    while (n < l.length && longe(l.at(-1 - n), t.minutos)) n++;
    return n >= 3 ? { de: t.minutos, minutos: l.at(-1), vezes: n } : null;
  }

  CD.tempo = { RESPOSTAS, MINIMO, real, repetir, medir, medirTudo, esquecer, respostasDe, distante };
})();
