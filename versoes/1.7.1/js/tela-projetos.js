/* Casa em Dia: melhorias pontuais, com materiais, custo e foto de antes e depois. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const M = CD.modelo;
  const { esc, ico, acao, botao, vazio, opcoes, escolha, janela, avisar, comDesfazer, $, $$ } = CD.ui;
  const loja = CD.loja;
  const LADOS = { antes: 'Antes', depois: 'Depois' };
  const reais = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const achar = (id, e = loja.estado) => e.projetos.find((p) => p.id === id);
  const urls = new Set();

  function cartao(p) {
    const ok = p.itens.filter((i) => i.ok).length;
    return `<li class="painel projeto ${p.status}"><header><div><h2><button type="button" class="t-nome" ${acao('projeto', { id: p.id })}>${esc(p.nome)}</button></h2><p>${M.STATUS[p.status]} · ${M.COMODOS[p.comodo]}${p.custo ? ` · ${reais(p.custo)}` : ''}</p></div>
      <button type="button" class="b-i" ${acao('projeto-excluir', { id: p.id })} aria-label="Excluir ${esc(p.nome)}">${ico('lixo')}</button></header>
      <div class="fotos">${Object.entries(LADOS).map(([lado, nome]) => `<label class="foto" data-foto="${p.id}:${lado}"><input type="file" accept="image/*" class="so-leitor" data-projeto="${p.id}" data-lado="${lado}" aria-label="Foto de ${nome.toLowerCase()}: ${esc(p.nome)}"><span>${ico('foto')}${nome}</span></label>`).join('')}</div>
      ${p.itens.length ? `<h3>Materiais, ${ok} de ${p.itens.length}</h3><ul class="checar">${p.itens.map((i) => `<li><button type="button" class="item${i.ok ? ' ok' : ''}" aria-pressed="${i.ok}" ${acao('material', { id: p.id, item: i.id })}><i>${ico('ok')}</i><span><b>${esc(i.nome)}</b></span></button></li>`).join('')}</ul>` : ''}
      ${p.obs ? `<p class="obs">${esc(p.obs)}</p>` : ''}
      ${p.status !== 'feito' ? `<div class="linha">${botao(p.status === 'ideia' ? 'Começar' : 'Concluir projeto', 'projeto-avancar', { id: p.id }, { icone: p.status === 'ideia' ? 'tocar' : 'ok' })}</div>` : ''}</li>`;
  }
  function desenhar(e) {
    const ordem = { fazendo: 0, ideia: 1, feito: 2 };
    const l = [...e.projetos].sort((a, b) => ordem[a.status] - ordem[b.status]);
    const custo = l.filter((p) => p.status !== 'feito').reduce((s, p) => s + (p.custo || 0), 0);
    return `<div class="titulo"><div><h1 tabindex="-1">Projetos da casa</h1>${custo ? `<p class="dica">Previsto nos abertos: ${reais(custo)}</p>` : ''}</div>${botao('Novo projeto', 'projeto', {}, { icone: 'mais', classe: 'forte' })}</div>
      ${l.length ? `<ul class="ciclos">${l.map(cartao).join('')}</ul><p class="dica">As fotos ficam só neste aparelho e não entram no backup.</p>` : vazio('Que tal uma melhoria?', 'Instalar a prateleira, pendurar o quadro, trocar a torneira. Junte os materiais e marque quando ficar pronto.', botao('Criar o primeiro', 'projeto', {}, { classe: 'forte' }))}`;
  }
  async function mostrar(el, projeto, lado) {
    const alvo = $(`[data-foto="${projeto}:${lado}"]`, el);
    let foto = null;
    try { foto = await CD.fotos.ler(projeto, lado); } catch (_) { /* navegador sem IndexedDB: a tela segue sem fotos */ }
    if (!foto || !alvo || !alvo.isConnected) return;
    const url = URL.createObjectURL(foto);
    urls.add(url);
    alvo.classList.add('tem');
    $('span', alvo).innerHTML = `<img src="${url}" alt="${LADOS[lado]}"><em>${LADOS[lado]}</em>`;
    alvo.insertAdjacentHTML('afterend', `<button type="button" class="b-i tirar" ${acao('foto-tirar', { projeto, lado })} aria-label="Remover foto de ${LADOS[lado].toLowerCase()}">${ico('fechar')}</button>`);
  }
  function ligar(el, e) {
    for (const u of urls) URL.revokeObjectURL(u);
    urls.clear();
    for (const p of e.projetos) for (const lado of Object.keys(LADOS)) mostrar(el, p.id, lado);
    for (const c of $$('input[type="file"]', el)) c.addEventListener('change', async () => {
      if (!c.files[0]) return;
      try { await CD.fotos.guardar(c.dataset.projeto, c.dataset.lado, c.files[0]); CD.app.desenhar(); avisar('Foto guardada neste aparelho.'); } catch (_) { avisar('Não consegui guardar esta foto. Tente outra, em JPEG ou PNG.'); }
    });
  }
  function formulario(p) {
    const x = p || { nome: '', comodo: 'geral', status: 'ideia', obs: '', custo: null, itens: [] };
    janela({
      titulo: p ? 'Editar projeto' : 'Novo projeto', classe: 'gaveta',
      corpo: `<label class="campo">Nome<input name="nome" maxlength="80" value="${esc(x.nome)}" placeholder="Ex.: Instalar a prateleira" autocomplete="off"></label>
        <div class="grade"><label class="campo">Cômodo<select name="comodo">${opcoes(M.COMODOS, x.comodo)}</select></label><label class="campo">Custo estimado (opcional)<input name="custo" type="number" min="0" step="0.01" inputmode="decimal" value="${x.custo ?? ''}"></label></div>
        ${escolha('status', 'Situação', M.STATUS, x.status, 'larga')}
        <label class="campo">Materiais, um por linha<textarea name="itens" rows="4" placeholder="Bucha 8&#10;Parafusos">${esc(x.itens.map((i) => i.nome).join('\n'))}</textarea></label>
        <label class="campo">Observações<textarea name="obs" rows="2">${esc(x.obs)}</textarea></label>`,
      ligar: (el) => { if (!p) $('[name="nome"]', el).focus(); },
      enviar: (f, form) => {
        const nome = f.get('nome').trim();
        if (!nome) { avisar('Dê um nome para o projeto.'); form.elements.nome.focus(); return false; }
        const itens = f.get('itens').split('\n').map((n) => n.trim()).filter(Boolean).map((n) => x.itens.find((i) => i.nome === n) || { nome: n });
        loja.mudar(`${p ? 'Editar' : 'Criar'} ${nome}`, (e, op) => {
          const novo = M.limparProjeto({ criadoEm: op.hoje, ...x, nome, comodo: f.get('comodo'), status: f.get('status'), obs: f.get('obs'), custo: f.get('custo') === '' ? null : Number(f.get('custo')), itens });
          if (p) Object.assign(achar(p.id, e), novo); else e.projetos.push(novo);
          return true;
        });
        comDesfazer(`${nome} salvo.`);
      }
    });
  }
  CD.app.registrar('projetos', { titulo: 'Projetos da casa', desenhar, ligar }, {
    projeto: (d) => formulario(d.id && achar(d.id)),
    material: (d) => loja.mudar('Material', (e) => { const i = achar(d.id, e).itens.find((y) => y.id === d.item); i.ok = !i.ok; return true; }),
    'projeto-avancar': (d) => {
      const { nome, status } = achar(d.id);
      loja.mudar(`Situação de ${nome}`, (e, op) => { const p = achar(d.id, e); p.status = p.status === 'ideia' ? 'fazendo' : 'feito'; if (p.status === 'feito') p.feitoEm = op.hoje; return true; });
      comDesfazer(status === 'ideia' ? `${nome} em andamento.` : `${nome} pronto. Que tal a foto do depois?`);
    },
    'projeto-excluir': (d) => {
      const { nome } = achar(d.id);
      loja.mudar(`Excluir ${nome}`, (e) => { e.projetos = e.projetos.filter((p) => p.id !== d.id); return true; });
      comDesfazer(`${nome} excluído.`); // as fotos ficam no aparelho até "Apagar tudo", para o desfazer trazer de volta
    },
    'foto-tirar': (d) => CD.ui.confirmar('Remover a foto?', 'Ela só existe neste aparelho e não dá para recuperar.', 'Remover', async () => { await CD.fotos.apagar(d.projeto, d.lado); CD.app.desenhar(); })
  });
})();
