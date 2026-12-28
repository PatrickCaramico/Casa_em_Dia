/* Casa em Dia: o detalhe de um dia, aberto pela Semana. É um painel por cima dela: as janelas de cada ação abrem sobre o painel,
   e cada mudança redesenha os dois. O endereço guarda o dia (#semana/2026-12-28), então o voltar do navegador fecha o painel. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const X = CD.dias;
  const { esc, ico, avatar, avatares, acao, botao, janela, marcar, avisar, comDesfazer, fecharJanela, $, $$ } = CD.ui;
  const { JANELAS } = CD.disponibilidade;
  const { ativas } = CD.equilibrio;
  const { loja, app } = CD;
  const S = CD.telaSemana;
  let el = null;
  let data = '';
  let so = ''; // de quem é o que o painel mostra ('' para a casa toda). Começa como na Semana e não muda o filtro dela
  let porToque = false; // aberto por um toque: fechar volta no histórico do navegador em vez de deixar uma entrada a mais
  const LIMITE_LISTA = 14;

  const comEu = () => loja.eu() && ativas(loja.estado).length > 1;
  const doPainel = () => X.itens(loja.estado, data, loja.op(), S.semana.previsao).filter((x) => CD.perfis.minha(x.resp, so));

  /* ---------- Desenho ---------- */
  function linhaAberta(e, x, hoje) {
    const nome = esc(x.nome);
    const abrir = acao(x.aberta ? 'opcoes' : 'editar', { id: x.tarefa, dia: x.data || data });
    const atraso = x.tipo === 'atrasada' ? D.diferenca(x.planejada, hoje) : 0;
    const info = [x.aviso === 'urgente' ? '<b class="atraso">Urgente</b>' : '', atraso ? `<b class="atraso">${R.plural(atraso, 'dia', 'dias')} de atraso</b>` : '', R.duracao(x.minutos), CD.modelo.COMODOS[x.comodo]].filter(Boolean).join(' · ');
    // Concluir só existe para hoje e para o que atrasou: em um dia que ainda vem, o toque nunca conclui.
    return `<li class="tarefa"${x.aberta ? ` data-id="${x.tarefa}"` : ''}>${x.resp.length !== 1 ? `<span class="quem">${avatares(x.resp)}</span>` : ''}
      <div class="t-corpo"><button type="button" class="t-nome" ${abrir} aria-haspopup="dialog">${nome}</button><p class="t-info">${info}</p>
        <p class="t-motivo">${x.aberta ? esc(R.textoMotivo(e, x, hoje)) : 'Previsão: esta vez entra no quadro quando a anterior for feita.'}</p></div>
      <button type="button" class="b-i" ${acao(x.aberta ? 'opcoes' : 'editar', { id: x.tarefa, por: 'dia' })} aria-label="${x.aberta ? 'Opções de' : 'Editar'} ${nome}" aria-haspopup="dialog">${ico(x.aberta ? 'opcoes' : 'editar')}</button>
      ${x.aberta && (data <= hoje) ? `<button type="button" class="feito" ${acao('feito', { id: x.tarefa })} aria-label="Feito: ${nome}">${ico('ok')}</button>` : ''}</li>`;
  }
  const linhaVista = (x) => `<li>${x.tipo === 'pulada' ? `<span class="avatar vago">${ico('pular')}</span>` : avatares(x.resp)}<div class="f-corpo"><span class="f-nome">${esc(x.nome)}</span><p>${x.tipo === 'pulada' ? 'pulada' : `feita${x.registro.hora ? ` às ${x.registro.hora}` : ''}, ${R.duracao(x.minutos)}`}</p></div></li>`;
  const linhaAdiada = (x, hoje) => `<li class="tarefa" data-id="${x.tarefa}"><div class="t-corpo"><button type="button" class="t-nome" ${acao('opcoes', { id: x.tarefa, dia: 'adiada' })} aria-haspopup="dialog">${esc(x.nome)}</button><p class="t-info">Foi ${D.para(x.para, hoje)}</p></div></li>`;

  function grupo(e, titulo, cor, l, hoje) {
    const passou = data < hoje;
    const periodos = JANELAS.map((j) => {
      const deste = l.filter((x) => x.janela === j.id && x.tipo !== 'adiada');
      if (!deste.length) return '';
      const pend = X.pendentes(deste);
      const prontas = deste.filter((x) => x.registro);
      return `<h4 class="periodo">${j.nome}</h4>${pend.length ? `<ul class="tarefas">${pend.map((x) => linhaAberta(e, x, hoje)).join('')}</ul>` : ''}${prontas.length ? `<div class="feitas"><ul>${prontas.map((x) => (passou || x.registro.data !== hoje ? linhaVista(x) : CD.telaConclusao.linha(x.registro, x.nome))).join('')}</ul></div>` : ''}`;
    }).join('');
    const adiadas = l.filter((x) => x.tipo === 'adiada');
    return `<section class="do-dia"${cor ? ` data-cor="${cor}"` : ''}><h3>${titulo}</h3>${periodos}${adiadas.length ? `<h4 class="periodo">Foi para outro dia</h4><ul class="tarefas">${adiadas.map((x) => linhaAdiada(x, hoje)).join('')}</ul>` : ''}</section>`;
  }

  /** "Sábado tem 5 tarefas, cerca de 1h20: Patrick com 45 min (6 de 8 pontos) e Lara com 35 min (3 de 8)." */
  function frase(e, todas, hoje) {
    const pend = X.pendentes(todas);
    const feitas = todas.filter((x) => x.tipo === 'feita');
    const dia = data === hoje ? 'Hoje' : R.maiuscula(D.nomeDia(data));
    if (!pend.length && !feitas.length) return `${dia} ${data < hoje ? 'não tem nada registrado' : 'está livre'}.`;
    const quem = X.cargas(e, data, todas).filter((c) => c.pontos).map((c) => `${c.p.nome} com ${R.duracao(c.minutos)} (${R.decimal(c.pontos)} de ${R.decimal(c.teto)} pontos)`);
    const partes = [pend.length ? `${R.plural(pend.length, 'tarefa', 'tarefas')}${data < hoje ? ' em aberto' : ''}, cerca de ${R.duracao(X.minutos(pend))}` : '', feitas.length ? R.plural(feitas.length, 'feita', 'feitas') : ''].filter(Boolean);
    return `${dia} tem ${partes.join(' e ')}${quem.length ? `: ${R.juntar(quem)}` : ''}.`;
  }
  function linhaRotina(e, x, todas) {
    const n = X.pendentes(todas).filter((y) => y.resp.includes(x.pessoa) && y.janela === 'noite').length;
    const espera = x.tipo === 'presencial' && n ? `: ${n === 1 ? 'a tarefa' : `as ${n} tarefas`} ${R.nome(e, x.pessoa, 'de')} ${n === 1 ? 'espera' : 'esperam'} a noite` : '';
    return `<li>${ico(CD.disponibilidade.EXCECOES[x.tipo].icone)}<span>${esc(R.fraseRotina(e, x) + espera)}.</span>${data >= loja.op().hoje ? botao('Editar', 'rotina-dia', { pessoa: x.pessoa, data }, { classe: 'sutil', extra: `aria-label="Editar a rotina ${esc(R.nome(e, x.pessoa, 'de'))} neste dia"` }) : ''}</li>`;
  }

  function miolo() {
    const e = loja.estado;
    const { hoje } = loja.op();
    const passou = data < hoje;
    const todas = X.itens(e, data, loja.op(), S.semana.previsao);
    const l = todas.filter((x) => CD.perfis.minha(x.resp, so));
    const rotinas = CD.rotina.rotinas(e, data);
    const dono = loja.eu() || ativas(e)[0];
    const contexto = S.contexto(e, data);
    const grupos = ativas(e).map((p) => ({ p, l: l.filter((x) => String(x.resp) === p.id) })).filter((g) => g.l.length);
    const juntos = l.filter((x) => x.resp.length !== 1 || !ativas(e).some((p) => p.id === x.resp[0]));
    return `<p class="frase-dia">${esc(frase(e, todas, hoje))}</p>${S.barras(X.cargas(e, data, todas))}
      ${rotinas.length ? `<ul class="rotinas-dia">${rotinas.map((x) => linhaRotina(e, x, todas)).join('')}</ul>` : ''}
      ${contexto.length ? `<div class="contexto-dia"><p>${esc(contexto.join('. '))}.</p>${!passou && !rotinas.some((x) => x.pessoa === dono.id) ? botao('Marcar folga', 'rotina-dia', { pessoa: dono.id, data, tipo: 'folga' }, { classe: 'sutil' }) : ''}</div>` : ''}
      <div class="linha barra-dia">${comEu() ? `<div class="visao" role="group" aria-label="O que mostrar neste dia">${[['minhas', 'Minhas', !!so], ['casa', 'Casa toda', !so]].map(([v, n, ligado]) => `<button type="button" ${acao('dia-visao', { v })} aria-pressed="${ligado}">${n}</button>`).join('')}</div>` : ''}
        ${passou ? '' : botao('Nova tarefa', 'nova', { data }, { icone: 'mais' })}${passou || rotinas.some((x) => x.pessoa === dono.id) ? '' : botao('Mudar a rotina', 'rotina-dia', { pessoa: dono.id, data }, { icone: 'relogio', classe: 'sutil' })}${botao('Compartilhar', 'dia-compartilhar', {}, { icone: 'enviar', classe: 'sutil' })}</div>
      ${passou ? '<p class="dica">O que já passou é só para ver. Para corrigir ou reabrir, vá ao <a href="#historico">Histórico</a>.</p>' : ''}
      ${grupos.map((g) => grupo(e, `${avatar(g.p)} ${esc(g.p.nome)}`, g.p.cor, g.l, hoje)).join('')}${juntos.length ? grupo(e, 'Juntos ou a combinar', '', juntos, hoje) : ''}
      ${l.length ? '' : `<p class="folga">${so && todas.length ? 'Nada seu neste dia. Em Casa toda aparecem as outras.' : passou ? 'Nada registrado neste dia.' : 'Dia livre. Descanso também é da rotina.'}</p>`}`;
  }

  /** Redesenha sem perder a rolagem nem o foco: se o botão tocado sumiu com a tarefa, o foco vai para o vizinho. */
  function redesenhar() {
    if (!el) return;
    if (app.tela !== 'semana' || document.body.classList.contains('chegando')) { encerrar(); return; }
    const m = $('.miolo', el);
    const ativo = m.contains(document.activeElement) ? document.activeElement.dataset.foco : '';
    const antes = ativo ? $$('[data-foco]', m).indexOf(document.activeElement) : -1;
    const y = m.scrollTop;
    m.innerHTML = miolo();
    m.scrollTop = y;
    CD.provas.preencher(m);
    if (!ativo) return;
    const l = $$('[data-foco]', m);
    (l.find((x) => x.dataset.foco === ativo) || l[Math.min(antes, l.length - 1)] || $('h2', el)).focus({ preventScroll: true });
  }

  /* ---------- Abrir e fechar ---------- */
  function abrir(d) {
    if (el && data === d) return;
    if (el) encerrar();
    data = d;
    so = loja.foco();
    el = document.createElement('dialog');
    el.className = 'painel-dia';
    el.setAttribute('aria-labelledby', 'dia-t');
    const { hoje } = loja.op();
    el.innerHTML = `<div><header><h2 id="dia-t" tabindex="-1">${data === hoje ? 'Hoje' : R.maiuscula(D.nomeDia(data))}, ${D.longa(data)}</h2><button type="button" class="b-i" data-sair aria-label="Fechar o dia">${ico('fechar')}</button></header><div class="miolo">${miolo()}</div></div>`;
    document.body.append(el);
    const meu = el;
    meu.addEventListener('cancel', (ev) => { if (ev.target !== meu) return; ev.preventDefault(); fechar(); });
    meu.addEventListener('close', () => { if (el === meu) fechar(); }); // o navegador pode fechar sem perguntar, no segundo Esc
    meu.addEventListener('click', (ev) => { if (ev.target === meu || ev.target.closest('[data-sair]')) fechar(); });
    meu.showModal();
    CD.provas.preencher(meu);
    $('#dia-t', meu).focus();
  }
  function encerrar() {
    if (!el) return;
    const [meu, dia] = [el, data];
    el = null;
    CD.ui.soltarAviso(meu);
    meu.close();
    meu.remove();
    const cartao = $(`#tela [data-foco="abrir-dia:${dia}"]`);
    if (cartao) cartao.focus();
  }
  function fechar() {
    const voltar = porToque;
    porToque = false;
    encerrar();
    if (voltar) history.back(); else history.replaceState(null, '', '#semana');
  }
  /** O endereço mudou, com a Semana na tela: abre, troca ou fecha o dia. */
  function rota(d) {
    if (!d) { porToque = false; encerrar(); return; }
    if (D.valida(d) && S.mostrar(d)) { abrir(d); return; }
    encerrar();
    porToque = false;
    history.replaceState(null, '', '#semana');
    avisar('Este dia está fora do que a Semana mostra.');
  }

  /* ---------- Mover para outro dia ---------- */
  const PORQUE = {
    fora: (q) => `${q} está fora nesse dia`, teto: (q) => `${q} já chega ao teto do dia`, cheio: (q) => `${q} já está com o dia cheio`, cansaco: (q) => `${q} chega tarde e esta é pesada`,
    puxado: (q) => `${q} está num dia mais leve`, cansado: (q) => `${q} está com menos energia`, tempo: (q) => `Não cabe no tempo que ${q} tem nesse dia`, tarde: () => 'O dia já está no fim', ninguem: () => 'Ninguém tem espaço nesse dia'
  };
  const porque = (e, t, r) => R.maiuscula(PORQUE[r.por](R.nomes(e, t.proxima.resp)));
  function aplicar(id, lugar) {
    const t = CD.acoes.achar(loja.estado, id);
    fecharJanela();
    loja.mudar(`Mover ${t.nome}`, (e, op) => CD.acoes.levar(e, id, lugar, op));
    const o = CD.acoes.achar(loja.estado, id).proxima;
    comDesfazer(`${t.nome} fica ${D.para(o.data, D.hoje())}${o.resp.length ? `, com ${R.nomes(loja.estado, o.resp)}` : ''}.${o.aviso === 'apertado' ? ' Fica apertado, mas a escolha é de vocês.' : ''}`);
  }
  function moverPara(id, para) {
    const e = loja.estado;
    const op = loja.op();
    const t = CD.acoes.achar(e, id);
    if (!t || !t.proxima || !D.valida(para) || para < op.hoje || para === t.proxima.data) return;
    const r = X.encaixe(e, id, para, op);
    if (r.lugar) { aplicar(id, r.lugar); return; }
    const o = t.proxima;
    const planos = [
      r.outro && { lugar: r.outro, icone: 'trocar', titulo: `Passar ${R.nome(e, r.outro.resp[0], 'para')}`, texto: `Cabe ${D.no(para, op.hoje)}, ${CD.disponibilidade.janela(r.outro.janela).quando}` },
      r.depois && { lugar: r.depois, icone: 'semana', titulo: `Deixar ${D.para(r.depois.data, op.hoje)}`, texto: `O próximo dia que cabe, com ${R.nomes(e, r.depois.resp)}` },
      r.forcar && { lugar: { data: para, janela: o.janela, resp: o.resp, aviso: 'apertado' }, icone: 'ok', titulo: 'Mover mesmo assim', texto: 'A escolha de vocês vale mais que a do app' }
    ].filter(Boolean);
    janela({
      titulo: `${t.nome} ${D.no(para, op.hoje)}?`, classe: 'gaveta',
      corpo: `<p>${esc(porque(e, t, r))}.${planos.length ? ' O que prefere?' : ' Tente outra data.'}</p><div class="opcoes">${planos.map((x, k) => `<button type="button" class="opcao" data-plano="${k}">${ico(x.icone)}<span><b>${esc(x.titulo)}</b><small>${esc(x.texto)}</small></span></button>`).join('')}</div>`,
      ligar: (j) => j.addEventListener('click', (ev) => { const b = ev.target.closest('[data-plano]'); if (b) aplicar(id, planos[b.dataset.plano].lugar); })
    });
  }
  /** A lista de dias, dizendo em quais cabe: é o arrastar de quem usa o dedo ou o teclado. */
  function mover(id) {
    const e = loja.estado;
    const op = loja.op();
    const t = CD.acoes.achar(e, id);
    const dias = Array.from({ length: LIMITE_LISTA }, (_, k) => D.somar(op.hoje, k)).filter((d) => d !== t.proxima.data);
    janela({
      titulo: `Mover ${t.nome}`, classe: 'gaveta',
      corpo: `<div class="opcoes">${dias.map((d) => {
        const n = X.cabeEm(e, id, d, op);
        return `<button type="button" class="opcao" ${acao('mover-para', { id, data: d })}>${ico(n ? 'ok' : 'aviso')}<span><b>${R.maiuscula(D.diferenca(op.hoje, d) < 2 ? D.relativa(d, op.hoje) : D.curta(d))}</b><small>${n ? `Cabe, ${CD.disponibilidade.janela(n.janela).quando}` : esc(porque(e, t, X.encaixe(e, id, d, op)))}</small></span></button>`;
      }).join('')}</div>`
    });
  }

  /* ---------- Mandar o dia para quem não está com o app aberto ---------- */
  const LARGURA = 1080;
  /** O dia em imagem, no mesmo jeito da folha da geladeira: sempre clara, com quadradinhos para marcar. */
  async function pintar(e, l, comNomes) {
    await Promise.all(['800 60px Bricolage', '600 30px Figtree', '500 30px Figtree'].map((f) => document.fonts.load(f)));
    const blocos = JANELAS.map((j) => ({ nome: j.nome, l: X.pendentes(l).filter((x) => x.janela === j.id) })).filter((b) => b.l.length);
    const feitas = l.filter((x) => x.tipo === 'feita');
    if (feitas.length) blocos.push({ nome: 'Já feitas', l: feitas });
    const avisos = [...CD.rotina.rotinas(e, data).map((x) => R.fraseRotina(e, x)), ...S.contexto(e, data)];
    const altura = 270 + avisos.length * 44 + (blocos.length ? blocos.reduce((s, b) => s + 84 + b.l.length * 62, 0) : 90);
    const c = Object.assign(document.createElement('canvas'), { width: LARGURA, height: altura });
    const g = c.getContext('2d');
    const escrever = (t, x, y, fonte, tinta, largura) => { g.font = `${fonte}, sans-serif`; g.fillStyle = tinta; let s = t; while (g.measureText(s).width > largura && s.length > 2) s = `${s.slice(0, -2)}…`; g.fillText(s, x, y); };
    const [tinta, suave] = ['#1b1530', '#554c6e'];
    g.fillStyle = '#fff'; g.fillRect(0, 0, LARGURA, altura);
    escrever(R.maiuscula(D.nomeDia(data)), 70, 120, '800 68px Bricolage', tinta, 940);
    escrever(`${D.longa(data)} na casa`, 70, 172, '500 34px Figtree', suave, 940);
    let y = 230;
    for (const a of avisos) { escrever(a, 70, y, '500 32px Figtree', suave, 940); y += 44; }
    if (!blocos.length) escrever('Dia livre', 70, y + 30, '600 38px Figtree', tinta, 940);
    for (const b of blocos) {
      g.fillStyle = '#dcd3ee'; g.fillRect(70, y - 6, LARGURA - 140, 2);
      escrever(b.nome, 70, y + 48, '700 36px Bricolage', tinta, 940);
      y += 84;
      for (const x of b.l) {
        g.strokeStyle = suave; g.lineWidth = 3; g.strokeRect(71, y, 28, 28);
        if (x.tipo === 'feita') { g.beginPath(); g.moveTo(77, y + 14); g.lineTo(83, y + 21); g.lineTo(94, y + 7); g.stroke(); }
        escrever(x.nome, 120, y + 27, '600 36px Figtree', tinta, comNomes ? 560 : 890);
        if (comNomes && x.resp.length) escrever(R.nomes(e, x.resp), 710, y + 27, '500 32px Figtree', suave, 300);
        y += 62;
      }
    }
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }
  function compartilhar() {
    const e = loja.estado;
    const l = doPainel();
    const dia = data;
    janela({
      titulo: `Compartilhar ${D.relativa(dia, loja.op().hoje)}`, classe: 'gaveta', rotulo: 'Abrir no WhatsApp',
      corpo: `<fieldset class="marcas"><legend>Incluir</legend>${marcar('nomes', 'Nomes', true)}${marcar('tempo', 'Duração', true)}</fieldset><label class="campo">Mensagem, pode editar<textarea name="texto" rows="9"></textarea></label><p class="dica">Só este texto é enviado, para quem você escolher no WhatsApp.</p>`,
      rodape: `${botao('Imagem', 'dia-imagem', {}, { classe: 'sutil', icone: 'foto' })}${botao('Copiar', 'copiar-texto', {}, { classe: 'sutil' })}`,
      ligar: (j) => {
        const f = () => new FormData($('form', j));
        const montar = () => { $('textarea', j).value = X.texto(e, dia, l, { nomes: f().has('nomes'), tempo: f().has('tempo') }); };
        app.acoes['dia-imagem'] = async () => {
          const nome = `dia-da-casa-${dia}.png`;
          const blob = await pintar(e, l, f().has('nomes'));
          const arquivo = new File([blob], nome, { type: 'image/png' });
          // No celular, a folha de compartilhar. No computador, o arquivo: dá para mandar e para imprimir.
          if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [arquivo] })) navigator.share({ files: [arquivo] }).catch(() => {});
          else { CD.ui.baixar(nome, blob); avisar('Imagem baixada. É só mandar ou imprimir.'); }
        };
        j.addEventListener('change', (ev) => { if (ev.target.name !== 'texto') montar(); });
        montar();
      },
      enviar: (f) => { open(`https://wa.me/?text=${encodeURIComponent(f.get('texto'))}`, '_blank', 'noopener'); }
    });
  }

  CD.telaDia = { rota, redesenhar };
  app.registrar('', null, {
    // Abre já, sem esperar o navegador avisar que o endereço mudou.
    'abrir-dia': (d) => { location.hash = `semana/${d.data}`; rota(d.data); porToque = true; },
    'dia-visao': (d) => { so = d.v === 'minhas' && loja.eu() ? loja.eu().id : ''; redesenhar(); },
    'dia-compartilhar': compartilhar,
    mover: (d) => mover(d.id),
    'mover-para': (d) => moverPara(d.id, d.data)
  });
})();
