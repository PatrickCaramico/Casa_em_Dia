/* Casa em Dia: a tela do mercado. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const C = CD.compras;
  const { esc, ico, acao, botao, janela, avisar, comDesfazer, $ } = CD.ui;
  const { loja, app } = CD;
  let digitado = '';

  const item = (nome, ok, dados, tirar = '') => `<li><button type="button" class="item${ok ? ' ok' : ''}" aria-pressed="${ok}" ${dados}><i>${ico('ok')}</i><span><b>${esc(nome)}</b></span></button>${tirar}</li>`;
  function desenhar(e, { hoje }) {
    const l = C.lista(e, hoje);
    const nada = !l.faltam.length && !l.comprados.length && !l.projetos.length;
    return `<div class="titulo"><h1 tabindex="-1">Mercado</h1>${botao('Mandar no WhatsApp', 'mercado-enviar', {}, { icone: 'enviar' })}</div>
      <section class="painel" aria-labelledby="acabou"><header><div><h2 id="acabou">Acabou alguma coisa?</h2></div></header>
        <div class="acabou"><label class="campo"><span class="so-leitor">O que acabou</span><input id="acabou-nome" maxlength="200" value="${esc(digitado)}" placeholder="Ex.: café, esponja" autocomplete="off" enterkeyhint="done"></label>${botao('Acabou', 'acabou', {}, { classe: 'forte' })}</div>
        <div class="linha sugestoes" role="group" aria-label="Sugestões">${C.sugestoes(e, hoje).map((n) => botao(n, 'acabou-um', { n }, { classe: 'sutil', icone: 'mais' })).join('')}</div></section>
      <section class="painel" aria-labelledby="comprar"><header><div><h2 id="comprar">Para comprar</h2><p>${nada ? 'Nada faltando por aqui.' : 'Toque quando estiver no carrinho.'}</p></div></header>
        ${nada ? '' : `<ul class="checar mercado">${l.faltam.map((c) => item(c.nome, false, acao('mercado-item', { id: c.id }), `<button type="button" class="b-i" ${acao('mercado-tirar', { id: c.id })} aria-label="Tirar ${esc(c.nome)} da lista">${ico('fechar')}</button>`)).join('')}${l.comprados.map((c) => item(c.nome, true, acao('mercado-item', { id: c.id }))).join('')}</ul>`}
        ${l.projetos.map((p) => `<h3>Para ${esc(p.nome)}</h3><ul class="checar">${p.itens.map((i) => item(i.nome, false, acao('material', { id: p.id, item: i.id }))).join('')}</ul>`).join('')}</section>`;
  }
  function anotar(texto) {
    const antes = digitado;
    digitado = '';
    let novos = [];
    loja.mudar('Lista de mercado', (e, op) => { novos = C.acabou(e, texto, op.hoje); return novos.length ? true : null; });
    if (novos.length) return comDesfazer(`${CD.resumos.juntar(novos)} na lista.`);
    app.desenhar();
    avisar(antes.trim() ? 'Já estava na lista.' : 'Escreva o que acabou.');
  }
  function ligar(el) {
    const campo = $('#acabou-nome', el);
    campo.addEventListener('input', () => { digitado = campo.value; });
    campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); anotar(campo.value); } });
  }
  app.registrar('mercado', { titulo: 'Mercado', desenhar, ligar }, {
    acabou: () => { anotar(digitado); $('#acabou-nome').focus(); },
    'acabou-um': (d) => anotar(d.n),
    'mercado-item': (d) => loja.mudar('Lista de mercado', (e, op) => !!C.marcar(e, d.id, op.hoje)),
    'mercado-tirar': (d) => { const { nome } = loja.estado.compras.find((c) => c.id === d.id); loja.mudar(`Tirar ${nome}`, (e) => { C.tirar(e, d.id); return true; }); comDesfazer(`${nome} saiu da lista.`); },
    'mercado-enviar': () => janela({
      titulo: 'Mandar a lista', classe: 'gaveta', rotulo: 'Abrir no WhatsApp',
      corpo: `<label class="campo">Mensagem, pode editar<textarea name="texto" rows="10">${esc(C.texto(loja.estado, loja.op().hoje))}</textarea></label>`,
      rodape: botao('Copiar', 'copiar-texto', {}, { classe: 'sutil' }),
      enviar: (f) => { open(`https://wa.me/?text=${encodeURIComponent(f.get('texto'))}`, '_blank', 'noopener'); }
    })
  });
})();
