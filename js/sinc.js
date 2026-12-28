/* Casa em Dia: sincronização opcional da casa. Aqui fica só a regra, sem tela e sem rede: quebrar o quadro em registros,
   perceber o que mudou neste aparelho, cifrar, trocar com a nuvem e juntar.

   Cada tarefa, conclusão, pessoa ou exceção é um registro. `vivos` guarda, de cada um, a impressão digital, a hora da última
   mudança e se ainda falta enviar: essa é a fila, e ela sobrevive a fechar o app. Quem mexeu por último em um registro vence. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const FORMATO = 7; // suba quando os registros ganharem campos: aparelho desatualizado para de sincronizar em vez de apagá-los
  const LOTE = 200;
  const LISTAS = { tarefa: 'tarefas', hist: 'historico', excecao: 'excecoes', credito: 'creditos', projeto: 'projetos', compra: 'compras', dica: 'dicas' };
  const CONJUNTOS = { mutirao: 'mutitem', saida: 'saidaitem' }; // uma lista do momento: a capa e os itens, cada um no seu registro

  /* ---------- Impressão digital: igual para o mesmo conteúdo, em qualquer ordem de campos ---------- */
  const canonico = (v) => {
    if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`;
    if (v && typeof v === 'object') return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(',')}}`;
    return JSON.stringify(v === undefined ? null : v);
  };
  function digital(v) {
    const s = canonico(v);
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return ((b >>> 0).toString(36) + (a >>> 0).toString(36)).slice(0, 12);
  }

  /* ---------- Quadro <-> registros ---------- */
  function quebrar(estado) {
    const m = new Map();
    m.set('formato', FORMATO);
    m.set('casa', { criadoEm: estado.criadoEm, minutosHome: estado.config.minutosHome });
    m.set('meta', estado.meta);
    if (estado.conquistas) m.set('conquistas', estado.conquistas);
    estado.pessoas.forEach((p, k) => m.set(`pessoa:${p.id}`, { ...p, posicao: k }));
    for (const [tipo, lista] of Object.entries(LISTAS)) for (const x of estado[lista]) m.set(`${tipo}:${x.id}`, x);
    // O tempo aprendido sai do histórico: cada aparelho faz a mesma conta, e uma resposta não disputa com quem editou a tarefa.
    for (const { real, ...t } of estado.tarefas) if (real) m.set(`tarefa:${t.id}`, t);
    for (const [nome, tipo] of Object.entries(CONJUNTOS)) {
      if (!estado[nome]) continue;
      const { itens, ...capa } = estado[nome];
      m.set(nome, capa);
      itens.forEach((i, k) => m.set(`${tipo}:${i.id}`, { ...i, posicao: k }));
    }
    return m;
  }
  /** Volta a ser quadro. O que é só deste aparelho (resumo visto, último backup, tema da casa) vem de `local`. */
  function montar(m, local, hoje) {
    const de = (tipo) => [...m].filter(([k]) => k.startsWith(`${tipo}:`)).map(([, v]) => v);
    const emOrdem = (l) => l.sort((a, b) => a.posicao - b.posicao || (a.id < b.id ? -1 : 1));
    const casa = m.get('casa') || {};
    const e = {
      ...local, criadoEm: casa.criadoEm || local.criadoEm, pessoas: emOrdem(de('pessoa')), meta: m.get('meta') || local.meta, conquistas: m.get('conquistas') || 0,
      config: { ...local.config, minutosHome: casa.minutosHome || local.config.minutosHome }
    };
    for (const [tipo, lista] of Object.entries(LISTAS)) e[lista] = de(tipo);
    for (const [nome, tipo] of Object.entries(CONJUNTOS)) e[nome] = m.get(nome) ? { ...m.get(nome), itens: emOrdem(de(tipo)) } : null;
    return CD.modelo.limparEstado(e, hoje);
  }

  /**
   * Depois de juntar: uma vez que já está no histórico não pode continuar aberta. Acontece quando um concluiu sem internet
   * enquanto o outro editava a mesma tarefa. A próxima é recalculada, e a conclusão não se perde nem se repete.
   */
  function reconciliar(estado, op) {
    const porId = new Map(estado.historico.map((h) => [h.id, h]));
    let n = 0;
    // Rotina de um dia cancelada no outro aparelho: o que nasceu aqui por causa dela volta ao lugar.
    for (const t of estado.tarefas) if (t.proxima && t.proxima.rotina && !CD.rotina.rotinas(estado, t.proxima.rotina).length) { CD.rotina.voltar(estado, t.proxima.rotina, op.hoje); n++; }
    for (const t of estado.tarefas) {
      if (CD.acoes.retomarReaberta(estado, t, op)) n++;
      for (let voltas = 0; t.proxima && voltas < 60; voltas++) {
        const h = porId.get(CD.acoes.idDaVez(t, t.proxima));
        if (!h || h.tipo === 'reaberta') break;
        if (h.tipo === 'feito' && (!t.ultima || t.ultima.data <= h.data)) t.ultima = { data: h.data, por: h.por };
        CD.acoes.agendar(estado, t, CD.acoes.seguinte(estado, t, h), op);
        n++;
      }
    }
    return n;
  }

  /* ---------- Código da casa ---------- */
  const LETRAS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // sem as que se confundem: I, L, O, U, 0 e 1
  function novoCodigo() {
    let s = '';
    while (s.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 240 && s.length < 20) s += LETRAS[b % 30]; // 98 bits
    return s;
  }
  const lerCodigo = (texto) => {
    const t = String(texto || '');
    const s = (t.includes('#casa=') ? t.split('#casa=')[1] : t).toUpperCase().replace(/[\s-]/g, '');
    return s.length === 20 && [...s].every((c) => LETRAS.includes(c)) ? s : '';
  };
  const mostrarCodigo = (c) => c.match(/.{4}/g).join('-');

  const bytes = (t) => new TextEncoder().encode(t);
  const b64 = (buf) => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  /** Do código saem duas coisas que não revelam uma à outra: a senha que o servidor confere e a chave que cifra o conteúdo. */
  async function abrirCofre(codigo) {
    const base = await crypto.subtle.importKey('raw', bytes(codigo), 'HKDF', false, ['deriveBits', 'deriveKey']);
    const com = (uso) => ({ name: 'HKDF', hash: 'SHA-256', salt: bytes('casa-em-dia'), info: bytes(uso) });
    const senha = [...new Uint8Array(await crypto.subtle.deriveBits(com('servidor'), base, 256))].map((n) => n.toString(16).padStart(2, '0')).join('');
    const chave = await crypto.subtle.deriveKey(com('conteudo'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    return {
      senha,
      // O nome do registro entra na conta: um valor não pode ser trocado de lugar no servidor sem ser notado.
      fechar: async (nome, v) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return `${b64(iv)}.${b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bytes(nome) }, chave, bytes(JSON.stringify(v))))}`; },
      abrir: async (nome, s) => { const [iv, corpo] = s.split('.').map(deB64); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: bytes(nome) }, chave, corpo))); }
    };
  }

  /* ---------- O que mudou aqui ---------- */
  const relogio = (s, agora) => agora + (s.desvio || 0);
  /** Compara o quadro com `vivos` e põe na fila o que é novo, mudou ou sumiu. Roda a cada gravação. */
  function notar(s, estado, agora = Date.now()) {
    const m = quebrar(estado);
    const marcar = (k, d) => {
      const antes = s.vivos[k];
      if (antes ? antes[0] === d : d === '') return;
      s.vivos[k] = [d, Math.max(relogio(s, agora), antes ? antes[1] + 1 : 0), 1];
    };
    for (const [k, v] of m) marcar(k, digital(v));
    for (const k of Object.keys(s.vivos)) if (!m.has(k) && !s.vivos[k][3]) marcar(k, '');
    return m;
  }
  const fila = (s) => Object.keys(s.vivos).filter((k) => s.vivos[k][2]);

  /** Envia um lote e busca o que falta, página por página. Só devolve quando tem tudo: aplicar pela metade daria tarefa sem dono. */
  async function trocarComNuvem(s, cofre, pedir, mudancas) {
    const recebidos = [];
    let { seq } = s;
    for (let pagina = 0; pagina < 200; pagina++) {
      const r = await pedir('cd_sincronizar', { senha: cofre.senha, desde: seq, aparelho: s.aparelho, mudancas: pagina ? [] : mudancas });
      s.desvio = r.agora - Date.now();
      for (const x of r.registros) recebidos.push({ chave: x.chave, quando: x.quando, valor: x.valor === null ? null : await cofre.abrir(x.chave, x.valor) });
      seq = r.seq;
      if (!r.mais) break;
    }
    const formato = recebidos.find((x) => x.chave === 'formato');
    if (formato && formato.valor > FORMATO) throw new Error('app_antigo');
    return { recebidos, seq };
  }
  /** Anota os recebidos em `vivos` e devolve só os que mudam o quadro. O que mudou aqui depois continua na fila. */
  function acolher(s, recebidos) {
    const novos = new Map();
    for (const x of recebidos) {
      const v = s.vivos[x.chave];
      const d = x.valor === null ? '' : digital(x.valor);
      if (v && v[2] && v[1] > x.quando) continue;
      if (!v || v[0] !== d) novos.set(x.chave, x.valor);
      s.vivos[x.chave] = [d, x.quando, 0];
    }
    return novos;
  }
  /**
   * O que o app ajeitou ao ler não é mudança da pessoa: só acompanha a impressão digital. E o que ele não soube usar
   * (veio de uma versão mais nova, por exemplo) fica marcado para não ser tratado como apagado aqui.
   */
  function acertar(s, novos, estado) {
    const limpo = quebrar(estado);
    for (const k of novos.keys()) {
      const v = s.vivos[k];
      if (!v[0]) continue;
      if (limpo.has(k)) v[0] = digital(limpo.get(k)); else v[3] = 1;
    }
  }

  /**
   * Uma rodada completa. `quadro`: { ler(), receber(novos) => estado }. `pedir(funcao, dados)` fala com a nuvem.
   * Devolve quantos registros de fora mudaram o quadro. Se a rede cair no meio, a fila continua, e reenviar não duplica.
   */
  async function rodada(s, cofre, quadro, pedir) {
    let total = 0;
    for (let volta = 0; volta < 100; volta++) {
      const m = notar(s, quadro.ler());
      const enviar = fila(s).slice(0, LOTE);
      const quandos = new Map(enviar.map((k) => [k, s.vivos[k][1]]));
      const mudancas = await Promise.all(enviar.map(async (k) => ({ chave: k, valor: m.has(k) ? await cofre.fechar(k, m.get(k)) : null, quando: quandos.get(k) })));
      const { recebidos, seq } = await trocarComNuvem(s, cofre, pedir, mudancas);
      notar(s, quadro.ler()); // a pessoa pode ter mexido no quadro durante a espera
      for (const [k, q] of quandos) if (s.vivos[k][1] === q) s.vivos[k][2] = 0;
      const novos = acolher(s, recebidos);
      s.seq = seq;
      if (novos.size) { total += novos.size; quadro.receber(novos); }
      if (!fila(s).length) break;
    }
    return total;
  }
  /** Primeira vez deste aparelho na casa: traz o quadro inteiro, sem enviar nada daqui. */
  async function baixar(s, cofre, pedir, local, hoje) {
    const { recebidos, seq } = await trocarComNuvem(s, cofre, pedir, []);
    const novos = acolher(s, recebidos);
    s.seq = seq;
    for (const [k, v] of novos) if (v === null) novos.delete(k);
    if (![...novos.keys()].some((k) => k.startsWith('pessoa:'))) throw new Error('casa_vazia');
    const estado = montar(novos, { ...local, boasVindas: false }, hoje);
    acertar(s, novos, estado);
    return estado;
  }
  /** Aplica registros a um quadro qualquer: o atual e também as cópias do desfazer, que assim não apagam o que chegou. */
  function aplicar(estado, novos, hoje) {
    const m = quebrar(estado);
    for (const [k, v] of novos) if (v === null) m.delete(k); else m.set(k, v);
    return montar(m, estado, hoje);
  }

  /** O app foi atualizado: pede tudo de novo, porque agora pode entender registros que antes só guardava marcados. */
  function renovar(s, versao) {
    if (s.versao === versao) return false;
    for (const k of Object.keys(s.vivos)) if (s.vivos[k][3]) delete s.vivos[k];
    Object.assign(s, { versao, seq: 0 });
    return true;
  }
  /**
   * O quadro voltou de uma cópia: o que está na casa é mais novo e vale. Tudo daqui entra na fila com a hora mais antiga possível,
   * então só completa o que faltar lá.
   */
  function recomecar(codigo, estado) {
    const s = novo(codigo);
    for (const [k, v] of quebrar(estado)) s.vivos[k] = [digital(v), 1, 1];
    return s;
  }
  const novo = (codigo) => ({ versao: CD.modelo.VERSAO_APP, codigo, aparelho: CD.modelo.novoId(), seq: 0, vivos: {}, desvio: 0, em: '' });
  CD.sinc = { FORMATO, digital, quebrar, montar, reconciliar, novoCodigo, lerCodigo, mostrarCodigo, abrirCofre, notar, fila, acertar, rodada, baixar, aplicar, renovar, recomecar, novo };
})();
