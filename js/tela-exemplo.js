/* Casa em Dia: entrar na casa de exemplo, o aviso que fica no alto enquanto ela está aberta, e a volta para onde a pessoa estava. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const { acao, botao, janela, avisar } = CD.ui;
  const { app, loja, palco } = CD;
  const VOLTA = 'casa-em-dia:volta'; // na sessão da aba: de onde a pessoa saiu. É apagado na volta
  const aqui = () => location.href.split(/[?#]/)[0];
  /** O que mexe em arquivos, na nuvem ou no aparelho não faz sentido com uma casa inventada. */
  const FORA = /^(backup|apagar|instalar|visitar|calendario|dia-json|versao-atualizar|defeito-baixar|casa-.+)$/;

  function ver() {
    try { sessionStorage.setItem(VOLTA, JSON.stringify({ hash: location.hash, y: Math.round(scrollY), rascunho: loja.estado.boasVindas ? CD.boasVindas.rascunho() : null })); } catch (_) { /* sem sessão: volta para Hoje */ }
    location.replace(`${aqui()}?exemplo`);
  }
  function sair(comecar = '') {
    let volta = {};
    try { volta = JSON.parse(sessionStorage.getItem(VOLTA)) || {}; sessionStorage.setItem(VOLTA, JSON.stringify({ ...volta, comecar })); } catch (_) { /* sem sessão */ }
    location.replace(`${aqui()}${volta.hash || ''}` === location.href ? aqui() : `${aqui()}${volta.hash || ''}`);
  }
  function pedirSaida() {
    if (palco.temCasa) return sair();
    return janela({
      titulo: 'E agora, a casa de vocês?', classe: 'curta',
      corpo: `<p>O exemplo some quando você sair. Dá para levar só as tarefas dele, sem histórico, e ajustar tudo depois.</p>
        <div class="opcoes-largas">${botao('Começar com estas tarefas', 'exemplo-comecar', { de: 'exemplo' }, { classe: 'forte' })}${botao('Começar do zero', 'exemplo-comecar', { de: '' })}<button type="button" class="b sutil" data-fechar>Continuar olhando</button></div>`
    });
  }
  /** Só fora do exemplo: devolve de onde a pessoa saiu, uma vez. Serve também se o app foi fechado no meio. */
  function retomar() {
    if (palco) return null;
    try {
      const v = JSON.parse(sessionStorage.getItem(VOLTA));
      sessionStorage.removeItem(VOLTA);
      if (v && loja.estado.boasVindas) CD.boasVindas.retomar(v.rascunho, v.comecar);
      return v;
    } catch (_) { return null; }
  }
  /** Prepara o palco, antes de o quadro ser lido. */
  function abrir() {
    localStorage.setItem(loja.CHAVE, JSON.stringify(CD.exemplo.montar(loja.op(), palco.prefs)));
    document.body.classList.add('no-exemplo');
    document.body.insertAdjacentHTML('afterbegin', `<aside id="faixa-exemplo" aria-label="Casa de exemplo"><span><b>Casa de exemplo.</b> Nada aqui é salvo na sua.</span><button type="button" ${acao('exemplo-sair')}>Sair</button></aside>`);
    document.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-acao]');
      if (!b || !FORA.test(b.dataset.acao)) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      avisar('Isto fica de fora do exemplo: aqui nada é salvo nem enviado.');
    }, true);
  }
  /** `!CDVisita`: numa versão antiga aberta para visita, uma casa dentro da outra só confundiria. */
  const botaoVer = (classe = '') => (palco || globalThis.CDVisita ? '' : botao('Ver como funciona', 'exemplo-ver', {}, { icone: 'tocar', classe }));

  CD.telaExemplo = { abrir, retomar, botaoVer };
  app.registrar('', null, { 'exemplo-ver': ver, 'exemplo-sair': pedirSaida, 'exemplo-comecar': (d) => sair(d.de) });
})();
