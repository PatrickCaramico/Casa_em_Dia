/* Casa em Dia: cópias automáticas do quadro, uma por dia, das últimas três datas de uso. Ficam em outro lugar do navegador (IndexedDB):
   se o quadro guardado estragar, elas não estragam junto. Não saem do aparelho e não têm as fotos. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const BANCO = 'casa-em-dia-copias';
  const QUANTAS = 3;
  const DEFEITO = 'defeito'; // o último conteúdo que não pôde ser lido, para diagnóstico
  let aberto = null;

  const abrir = () => (aberto = aberto || new Promise((ok, falha) => {
    const p = indexedDB.open(BANCO, 1);
    p.onupgradeneeded = () => p.result.createObjectStore('copias', { keyPath: 'dia' });
    p.onsuccess = () => ok(p.result);
    p.onerror = () => { aberto = null; falha(p.error); };
  }));
  async function pedir(modo, fazer) {
    const banco = await abrir();
    return new Promise((ok, falha) => {
      const t = banco.transaction('copias', modo);
      const r = fazer(t.objectStore('copias'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => falha(t.error);
    });
  }
  /** No exemplo e na visita a uma versão antiga, o quadro aberto não é o de verdade. */
  const vale = () => !CD.palco && !globalThis.CDVisita;
  const datas = (l) => l.filter((x) => x.dia !== DEFEITO).sort((a, b) => (a.dia < b.dia ? 1 : -1));

  /** A de hoje é refeita a cada vez; as mais velhas saem. Sem espaço ou sem IndexedDB, o app segue sem ela. */
  async function guardar(estado, hoje) {
    if (!vale() || estado.boasVindas || CD.loja.quebrado) return false;
    try {
      const texto = JSON.stringify(estado);
      await pedir('readwrite', (s) => {
        s.put({ dia: hoje, em: new Date().toISOString(), texto });
        const todas = s.getAllKeys();
        todas.onsuccess = () => { for (const k of todas.result.filter((x) => x !== DEFEITO).sort().reverse().slice(QUANTAS)) s.delete(k); };
        return todas;
      });
      return true;
    } catch (_) { return false; }
  }
  const lerTudo = async () => { try { return vale() ? await pedir('readonly', (s) => s.getAll()) : []; } catch (_) { return []; } };
  /** Da mais nova para a mais antiga, só as que abrem: { dia, em, dados }. */
  async function lista(hoje) {
    return datas(await lerTudo()).map((x) => ({ dia: x.dia, em: x.em, dados: CD.modelo.ler(x.texto, hoje) })).filter((x) => x.dados);
  }
  const guardarDefeito = async (texto) => { try { if (vale()) await pedir('readwrite', (s) => s.put({ dia: DEFEITO, em: new Date().toISOString(), texto })); } catch (_) { /* a cópia em localStorage continua lá */ } };
  const defeito = async () => (await lerTudo()).find((x) => x.dia === DEFEITO) || null;
  const apagar = async () => { try { if (vale()) await pedir('readwrite', (s) => s.clear()); } catch (_) { /* não havia cópias */ } };

  CD.copias = { QUANTAS, guardar, lista, guardarDefeito, defeito, apagar };
})();
