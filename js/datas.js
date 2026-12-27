/* Casa em Dia: datas do calendário, sempre como texto 'AAAA-MM-DD'.
   As contas usam o número do dia em UTC, então horário de verão e fuso nunca somem com um dia. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const DIA = 864e5;
  const NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  const partes = (iso) => iso.split('-').map(Number);
  const numero = (iso) => { const [a, m, d] = partes(iso); return Math.round(Date.UTC(a, m - 1, d) / DIA); };
  const deNumero = (n) => new Date(n * DIA).toISOString().slice(0, 10);
  const montar = (a, m, d) => deNumero(Math.round(Date.UTC(a, m, d) / DIA)); // m começa em 0 e pode passar de 11

  const valida = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && deNumero(numero(v)) === v;
  const somar = (iso, n) => deNumero(numero(iso) + n);
  const diferenca = (de, ate) => numero(ate) - numero(de);
  const diaSemana = (iso) => (((numero(iso) + 4) % 7) + 7) % 7; // 1970-01-01 foi quinta
  const fimDeSemana = (iso) => [0, 6].includes(diaSemana(iso));
  const segunda = (iso) => somar(iso, -((diaSemana(iso) + 6) % 7));
  const maior = (a, b) => (a > b ? a : b);
  const ultimoDia = (a, m) => new Date(Date.UTC(a, m + 1, 0)).getUTCDate();

  /** Soma meses mirando `dia`; onde ele não existe, vale o último dia do mês (31 → 28, 29 ou 30). */
  function somarMeses(iso, n, dia) {
    const [a, m, d] = partes(iso);
    const alvo = new Date(Date.UTC(a, m - 1 + n, 1));
    const [ano, mes] = [alvo.getUTCFullYear(), alvo.getUTCMonth()];
    return montar(ano, mes, Math.min(dia || d, ultimoDia(ano, mes)));
  }
  /** O primeiro `dia` da semana em `iso` ou depois. */
  const proximoDia = (iso, dia) => somar(iso, (dia - diaSemana(iso) + 7) % 7);

  const hoje = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const minutos = (hora) => { const [h, m] = hora.split(':').map(Number); return h * 60 + m; };
  const agora = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
  const hora = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

  const nomeDia = (iso) => NOMES[diaSemana(iso)];
  const curta = (iso) => `${CURTOS[diaSemana(iso)]}, ${partes(iso)[2]}/${String(partes(iso)[1]).padStart(2, '0')}`;
  function longa(iso, comAno) {
    const [a, m, d] = partes(iso);
    return `${d === 1 ? '1º' : d} de ${MESES[m - 1]}${comAno ? ` de ${a}` : ''}`;
  }
  /** "hoje", "amanhã", "sábado" (até 6 dias) ou "12 de março". */
  function relativa(iso, ref) {
    const n = diferenca(ref, iso);
    if (n === 0) return 'hoje';
    if (n === 1) return 'amanhã';
    if (n === -1) return 'ontem';
    if (n > 1 && n < 7) return nomeDia(iso);
    return longa(iso, iso.slice(0, 4) !== ref.slice(0, 4));
  }
  /** O mesmo com preposição: "para sábado", "para o dia 12 de março". */
  const para = (iso, ref) => { const t = relativa(iso, ref); return /^\d/.test(t) ? `para o dia ${t}` : `para ${t}`; };
  const no = (iso, ref) => {
    const t = relativa(iso, ref);
    return /^\d/.test(t) ? `em ${t}` : ['hoje', 'amanhã', 'ontem'].includes(t) ? t : `${/sábado|domingo/.test(t) ? 'no' : 'na'} ${t}`;
  };

  CD.datas = {
    NOMES, CURTOS, MESES, valida, somar, diferenca, diaSemana, fimDeSemana, segunda, maior, somarMeses, proximoDia, ultimoDia,
    hoje, minutos, agora, hora, nomeDia, curta, longa, relativa, para, no, partes, montar
  };
})();
