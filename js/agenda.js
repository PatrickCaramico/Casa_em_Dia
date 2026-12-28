/* Casa em Dia: arquivo .ics para o calendário do celular. É um retrato dos próximos dias: mudou o quadro, exporte de novo. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const HORAS = { manha: 9 * 60, almoco: 12 * 60 + 30, tarde: 15 * 60, noite: 19 * 60 + 30 };

  const escapar = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  /** O formato pede linhas de até 75 bytes; o que passa continua na linha de baixo, depois de um espaço. */
  function dobrar(linha) {
    const cod = new TextEncoder();
    const saida = [];
    let atual = '';
    let bytes = 0;
    for (const c of linha) {
      const n = cod.encode(c).length;
      if (bytes + n > 74) { saida.push(atual); atual = ' '; bytes = 1; }
      atual += c;
      bytes += n;
    }
    return [...saida, atual].join('\r\n');
  }
  const quando = (data, min) => `${data.replace(/-/g, '')}T${D.hora(min).replace(':', '')}00`;

  /** A hora do lembrete: a do período ou, se a pessoa chega durante ele, meia hora depois da chegada. */
  function horario(estado, resp, data, janela) {
    let min = HORAS[janela];
    for (const id of resp) {
      const p = estado.pessoas.find((x) => x.id === id);
      const { chega } = p ? CD.disponibilidade.doDia(estado, p, data) : {};
      const pronta = chega ? D.minutos(chega) + CD.disponibilidade.DESCANSO : 0;
      if (pronta && (janela === 'noite' || pronta < CD.disponibilidade.janela(janela).fim)) min = Math.max(min, pronta);
    }
    return Math.min(min, 22 * 60 + 30);
  }

  /** op: hoje, agora, dias, pessoa ('' = todos), tipo ('tudo' | 'manutencao'), aviso (minutos antes, ou -1 para nenhum). */
  function eventos(estado, op) {
    const previsao = CD.rodizio.projetar(estado, op.dias, op).filter((x) => x.planejada >= op.hoje);
    const fim = D.somar(op.hoje, op.dias);
    // A manutenção costuma vencer bem depois do período exportado: a próxima vez de cada uma entra sempre.
    const longe = CD.equilibrio.abertas(estado).filter((t) => t.manutencao && t.proxima.data >= fim)
      .map((t) => ({ tarefa: t.id, nome: t.nome, comodo: t.comodo, minutos: CD.tempo.real(t), manutencao: true, data: t.proxima.data, resp: t.proxima.resp, janela: t.proxima.janela }));
    return [...previsao, ...longe]
      .filter((x) => (op.tipo === 'manutencao' ? x.manutencao : true) && (!op.pessoa || x.resp.includes(op.pessoa) || !x.resp.length))
      .map((x) => ({ ...x, inicio: horario(estado, x.resp, x.data, x.janela) }));
  }

  function gerar(estado, op) {
    const carimbo = `${op.hoje.replace(/-/g, '')}T000000Z`;
    const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Casa em Dia//PT-BR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Casa em Dia'];
    for (const x of eventos(estado, op)) {
      const quem = x.resp.length ? CD.resumos.nomes(estado, x.resp) : 'a combinar';
      const t = estado.tarefas.find((y) => y.id === x.tarefa);
      linhas.push(
        'BEGIN:VEVENT', `UID:${x.tarefa}-${x.data}@casa-em-dia`, `DTSTAMP:${carimbo}`, `DTSTART:${quando(x.data, x.inicio)}`, `DURATION:PT${x.minutos}M`,
        `SUMMARY:${escapar(`${x.nome} (${quem})`)}`, `DESCRIPTION:${escapar([CD.modelo.COMODOS[x.comodo], t && t.obs].filter(Boolean).join('\n'))}`, 'TRANSP:TRANSPARENT'
      );
      if (op.aviso >= 0) linhas.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(x.nome)}`, `TRIGGER:-PT${op.aviso}M`, 'END:VALARM');
      linhas.push('END:VEVENT');
    }
    linhas.push('END:VCALENDAR');
    return linhas.map(dobrar).join('\r\n') + '\r\n';
  }

  CD.agenda = { eventos, gerar };
})();
