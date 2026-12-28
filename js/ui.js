/* Casa em Dia: peças de tela usadas em todo o app. Todo texto que vem de fora passa por esc(). */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const R = CD.resumos;

  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const ICONES = {
    casa: 'M4 11.2 12 4.5l8 6.7M6 9.6V19.5h12V9.6M10 19.5v-5h4v5',
    semana: 'M4.5 6h15v13.5h-15zM4.5 10h15M8.5 3.8V7.5M15.5 3.8V7.5M8.5 13.5h3M8.5 16.5h6',
    lista: 'M9 6.5h11M9 12h11M9 17.5h11M4 6.5l1 1 1.8-2M4 12l1 1 1.8-2M4 17.5l1 1 1.8-2',
    chave: 'M14.6 6.2a4.3 4.3 0 0 1 5.3 5.3l-2.7-.7-1.9-1.9zM15.2 11.7 7.4 19.5a2 2 0 0 1-2.9-2.9l7.8-7.8',
    projeto: 'M4 19.5h16M5.5 19.5V9h5v10.5M13.5 19.5V4.5h5v15M7 12h2M7 15h2M15 8h2M15 11.5h2',
    grafico: 'M4 20h16M7 16.5v-5M12 16.5v-11M17 16.5v-8',
    ajustes: 'M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20M15 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M9 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
    ok: 'm5 12.5 4.5 4.5L19 7.5', mais: 'M12 5v14M5 12h14', fechar: 'm6 6 12 12M18 6 6 18', opcoes: 'M6 12h.01M12 12h.01M18 12h.01',
    sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M18.4 5.6l-1.1 1.1M6.7 17.3l-1.1 1.1',
    lua: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z', relogio: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M12 7.5V12l3 2',
    visita: 'M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M3.5 19c0-3 2.4-5 5.5-5s5.5 2 5.5 5M16 5.5a3 3 0 0 1 0 5.5M17 14.3c2.1.5 3.5 2.2 3.5 4.7',
    enviar: 'M12 15V4m0 0 4 4m-4-4L8 8M5 13v6.5h14V13', trocar: 'M4 8.5h14m0 0-3.5-3.5M18 8.5 14.5 12M20 15.5H6m0 0L9.5 12M6 15.5 9.5 19',
    adiar: 'M5 5l7 7-7 7zM12 5l7 7-7 7z', pular: 'M5 5l10 7-10 7zM19 5v14', mao: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M8 12h8',
    editar: 'm4 20 .8-4L16 4.8a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8 19.2zM14 7l3 3', lixo: 'M4.5 6.5h15M9.5 6.5v-2h5v2M6.5 6.5l.8 13h9.4l.8-13M10.2 10.5V16M13.8 10.5V16',
    pausar: 'M8.5 6v12M15.5 6v12', tocar: 'M7.5 5v14l11-7z', busca: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M16 16l4.5 4.5', colar: 'M8 7h12M8 12h12M8 17h7M4 7h.01M4 12h.01M4 17h.01',
    predio: 'M6 20.5V4h12v16.5M3.5 20.5h17M9.5 8h1.5M13.5 8H15M9.5 12h1.5M13.5 12H15M10.5 20.5V16h3v4.5', mala: 'M4 8h16v11.5H4zM9 8V5h6v3M9 8v11.5M15 8v11.5',
    termometro: 'M10 13.5V5.5a2 2 0 0 1 4 0v8a4 4 0 1 1-4 0zM12 9v7', bateria: 'M4 8h14v8H4zM20.5 11v2M6.5 10.5v3', baixar: 'M12 4v11m0 0 4-4m-4 4-4-4M5 19.5h14', abrir: 'M4 18.5v-13h6l2 2.5h8v10.5z',
    aviso: 'M12 4 3.5 19h17zM12 10v4M12 16.5h.01', foto: 'M4 7.5h4l1.5-2.5h5L16 7.5h4V19H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6', cadeado: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', voltar: 'M9 7l-4.5 4.5L9 16M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-2',
    relogioVolta: 'M4.5 5v4.5H9M4.8 9.3A8 8 0 1 1 4 12.5M12 8v4.5l3 1.8', menu: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z', celular: 'M8 3.5h8v17H8zM11 17.5h2',
    carrinho: 'M3.5 5H6l2.2 10h9.3L20 8H7M9.5 19h.01M16.5 19h.01', seta: 'm9 5 7 7-7 7', tela: 'M4 5h16v11H4zM9 20h6M12 16v4', porta: 'M6 20.5V4h9v16.5M3.5 20.5h17M12 12h.01M15 7h3v13.5'
  };
  const ico = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[n] || ''}"/></svg>`;

  /* ---------- Pedaços ---------- */
  const inicial = (p) => p.inicial || [...p.nome][0].toUpperCase();
  const avatar = (p, extra = '') => `<span class="avatar ${extra}${p.foto ? ` com-foto f-${esc(p.id)}` : p.avatar ? ' ilustrado' : ''}" data-cor="${p.cor}" aria-hidden="true">${p.foto ? '' : p.avatar ? CD.avatares.desenhar(p.avatar) : esc(inicial(p))}</span>`;
  /** As fotos ficam numa folha de estilo só: a mesma pessoa aparece dezenas de vezes na tela sem repetir a imagem. */
  function folhaDeFotos(pessoas) {
    const regras = pessoas.filter((p) => p.foto).map((p) => `.f-${CSS.escape(p.id)}{background-image:url("${p.foto}")}`).join('');
    let el = $('#fotos-perfil');
    if (!el) { el = Object.assign(document.createElement('style'), { id: 'fotos-perfil' }); document.head.append(el); }
    if (el.textContent !== regras) el.textContent = regras;
  }
  /** Minhas ou Casa toda. Só aparece quando há de quem separar. */
  const visao = () => {
    const { loja } = CD;
    if (!loja.eu() || loja.estado.pessoas.filter((p) => p.ativa).length < 2) return '';
    return `<div class="visao" role="group" aria-label="O que mostrar">${[['minhas', 'Minhas'], ['casa', 'Casa toda']].map(([v, n]) => `<button type="button" ${acao('visao', { v })} aria-pressed="${loja.aparelho.visao === v}">${n}</button>`).join('')}</div>`;
  };
  const avatares = (ids) => (ids.length ? ids.map((id) => avatar(R.pessoa(CD.loja.estado, id))).join('') : '<span class="avatar vago" aria-hidden="true">?</span>');
  /** Atributos de um botão que chama uma ação registrada em CD.app.acoes. */
  const acao = (nome, dados = {}) => `data-acao="${nome}" data-foco="${esc([nome, ...Object.values(dados)].join(':'))}"${Object.entries(dados).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}`;
  const botao = (rotulo, nome, dados = {}, { icone = '', classe = '', extra = '' } = {}) => `<button type="button" class="b ${classe}" ${acao(nome, dados)} ${extra}>${icone ? ico(icone) : ''}<span>${esc(rotulo)}</span></button>`;
  const vazio = (titulo, texto, botoes = '') => `<div class="vazio"><p class="vazio-t">${esc(titulo)}</p><p>${esc(texto)}</p>${botoes ? `<div class="linha centro">${botoes}</div>` : ''}</div>`;
  const opcoes = (lista, atual) => Object.entries(lista).map(([v, n]) => `<option value="${esc(v)}"${String(v) === String(atual) ? ' selected' : ''}>${esc(n)}</option>`).join('');
  /** Grupo de escolha única (rádio com cara de botão): navega com as setas, como o navegador já faz. */
  const escolha = (nome, rotulo, lista, atual, classe = '') => `<fieldset class="escolha ${classe}"><legend>${esc(rotulo)}</legend><div>${Object.entries(lista).map(([v, n]) =>
    `<label><input type="radio" name="${nome}" value="${esc(v)}"${String(v) === String(atual) ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div></fieldset>`;
  const marcar = (nome, rotulo, ligado, valor = '1') => `<label class="marca"><input type="checkbox" name="${nome}" value="${esc(valor)}"${ligado ? ' checked' : ''}><span>${esc(rotulo)}</span></label>`;

  /* ---------- Avisos ---------- */
  let relogio = 0;
  /** `pergunta`: { texto, respostas: [{ rotulo, fazer }] }. É opcional: some com o aviso, e responder não fecha o resto. `fazer` devolve o que dizer depois. */
  function avisar(texto, botoes = [], tempo = botoes.length ? 9000 : 5000, itens = [], pergunta = null) {
    const el = $('#aviso');
    // Com uma janela aberta, o aviso vai para dentro dela: fora, ficaria escuro e sem toque.
    const casa = $$('dialog[open]').at(-1) || document.body;
    if (el.parentNode !== casa) casa.append(el);
    el.innerHTML = `<p>${esc(texto)}</p>${itens.length ? `<ul>${itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${pergunta ? `<div class="pergunta" role="group" aria-label="${esc(pergunta.texto)}"><span>${esc(pergunta.texto)}</span>${pergunta.respostas.map((r, k) => `<button type="button" class="b" data-r="${k}">${esc(r.rotulo)}</button>`).join('')}</div>` : ''}${botoes.length ? `<div class="a-botoes">${botoes.map((b, k) => `<button type="button" class="b sutil" data-k="${k}">${esc(b.rotulo)}</button>`).join('')}</div>` : ''}<button type="button" class="b-i" data-fechar aria-label="Fechar aviso">${ico('fechar')}</button>`;
    el.classList.add('visivel');
    el.onclick = (ev) => {
      ev.stopPropagation(); // dentro de uma janela, fechar o aviso não fecha a janela
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.r) {
        const p = $('.pergunta', el);
        p.innerHTML = `<span tabindex="-1">${esc(pergunta.respostas[b.dataset.r].fazer())}</span>`;
        p.firstChild.focus({ preventScroll: true });
        contar(); // respondida, o aviso já pode ir embora
        return;
      }
      fecharAviso();
      if (b.dataset.k) botoes[b.dataset.k].fazer();
      else ($('dialog[open]:last-of-type h2') || $('#tela')).focus({ preventScroll: true });
    };
    const contar = () => { clearTimeout(relogio); relogio = setTimeout(fecharAviso, tempo); };
    // Quem está lendo não é interrompido. Só com mouse: no toque, o navegador simula um cursor que nunca sai de cima.
    el.onpointerenter = (ev) => { if (ev.pointerType === 'mouse') clearTimeout(relogio); };
    el.onfocusin = () => clearTimeout(relogio);
    el.onpointerleave = el.onfocusout = contar;
    contar();
  }
  /** No celular, a pergunta cobre a tarefa seguinte. Tocar ou rolar fora dela é ignorar: ela se recolhe, e o Desfazer fica. */
  function recolher(ev) {
    const p = $('#aviso .pergunta');
    if (!p || $('#aviso').contains(ev.target)) return;
    p.remove();
  }
  for (const quando of ['pointerdown', 'touchmove', 'wheel']) document.addEventListener(quando, recolher, { passive: true, capture: true });
  function fecharAviso() { clearTimeout(relogio); $('#aviso').classList.remove('visivel'); $('#aviso').innerHTML = ''; }
  /** A janela vai embora, o aviso fica. */
  function soltarAviso(el) { const a = $('#aviso'); if (el.contains(a)) ($$('dialog[open]').filter((x) => x !== el).at(-1) || document.body).append(a); }
  const comDesfazer = (texto, outros = [], pergunta = null) => avisar(texto, [...outros, { rotulo: 'Desfazer', fazer: CD.app.desfazer }], pergunta ? 14000 : undefined, [], pergunta);

  /* ---------- Janelas: <dialog> nativo, que já prende o foco e fecha com Esc ---------- */
  let origem = null;
  /** `montar` devolve o miolo; `ligar(el)` recebe a janela pronta; `enviar(dados, form)` roda no botão principal e fecha, a não ser que devolva false. */
  function janela({ titulo, corpo, enviar, rotulo = 'Salvar', classe = '', perigo = false, ligar, rodape = '' }) {
    fecharJanela();
    origem = document.activeElement && document.activeElement.dataset.foco;
    const el = document.createElement('dialog');
    el.className = `janela ${classe}`;
    el.setAttribute('aria-labelledby', 'janela-t');
    el.innerHTML = `<form method="dialog" novalidate><header><h2 id="janela-t" tabindex="-1">${esc(titulo)}</h2><button type="button" class="b-i" data-fechar aria-label="Fechar">${ico('fechar')}</button></header>
      <div class="miolo">${corpo}</div>${enviar || rodape ? `<footer>${rodape}${enviar ? `<button type="submit" class="b ${perigo ? 'perigo' : 'forte'}">${esc(rotulo)}</button>` : ''}</footer>` : ''}</form>`;
    document.body.append(el);
    const form = $('form', el);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (enviar && enviar(new FormData(form), form) !== false) fecharJanela();
    });
    el.addEventListener('click', (ev) => { if (ev.target === el || ev.target.closest('[data-fechar]')) fecharJanela(); });
    el.addEventListener('close', () => {
      soltarAviso(el);
      el.remove();
      const outra = $$('dialog[open]').at(-1);
      const x = origem && $(`[data-foco="${CSS.escape(origem)}"]`, outra || document);
      if (x) x.focus(); else if (outra && !outra.contains(document.activeElement)) $('h2', outra).focus();
    });
    el.showModal();
    $('#janela-t', el).focus();
    if (ligar) ligar(el);
    return el;
  }
  function fecharJanela() { const el = $('dialog.janela'); if (el) { soltarAviso(el); el.close(); el.remove(); } }
  /** Só para o que não tem volta ou apaga de verdade. */
  const confirmar = (titulo, texto, rotulo, fazer) => janela({ titulo, corpo: `<p>${esc(texto)}</p>`, enviar: () => { fazer(); }, rotulo, perigo: true, classe: 'curta', rodape: '<button type="button" class="b sutil" data-fechar>Cancelar</button>' });

  function baixar(nome, conteudo, tipo) {
    const url = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo }));
    const a = Object.assign(document.createElement('a'), { href: url, download: nome });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  CD.ui = { esc, $, $$, ico, avatar, folhaDeFotos, visao, avatares, acao, botao, vazio, opcoes, escolha, marcar, avisar, fecharAviso, soltarAviso, comDesfazer, janela, fecharJanela, confirmar, baixar };
})();
