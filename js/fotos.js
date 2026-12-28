/* Casa em Dia: fotos de antes e depois dos projetos e, se a pessoa quiser, de tarefas feitas. Comprimidas aqui mesmo e guardadas no IndexedDB, só neste aparelho. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const BANCO = 'casa-em-dia-fotos';
  const LADO = 1280;
  let aberto = null;
  /** Na casa de exemplo as fotos vivem na memória: nem aparecem as de verdade, nem ficam as de lá. */
  const memoria = CD.palco && new Map();
  const deMentira = memoria && { put: (v, k) => { memoria.set(k, v); return {}; }, get: (k) => ({ result: memoria.get(k) }), delete: (k) => { memoria.delete(k); return {}; }, clear: () => { memoria.clear(); return {}; }, getAllKeys: () => ({ result: [...memoria.keys()] }) };

  const abrir = () => (aberto = aberto || new Promise((ok, falha) => {
    const p = indexedDB.open(BANCO, 1);
    p.onupgradeneeded = () => p.result.createObjectStore('fotos');
    p.onsuccess = () => ok(p.result);
    p.onerror = () => { aberto = null; falha(p.error); };
  }));
  async function pedir(modo, fazer) {
    if (memoria) return fazer(deMentira).result;
    const banco = await abrir();
    return new Promise((ok, falha) => {
      const t = banco.transaction('fotos', modo);
      const r = fazer(t.objectStore('fotos'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => falha(t.error);
    });
  }
  async function comprimir(arquivo) {
    const url = URL.createObjectURL(arquivo);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const escala = Math.min(1, LADO / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * escala);
      c.height = Math.round(img.naturalHeight * escala);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error('foto'))), 'image/jpeg', 0.8));
    } finally { URL.revokeObjectURL(url); }
  }

  const chave = (projeto, lado) => `${projeto}:${lado}`;
  CD.fotos = {
    comprimir,
    /** Põe uma foto já comprimida, ou tira (sem `foto`): é o que o desfazer usa. */
    repor: (projeto, lado, foto) => pedir('readwrite', (s) => (foto ? s.put(foto, chave(projeto, lado)) : s.delete(chave(projeto, lado)))),
    guardar: async (projeto, lado, arquivo) => { const b = await comprimir(arquivo); await pedir('readwrite', (s) => s.put(b, chave(projeto, lado))); },
    ler: (projeto, lado) => pedir('readonly', (s) => s.get(chave(projeto, lado))),
    apagar: (projeto, lado) => pedir('readwrite', (s) => s.delete(chave(projeto, lado))),
    chaves: () => pedir('readonly', (s) => s.getAllKeys()),
    apagarTudo: () => pedir('readwrite', (s) => s.clear())
  };
})();
