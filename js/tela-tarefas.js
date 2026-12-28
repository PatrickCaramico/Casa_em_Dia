/* Casa em Dia: a lista completa, o formulário da tarefa, o modelo pronto e a adição em massa. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const M = CD.modelo;
  const { esc, ico, avatares, acao, botao, vazio, opcoes, escolha, marcar, janela, avisar, comDesfazer, $, $$ } = CD.ui;
  const { ativas } = CD.equilibrio;
  const { JANELAS } = CD.disponibilidade;
  const loja = CD.loja;
  const filtro = { busca: '', comodo: '', pessoa: '', freq: '', so: '' };
  const FREQS = { diaria: 'Todo dia', dias: 'Dias da semana', intervalo: 'A cada X dias', semanal: 'Toda semana', quinzenal: 'A cada 15 dias', mensal: 'Todo mês, em um dia', meses: 'A cada X meses', unica: 'Uma vez só' };
  const SO = { '': 'Todas', atrasadas: 'Atrasadas', pausadas: 'Pausadas', manutencao: 'Manutenção' };

  function filtrar(e, hoje) {
    const busca = M.normal(filtro.busca);
    return e.tarefas.filter((t) => (!busca || M.normal(`${t.nome} ${t.obs}`).includes(busca)) && (!filtro.comodo || t.comodo === filtro.comodo) &&
      (!filtro.pessoa || (t.proxima && t.proxima.resp.includes(filtro.pessoa))) && (!filtro.freq || t.freq.tipo === filtro.freq) &&
      (filtro.so === 'atrasadas' ? t.proxima && !t.pausada && t.proxima.data < hoje : filtro.so === 'pausadas' ? t.pausada : filtro.so === 'manutencao' ? t.manutencao : true))
      .sort((a, b) => (a.pausada - b.pausada) || ((a.proxima ? a.proxima.data : '9') < (b.proxima ? b.proxima.data : '9') ? -1 : 1));
  }
  function lista(e, hoje) {
    const l = filtrar(e, hoje);
    if (!l.length) return vazio('Nada por aqui', 'Nenhuma tarefa combina com esses filtros.', botao('Limpar filtros', 'limpar-filtros'));
    return `<p class="dica" role="status">${R.plural(l.length, 'tarefa', 'tarefas')}</p><ul class="cadastro">${l.map((t) => {
      const o = t.proxima;
      const quando = t.pausada ? 'Pausada' : !o ? 'Concluída' : o.data < hoje ? `<b class="atraso">Atrasada ${R.plural(D.diferenca(o.data, hoje), 'dia', 'dias')}</b>` : R.maiuscula(D.relativa(o.data, hoje));
      return `<li class="${t.pausada || !o ? 'apagada' : ''}"><span class="quem">${o && !t.pausada ? avatares(o.resp) : `<span class="avatar vago">${ico(o ? 'pausar' : 'ok')}</span>`}</span>
        <button type="button" class="t-corpo" ${acao('editar', { id: t.id })}><b>${esc(t.nome)}</b><small>${quando} · ${esc(CD.recorrencia.descrever(t.freq))} · ${M.COMODOS[t.comodo]}, ${R.tempo(t)}</small></button>
        ${o ? `<button type="button" class="b-i" ${acao('pausar', { id: t.id })} aria-label="${t.pausada ? 'Retomar' : 'Pausar'} ${esc(t.nome)}">${ico(t.pausada ? 'tocar' : 'pausar')}</button>` : ''}
        <button type="button" class="b-i" ${acao('excluir', { id: t.id })} aria-label="Excluir ${esc(t.nome)}">${ico('lixo')}</button></li>`;
    }).join('')}</ul>`;
  }

  function desenhar(e, op) {
    const campo = (nome, rotulo, itens) => `<label class="campo"><span class="so-leitor">${rotulo}</span><select data-filtro="${nome}" id="f-${nome}">${opcoes(itens, filtro[nome])}</select></label>`;
    return `<div class="titulo"><h1 tabindex="-1">Tarefas</h1><div class="linha">${botao('Nova tarefa', 'nova', {}, { icone: 'mais', classe: 'forte' })}${botao('Colar lista', 'colar', {}, { icone: 'colar' })}${botao('Do modelo', 'do-modelo', {}, { icone: 'lista' })}</div></div>
      ${e.tarefas.length ? `<div class="filtros" role="search"><label class="campo busca">${ico('busca')}<span class="so-leitor">Buscar tarefa</span><input type="search" id="f-busca" placeholder="Buscar" value="${esc(filtro.busca)}" autocomplete="off"></label>
      ${campo('comodo', 'Cômodo', { '': 'Todos os cômodos', ...M.COMODOS })}${campo('pessoa', 'Pessoa', { '': 'Qualquer pessoa', ...Object.fromEntries(ativas(e).map((p) => [p.id, p.nome])) })}${campo('freq', 'Frequência', { '': 'Toda frequência', ...FREQS })}${campo('so', 'Situação', SO)}</div>
      <div id="lista-tarefas">${lista(e, op.hoje)}</div>` : vazio('Nenhuma tarefa ainda', 'Comece pelo modelo pronto, cole uma lista ou crie a primeira.')}`;
  }
  function ligar(el) {
    const redesenhar = () => { $('#lista-tarefas', el).innerHTML = lista(loja.estado, D.hoje()); };
    const busca = $('#f-busca', el);
    if (!busca) return;
    busca.addEventListener('input', () => { filtro.busca = busca.value; redesenhar(); });
    for (const s of $$('[data-filtro]', el)) s.addEventListener('change', () => { filtro[s.dataset.filtro] = s.value; redesenhar(); });
  }

  /* ---------- Formulário ---------- */
  /** `em`: criada pelo detalhe de um dia. A primeira vez cai nele, ou no primeiro dia da frequência a partir dele. */
  function guardar(s, dados, op, em) {
    if (!em) return CD.acoes.salvar(s, dados, op);
    const freq = M.limparFreq(dados.freq);
    const vence = freq.tipo === 'unica' ? D.maior(freq.data || em, op.hoje) : freq.tipo === 'meses' ? em : CD.recorrencia.primeira(freq, em);
    const t = CD.acoes.salvar(s, dados, { ...op, vence, fixarData: true });
    if (!t.proxima.resp.length) CD.acoes.agendar(s, t, vence, op); // ninguém pode nesse dia: o primeiro que cabe, com o motivo
    return t;
  }
  function formulario(t, padrao = {}) {
    const e = loja.estado;
    const { hoje } = loja.op();
    const nova = !t;
    const x = t || { nome: '', comodo: 'geral', freq: { tipo: 'semanal', dia: D.diaSemana(hoje) }, minutos: 15, esforco: 'leve', janela: 'qualquer', quem: 'qualquer', obs: '', manutencao: false, ...padrao };
    const f = x.freq;
    const semana = Object.fromEntries([1, 2, 3, 4, 5, 6, 0].map((d) => [d, R.maiuscula(D.NOMES[d])]));
    janela({
      titulo: nova ? 'Nova tarefa' : 'Editar tarefa', classe: 'gaveta larga',
      corpo: `<label class="campo">Nome<input name="nome" required maxlength="80" value="${esc(x.nome)}" autocomplete="off" placeholder="Ex.: Limpar o fogão"></label>
        <div class="grade"><label class="campo">Cômodo<select name="comodo">${opcoes(M.COMODOS, x.comodo)}</select></label>
        <label class="campo">Duração em minutos<input type="number" name="minutos" min="1" max="480" inputmode="numeric" value="${x.minutos}"></label></div>${nova ? '' : CD.telaTempo.noFormulario(x)}
        ${escolha('esforco', 'Esforço', { leve: 'Leve, peso 1', medio: 'Médio, 1,5', pesado: 'Pesado, 2' }, x.esforco, 'larga')}
        <div class="grade"><label class="campo">Frequência<select name="tipo">${opcoes(FREQS, f.tipo)}</select></label>
          <label class="campo" data-para="semanal quinzenal">Dia<select name="dia">${opcoes(semana, f.tipo === 'mensal' ? 6 : f.dia ?? (padrao.em ? D.diaSemana(padrao.em) : 6))}</select></label>
          <label class="campo" data-para="mensal">Dia do mês<input type="number" name="diaMes" min="1" max="31" inputmode="numeric" value="${f.tipo === 'mensal' ? f.dia : D.partes(padrao.em || hoje)[2]}"></label>
          <label class="campo" data-para="intervalo">Quantos dias<input type="number" name="nDias" min="1" max="365" inputmode="numeric" value="${f.tipo === 'intervalo' ? f.n : 3}"></label>
          <label class="campo" data-para="meses">Quantos meses<input type="number" name="nMeses" min="1" max="60" inputmode="numeric" value="${f.tipo === 'meses' ? f.n : 3}"></label>
          <label class="campo" data-para="unica">Data<input type="date" name="data" value="${f.data || hoje}" min="${nova ? hoje : ''}"></label></div>
        <fieldset class="marcas" data-para="dias"><legend>Dias da semana</legend>${[1, 2, 3, 4, 5, 6, 0].map((d) => marcar('dias', D.CURTOS[d], (f.dias || []).includes(d), d)).join('')}</fieldset>
        <p class="dica" data-para="mensal">Em meses sem esse dia, vale o último dia do mês.</p>
        ${escolha('janela', 'Período preferido', { qualquer: 'Qualquer hora', ...Object.fromEntries(JANELAS.map((j) => [j.id, j.nome])) }, x.janela, 'larga')}
        ${escolha('quem', 'Quem pode fazer', { qualquer: 'Qualquer um', ...Object.fromEntries(ativas(e).map((p) => [p.id, `Só ${p.nome}`])), ...(ativas(e).length > 1 ? { juntos: 'Juntos' } : {}) }, x.quem, 'larga')}
        <label class="campo">Observações<textarea name="obs" rows="2" maxlength="500">${esc(x.obs)}</textarea></label>
        ${marcar('pedeFoto', 'Oferecer uma foto ao concluir (opcional, fica só no aparelho)', x.pedeFoto)}
        ${marcar('manutencao', 'É manutenção de ciclo longo (fica na tela Manutenção)', x.manutencao)}`,
      rodape: nova ? '' : `<button type="button" class="b sutil perigo-t" ${acao('excluir', { id: x.id })}>${ico('lixo')}<span>Excluir</span></button>`,
      ligar: (el) => {
        const tipo = $('[name="tipo"]', el);
        const mostrar = () => $$('[data-para]', el).forEach((c) => { c.hidden = !c.dataset.para.split(' ').includes(tipo.value); });
        tipo.addEventListener('change', mostrar);
        mostrar();
        if (nova) $('[name="nome"]', el).focus();
      },
      enviar: (d, form) => {
        const nome = d.get('nome').trim();
        if (!nome) { avisar('Dê um nome para a tarefa.'); form.elements.nome.setAttribute('aria-invalid', 'true'); form.elements.nome.focus(); return false; }
        const tipoF = d.get('tipo');
        const dias = d.getAll('dias').map(Number);
        if (tipoF === 'dias' && !dias.length) { avisar('Escolha pelo menos um dia da semana.'); return false; }
        const freq = { diaria: {}, dias: { dias }, intervalo: { n: d.get('nDias') }, semanal: { dia: d.get('dia') }, quinzenal: { dia: d.get('dia') }, mensal: { dia: d.get('diaMes') }, meses: { n: d.get('nMeses') }, unica: { data: d.get('data') } }[tipoF];
        const r = loja.mudar(`${nova ? 'Criar' : 'Editar'} ${nome}`, (s, op) => guardar(s, {
          ...(t ? { id: t.id } : {}), nome, comodo: d.get('comodo'), minutos: d.get('minutos'), esforco: d.get('esforco'), freq: { tipo: tipoF, ...freq }, janela: d.get('janela'), quem: d.get('quem'), obs: d.get('obs'), manutencao: d.has('manutencao'), pedeFoto: d.has('pedeFoto')
        }, op, padrao.em));
        const o = r.proxima;
        comDesfazer(`${nome} salva.${o ? ` Próxima ${D.no(o.data, D.hoje())}${o.resp.length ? `, com ${R.nomes(loja.estado, o.resp)}` : ''}.` : ''}`);
      }
    });
  }

  function colar() {
    janela({
      titulo: 'Colar uma lista', classe: 'gaveta', rotulo: 'Adicionar',
      corpo: `<label class="campo">Uma tarefa por linha<textarea name="lista" rows="7" placeholder="Lavar a louça&#10;Limpar o fogão&#10;Regar as plantas"></textarea></label><div id="previa" aria-live="polite"><p class="dica">O app reconhece as mais comuns e já sugere frequência e duração. As outras entram toda semana, com 15 minutos, e dá para ajustar depois.</p></div>`,
      ligar: (el) => {
        const campo = $('textarea', el);
        campo.focus();
        campo.addEventListener('input', () => {
          const l = M.lerLista(campo.value, loja.estado.tarefas);
          $('#previa', el).innerHTML = l.length ? `<ul class="simples">${l.map((t) => `<li>${esc(t.nome)} <small>${esc(CD.recorrencia.descrever(t.freq))}, ${t.minutos} min</small></li>`).join('')}</ul>` : '<p class="dica">Nada novo para adicionar.</p>';
        });
      },
      enviar: (f) => {
        const l = M.lerLista(f.get('lista'), loja.estado.tarefas);
        if (!l.length) { avisar('Escreva pelo menos uma tarefa que ainda não esteja no quadro.'); return false; }
        adicionar(l);
      }
    });
  }
  /** Espalha a primeira vez das que têm ciclo longo, para não vencer tudo no mesmo dia. */
  function incluir(e, l, op) {
    let longas = 0;
    for (const { reconhecida, ...t } of l) CD.acoes.salvar(e, t, t.freq.tipo === 'meses' ? { ...op, vence: D.somar(op.hoje, 5 + 6 * longas++) } : op);
    return true;
  }
  function adicionar(l) {
    loja.mudar('Adicionar tarefas', (e, op) => incluir(e, l, op));
    comDesfazer(`${R.plural(l.length, 'tarefa adicionada', 'tarefas adicionadas')}.`);
  }
  const itemModelo = (t, k, ligado) => `<li><label class="modelo"><input type="checkbox" name="modelo" value="${k}"${ligado ? ' checked' : ''}><span><b>${esc(t.nome)}</b><small>${esc(CD.recorrencia.descrever(t.freq))}, ${t.minutos} min, ${M.ESFORCOS[t.esforco].toLowerCase()}</small></span></label></li>`;
  function doModelo() {
    const tem = new Set(loja.estado.tarefas.map((t) => M.normal(t.nome)));
    const vistos = new Set();
    const todas = Object.entries(CD.casas.CASAS).flatMap(([tipo, c]) => CD.casas.tarefas(tipo).map((t) => ({ t, casa: tipo === 'casal' ? '' : c.nome })))
      .filter(({ t }) => !vistos.has(t.nome) && vistos.add(t.nome));
    const l = todas.map((x, k) => ({ ...x, k })).filter(({ t }) => !tem.has(M.normal(t.nome)));
    if (!l.length) return avisar('Todas as tarefas do modelo já estão no quadro.');
    janela({
      titulo: 'Modelo pronto', classe: 'gaveta', rotulo: 'Adicionar marcadas', corpo: [...new Set(l.map((x) => x.casa))].map((casa) => `<h3>${casa || 'Para toda casa'}</h3><ul class="modelos">${l.filter((x) => x.casa === casa).map(({ t, k }) => itemModelo(t, k, false)).join('')}</ul>`).join(''),
      enviar: (f) => { const ks = f.getAll('modelo').map(Number); if (!ks.length) { avisar('Marque pelo menos uma.'); return false; } adicionar(ks.map((k) => todas[k].t)); }
    });
  }

  CD.telaTarefas = { itemModelo, incluir };
  CD.app.registrar('tarefas', { titulo: 'Tarefas', desenhar, ligar }, {
    nova: (d) => formulario(null, d.manutencao ? { manutencao: true, freq: { tipo: 'meses', n: 6 } } : d.data ? { em: d.data, freq: { tipo: 'unica', data: d.data } } : {}),
    editar: (d) => formulario(CD.acoes.achar(loja.estado, d.id)),
    colar, 'do-modelo': doModelo,
    'limpar-filtros': () => { for (const k of Object.keys(filtro)) filtro[k] = ''; CD.app.desenhar(); $('#f-busca').focus(); },
    pausar: (d) => {
      const t = CD.acoes.achar(loja.estado, d.id);
      const pausar = !t.pausada;
      loja.mudar(`${pausar ? 'Pausar' : 'Retomar'} ${t.nome}`, (e, op) => CD.acoes.pausar(e, d.id, pausar, op));
      comDesfazer(pausar ? `${t.nome} pausada. Ela não atrasa enquanto isso.` : `${t.nome} de volta ao quadro.`);
    },
    excluir: (d) => {
      const { nome } = CD.acoes.achar(loja.estado, d.id);
      CD.ui.fecharJanela();
      loja.mudar(`Excluir ${nome}`, (e) => { CD.acoes.excluir(e, d.id); return true; });
      comDesfazer(`${nome} excluída. O histórico dela continua.`);
    }
  });
})();
