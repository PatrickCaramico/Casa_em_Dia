/* Casa em Dia: aplica tema, tamanho da letra e contraste do perfil antes do primeiro desenho, para a tela não piscar na cor errada. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const claroNoSistema = matchMedia('(prefers-color-scheme: light)');
  const raiz = document.documentElement;
  let prefs = CD.perfis.prefsDe(null, '');
  function conferir() {
    const d = new Date();
    const claro = CD.perfis.claro(prefs, d.getHours() * 60 + d.getMinutes(), claroNoSistema.matches);
    const antes = raiz.dataset.tema;
    raiz.dataset.tema = claro ? 'claro' : 'escuro';
    document.querySelector('meta[name="theme-color"]').content = claro ? '#f5f2fc' : '#0a0b1a';
    if (antes !== raiz.dataset.tema && CD.tema && CD.tema.aoVirar) CD.tema.aoVirar();
  }
  function aplicar(novas) {
    prefs = novas;
    raiz.dataset.fonte = prefs.fonte;
    raiz.dataset.contraste = prefs.contraste ? 'alto' : 'normal';
    conferir();
  }
  claroNoSistema.addEventListener('change', conferir);
  setInterval(conferir, 30000); // o tema por horário vira sozinho
  const guardado = (chave) => { try { return JSON.parse(localStorage.getItem(chave)); } catch (_) { return null; } };
  aplicar(CD.perfis.prefsDe(guardado('casa-em-dia'), (guardado('casa-em-dia:aparelho') || {}).perfil));
  CD.tema = { aplicar, atual: () => raiz.dataset.tema, aoVirar: null };
})();
