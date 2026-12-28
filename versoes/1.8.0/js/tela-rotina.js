/* Casa em Dia: "Minha rotina" no perfil e a rotina de um dia específico, com a prévia de como o dia fica antes de salvar. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const T = CD.rotina;
  const { esc, ico, acao, botao, opcoes, escolha, janela, avisar, comDesfazer, $, $$ } = CD.ui;
  const { ativas } = CD.equilibrio;
  const { EXCECOES } = CD.disponibilidade;
  const { loja, app } = CD;
  const LONGE = 30; // dias: além disso a prévia seria chute

  /* ---------- Minha rotina, em Configurações ---------- */
  function umDia(r) {
    const s = ['manha', 'almoco', 'tarde'].map((j) => r[j]);
    if ([...s, r.noite].every((x) => x === 'livre') && !r.chega) return 'em casa, livre';
    if (s.every((x) => x === 'home')) return 'home office';
    if (s.every((x) => x === 'fora')) return `fora${r.chega ? `, chega às ${r.chega}` : ''}`;
    return `varia ao longo do dia${r.chega ? `, chega às ${r.chega}` : ''}`;
  }
  /** "seg a sex: home office", juntando os dias seguidos que são iguais. */
  function semana(p) {
    const grupos = [];
    for (const d of [1, 2, 3, 4, 5, 6, 0]) {
      const texto = umDia(p.rotina[d]);
      const ultimo = grupos.at(-1);
      if (ultimo && ultimo.texto === texto) ultimo.dias.push(D.CURTOS[d]); else grupos.push({ texto, dias: [D.CURTOS[d]] });
    }
    const nome = ({ dias }) => (dias.length === 1 ? dias[0] : `${dias[0]} ${dias.length === 2 ? 'e' : 'a'} ${dias.at(-1)}`);
    return `<ul class="semana-padrao">${grupos.map((g) => `<li><b>${R.maiuscula(nome(g))}</b> ${esc(g.texto)}</li>`).join('')}</ul>`;
  }
  const marcadas = (e, hoje) => e.excecoes.filter((x) => x.rotina && x.de >= hoje).sort((a, b) => (a.de < b.de ? -1 : 1));
  function secao(e, montar, hoje) {
    const p = loja.eu();
    if (!p) return '';
    const { sai, chega } = T.costume(e, p);
    const l = marcadas(e, hoje).filter((x) => x.pessoa === p.id);
    const amanha = D.somar(hoje, 1);
    return montar('rotina', 'Minha rotina', 'A semana de sempre e os dias que fogem dela.', `${semana(p)}
      <div class="linha">${botao('Mudar a semana', 'rotina', { id: p.id }, { icone: 'relogio', classe: 'sutil' })}</div>
      <h3>Um dia diferente</h3><p class="dica">Vale só naquela data. O app redistribui as tarefas do dia e mostra a prévia antes de salvar.</p>
      <div class="linha">${botao('Amanhã na empresa', 'rotina-dia', { pessoa: p.id, data: amanha, tipo: 'presencial' }, { icone: 'predio', extra: `title="Das ${sai} às ${chega}, dá para mudar"` })}${botao('Amanhã em casa', 'rotina-dia', { pessoa: p.id, data: amanha, tipo: 'casa' }, { icone: 'casa' })}${botao('Outro dia', 'rotina-dia', { pessoa: p.id }, { icone: 'semana' })}</div>
      ${l.length ? `<ul class="excecoes">${l.map((x) => linha(e, x, hoje)).join('')}</ul>` : ''}`);
  }
  const quando = (data, hoje) => R.maiuscula(D.diferenca(hoje, data) < 2 ? D.relativa(data, hoje) : D.curta(data));
  const linha = (e, x, hoje) => `<li>${ico(EXCECOES[x.tipo].icone)}<span><b>${quando(x.de, hoje)}</b> ${esc(R.situacaoDoDia(x))}</span>${botao('Editar', 'rotina-dia', { pessoa: x.pessoa, data: x.de }, { classe: 'sutil', extra: `aria-label="Editar a rotina de ${quando(x.de, hoje)}"` })}${botao('Cancelar', 'rotina-fim', { id: x.id }, { classe: 'sutil', extra: `aria-label="Cancelar a rotina de ${quando(x.de, hoje)}"` })}</li>`;

  /** Na tela Hoje, para os dois perfis: quem está com a rotina diferente hoje ou amanhã. */
  function cartao(e, hoje) {
    const l = marcadas(e, hoje).filter((x) => x.de <= D.somar(hoje, 1) && ativas(e).some((p) => p.id === x.pessoa));
    if (!l.length) return '';
    return `<aside class="resumo rotina-do-dia" aria-label="Rotina diferente"><ul>${l.map((x) => `<li>${ico(EXCECOES[x.tipo].icone)}<span>${quando(x.de, hoje)}: ${esc(R.fraseRotina(e, x))}.</span>${botao('Ver', 'rotina-dia', { pessoa: x.pessoa, data: x.de }, { classe: 'sutil', extra: `aria-label="Ver a rotina ${esc(R.nome(e, x.pessoa, 'de'))}, ${D.relativa(x.de, hoje)}"` })}</li>`).join('')}</ul></aside>`;
  }

  /* ---------- A rotina de um dia ---------- */
  const GRUPOS = [
    ['urgente', 'Urgente: ninguém em casa na hora'], ['muda', 'Muda de pessoa'], ['espera', 'Espera a chegada'], ['desliza', 'Fica para outro dia'], ['vem', 'Vem para este dia'], ['igual', 'Continua como estava']
  ];
  function descrever(e, l, data) {
    const quem = (x) => R.nomes(e, x.resp);
    const b = l.depois;
    if (!b) return 'Sai deste dia e volta para a divisão da semana';
    const janelaDe = CD.disponibilidade.janela(b.janela).quando;
    const hora = b.motivo.hora ? `, a partir das ${b.motivo.hora}` : '';
    const apertado = b.aviso === 'apertado' ? '. Fica apertado, mas a escolha é de vocês' : '';
    if (b.data > data) return `Vai ${D.para(b.data, loja.op().hoje)}, com ${quem(b)}. Não conta como atraso`;
    if (l.antes && String(l.antes.resp) !== String(b.resp)) return `De ${quem(l.antes)} para ${quem(b)}, ${janelaDe}${hora}${apertado}`;
    return `Com ${quem(b)}, ${janelaDe}${hora}${apertado}`;
  }

  function dia({ pessoa, data, tipo }) {
    const e = loja.estado;
    const { hoje } = loja.op();
    const p = e.pessoas.find((x) => x.id === pessoa) || loja.eu() || ativas(e)[0];
    const da = (d) => e.excecoes.find((x) => x.id === T.idDoDia(p.id, d));
    const inicial = data || D.somar(hoje, 1);
    const original = da(inicial);
    const horas = T.costume(e, p);
    const x = original && !tipo ? original : { tipo: tipo || 'presencial', escolhas: original ? original.escolhas : [] };
    let escolhas = new Map(x.escolhas.map((y) => [y.tarefa, y.quem]));
    const ler = (form) => {
      const f = new FormData(form);
      const fora = f.get('tipo') === 'presencial';
      return { pessoa: p.id, data: f.get('data'), tipo: f.get('tipo'), sai: fora ? f.get('sai') : '', chega: fora ? f.get('chega') : '', trocaDe: original && original.id, escolhas: [...escolhas].map(([tarefa, quem]) => ({ tarefa, quem })) };
    };
    const erro = (n) => (!D.valida(n.data) || n.data < hoje ? ['data', 'Escolha hoje ou um dia que ainda vem.'] : n.tipo === 'presencial' && !(n.sai && n.chega > n.sai) ? ['chega', 'A chegada precisa ser depois da saída.'] : null);

    function linhaDaPrevia(l, novo) {
      const bloqueada = novo.tipo === 'viagem' ? p.id : '';
      const lista = { '': 'Automático', ...Object.fromEntries(ativas(e).filter((y) => y.id !== bloqueada).map((y) => [y.id, y.nome])), [T.OUTRO_DIA]: 'Outro dia' };
      return `<li><span><b>${esc(l.nome)}</b><small>${esc(descrever(e, l, novo.data))}</small></span><select id="esc-${l.tarefa}" data-tarefa="${l.tarefa}" aria-label="Quem faz ${esc(l.nome)}">${opcoes(lista, l.escolha)}</select></li>`;
    }
    function previa(form) {
      const novo = ler(form);
      const problema = erro(novo);
      if (problema) return `<p class="folga">${problema[1]}</p>`;
      if (D.diferenca(hoje, novo.data) > LONGE) return '<p class="folga">Ainda falta bastante para mostrar tarefa por tarefa. Pode salvar: o app aplica as mesmas regras quando o dia chegar, e a prévia aparece ao editar mais perto da data.</p>';
      const l = T.previa(e, novo, loja.op());
      if (!l.length) return '<p class="folga">Nenhuma tarefa prevista para este dia.</p>';
      const grupo = ([t, titulo]) => { const g = l.filter((y) => y.tipo === t); if (!g.length) return ''; const ul = `<ul class="previa">${g.map((y) => linhaDaPrevia(y, novo)).join('')}</ul>`; return t === 'igual' ? `<details${g.some((y) => y.escolha) || g.length === l.length ? ' open' : ''}><summary>${titulo}: <small>${R.plural(g.length, 'tarefa', 'tarefas')}</small></summary>${ul}</details>` : `<h4${t === 'urgente' ? ' class="atraso"' : ''}>${titulo}</h4>${ul}`; };
      return `${l.every((y) => y.tipo === 'igual') ? '<p class="folga">Nada precisa mudar neste dia.</p>' : ''}${GRUPOS.map(grupo).join('')}<p class="dica">Previsão se tudo correr como planejado até lá. O que você escolher aqui vale mais que o automático.</p>`;
    }

    janela({
      titulo: `Rotina ${R.nome(e, p.id, 'de')} em um dia`, classe: 'gaveta larga', rotulo: 'Salvar',
      corpo: `<label class="campo campo-dia">Dia<input type="date" name="data" min="${hoje}" value="${inicial}"></label>
        ${escolha('tipo', 'Como vai ser', T.SITUACOES, x.tipo, 'larga')}
        <div class="grade horarios"><label class="campo">Sai às<input type="time" name="sai" value="${x.sai || horas.sai}"></label><label class="campo">Chega às<input type="time" name="chega" value="${x.chega || horas.chega}"></label></div>
        <p class="dica" id="dica-situacao"></p><h3>Como o dia fica</h3><div id="previa" aria-live="polite"></div>`,
      rodape: original ? botao('Cancelar esta rotina', 'rotina-fim', { id: original.id }, { classe: 'sutil' }) : '',
      ligar: (el) => {
        const form = $('form', el);
        const dicas = {
          casa: 'Livre o dia todo, dentro do teto de sempre.', home: 'Horário de trabalho protegido: de dia, só tarefas rápidas, no intervalo.', folga: 'Em casa, mas com metade do teto: folga não é mutirão.', viagem: 'Fora do rodízio nesse dia, sem virar dívida.',
          presencial: 'As tarefas começam 30 minutos depois da chegada. Chegando às 19h ou depois, são no máximo duas, 45 minutos ao todo e nada pesado.'
        };
        let espera = 0;
        const montar = () => {
          const tipoAtual = new FormData(form).get('tipo');
          $('.horarios', el).hidden = tipoAtual !== 'presencial';
          $('#dica-situacao', el).textContent = dicas[tipoAtual];
          const foco = document.activeElement && document.activeElement.id;
          $('#previa', el).innerHTML = previa(form);
          if (foco && foco.startsWith('esc-')) { const s = document.getElementById(foco); if (s) { const d = s.closest('details'); if (d) d.open = true; s.focus(); } }
        };
        form.addEventListener('change', (ev) => {
          const { tarefa } = ev.target.dataset;
          if (tarefa) { if (ev.target.value) escolhas.set(tarefa, ev.target.value); else escolhas.delete(tarefa); }
          if (ev.target.name === 'data') { const outra = da(ev.target.value); escolhas = new Map(outra ? outra.escolhas.map((y) => [y.tarefa, y.quem]) : []); }
          clearTimeout(espera);
          espera = setTimeout(montar, 30);
        });
        montar();
      },
      enviar: (f, form) => {
        const novo = ler(form);
        const problema = erro(novo);
        if (problema) { avisar(problema[1]); form.elements[problema[0]].focus(); return false; }
        const { mudou } = app.revisarCom(`Rotina de ${D.curta(novo.data)} (${p.nome})`, (y, op) => { T.definir(y, novo, op); });
        const salva = loja.estado.excecoes.find((y) => y.id === T.idDoDia(p.id, novo.data));
        comDesfazer(`${quando(novo.data, hoje)}: ${R.fraseRotina(loja.estado, salva)}.${mudou.length ? ` ${R.plural(mudou.length, 'tarefa mudou', 'tarefas mudaram')} de dia ou de mãos.` : ''}`);
      }
    });
  }
  function encerrar(id) {
    CD.ui.fecharJanela();
    const { ok } = app.revisarCom('Cancelar a rotina do dia', (e, op) => (T.cancelar(e, id, op) ? undefined : false));
    if (ok) comDesfazer('Rotina normal de volta, com as tarefas onde estavam.');
  }

  CD.telaRotina = { secao, cartao };
  app.registrar('', null, { 'rotina-dia': (d) => dia(d), 'rotina-fim': (d) => encerrar(d.id) });
})();
