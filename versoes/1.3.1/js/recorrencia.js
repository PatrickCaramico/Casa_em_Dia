/* Casa em Dia: quando uma tarefa volta.
   Cada tarefa tem só uma ocorrência aberta. Por isso, o que atrasa não se multiplica: dez dias sem varrer
   continuam sendo uma varrida, e a próxima só nasce quando esta é feita ou pulada. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;

  /** Primeira data de uma tarefa nova. `ultima` é a última vez feita, quando a pessoa sabe. */
  function primeira(freq, hoje, ultima) {
    switch (freq.tipo) {
      case 'dias': return proximoDosDias(freq.dias, hoje);
      case 'semanal':
      case 'quinzenal': return D.proximoDia(hoje, freq.dia);
      case 'mensal': {
        const neste = D.somarMeses(hoje, 0, freq.dia);
        return neste >= hoje ? neste : D.somarMeses(hoje, 1, freq.dia);
      }
      case 'intervalo': return ultima ? D.maior(D.somar(ultima, freq.n), hoje) : hoje;
      case 'meses': return ultima ? D.maior(D.somarMeses(ultima, freq.n), hoje) : D.somar(hoje, 7);
      case 'unica': return D.maior(freq.data || hoje, hoje);
      default: return hoje;
    }
  }
  function proximoDosDias(dias, aPartir) {
    for (let k = 0; k < 7; k++) if (dias.includes(D.diaSemana(D.somar(aPartir, k)))) return D.somar(aPartir, k);
    return aPartir;
  }

  /**
   * A próxima data depois de uma ocorrência que vencia em `vence` e foi feita (ou pulada) em `feito`.
   * Quem tem dia marcado (semanal, quinzenal, mensal) volta sempre ao mesmo dia. Se foi feita tão atrasada que a próxima já
   * estaria em cima, pula uma: ninguém limpa o banheiro na sexta para limpar de novo no sábado.
   */
  function proxima(freq, { vence, feito, pulou = false }) {
    const base = D.maior(vence, feito);
    const atrasou = !pulou && feito > vence;
    const respiro = (data, folga, avancar) => (atrasou && D.diferenca(feito, data) < folga ? avancar(data) : data);
    switch (freq.tipo) {
      case 'diaria': return D.somar(base, 1);
      case 'dias': return proximoDosDias(freq.dias, D.somar(base, 1));
      case 'intervalo': return pulou ? D.maior(D.somar(vence, freq.n), D.somar(feito, 1)) : D.somar(feito, freq.n);
      case 'semanal': return respiro(D.proximoDia(D.somar(base, 1), freq.dia), 3, (d) => D.somar(d, 7));
      case 'quinzenal': {
        let d = D.proximoDia(vence, freq.dia);
        do d = D.somar(d, 14); while (d <= base);
        return respiro(d, 5, (x) => D.somar(x, 14));
      }
      case 'mensal': {
        let k = 1;
        while (D.somarMeses(vence, k, freq.dia) <= base) k++;
        return respiro(D.somarMeses(vence, k, freq.dia), 10, () => D.somarMeses(vence, k + 1, freq.dia));
      }
      case 'meses': {
        if (!pulou) return D.somarMeses(feito, freq.n); // o filtro dura três meses a partir da troca, não do que estava marcado
        let k = 1;
        while (D.somarMeses(vence, k * freq.n) <= feito) k++;
        return D.somarMeses(vence, k * freq.n);
      }
      default: return null; // uma vez só
    }
  }

  /** De quantos em quantos dias, mais ou menos. */
  function ciclo(freq) {
    return { diaria: 1, dias: 7 / ((freq.dias || []).length || 1), intervalo: freq.n, semanal: 7, quinzenal: 14, mensal: 30, meses: 30 * freq.n, unica: Infinity }[freq.tipo];
  }
  /** Quantos dias a ocorrência pode andar para cair com a pessoa certa. Tarefa de todo dia não anda. */
  function folga(freq) {
    const n = ciclo(freq);
    return n < 4 ? 0 : n < 7 ? 1 : n < 14 ? 2 : n < 30 ? 3 : n === Infinity ? 2 : n < 60 ? 4 : 7;
  }

  function descrever(freq) {
    const dia = D.NOMES[freq.dia];
    switch (freq.tipo) {
      case 'diaria': return 'todo dia';
      case 'dias': return freq.dias.length === 7 ? 'todo dia' : [...freq.dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => D.CURTOS[d]).join(', ');
      case 'intervalo': return freq.n === 1 ? 'todo dia' : `a cada ${freq.n} dias`;
      case 'semanal': return `toda semana, ${dia}`;
      case 'quinzenal': return `a cada 15 dias, ${dia}`;
      case 'mensal': return `todo mês, dia ${freq.dia}`;
      case 'meses': return freq.n === 1 ? 'todo mês' : freq.n === 12 ? 'uma vez por ano' : `a cada ${freq.n} meses`;
      default: return 'uma vez só';
    }
  }

  CD.recorrencia = { primeira, proxima, ciclo, folga, descrever };
})();
