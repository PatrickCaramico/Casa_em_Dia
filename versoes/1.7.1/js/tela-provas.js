/* Casa em Dia: foto opcional de uma tarefa feita. Nunca é exigida, fica só neste aparelho e some depois de 90 dias. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const { esc, ico, acao, avisar, janela, $, $$ } = CD.ui;
  const { loja, app } = CD;
  const LADO = 'prova';
  const DIAS = 90;
  /** A foto é de uma conclusão: a de antes de reabrir não aparece na seguinte. */
  const chave = (h) => { const n = (h.passos || []).filter((p) => p.o === 'reaberta').length; return { id: n ? `${h.id}~${n}` : h.id, lado: LADO }; };
  const idDe = (h) => chave(h).id;
  const registro = (id) => loja.estado.historico.find((h) => h.id === id);

  /** O lugar da foto em uma linha do histórico. `preencher` descobre depois, porque as fotos são lidas à parte. */
  const lugar = (h) => {
    const t = h.tarefa && CD.acoes.achar(loja.estado, h.tarefa);
    return h.tipo === 'feito' ? `<span class="prova" data-prova="${esc(h.id)}"${t && t.pedeFoto && h.data === D.hoje() ? ' data-pede' : ''}></span>` : '';
  };
  async function preencher(el) {
    const lugares = $$('[data-prova]', el);
    if (!lugares.length) return;
    let tem = new Set();
    try { tem = new Set(await CD.fotos.chaves()); } catch (_) { /* navegador sem IndexedDB: segue sem fotos */ }
    for (const x of lugares) {
      const h = registro(x.dataset.prova);
      if (!h || !x.isConnected) continue;
      const guardada = tem.has(`${idDe(h)}:${LADO}`);
      if (guardada) x.innerHTML = `<button type="button" class="b-i" ${acao('prova-ver', { id: h.id })} aria-label="Ver a foto de ${esc(h.nome)}" aria-haspopup="dialog">${ico('foto')}</button>`;
      else if ('pede' in x.dataset) x.innerHTML = `<button type="button" class="b sutil" ${acao('prova-juntar', { id: h.id })} aria-label="Juntar foto a ${esc(h.nome)}">${ico('foto')}<span>Juntar foto</span></button>`;
    }
  }
  function juntar(id) {
    const c = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true, id: 'prova-arquivo' });
    const velho = $('#prova-arquivo');
    if (velho) velho.remove();
    document.body.append(c); // no iPhone, o seletor só abre se o campo estiver na página
    c.addEventListener('change', async () => {
      const [f] = c.files;
      c.remove();
      if (!f) return;
      try { await CD.fotos.guardar(idDe(registro(id)), LADO, f); app.desenhar(); avisar('Foto guardada neste aparelho.'); } catch (_) { avisar('Não consegui guardar esta foto. Tente outra, em JPEG ou PNG.'); }
    });
    c.addEventListener('cancel', () => c.remove());
    c.click();
  }
  async function ver(id) {
    const h = registro(id);
    const foto = h && await CD.fotos.ler(idDe(h), LADO).catch(() => null);
    if (!foto) return avisar('Esta foto não está mais neste aparelho.');
    const url = URL.createObjectURL(foto);
    janela({
      titulo: h.nome, classe: 'gaveta', rotulo: 'Compartilhar',
      corpo: `<img class="prova-foto" src="${url}" alt="Foto de ${esc(h.nome)}"><p class="dica">${CD.resumos.maiuscula(D.relativa(h.data, D.hoje()))}${h.hora ? `, ${h.hora}` : ''}, por ${esc(CD.resumos.nomes(loja.estado, h.por))}. Fica só neste aparelho e some depois de ${DIAS} dias.</p>`,
      rodape: `<button type="button" class="b sutil perigo-t" ${acao('prova-tirar', { id })}>${ico('lixo')}<span>Remover</span></button>`,
      ligar: (el) => el.addEventListener('close', () => URL.revokeObjectURL(url)),
      enviar: () => {
        const arquivo = new File([foto], `casa-em-dia-${h.data}.jpg`, { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [arquivo] })) navigator.share({ files: [arquivo] }).catch(() => {});
        else { CD.ui.baixar(arquivo.name, foto); avisar('Foto baixada. É só anexar na conversa.'); }
      }
    });
  }
  /** Ao abrir o app: tira as fotos de tarefas com mais de 90 dias. As dos projetos ficam. */
  async function limpar() {
    const limite = D.somar(D.hoje(), -DIAS);
    try {
      for (const chave of await CD.fotos.chaves()) {
        if (!chave.endsWith(`:${LADO}`)) continue;
        const id = chave.slice(0, -LADO.length - 1);
        const h = registro(id.split('~')[0]);
        const data = h ? h.data : (id.match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
        if (data && data < limite) await CD.fotos.apagar(id, LADO);
      }
    } catch (_) { /* sem fotos para limpar */ }
  }

  CD.provas = { DIAS, chave, lugar, preencher, juntar, limpar };
  app.registrar('', null, {
    'prova-juntar': (d) => juntar(d.id), 'prova-ver': (d) => ver(d.id),
    'prova-tirar': (d) => CD.ui.confirmar('Remover a foto?', 'Ela só existe neste aparelho e não dá para recuperar.', 'Remover', async () => { await CD.fotos.apagar(idDe(registro(d.id)), LADO); app.desenhar(); })
  });
})();
