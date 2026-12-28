/* Casa em Dia: o que aparece quando o quadro guardado não pode ser lido. Nada é apagado nem sobrescrito até a pessoa escolher. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const M = CD.modelo;
  const { esc, ico, acao, botao, avisar, confirmar, $ } = CD.ui;
  const { loja, app } = CD;
  let copias = null; // null: ainda procurando

  const conta = (e) => `${R.plural(e.tarefas.length, 'tarefa', 'tarefas')} e ${R.plural(e.historico.length, 'registro', 'registros')} no histórico`;
  const quando = (c, hoje) => { const d = new Date(c.em); return `${D.relativa(D.hoje(d), hoje)}, às ${D.hora(d.getHours() * 60 + d.getMinutes())}`; };
  function desenhar(e, { hoje }) {
    const [nova, ...outras] = copias || [];
    const cartao = (c, k, classe = '') => `<button type="button" class="opcao ${classe}" ${acao('recuperar-copia', { k })}>${ico('relogioVolta')}<span><b>Restaurar a cópia de ${esc(quando(c, hoje))}</b><small>${conta(c.dados)}</small></span></button>`;
    return `<div class="bv recuperar"><header class="bv-topo"><h1 tabindex="-1">${loja.quebrado ? 'O quadro não abriu' : 'O quadro sumiu deste navegador'}</h1>
      <p>${loja.quebrado ? 'O que estava guardado neste navegador está danificado e não pôde ser lido. <b>Nada foi apagado:</b> o conteúdo com defeito continua guardado.' : 'Não há nada guardado aqui, mas dá para trazer de volta. Isso acontece quando o navegador limpa parte dos dados.'}</p></header>
      <section class="painel" aria-labelledby="rec-copia"><header><div><h2 id="rec-copia">Cópia automática</h2><p>O app guarda uma por dia, neste aparelho.</p></div></header>
        <div aria-live="polite">${copias === null ? '<p class="dica">Procurando…</p>' : nova ? `<div class="opcoes">${cartao(nova, 0, 'principal')}</div>${outras.length ? `<details class="periodo-det"><summary>Usar uma mais antiga</summary><div class="opcoes">${outras.map((c, k) => cartao(c, k + 1)).join('')}</div></details>` : ''}` : '<p class="folga">Nenhuma cópia neste aparelho.</p>'}</div></section>
      <section class="painel" aria-labelledby="rec-outro"><header><div><h2 id="rec-outro">Outro caminho</h2></div></header>
        <div class="linha"><label class="b${copias && !nova ? ' forte' : ''}"><input type="file" id="rec-arquivo" accept=".json,application/json" class="so-leitor">${ico('abrir')}<span>Importar um backup</span></label>
        ${CD.nuvem.temCasa() ? botao('Trazer da casa', 'recuperar-casa', {}, { icone: 'casa', classe: copias && !nova ? 'forte' : '' }) : ''}
        ${loja.quebrado ? botao('Baixar o arquivo com defeito', 'defeito-baixar', {}, { icone: 'baixar', classe: 'sutil' }) : ''}${botao('Começar do zero', 'recuperar-zero', {}, { classe: 'sutil perigo-t' })}</div>
        ${CD.nuvem.temCasa() ? '<p class="dica">Este aparelho está em uma casa sincronizada: depois de restaurar, ele busca lá o que falta.</p>' : ''}</section></div>`;
  }
  function ligar(el) {
    $('#rec-arquivo', el).addEventListener('change', async (ev) => {
      const [f] = ev.target.files;
      ev.target.value = '';
      if (!f) return;
      const r = M.lerBackup(await f.text(), D.hoje());
      if (r.erro) avisar(r.erro); else voltar({ ...r.dados, boasVindas: false }, 'Backup importado. O quadro está de volta.');
    });
  }
  function voltar(estado, texto) {
    if (!loja.repor(estado)) return avisar('O navegador não deixou salvar: o espaço pode ter acabado.');
    CD.nuvem.recomecar(estado);
    return app.recomecar(texto);
  }
  /** O quadro está ilegível, ou não existe mas há cópia: mostra esta tela. */
  async function procurar() {
    const l = await CD.copias.lista(D.hoje());
    if (!loja.quebrado) { if (!loja.vazia() || !(l.length || CD.nuvem.temCasa())) return; loja.sumiu = true; }
    copias = l;
    app.desenhar({ focar: !loja.quebrado });
  }

  CD.telaRecuperar = { procurar };
  app.registrar('recuperar', { titulo: 'Recuperar o quadro', desenhar, ligar }, {
    'recuperar-copia': (d) => { const c = copias[d.k]; voltar(c.dados, `Quadro restaurado da cópia de ${quando(c, D.hoje())}.`); },
    'recuperar-casa': async () => { avisar('Procurando a casa…', [], 20000); try { voltar(await CD.nuvem.buscar(), 'Quadro trazido da casa.'); } catch (_) { avisar('Não consegui falar com a casa agora. Confira a internet e tente de novo.', [], 9000); } },
    'defeito-baixar': async () => { const x = loja.quebrado ? { texto: loja.quebrado } : await CD.copias.defeito(); if (x) CD.ui.baixar(`casa-em-dia-com-defeito-${D.hoje()}.txt`, x.texto, 'text/plain;charset=utf-8'); else avisar('Não há arquivo com defeito guardado.'); },
    'recuperar-zero': () => confirmar('Começar do zero?', `O quadro daqui recomeça vazio.${loja.quebrado ? ' O arquivo com defeito e as cópias automáticas continuam guardados.' : ' As cópias automáticas continuam guardadas por enquanto.'}${CD.nuvem.temCasa() ? ' Este aparelho sai da casa sincronizada; os outros continuam nela.' : ''}`, 'Começar do zero', () => {
      CD.nuvem.esquecer();
      loja.repor(M.estadoInicial(D.hoje()));
      app.recomecar('');
    })
  });
})();
