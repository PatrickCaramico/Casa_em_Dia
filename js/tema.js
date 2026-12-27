/* Casa em Dia: aplica o tema antes do primeiro desenho, para a tela não piscar na cor errada. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const claroNoSistema = matchMedia('(prefers-color-scheme: light)');
  let escolhido = 'escuro';
  function aplicar(tema) {
    escolhido = tema || 'escuro';
    const claro = escolhido === 'claro' || (escolhido === 'auto' && claroNoSistema.matches);
    document.documentElement.dataset.tema = claro ? 'claro' : 'escuro';
    document.querySelector('meta[name="theme-color"]').content = claro ? '#f5f2fc' : '#0a0b1a';
  }
  claroNoSistema.addEventListener('change', () => aplicar(escolhido));
  let salvo = '';
  try { salvo = JSON.parse(localStorage.getItem('casa-em-dia')).config.tema; } catch (_) { /* primeira visita */ }
  aplicar(salvo);
  CD.tema = { aplicar, atual: () => document.documentElement.dataset.tema };
})();
