/* Casa em Dia: o que mudou em cada versão, a visita às antigas e o aviso de versão nova.
   A lista vem do CHANGELOG.md (js/versoes.js, gerado por npm run marca). */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const { esc, botao, janela, avisar, $ } = CD.ui;
  const { VERSAO_APP } = CD.modelo;
  const visita = globalThis.CDVisita; // existe quando esta cópia é uma versão arquivada, aberta de dentro de versoes/
  const raiz = visita ? '../../' : '';
  const peloArquivo = location.protocol === 'file:';
  const numero = (v) => v.split('.').reduce((s, n) => s * 1000 + Number(n), 0);
  let atualizar = null;
  let novidades = [];

  const item = (v) => {
    const aqui = v.versao === VERSAO_APP;
    const nova = numero(v.versao) > numero(VERSAO_APP);
    return `<li${aqui ? ' class="aqui"' : ''}><div class="v-topo"><h3>${v.versao}</h3><time>${v.data}</time>${aqui ? '<span class="selo">Você está aqui</span>' : ''}</div>
      <ul>${v.mudancas.map((m) => `<li>${m.t ? `<b>${esc(m.t)}</b> ` : ''}${esc(m.d)}</li>`).join('')}</ul>
      ${aqui || nova ? '' : botao(`Visitar a ${v.versao}`, 'visitar', { versao: v.versao }, { icone: 'relogioVolta' })}</li>`;
  };
  function abrir() {
    const lista = [...novidades, ...globalThis.CD_VERSOES];
    janela({
      titulo: 'Versões', classe: 'gaveta larga',
      corpo: `${atualizar ? `<div class="linha">${botao(`Atualizar${novidades.length ? ` para a ${novidades[0].versao}` : ' agora'}`, 'versao-atualizar', {}, { icone: 'baixar', classe: 'forte' })}</div>` : ''}<ol class="versoes">${lista.map(item).join('')}</ol>`
    });
  }

  /** Cortina curta entre versões: a casa apaga e acende as luzes. */
  function viajar(texto, url) {
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    CD.ui.fecharJanela();
    document.body.insertAdjacentHTML('beforeend', `<div id="viagem" role="status"><div>${CD.casa.desenhar(['ciano', 'roxo', 'ciano', 'roxo', 'roxo', 'ciano', 'roxo', 'ciano'])}<p>${esc(texto)}</p></div></div>`);
    setTimeout(() => { location.href = url; }, calmo ? 200 : 1300);
  }
  addEventListener('pageshow', (ev) => { const v = $('#viagem'); if (ev.persisted && v) v.remove(); });

  async function visitar(versao) {
    const url = `${raiz}versoes/${versao}/index.html`;
    try { if (!peloArquivo && !(await fetch(url)).ok) throw new Error('fora'); } catch (_) {
      return avisar(navigator.onLine ? 'Esta versão não está neste endereço.' : 'Sem internet: esta versão ainda não foi aberta neste aparelho.');
    }
    janela({
      titulo: `Visitar a versão ${versao}?`, classe: 'curta', rotulo: 'Visitar',
      corpo: '<p>Ela abre com uma <b>cópia</b> do quadro de vocês, só para olhar e experimentar.</p><p class="dica">Nada do que você fizer lá é gravado, porque a versão antiga não conhece tudo que existe agora. Ao voltar, está tudo como você deixou.</p>',
      rodape: '<button type="button" class="b sutil" data-fechar>Ficar aqui</button>',
      enviar: () => {
        try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('visita:')) sessionStorage.removeItem(k); } catch (_) { /* sem sessão guardada */ }
        setTimeout(() => viajar(`Voltando para a versão ${versao}…`, url));
      }
    });
  }

  /** O que traz a versão que está esperando, lido do que ela já guardou no aparelho. */
  async function lerNovidades() {
    for (const nome of await caches.keys()) {
      if (!nome.startsWith('casa-em-dia-')) continue;
      const r = await (await caches.open(nome)).match('js/versoes.js');
      if (!r) continue;
      const t = await r.text();
      const lista = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)).filter((v) => numero(v.versao) > numero(VERSAO_APP));
      if (lista.length) return lista;
    }
    return [];
  }
  async function oferecer(fazer) {
    atualizar = fazer;
    try { novidades = await lerNovidades(); } catch (_) { novidades = []; }
    selo();
    const itens = novidades.flatMap((v) => v.mudancas.map((m) => m.t || m.d));
    const mais = itens.length > 4 ? [`e mais ${itens.length - 4}`] : [];
    avisar(novidades.length ? `Chegou a versão ${novidades[0].versao}. Seus dados continuam aqui.` : 'Tem uma versão nova do Casa em Dia, com pequenos ajustes. Seus dados continuam aqui.',
      [...(novidades.length ? [{ rotulo: 'Ver tudo', fazer: abrir }] : []), { rotulo: 'Depois', fazer: () => {} }, { rotulo: 'Atualizar', fazer }], 60000, [...itens.slice(0, 4), ...mais]);
  }
  function selo() {
    const b = $('#versao');
    b.innerHTML = `${VERSAO_APP}${atualizar ? '<i></i>' : ''}`;
    b.setAttribute('aria-label', `Versões do aplicativo: você está na ${VERSAO_APP}${atualizar ? ', há uma nova' : ''}`);
  }
  selo();

  CD.telaVersoes = { oferecer };
  CD.app.registrar('', null, {
    versoes: abrir, visitar: (d) => visitar(d.versao),
    'versao-atualizar': () => { CD.ui.fecharJanela(); atualizar(); }
  });
})();
