/* Casa em Dia: a casa de exemplo roda num palco à parte, em "?exemplo". Este arquivo carrega antes de todos e troca o armazenamento
   por um de memória: nada do que se faz lá chega aos dados de verdade, e tudo some ao fechar ou recarregar a página. */
(function () {
  'use strict';
  if (!new URLSearchParams(location.search).has('exemplo')) return;
  const CD = (globalThis.CD = globalThis.CD || {});
  const { getItem, setItem, removeItem } = Storage.prototype;
  const nosso = (alvo, k) => alvo === localStorage && String(k).startsWith('casa-em-dia');
  const lerReal = (k) => { try { return JSON.parse(getItem.call(localStorage, k)); } catch (_) { return null; } };
  // Do quadro de verdade, só se olha se ele existe e como a pessoa gosta da tela: tema, letra e contraste.
  const casa = lerReal('casa-em-dia') || {};
  const { perfil } = lerReal('casa-em-dia:aparelho') || {};
  const eu = (Array.isArray(casa.pessoas) ? casa.pessoas : []).find((p) => p && p.id === perfil);
  const prefs = { ...(eu && eu.prefs) };
  prefs.tema = prefs.tema || (casa.config && casa.config.tema) || 'escuro';
  CD.palco = { prefs, temCasa: casa.boasVindas === false };

  const memoria = new Map([
    ['casa-em-dia', JSON.stringify({ pessoas: [{ id: 'p1', prefs }], config: { tema: prefs.tema } })], // até o exemplo ser montado, para a tela não piscar na cor errada
    ['casa-em-dia:aparelho', JSON.stringify({ perfil: 'p1', visao: 'casa', enfeites: 99 })]
  ]);
  Storage.prototype.getItem = function (k) { return !nosso(this, k) ? getItem.call(this, k) : memoria.has(k) ? memoria.get(k) : null; };
  Storage.prototype.setItem = function (k, v) { if (nosso(this, k)) memoria.set(k, String(v)); else setItem.call(this, k, v); };
  Storage.prototype.removeItem = function (k) { if (nosso(this, k)) memoria.delete(k); else removeItem.call(this, k); };
  addEventListener('storage', (ev) => ev.stopImmediatePropagation(), true); // o que muda na casa de verdade, em outra aba, não é daqui
})();
