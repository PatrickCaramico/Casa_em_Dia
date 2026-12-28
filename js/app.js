/* Casa em Dia: abre o app, troca de tela e encaminha os toques. Cada botão diz a ação em data-acao; as telas registram o que ela faz. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const { $, $$, ico, avisar } = CD.ui;
  const loja = CD.loja;

  /** Ordem do menu. `principal`: fica na barra do celular; as outras entram em "Mais". */
  const MENU = [
    ['hoje', 'Hoje', 'casa', true], ['semana', 'Semana', 'semana', true], ['tarefas', 'Tarefas', 'lista', true], ['manutencao', 'Manutenção', 'chave', true],
    ['mercado', 'Mercado', 'carrinho'], ['projetos', 'Projetos', 'projeto'], ['historico', 'Histórico', 'grafico'], ['quadro', 'Quadro da cozinha', 'tela'], ['ajustes', 'Configurações', 'ajustes']
  ];
  const app = (CD.app = CD.app || { telas: {}, acoes: {} });
  app.tela = 'hoje';
  app.registrar = (nome, tela, acoes = {}) => { if (tela) app.telas[nome] = tela; Object.assign(app.acoes, acoes); };

  /* ---------- Desenho ---------- */
  function desenhar({ focar = false } = {}) {
    const e = loja.estado;
    const ativo = document.activeElement;
    const guardar = ativo && $('#tela').contains(ativo) && (ativo.dataset.foco || ativo.id);
    const posicao = guardar ? $$('#tela [data-foco]').findIndex((x) => x === ativo) : -1;
    const especial = loja.quebrado || loja.sumiu ? 'recuperar' : e.boasVindas ? 'boasvindas' : loja.perfil() ? '' : 'quem'; // sem menu: uma coisa de cada vez
    document.body.classList.toggle('chegando', !!especial);
    document.body.classList.toggle('no-quadro', !especial && app.tela === 'quadro');
    CD.tema.aplicar(CD.perfis.prefsDe(e, loja.perfil()));
    CD.ui.folhaDeFotos(e.pessoas);
    const tela = app.telas[especial || app.tela];
    const el = $('#tela');
    el.dataset.tela = especial || app.tela;
    el.innerHTML = tela.desenhar(e, loja.op());
    if (tela.ligar) tela.ligar(el, e);
    document.title = `${tela.titulo} | Casa em Dia`;
    menu();
    if (focar) { scrollTo(0, 0); ($('h1', el) || el).focus({ preventScroll: true }); return; }
    if (!guardar) return;
    // O botão tocado pode ter sumido com a tarefa: o foco vai para o vizinho, não para o começo da página.
    const mesmo = $(`#tela [data-foco="${CSS.escape(guardar)}"]`) || document.getElementById(guardar);
    const lista = $$('#tela [data-foco]');
    (mesmo || lista[Math.min(posicao, lista.length - 1)] || el).focus({ preventScroll: true });
  }
  function menu() {
    const link = ([id, nome, icone]) => `<a href="#${id}"${id === app.tela ? ' aria-current="page"' : ''}>${ico(icone)}<span>${nome}</span></a>`;
    const extra = MENU.filter((m) => !m[3]);
    const noMais = extra.some((m) => m[0] === app.tela);
    $('#menu').innerHTML = MENU.map((m) => link(m).replace('<a ', `<a class="${m[3] ? '' : 'so-largo'}" `)).join('') +
      `<button type="button" class="so-estreito${noMais ? ' aqui' : ''}" data-acao="mais" data-foco="mais" aria-haspopup="dialog">${ico('menu')}<span>Mais</span></button>`;
    botaoTema();
    const eu = loja.eu();
    $('#perfil').innerHTML = eu ? CD.ui.avatar(eu) : ico('visita');
    $('#perfil').setAttribute('aria-label', eu ? `Perfil: ${eu.nome}. Trocar` : 'Perfil: todos da casa. Trocar');
    $('#desfazer').hidden = !loja.pilha.length || document.body.classList.contains('chegando');
  }
  function botaoTema() {
    $('#tema').innerHTML = ico(CD.tema.atual() === 'claro' ? 'lua' : 'sol');
    $('#tema').setAttribute('aria-label', CD.tema.atual() === 'claro' ? 'Usar tema escuro' : 'Usar tema claro');
  }
  /** Atalhos do ícone do app (manifest.json): abrem uma tela já na ação. O endereço vira o da tela, para recarregar ou voltar não repetir. */
  const ATALHOS = { rapido: ['hoje', () => app.acoes.rapido({})], acabou: ['mercado', () => { const c = $('#acabou-nome'); c.scrollIntoView({ block: 'center' }); c.focus(); }] };
  let atalho = '';
  /** '#semana/2026-12-28' vira ['semana', '2026-12-28']. */
  const endereco = () => {
    const [id, dia = ''] = location.hash.slice(1).split('/');
    if (Object.hasOwn(ATALHOS, id)) { atalho = id; history.replaceState(null, '', `#${ATALHOS[id][0]}`); return [ATALHOS[id][0], '']; }
    return [app.telas[id] && !['boasvindas', 'recuperar'].includes(id) ? id : 'hoje', dia];
  };
  /** Falta dizer de quem é o aparelho? O atalho espera, e segue depois da escolha. */
  app.seguirAtalho = () => {
    if (!atalho || document.body.classList.contains('chegando')) return;
    const [tela, fazer] = ATALHOS[atalho];
    atalho = '';
    if (app.tela === tela) fazer();
  };
  function navegar() {
    if (location.hash.startsWith('#casa=')) return; // convite: quem cuida é a tela da casa
    const [id, dia] = endereco();
    CD.ui.fecharJanela();
    // Abrir ou fechar um dia não refaz a Semana: ela fica onde estava, por baixo.
    if (id === 'semana' && app.tela === 'semana') { CD.telaDia.rota(dia); return; }
    app.tela = id;
    if (id === 'semana') CD.telaSemana.semana.n = 0;
    CD.telaDia.redesenhar();
    desenhar({ focar: true });
    if (id === 'semana' && dia) CD.telaDia.rota(dia);
    app.seguirAtalho();
  }
  app.desenhar = desenhar;
  app.menu = () => MENU.map(([id, nome]) => [id, nome]);
  app.mudarPrefs = (novas) => loja.ajustar((e) => {
    const p = !e.boasVindas && loja.eu();
    if (p) Object.assign(p.prefs, novas); else if ('tema' in novas) e.config.tema = novas.tema;
  });
  app.desfazer = () => { const o = loja.desfazer(); avisar(o ? `Desfeito: ${o}.` : 'Nada para desfazer.'); };

  app.registrar('', null, {
    desfazer: app.desfazer,
    'ir-conteudo': (d, b, ev) => { ev.preventDefault(); $('#tela').focus(); },
    // Cada perfil tem o seu tema; sem perfil (boas-vindas ou aparelho da casa), muda o da casa.
    tema: () => app.mudarPrefs({ tema: CD.tema.atual() === 'claro' ? 'escuro' : 'claro' }),
    visao: (d) => loja.noAparelho({ visao: d.v }),
    mais: () => CD.ui.janela({
      titulo: 'Mais', classe: 'curta',
      corpo: `<nav class="mais-lista" aria-label="Outras telas">${MENU.filter((m) => !m[3]).map(([id, nome, icone]) => `<a href="#${id}">${ico(icone)}<span>${nome}</span></a>`).join('')}</nav>`,
      ligar: (el) => el.addEventListener('click', (ev) => { if (ev.target.closest('a')) setTimeout(CD.ui.fecharJanela); })
    })
  });

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-acao]');
    if (!b || b.disabled) return;
    const fazer = app.acoes[b.dataset.acao];
    if (fazer) fazer(b.dataset, b, ev);
  });

  /* ---------- Dia novo: confere o quadro ao abrir e quando o app volta para a frente ---------- */
  let diaVisto = '';
  function conferirDia() {
    const op = loja.op();
    if (loja.estado.boasVindas || diaVisto === op.hoje) return false;
    diaVisto = op.hoje;
    let mudou = [];
    loja.ajustar((e) => { mudou = CD.rodizio.revisar(e, op); });
    if (mudou.length) avisar(`${CD.resumos.plural(mudou.length, 'tarefa mudou', 'tarefas mudaram')} de dia ou de mãos para caber na rotina.`);
    return true;
  }
  app.conferirDia = conferirDia;
  /** Depois de mudar rotina, meta ou exceção: refaz só o que deixou de caber e conta quantas mudaram. */
  app.revisarCom = (rotulo, fazer) => {
    let mudou = [];
    const lugares = (e) => new Map(CD.equilibrio.abertas(e).filter((t) => t.proxima.resp.length).map((t) => [t.id, t.proxima.data + t.proxima.resp]));
    const r = loja.mudar(rotulo, (e, op) => {
      const antes = lugares(e);
      const x = fazer(e, op);
      if (x === false) return false;
      CD.rodizio.revisar(e, op);
      const depois = lugares(e);
      mudou = [...antes.keys()].filter((id) => depois.has(id) && depois.get(id) !== antes.get(id)); // conta também o que `fazer` já mudou
      return x === undefined ? true : x;
    });
    return { ok: r !== false && r !== null, mudou };
  };

  /* ---------- PWA ---------- */
  app.instalar = null;
  addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); app.instalar = ev; if (app.tela === 'ajustes') desenhar(); });
  addEventListener('appinstalled', () => { app.instalar = null; });
  async function offline() {
    if (CD.palco || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      const oferecer = (sw) => CD.telaVersoes.oferecer(() => {
        // A página só recarrega quando a pessoa pede, nunca no meio de uma tarefa.
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        sw.postMessage('atualizar');
      });
      if (reg.waiting && navigator.serviceWorker.controller) oferecer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        sw.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) oferecer(sw); });
      });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    } catch (_) { /* sem o guardado offline, o app continua funcionando com internet */ }
  }

  /* ---------- Início ---------- */
  const RECADO = 'casa-em-dia:recado'; // uma frase para depois de recarregar
  app.recomecar = (texto) => { try { if (texto) sessionStorage.setItem(RECADO, texto); } catch (_) { /* sem recado */ } location.hash = ''; location.reload(); };
  function darRecado() { try { const t = sessionStorage.getItem(RECADO); sessionStorage.removeItem(RECADO); if (t) avisar(t, [], 9000); } catch (_) { /* sem sessão */ } }
  const copiar = () => CD.copias.guardar(loja.estado, loja.op().hoje);
  app.iniciar = () => {
    if (CD.palco) CD.telaExemplo.abrir();
    loja.aoMudar = () => { desenhar(); CD.telaDia.redesenhar(); };
    CD.tema.aoVirar = botaoTema;
    loja.aoFalhar = () => avisar('O navegador não deixou salvar: o espaço pode ter acabado. Baixe um backup em Configurações.', [], 15000);
    loja.carregar();
    if (loja.quebrado) { // nada mais começa: nem conferir o dia, nem sincronizar
      desenhar();
      CD.copias.guardarDefeito(loja.quebrado);
      CD.telaRecuperar.procurar();
      offline();
      return;
    }
    const volta = CD.telaExemplo.retomar();
    copiar(); // antes de qualquer mudança desta abertura
    addEventListener('hashchange', navegar);
    document.addEventListener('visibilitychange', () => { if (document.hidden) copiar(); else conferirDia(); });
    setInterval(() => { if (!document.hidden) conferirDia(); }, 60000);
    const [id, dia] = endereco();
    app.tela = id;
    if (!conferirDia()) desenhar();
    if (volta) scrollTo(0, volta.y || 0);
    if (id === 'semana' && dia && !document.body.classList.contains('chegando')) CD.telaDia.rota(dia);
    offline();
    CD.provas.limpar();
    CD.telaCasa.iniciar();
    app.seguirAtalho();
    darRecado();
    if (loja.vazia()) CD.telaRecuperar.procurar();
  };
})();
