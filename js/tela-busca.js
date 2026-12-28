/* Casa em Dia: a janela da busca (Ctrl+K) e os atalhos da lista: arrastar no celular, setas e letras no teclado. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const { esc, $, $$, janela } = CD.ui;
  const { loja, app } = CD;

  /* ---------- Busca ---------- */
  const DICA = `<div class="busca-dica"><p>Procure uma tarefa, um projeto, um item do mercado ou uma tela.</p>
    <dl class="teclas"><div><dt><kbd>Ctrl</kbd> <kbd>K</kbd></dt><dd>abre esta busca</dd></div><div><dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>andam pelas tarefas de Hoje</dd></div><div><dt><kbd>Enter</kbd></dt><dd>abre as opções da tarefa</dd></div><div><dt><kbd>C</kbd></dt><dd>conclui a tarefa em foco</dd></div><div><dt><kbd>A</kbd></dt><dd>adia para amanhã</dd></div></dl></div>`;
  function abrir() {
    if (document.body.classList.contains('chegando')) return;
    let achados = [];
    janela({
      titulo: 'Buscar', classe: 'gaveta busca-j',
      corpo: `<label class="campo"><span class="so-leitor">O que você procura</span><input type="search" id="busca-termo" autocomplete="off" enterkeyhint="go" placeholder="Ex.: banheiro, backup, café"></label>
        <p class="so-leitor" role="status" id="busca-n"></p><div id="busca-r">${DICA}</div>`,
      ligar: (el) => {
        const campo = $('#busca-termo', el);
        const lista = $('#busca-r', el);
        const ir = (k) => {
          const x = achados[k];
          if (!x) return;
          CD.ui.fecharJanela();
          if (x.acao === 'ir') location.hash = x.dados.tela; else app.acoes[x.acao](x.dados);
        };
        campo.addEventListener('input', () => {
          const grupos = CD.busca.buscar(loja.estado, campo.value, loja.op().hoje, app.menu());
          achados = grupos.flatMap((g) => g.itens);
          let k = 0;
          $('#busca-n', el).textContent = campo.value.trim() ? CD.resumos.plural(achados.length, 'resultado', 'resultados') : '';
          lista.innerHTML = !campo.value.trim() ? DICA : !achados.length ? '<p class="folga">Nada com esse nome.</p>'
            : grupos.map((g) => `<h3>${g.grupo}</h3><ul class="achados">${g.itens.map((x) => `<li><button type="button" data-achado="${k++}"><b>${esc(x.nome)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</button></li>`).join('')}</ul>`).join('');
        });
        lista.addEventListener('click', (ev) => { const b = ev.target.closest('[data-achado]'); if (b) ir(b.dataset.achado); });
        el.addEventListener('keydown', (ev) => {
          if (ev.target === campo && ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); ir(0); return; }
          if (!['ArrowDown', 'ArrowUp'].includes(ev.key)) return;
          const l = [campo, ...$$('[data-achado]', el)];
          const k = l.indexOf(document.activeElement);
          if (k < 0) return;
          ev.preventDefault();
          l[Math.min(l.length - 1, Math.max(0, k + (ev.key === 'ArrowDown' ? 1 : -1)))].focus();
        });
        campo.focus();
      }
    });
  }

  /* ---------- Teclado ---------- */
  const amanha = () => D.somar(D.hoje(), 1);
  document.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'k') { ev.preventDefault(); abrir(); return; }
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing || $('dialog.janela')) return;
    // As letras só valem com o foco em uma tarefa: fora dela, o teclado é do navegador e do leitor de tela.
    const li = ev.target.closest && ev.target.closest('.tarefa');
    if (!li || !li.dataset.id) return;
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      const l = $$('.tarefa', li.closest('dialog') || $('#tela')).filter((x) => x.offsetParent);
      const alvo = l[l.indexOf(li) + (ev.key === 'ArrowDown' ? 1 : -1)];
      ev.preventDefault();
      if (alvo) { $('.t-nome', alvo).focus(); alvo.scrollIntoView({ block: 'nearest' }); }
    } else if (!ev.repeat && ev.key.toLowerCase() === 'c' && $('.feito', li)) { ev.preventDefault(); app.acoes.feito({ id: li.dataset.id }); }
    else if (!ev.repeat && ev.key.toLowerCase() === 'a') { ev.preventDefault(); app.acoes.adiar({ id: li.dataset.id, data: amanha() }); }
  });

  /* ---------- Arrastar: direita conclui, esquerda adia para amanhã ---------- */
  const PASSO = 96; // quanto arrastar para valer
  const BORDA = 24; // perto da borda da tela, o gesto é do sistema (voltar)
  let g = null;
  const tela = $('#tela');
  function soltar(fazer) {
    const { li, id, x } = g;
    g = null;
    li.classList.remove('puxando', 'valeu');
    li.style.removeProperty('--x');
    delete li.dataset.dica;
    if (!fazer || Math.abs(x) < PASSO) return;
    if (x > 0) app.acoes.feito({ id }); else app.acoes.adiar({ id, data: amanha() });
  }
  tela.addEventListener('pointerdown', (ev) => {
    const li = ev.target.closest('.tarefa');
    if (g) { if (g.li.isConnected) soltar(false); g = null; }
    if (!li || !ev.isPrimary || ev.pointerType === 'mouse' || ev.clientX < BORDA || ev.clientX > innerWidth - BORDA) return;
    g = { li, id: li.dataset.id, ponteiro: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: 0, indo: false };
  });
  tela.addEventListener('pointermove', (ev) => {
    if (!g || ev.pointerId !== g.ponteiro) return;
    const [dx, dy] = [ev.clientX - g.x0, ev.clientY - g.y0];
    if (!g.indo) {
      if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) { g = null; return; } // está rolando a página
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      g.indo = true;
      try { g.li.setPointerCapture(ev.pointerId); } catch (_) { /* o toque já acabou */ }
      g.li.classList.add('puxando');
    }
    g.x = dx;
    g.li.style.setProperty('--x', `${Math.max(-150, Math.min(150, dx))}px`);
    g.li.dataset.dica = dx > 0 ? 'Feito' : 'Amanhã';
    g.li.classList.toggle('valeu', Math.abs(dx) >= PASSO);
  });
  tela.addEventListener('pointerup', (ev) => {
    if (!g || ev.pointerId !== g.ponteiro) return;
    if (!g.indo) { g = null; return; }
    // O toque que arrastou não pode também abrir a tarefa.
    const engolir = (c) => { c.preventDefault(); c.stopPropagation(); };
    addEventListener('click', engolir, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', engolir, true), 60);
    if (g.li.isConnected) soltar(true); else g = null;
  });
  tela.addEventListener('pointercancel', () => { if (g && g.indo && g.li.isConnected) soltar(false); g = null; });

  app.registrar('', null, { buscar: abrir });
})();
