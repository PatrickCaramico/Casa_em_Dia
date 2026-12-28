/* Casa em Dia: o que fazer com uma tarefa já feita. Reabrir em um toque, ou corrigir quem fez, quando e a foto. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const { esc, ico, avatares, acao, botao, escolha, marcar, janela, avisar, comDesfazer, $ } = CD.ui;
  const { loja, app } = CD;
  const registro = (id) => loja.estado.historico.find((h) => h.id === id);
  const tarefaDe = (h) => h.tarefa && CD.acoes.achar(loja.estado, h.tarefa);
  const eu = () => (loja.eu() ? loja.eu().id : '');

  /** Uma linha de "Feitas hoje" e do Histórico. O nome abre a tarefa; os botões mexem só nesta vez. */
  function linha(h, nome = h.nome) {
    const t = tarefaDe(h);
    const reaberta = h.tipo === 'reaberta';
    const pulou = h.tipo === 'pulou';
    const extra = [pulou ? 'pulada' : '', ...R.notas(loja.estado, h, D.hoje())].filter(Boolean).join('; ');
    return `<li${pulou || reaberta ? ' class="apagada"' : ''}>${pulou ? `<span class="avatar vago">${ico('pular')}</span>` : avatares(h.por)}
      <div class="f-corpo${extra.length > 12 ? ' com-nota' : ''}">${t && !reaberta ? `<button type="button" class="f-nome" ${acao('editar', { id: t.id, vez: h.id })} aria-haspopup="dialog"><span class="so-leitor">Editar </span><span>${esc(nome)}</span>${ico('editar')}</button>` : `<span class="f-nome">${esc(nome)}</span>`}
        ${h.hora && !reaberta || extra ? `<p>${h.hora && !reaberta ? `<time>${h.hora}</time>${extra ? ' · ' : ''}` : ''}${esc(extra)}</p>` : ''}</div>
      ${reaberta ? '' : `<div class="f-acoes">${CD.provas.lugar(h)}${pulou ? '' : `<button type="button" class="b-i" ${acao('conclusao', { id: h.id })} aria-label="Corrigir a conclusão de ${esc(nome)}" aria-haspopup="dialog">${ico('opcoes')}</button>`}
        <button type="button" class="b sutil" ${acao('reabrir', { id: h.id })}>${ico('voltar')}<span>Reabrir<span class="so-leitor"> ${esc(nome)}</span></span></button></div>`}</li>`;
  }

  /* ---------- Reabrir ---------- */
  function reabrir(id, original) {
    const h = registro(id);
    if (!h || h.tipo === 'reaberta') return avisar('Esta tarefa já foi reaberta.');
    const tinha = !!tarefaDe(h);
    const t = loja.mudar(`Reabrir ${h.nome}`, (e, op) => CD.acoes.reabrir(e, id, { ...op, eu: eu(), original }));
    const o = t.proxima;
    const { hoje } = loja.op();
    const atraso = D.diferenca(o.data, hoje);
    const onde = atraso > 0 ? `voltou com ${R.plural(atraso, 'dia', 'dias')} de atraso` : `voltou ${D.para(o.data, hoje)}`;
    // Um toque traz para hoje; mais um deixa na data em que estava marcada.
    const outra = tinha && !t.manutencao && !original && h.planejada !== o.data ? [{ rotulo: `Deixar ${D.no(h.planejada, hoje)}`, fazer: () => { loja.desfazer(); reabrir(id, true); } }] : [];
    comDesfazer(`${t.nome} ${onde}${o.resp.length ? `, com ${R.nomes(loja.estado, o.resp)}` : ''}.${tinha ? '' : ' Como já não estava no quadro, ficou como tarefa de uma vez só.'}`, outra);
  }
  /** A própria conclusão reabre direto. A de outra pessoa pede um sim; no aparelho da casa, não há de quem diferenciar. */
  function pedirReabrir(id, original) {
    const h = registro(id);
    CD.ui.fecharJanela();
    if (!h || !eu() || !h.por.length || h.por.includes(eu())) return reabrir(id, original);
    janela({
      titulo: `Reabrir ${h.nome}?`, classe: 'curta', rotulo: 'Reabrir',
      corpo: `<p>${h.por.length === 1 ? `Foi ${esc(R.nome(loja.estado, h.por[0]))} que marcou` : `${esc(R.nomes(loja.estado, h.por))} marcaram`} como feita. Reabrir mesmo assim?</p>`,
      rodape: '<button type="button" class="b sutil" data-fechar>Cancelar</button>', enviar: () => { CD.ui.fecharJanela(); reabrir(id, original); return false; }
    });
  }

  /* ---------- Corrigir ---------- */
  function corrigir(id) {
    const h = registro(id);
    if (!h || h.tipo !== 'feito') return;
    const e = loja.estado;
    const { hoje, agora } = loja.op();
    const t = tarefaDe(h);
    const chave = CD.provas.chave(h);
    const pessoas = e.pessoas.filter((p) => p.ativa || h.por.includes(p.id));
    const notas = R.notas(e, h, hoje);
    let guardada; // a foto de agora, para o desfazer
    let nova; // undefined: não mexeu; null: remover; Blob: trocar
    let url = '';
    let pronta = null; // promessa da foto ainda sendo lida ou preparada: Salvar espera por ela
    let salvando = false;
    const esperar = (p) => { const minha = p.finally(() => { if (pronta === minha) pronta = null; }); pronta = minha; return minha; };
    janela({
      titulo: h.nome, classe: 'gaveta', rotulo: 'Salvar',
      corpo: `<fieldset class="marcas"><legend>Quem fez</legend>${pessoas.map((p) => marcar('por', p.nome, h.por.includes(p.id), p.id)).join('')}</fieldset>
        <div class="grade"><label class="campo">Dia<input type="date" name="data" max="${hoje}" value="${h.data}" required></label><label class="campo">Hora<input type="time" name="hora" value="${h.hora}"></label></div>
        ${t ? escolha('tempo', `Tempo, com ${R.duracao(h.minutos)} esperados`, { ...CD.tempo.RESPOSTAS, '': 'Sem resposta' }, h.tempo || '', 'larga') : ''}
        <fieldset class="c-foto"><legend>Foto</legend><div id="c-foto"><span id="c-ver"></span><label class="b"><input type="file" accept="image/*" class="so-leitor" id="c-arquivo">${ico('foto')}<span id="c-rotulo">Juntar foto</span></label><button type="button" class="b sutil" data-tirar hidden>Remover</button></div></fieldset>
        <p class="dica">Salvar refaz os pontos, os favores e a data da próxima vez. A mudança fica anotada no Histórico.</p>
        <h3>Não foi feita de verdade?</h3><div class="linha">${botao(t && t.manutencao ? 'Reabrir para hoje' : 'Voltar para hoje', 'reabrir', { id, para: 'hoje' }, { icone: 'voltar' })}${t && h.planejada !== hoje ? botao(`Voltar para ${/^\d/.test(D.relativa(h.planejada, hoje)) ? 'o dia ' : ''}${D.relativa(h.planejada, hoje)}`, 'reabrir', { id, para: 'original' }) : ''}</div>
        ${notas.length ? `<h3>Anotações</h3><ul class="c-notas">${notas.map((n) => `<li>${esc(R.maiuscula(n))}</li>`).join('')}</ul>` : ''}`,
      ligar: async (el) => {
        const lugar = $('#c-foto', el);
        // O campo nunca é recriado: o seletor de fotos do aparelho pode estar aberto a partir dele.
        const mostrar = () => {
          const foto = nova === undefined ? guardada : nova;
          if (url) URL.revokeObjectURL(url);
          url = foto ? URL.createObjectURL(foto) : '';
          $('#c-ver', el).innerHTML = foto ? `<img src="${url}" alt="Foto de ${esc(h.nome)}">` : '';
          $('#c-rotulo', el).textContent = foto ? 'Trocar' : 'Juntar foto';
          $('[data-tirar]', el).hidden = !foto;
        };
        lugar.addEventListener('change', async (ev) => {
          const [f] = ev.target.files;
          if (!f) return;
          ev.target.value = ''; // deixa escolher a mesma foto de novo
          const antes = pronta;
          try { await esperar((async () => { const b = await CD.fotos.comprimir(f); await Promise.resolve(antes).catch(() => {}); nova = b; })()); mostrar(); $('#c-arquivo', el).focus(); } catch (_) { salvando = false; avisar('Não consegui ler esta foto. Tente outra, em JPEG ou PNG.'); }
        });
        lugar.addEventListener('click', (ev) => { if (ev.target.closest('[data-tirar]')) { nova = guardada ? null : undefined; mostrar(); $('#c-arquivo', el).focus(); } });
        el.addEventListener('close', () => { if (url) URL.revokeObjectURL(url); });
        mostrar();
        await esperar(CD.fotos.ler(chave.id, chave.lado).catch(() => undefined).then((b) => { guardada = b; }));
        if (guardada && nova === undefined) mostrar();
      },
      enviar: (f, form) => {
        if (pronta) {
          if (!salvando) { salvando = true; pronta.then(() => { salvando = false; if (form.isConnected) form.requestSubmit(); }, () => {}); }
          return false;
        }
        const [por, data, hora] = [f.getAll('por'), f.get('data'), f.get('hora')];
        if (!por.length) { avisar('Marque pelo menos uma pessoa.'); return false; }
        if (!D.valida(data) || data > hoje || (data === hoje && hora && D.minutos(hora) > agora)) { avisar('Escolha um dia e uma hora que já passaram.'); form.elements[data === hoje ? 'hora' : 'data'].focus(); return false; }
        const repor = (foto) => CD.fotos.repor(chave.id, chave.lado, foto).then(() => app.desenhar()).catch(() => avisar('Não consegui guardar a foto neste aparelho.'));
        const mexeu = nova !== undefined;
        const r = loja.mudar(`Corrigir ${h.nome}`, (s, op) => CD.acoes.corrigir(s, id, { por, data, hora, ...(t ? { tempo: f.get('tempo') } : {}) }, { ...op, eu: eu() }) || (mexeu ? true : null), mexeu ? () => repor(guardada) : undefined);
        if (!r) { avisar('Nada mudou.'); return undefined; }
        if (mexeu) repor(nova);
        const depois = registro(id);
        comDesfazer(`${h.nome}: feito por ${R.nomes(loja.estado, depois.por)}, ${D.no(depois.data, hoje)}${depois.hora ? ` às ${depois.hora}` : ''}.`);
        return undefined;
      }
    });
  }

  CD.telaConclusao = { linha };
  app.registrar('', null, {
    reabrir: (d) => pedirReabrir(d.id, d.para ? d.para === 'original' : undefined),
    conclusao: (d) => corrigir(d.id)
  });
})();
