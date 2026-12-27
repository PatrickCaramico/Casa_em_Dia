/* Casa em Dia: roda antes de tudo numa versão arquivada. Ela lê uma cópia do quadro e nada do que grava chega aos dados de verdade.
   A cópia vive na sessão da aba: some ao fechar, e recarregar a página continua a visita. */
(function () {
  'use strict';
  const versao = document.currentScript.dataset.versao;
  globalThis.CDVisita = { versao };
  const { getItem, setItem, removeItem } = Storage.prototype;
  const APAGADO = '\u0000';
  const memoria = new Map(); // quando a sessão está cheia ou bloqueada
  const nosso = (alvo, k) => alvo === localStorage && String(k).startsWith('casa-em-dia');
  const chave = (k) => `visita:${versao}:${k}`;
  const escrever = (k, v) => { try { setItem.call(sessionStorage, chave(k), v); memoria.delete(k); } catch (_) { memoria.set(k, v); } };
  const copia = (k) => { if (memoria.has(k)) return memoria.get(k); try { return getItem.call(sessionStorage, chave(k)); } catch (_) { return null; } };
  Storage.prototype.getItem = function (k) {
    if (!nosso(this, k)) return getItem.call(this, k);
    const v = copia(k);
    return v === null ? getItem.call(this, k) : v === APAGADO ? null : v;
  };
  Storage.prototype.setItem = function (k, v) { if (nosso(this, k)) escrever(k, String(v)); else setItem.call(this, k, v); };
  Storage.prototype.removeItem = function (k) { if (nosso(this, k)) escrever(k, APAGADO); else removeItem.call(this, k); };
  // As fotos aparecem, mas não mudam: toda gravação vira leitura e falha com o aviso normal do app.
  const { transaction } = IDBDatabase.prototype;
  IDBDatabase.prototype.transaction = function (lojas) { return transaction.call(this, lojas, 'readonly'); };
  // Versão antiga não instala o próprio modo offline nem fala com a internet.
  Object.defineProperty(navigator, 'serviceWorker', { value: undefined });
  const buscar = globalThis.fetch;
  globalThis.fetch = (alvo, ...resto) => (new URL(alvo.url || alvo, location.href).origin === location.origin ? buscar(alvo, ...resto) : Promise.reject(new Error('visita')));

  const estilo = `#faixa-visita{position:fixed;inset:0 0 auto;z-index:40;height:52px;display:flex;align-items:center;justify-content:center;gap:14px;padding:0 14px;background:#ffc65c;color:#0b0a1a;font:600 15px/1.25 system-ui,sans-serif}
    #faixa-visita button{flex:none;min-height:38px;padding:0 14px;border:0;border-radius:10px;background:#0b0a1a;color:#fff;font:inherit;cursor:pointer}#faixa-visita button:focus-visible{outline:3px solid #0b0a1a;outline-offset:2px}
    body{padding-top:52px}#topo{top:52px!important}@media(min-width:900px){#menu{top:52px!important}}
    #cortina-visita{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:#0a0b1a;color:#eef0ff;font:600 20px system-ui,sans-serif}
    @media(prefers-reduced-motion:no-preference){#cortina-visita{animation:cv .3s}@keyframes cv{from{opacity:0}}}`;
  addEventListener('DOMContentLoaded', () => {
    document.head.insertAdjacentHTML('beforeend', `<style>${estilo}</style>`);
    document.body.insertAdjacentHTML('afterbegin', `<aside id="faixa-visita" aria-label="Visita a uma versão antiga"><span>Visitando a ${versao}. Nada aqui é gravado.</span><button type="button">Voltar para a atual</button></aside>`);
    document.querySelector('#faixa-visita button').addEventListener('click', () => {
      try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('visita:')) removeItem.call(sessionStorage, k); } catch (_) { /* nada guardado */ }
      document.body.insertAdjacentHTML('beforeend', '<div id="cortina-visita" role="status">Voltando para a versão atual…</div>');
      setTimeout(() => { location.href = location.protocol === 'file:' ? '../../index.html' : '../../'; }, 500);
    });
  });
})();
