/* Casa em Dia: de quem é a tela. Qual tema vale para cada perfil, o que é "meu" e o recorte das estatísticas.
   Só regra, sem tela: é o primeiro a carregar, porque o tema é aplicado antes do primeiro desenho. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  /** Tema vazio: vale o tema da casa, até a pessoa escolher o dela. */
  const PREFS = { tema: '', fonte: 'normal', contraste: false, claroDe: '07:00', claroAte: '18:00', perguntarTempo: true };
  const FONTES = { normal: 'Normal', grande: 'Grande', enorme: 'Muito grande' };
  const TODOS = 'casa'; // o aparelho é da casa (um tablet na sala), e não de uma pessoa

  function prefsDe(estado, perfil) {
    const p = ((estado && estado.pessoas) || []).find((x) => x.id === perfil);
    const r = { ...PREFS, ...(p && p.prefs) };
    r.tema = r.tema || (estado && estado.config && estado.config.tema) || 'escuro';
    return r;
  }
  const emMinutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  /** Tela clara agora? `minutos` do dia e o que o sistema prefere vêm de fora. */
  function claro(prefs, minutos, sistemaClaro) {
    if (prefs.tema === 'auto') return sistemaClaro;
    if (prefs.tema !== 'hora') return prefs.tema === 'claro';
    const [de, ate] = [emMinutos(prefs.claroDe), emMinutos(prefs.claroAte)];
    return de <= ate ? minutos >= de && minutos < ate : minutos >= de || minutos < ate;
  }

  /** O perfil deste aparelho, se ainda existe. Com uma pessoa só, nem precisa perguntar. */
  function perfilValido(estado, guardado) {
    const l = estado.pessoas.filter((p) => p.ativa);
    if (l.length === 1) return l[0].id;
    return guardado === TODOS || l.some((p) => p.id === guardado) ? guardado : '';
  }
  /** Minha, de nós dois ou ainda de ninguém. */
  const minha = (resp, eu) => !eu || !resp.length || resp.includes(eu);
  /** O quadro visto por uma pessoa. O que foi feito junto conta só a parte dela. */
  function recorte(estado, eu) {
    if (!eu) return estado;
    return {
      ...estado,
      tarefas: estado.tarefas.filter((t) => t.proxima && t.proxima.resp.includes(eu)),
      historico: estado.historico.filter((h) => (h.por.length ? h.por : h.resp).includes(eu)).map((h) => (h.por.length > 1 ? { ...h, por: [eu] } : h))
    };
  }

  /** Embaralha o PIN para ele não aparecer escrito no backup. É trava contra toque errado, não segurança. */
  function embaralharPin(id, pin) {
    let h = 2166136261;
    for (const c of `${id}:${pin}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return h.toString(36);
  }
  const pinValido = (v) => /^\d{4}$/.test(v);

  CD.perfis = { PREFS, FONTES, TODOS, prefsDe, claro, perfilValido, minha, recorte, embaralharPin, pinValido };
})();
