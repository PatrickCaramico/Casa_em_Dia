/* Casa em Dia: o que vence de meses em meses, longe do dia a dia. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const { esc, avatares, acao, botao, vazio, janela, avisar, comDesfazer } = CD.ui;
  const loja = CD.loja;

  function situacao(t, hoje) {
    if (t.pausada) return { texto: 'Pausada', tom: '' };
    if (!t.proxima) return { texto: 'Concluída', tom: '' };
    const n = D.diferenca(hoje, t.proxima.data);
    if (n < 0) return { texto: `Venceu há ${R.plural(-n, 'dia', 'dias')}`, tom: 'vencida' };
    if (n === 0) return { texto: 'Vence hoje', tom: 'perto' };
    return { texto: `Vence em ${n < 60 ? R.plural(n, 'dia', 'dias') : `${Math.round(n / 30)} meses`}`, tom: n <= 14 ? 'perto' : '' };
  }
  function cartao(t, hoje) {
    const s = situacao(t, hoje);
    const o = t.proxima;
    const total = t.ultima && o ? Math.max(1, D.diferenca(t.ultima.data, o.data)) : 0;
    const passou = total ? Math.min(100, Math.max(0, (D.diferenca(t.ultima.data, hoje) / total) * 100)) : 0;
    return `<li class="painel ciclo ${s.tom}"><div class="ciclo-t"><button type="button" class="t-nome" ${acao('editar', { id: t.id })}>${esc(t.nome)}</button>${o && o.resp.length ? `<span class="quem">${avatares(o.resp)}</span>` : ''}</div>
      <p class="vence">${s.texto}</p>${total ? `<div class="trilho" aria-hidden="true"><i style="width:${passou}%"></i></div>` : ''}
      <dl><div><dt>Última vez</dt><dd>${t.ultima ? D.longa(t.ultima.data, true) : 'Não informada'}</dd></div><div><dt>Próxima</dt><dd>${o ? D.longa(o.data, true) : ''}</dd></div><div><dt>Ciclo</dt><dd>${esc(CD.recorrencia.descrever(t.freq))}</dd></div></dl>
      ${t.obs ? `<p class="obs">${esc(t.obs)}</p>` : ''}
      ${o && !t.pausada ? `<div class="linha">${o.resp.length ? botao('Feito hoje', 'feito', { id: t.id }, { icone: 'ok', classe: s.tom ? 'forte' : '', extra: `aria-label="Feito hoje: ${esc(t.nome)}"` }) : botao('Feito por…', 'opcoes', { id: t.id }, { icone: 'ok' })}${botao('Informar última vez', 'ultima', { id: t.id }, { classe: 'sutil' })}</div>` : ''}</li>`;
  }
  function desenhar(e, { hoje }) {
    const l = e.tarefas.filter((t) => t.manutencao).sort((a, b) => ((a.proxima && !a.pausada ? a.proxima.data : '9') < (b.proxima && !b.pausada ? b.proxima.data : '9') ? -1 : 1));
    return `<div class="titulo"><h1 tabindex="-1">Manutenção</h1><div class="linha">${botao('Nova manutenção', 'nova', { manutencao: 1 }, { icone: 'mais', classe: 'forte' })}${botao('Levar ao calendário', 'calendario', { tipo: 'manutencao' }, { icone: 'semana' })}</div></div>
      ${l.length ? `<ul class="ciclos">${l.map((t) => cartao(t, hoje)).join('')}</ul>` : vazio('Nenhuma manutenção', 'Filtro do ar, refil, extintor, backup: o que ninguém lembra até precisar.', botao('Escolher do modelo', 'do-modelo'))}`;
  }
  CD.app.registrar('manutencao', { titulo: 'Manutenção', desenhar }, {
    ultima: (d) => {
      const t = CD.acoes.achar(loja.estado, d.id);
      const { hoje } = loja.op();
      janela({
        titulo: t.nome, classe: 'curta', corpo: `<label class="campo">Última vez feita<input type="date" name="data" max="${hoje}" value="${t.ultima ? t.ultima.data : hoje}"></label><p class="dica">O vencimento é recalculado a partir daqui.</p>`,
        enviar: (f) => {
          const data = f.get('data');
          if (!D.valida(data) || data > hoje) { avisar('Escolha uma data até hoje.'); return false; }
          const r = loja.mudar(`Última vez de ${t.nome}`, (e, op) => CD.acoes.ajustarUltima(e, d.id, data, op));
          comDesfazer(`${t.nome}: próxima ${D.no(r.proxima.data, hoje)}.`);
        }
      });
    }
  });
})();
