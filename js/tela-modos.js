/* Casa em Dia: "Tenho 10 minutos", mutirão antes da visita e compartilhar. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const R = CD.resumos;
  const { esc, ico, avatar, acao, botao, escolha, marcar, janela, avisar, comDesfazer, $ } = CD.ui;
  const { ativas } = CD.equilibrio;
  const loja = CD.loja;
  const pessoas = (e) => Object.fromEntries(ativas(e).map((p) => [p.id, p.nome]));

  /* ---------- Só 10 minutos ---------- */
  function rapido() {
    const e = loja.estado;
    const op = loja.op();
    const primeira = loja.eu() || ativas(e)[0];
    janela({
      titulo: 'Quanto tempo você tem?', classe: 'gaveta', rotulo: 'Marcar feitas',
      corpo: `${escolha('min', 'Tempo', { 5: '5 min', 10: '10 min', 20: '20 min', 30: '30 min' }, 10, 'larga')}${escolha('pessoa', 'Quem', pessoas(e), primeira.id, 'larga')}<div id="rapido" aria-live="polite"></div>`,
      ligar: (el) => {
        const montar = () => {
          const f = new FormData($('form', el));
          const r = CD.modos.montarRapido(e, f.get('pessoa'), Number(f.get('min')), op);
          const porque = { atrasada: 'de outro dia', hoje: 'de hoje', adianta: 'dá para adiantar' };
          $('#rapido', el).innerHTML = r.itens.length ? `<h3>Dá para fazer em ${r.total} min</h3><ul class="checar">${r.itens.map((i) => `<li><label><input type="checkbox" name="feita" value="${i.tarefa}"><span><b>${esc(i.nome)}</b><small>${i.minutos} min, ${porque[i.porque]}${i.resp.length === 1 && i.resp[0] !== f.get('pessoa') ? ` (era ${R.nome(e, i.resp[0], 'de')})` : ''}</small></span></label></li>`).join('')}</ul><p class="dica">Marque conforme for fazendo.</p>`
            : '<p class="folga">Nada que caiba nesse tempo agora. Que tal só descansar?</p>';
          $('footer', el).hidden = !r.itens.length;
        };
        el.addEventListener('change', (ev) => { if (ev.target.type === 'radio') montar(); });
        montar();
      },
      enviar: (f) => {
        const ids = f.getAll('feita');
        if (!ids.length) { avisar('Marque o que você já fez.'); return false; }
        loja.mudar('Tarefas rápidas', (x, o) => { ids.forEach((id) => CD.acoes.concluir(x, id, { ...o, por: [f.get('pessoa')] })); return true; });
        comDesfazer(`${R.plural(ids.length, 'tarefa feita', 'tarefas feitas')} em poucos minutos.`);
      }
    });
  }

  /* ---------- Mutirão ---------- */
  function mutirao() {
    const e = loja.estado;
    const op = loja.op();
    let plano = { itens: [] };
    const presentes = ativas(e).filter((p) => !CD.disponibilidade.bloqueado(e, p.id, op.hoje));
    if (!presentes.length) return avisar('Hoje ninguém está disponível para o mutirão.');
    janela({
      titulo: 'Mutirão antes da visita', classe: 'gaveta', rotulo: 'Começar',
      corpo: `<p class="dica">Diga quanto tempo cada um tem. O app começa pelo que a visita vê.</p>${presentes.map((p) => escolha(`t-${p.id}`, p.nome, { 0: 'Nada', 20: '20 min', 40: '40 min', 60: '1h', 90: '1h30' }, 40, 'larga')).join('')}<div id="plano" aria-live="polite"></div>`,
      ligar: (el) => {
        const montar = () => {
          const f = new FormData($('form', el));
          plano = CD.modos.montarMutirao(e, Object.fromEntries(presentes.map((p) => [p.id, Number(f.get(`t-${p.id}`))])), op);
          $('#plano', el).innerHTML = presentes.map((p) => {
            const l = plano.itens.filter((i) => i.por === p.id);
            return l.length ? `<h3>${avatar(p)} ${esc(p.nome)}, ${R.duracao(l.reduce((s, i) => s + i.minutos, 0))}</h3><ul class="simples">${l.map((i) => `<li>${esc(i.nome)} <small>${i.minutos} min</small></li>`).join('')}</ul>` : '';
          }).join('') + (plano.ficaram.length ? `<p class="dica">Não coube: ${esc(R.juntar(plano.ficaram.slice(0, 4)))}${plano.ficaram.length > 4 ? ` e mais ${plano.ficaram.length - 4}` : ''}. Fecha a porta e segue.</p>` : '');
        };
        el.addEventListener('change', montar);
        montar();
      },
      enviar: () => {
        if (!plano.itens.length) { avisar('Dê pelo menos 20 minutos para alguém.'); return false; }
        loja.mudar('Mutirão', (x, o) => { x.mutirao = { criadoEm: o.hoje, itens: plano.itens }; return true; });
        if (location.hash !== '#hoje' && location.hash) location.hash = 'hoje';
        comDesfazer('Mutirão montado. Vão marcando conforme terminarem.');
      }
    });
  }
  function cartao(e) {
    const m = e.mutirao;
    if (!m) return '';
    const feitos = m.itens.filter((i) => i.feito).length;
    return `<section class="painel mutirao" aria-labelledby="mutirao"><header><div><h2 id="mutirao">Mutirão da visita</h2><p>${feitos} de ${m.itens.length}${feitos === m.itens.length ? '. Pode abrir a porta!' : ''}</p></div>${botao('Encerrar', 'mutirao-fim', {}, { classe: 'sutil' })}</header>
      <div class="pessoas">${ativas(e).map((p) => {
        const l = m.itens.filter((i) => i.por === p.id);
        return l.length ? `<div data-cor="${p.cor}"><h3>${avatar(p)} ${esc(p.nome)}</h3><ul class="checar">${l.map((i) => `<li><button type="button" class="item${i.feito ? ' ok' : ''}" ${acao('mutirao-item', { id: i.id })} aria-pressed="${i.feito}"${i.feito ? ' disabled' : ''}><i>${ico('ok')}</i><span><b>${esc(i.nome)}</b><small>${i.minutos} min</small></span></button></li>`).join('')}</ul></div>` : '';
      }).join('')}</div></section>`;
  }

  /* ---------- Compartilhar ---------- */
  const TIPOS = { dia: 'Hoje', semana: 'Semana', mes: 'Mês' };
  function compartilhar(tipo, mes) {
    const e = loja.estado;
    const op = loja.op();
    janela({
      titulo: 'Compartilhar', classe: 'gaveta', rotulo: 'Abrir no WhatsApp',
      corpo: `${escolha('tipo', 'O quê', TIPOS, tipo, 'larga')}
        <fieldset class="marcas"><legend>Incluir</legend>${marcar('nomes', 'Nomes', true)}${marcar('tempo', 'Duração', true)}${marcar('atrasadas', 'Atrasadas', false)}${marcar('feitas', 'Já feitas', false)}${marcar('equilibrio', 'Equilíbrio', false)}</fieldset>
        <label class="campo">Mensagem, pode editar<textarea name="texto" rows="9"></textarea></label><p class="dica">Só este texto é enviado, para quem você escolher no WhatsApp.</p>`,
      rodape: botao('Copiar', 'copiar-texto', {}, { classe: 'sutil' }),
      ligar: (el) => {
        const montar = () => {
          const f = new FormData($('form', el));
          const x = Object.fromEntries(['nomes', 'tempo', 'atrasadas', 'feitas', 'equilibrio'].map((k) => [k, f.has(k)]));
          const so = { atrasadas: ['dia', 'semana'], feitas: ['dia'], equilibrio: ['semana'] };
          for (const [k, tipos] of Object.entries(so)) $(`[name="${k}"]`, el).closest('label').hidden = !tipos.includes(f.get('tipo'));
          $('textarea', el).value = f.get('tipo') === 'dia' ? R.textoDia(e, op.hoje, x) : f.get('tipo') === 'semana' ? R.textoSemana(e, op.hoje, CD.rodizio.projetar(e, 7, op), x) : R.textoMes(e, mes || op.hoje.slice(0, 7), x);
        };
        el.addEventListener('change', (ev) => { if (ev.target.name !== 'texto') montar(); });
        montar();
      },
      enviar: (f) => { open(`https://wa.me/?text=${encodeURIComponent(f.get('texto'))}`, '_blank', 'noopener'); }
    });
  }

  CD.telaModos = { cartao };
  CD.app.registrar('', null, {
    rapido, mutirao,
    'mutirao-item': (d) => {
      const i = loja.estado.mutirao.itens.find((x) => x.id === d.id);
      loja.mudar(`${i.nome} feito`, (e, op) => {
        const item = e.mutirao.itens.find((x) => x.id === d.id);
        item.feito = true;
        const t = item.tarefa && CD.acoes.achar(e, item.tarefa);
        if (t && t.proxima) CD.acoes.concluir(e, t.id, { ...op, por: [item.por] });
        else CD.acoes.registrarExtra(e, item, op);
        return true;
      });
      comDesfazer(`${i.nome}: feito.`);
    },
    'mutirao-fim': () => { loja.mudar('Encerrar mutirão', (e) => { e.mutirao = null; return true; }); comDesfazer('Mutirão encerrado.'); },
    compartilhar: (d) => compartilhar(d.tipo, d.mes),
    'copiar-texto': async (d, b) => {
      const campo = $('textarea', b.closest('dialog'));
      try { await navigator.clipboard.writeText(campo.value); } catch (_) { campo.select(); document.execCommand('copy'); }
      b.querySelector('span').textContent = 'Copiado';
    }
  });
})();
