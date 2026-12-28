/* Casa em Dia: liga este aparelho à nuvem da casa. Desligado por padrão: sem uma casa criada ou aberta aqui, nada sai do aparelho.
   A regra de juntar está em js/sinc.js; aqui ficam a conexão, a hora de sincronizar e as cópias de segurança. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const { loja, sinc } = CD;
  const CHAVE = 'casa-em-dia:sinc'; // fora do quadro e do backup: o código da casa vale como senha
  const COPIA = 'casa-em-dia:antes-da-casa'; // o quadro que estava aqui antes de entrar numa casa
  const A_CADA = 30000;
  const { url = '', chave = '' } = globalThis.CD_NUVEM || {};

  function chaveSecreta(k) {
    if (/^sb_secret_/.test(k)) return true;
    try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (_) { return false; }
  }
  const endereco = String(url).trim().replace(/\/+$/, '');
  /** Este site tem nuvem? Numa visita a versão antiga ou na casa de exemplo, nunca: aquilo não pode sair do lugar. */
  const disponivel = /^https:\/\/[\w-]+\.supabase\.co$/.test(endereco) && !!chave && !chaveSecreta(chave) && !globalThis.CDVisita && !CD.palco && !!(globalThis.crypto && crypto.subtle);

  const nuvem = { disponivel, s: null, situacao: 'parada', erro: '', aoMudar: () => {}, aoPerder: () => {} };
  let cofre = null;
  let relogio = 0;
  let andando = null;
  let recebendo = false;

  function ler() {
    try { const s = JSON.parse(localStorage.getItem(CHAVE)); return s && sinc.lerCodigo(s.codigo) && s.vivos ? s : null; } catch (_) { return null; }
  }
  function guardar() {
    try { if (nuvem.s) localStorage.setItem(CHAVE, JSON.stringify(nuvem.s)); else localStorage.removeItem(CHAVE); } catch (_) { loja.aoFalhar(); }
  }
  function situar(situacao, erro = '') { nuvem.situacao = situacao; nuvem.erro = erro; nuvem.aoMudar(); }

  async function pedir(funcao, dados) {
    const cabecalhos = { apikey: chave, 'Content-Type': 'application/json' };
    if (chave.startsWith('eyJ')) cabecalhos.Authorization = `Bearer ${chave}`; // chave pública no formato antigo
    let r;
    try {
      r = await fetch(`${endereco}/rest/v1/rpc/${funcao}`, { method: 'POST', headers: cabecalhos, body: JSON.stringify(dados), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) });
    } catch (_) { throw new Error('sem_rede'); }
    const corpo = await r.json().catch(() => ({}));
    if (r.ok) return corpo;
    const conhecido = ['casa_inexistente', 'muitas_casas', 'casa_cheia', 'pedido_invalido', 'senha_invalida'].find((x) => String(corpo.message).includes(x));
    throw new Error(conhecido || (r.status === 404 ? 'sem_sql' : 'fora_do_ar'));
  }

  /* ---------- Sincronizar ---------- */
  const quadro = {
    ler: () => loja.estado,
    receber: (novos) => {
      const op = loja.op();
      const estado = sinc.aplicar(loja.estado, novos, op.hoje);
      sinc.acertar(nuvem.s, novos, estado);
      sinc.reconciliar(estado, op);
      recebendo = true;
      try { loja.receber(estado, (x) => sinc.aplicar(x, novos, op.hoje)); } finally { recebendo = false; }
      if (sinc.fila(nuvem.s).length) agendar(0); // o que foi reconciliado também precisa ir
    }
  };
  /** Uma aba por vez: duas enviando juntas gastariam a rede à toa. */
  const sozinho = (fazer) => (navigator.locks ? navigator.locks.request(CHAVE, fazer) : fazer());
  function sincronizar() {
    clearTimeout(relogio);
    // Sem quadro aqui (danificado, ou limpo pelo navegador), enviar agora diria à casa que tudo foi apagado.
    if (!nuvem.s || !disponivel || loja.quebrado || loja.estado.boasVindas) return Promise.resolve(false);
    andando = andando || (async () => {
      situar('andando');
      try {
        await sozinho(async () => {
          const s = nuvem.s;
          if (!s) return;
          const salvo = ler(); // outra aba pode ter andado na frente
          if (salvo && salvo.codigo === s.codigo && salvo.seq > s.seq) Object.assign(s, salvo);
          cofre = cofre || await sinc.abrirCofre(s.codigo);
          await sinc.rodada(s, cofre, quadro, pedir);
          if (nuvem.s !== s) return;
          s.em = new Date().toISOString();
          guardar();
        });
        situar('em dia');
        return true;
      } catch (e) {
        if (nuvem.s) guardar();
        if (e.message === 'casa_inexistente') { soltar(); nuvem.aoPerder(); return false; }
        situar(e.message === 'sem_rede' ? 'sem rede' : 'erro', e.message);
        return false;
      } finally { andando = null; }
    })();
    return andando;
  }
  function agendar(espera = 1500) {
    clearTimeout(relogio);
    if (nuvem.s) relogio = setTimeout(sincronizar, espera);
  }
  function soltar() {
    clearTimeout(relogio);
    nuvem.s = null;
    cofre = null;
    guardar();
    situar('parada');
  }

  /* ---------- Criar, entrar, sair ---------- */
  async function criar() {
    const codigo = sinc.novoCodigo();
    const novo = await sinc.abrirCofre(codigo);
    await pedir('cd_criar', { senha: novo.senha });
    nuvem.s = sinc.novo(codigo);
    cofre = novo;
    guardar();
    return sincronizar();
  }
  /** Busca o quadro da casa sem mudar nada aqui. Quem chama mostra o que veio e decide. */
  async function espiar(codigo) {
    const s = sinc.novo(codigo);
    const c = await sinc.abrirCofre(codigo);
    const estado = await sinc.baixar(s, c, pedir, loja.estado, loja.op().hoje);
    return { s, cofre: c, estado };
  }
  /** `juntar`: leva também o que só existe neste aparelho. O quadro de antes fica guardado de qualquer jeito. */
  function entrar(achado, juntar) {
    const antes = loja.estado;
    if (!antes.boasVindas) { try { localStorage.setItem(COPIA, JSON.stringify(antes)); } catch (_) { throw new Error('sem_espaco'); } }
    nuvem.s = achado.s;
    cofre = achado.cofre;
    loja.pilha = [];
    loja.receber(juntar ? CD.modelo.juntar(achado.estado, antes).dados : achado.estado, (x) => x);
    guardar();
    return sincronizar();
  }
  /** Depois de recuperar o quadro de uma cópia: a casa manda, e daqui só vai o que ela não tem. */
  function recomecar(estado) {
    const s = ler();
    if (!s) return;
    nuvem.s = sinc.recomecar(s.codigo, estado);
    guardar();
    nuvem.s = null;
  }
  /** O quadro inteiro que está na casa deste aparelho, para quem perdeu o daqui. */
  const buscar = async () => (await espiar(ler().codigo)).estado;
  const copia = () => { try { return JSON.parse(localStorage.getItem(COPIA)); } catch (_) { return null; } };
  function descartarCopia() { localStorage.removeItem(COPIA); }
  async function apagarDaNuvem() {
    const { senha } = cofre || await sinc.abrirCofre(nuvem.s.codigo);
    try { await pedir('cd_apagar', { senha }); } catch (e) { if (e.message !== 'casa_inexistente') throw e; }
    soltar();
  }

  /* ---------- Quando sincronizar ---------- */
  function iniciar() {
    if (!disponivel) return;
    nuvem.s = ler();
    if (nuvem.s && sinc.renovar(nuvem.s, CD.modelo.VERSAO_APP)) guardar();
    // Anota na hora da mudança, mesmo sem internet: é essa hora que decide quem mexeu por último.
    loja.aoGravar = () => {
      if (!nuvem.s || loja.estado.boasVindas) return;
      sinc.notar(nuvem.s, loja.estado);
      guardar();
      if (!recebendo && sinc.fila(nuvem.s).length) agendar();
    };
    addEventListener('online', () => agendar(0));
    addEventListener('offline', () => { if (nuvem.s) situar('sem rede'); });
    document.addEventListener('visibilitychange', () => agendar(document.hidden ? 0 : 200));
    addEventListener('storage', (ev) => {
      if (ev.key !== CHAVE) return;
      const s = ler();
      if (!s || !nuvem.s || s.codigo !== nuvem.s.codigo) { nuvem.s = s; cofre = null; } else if (!andando) Object.assign(nuvem.s, s);
      nuvem.aoMudar();
    });
    setInterval(() => { if (!document.hidden && navigator.onLine) sincronizar(); }, A_CADA);
    agendar(0);
  }
  const link = () => `${location.href.split('#')[0]}#casa=${nuvem.s.codigo}`;

  CD.nuvem = Object.assign(nuvem, { iniciar, sincronizar, criar, espiar, entrar, sair: soltar, apagarDaNuvem, copia, descartarCopia, recomecar, buscar, temCasa: () => disponivel && !!ler(), esquecer: () => localStorage.removeItem(CHAVE), link, esperando: () => (nuvem.s ? sinc.fila(nuvem.s).length : 0) });
})();
