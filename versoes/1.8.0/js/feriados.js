/* Casa em Dia: feriados nacionais e aniversários da casa. Só contexto: não mudam a distribuição. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const FIXOS = {
    '01-01': 'Ano-Novo', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho', '09-07': 'Independência', '10-12': 'Nossa Senhora Aparecida',
    '11-02': 'Finados', '11-15': 'Proclamação da República', '11-20': 'Consciência Negra', '12-25': 'Natal'
  };
  /** Domingo de Páscoa pelo calendário gregoriano. */
  function pascoa(ano) {
    const a = ano % 19;
    const b = Math.floor(ano / 100);
    const c = ano % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return D.montar(ano, Math.floor(n / 31) - 1, (n % 31) + 1);
  }
  const feriado = (data) => FIXOS[data.slice(5)] || (data === D.somar(pascoa(D.partes(data)[0]), -2) ? 'Sexta-feira Santa' : '');
  /** Quem nasceu em 29/02 comemora em 28/02 nos outros anos. */
  const fazAnos = (p, data) => !!p.aniversario && (p.aniversario === data.slice(5) || (p.aniversario === '02-29' && data.slice(5) === '02-28' && D.ultimoDia(D.partes(data)[0], 1) === 28));
  const aniversarios = (estado, data) => estado.pessoas.filter((p) => p.ativa && fazAnos(p, data));

  CD.feriados = { pascoa, feriado, aniversarios };
})();
