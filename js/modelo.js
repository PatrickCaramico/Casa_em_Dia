/* Casa em Dia: formato dos dados, valores iniciais, limpeza do que vem de fora e backup.
   Tudo que é lido (do navegador ou de um arquivo) passa por limparEstado: nada desconhecido chega às telas. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { JANELAS, EXCECOES, rotinaModelo } = CD.disponibilidade;

  const VERSAO_APP = '1.9.0';
  const VERSAO_DADOS = 1; // ao mudar o formato, suba e acrescente a conversão em MIGRACOES
  const MIGRACOES = {};
  const MARCA = 'casa-em-dia';

  const COMODOS = { cozinha: 'Cozinha', banheiro: 'Banheiro', sala: 'Sala', quarto: 'Quarto', lavanderia: 'Lavanderia', geral: 'Geral' };
  const ESFORCOS = { leve: 'Leve', medio: 'Médio', pesado: 'Pesado' };
  const CORES = { ciano: 'Ciano', roxo: 'Roxo', ambar: 'Âmbar', rosa: 'Rosa', verde: 'Verde', azul: 'Azul' };
  const TEMAS = ['escuro', 'claro', 'auto', 'hora'];
  const MAX_FOTO = 60000; // letras do JPEG pequeno guardado junto da pessoa
  const STATUS = { ideia: 'Ideia', fazendo: 'Em andamento', feito: 'Pronto' };
  const SITUACOES = ['livre', 'home', 'fora'];
  const MAX_PESSOAS = 6;

  const novoId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(36).padStart(2, '0')).join('');

  /* ---------- Quadro inicial: tarefas de casal prontas para ajustar ---------- */
  const m = (nome, comodo, freq, minutos, esforco, janela, extra) => ({ nome, comodo, freq, minutos, esforco, janela, quem: 'qualquer', manutencao: false, ...extra });
  const MODELO = [
    m('Lavar a louça', 'cozinha', { tipo: 'diaria' }, 20, 'leve', 'noite'),
    m('Tirar o lixo', 'cozinha', { tipo: 'dias', dias: [1, 3, 5] }, 5, 'leve', 'noite'),
    m('Limpar o banheiro', 'banheiro', { tipo: 'semanal', dia: 6 }, 40, 'pesado', 'manha'),
    m('Aspirar ou varrer', 'geral', { tipo: 'dias', dias: [3, 6] }, 30, 'medio', 'qualquer'),
    m('Passar pano', 'geral', { tipo: 'semanal', dia: 6 }, 30, 'medio', 'tarde'),
    m('Trocar a roupa de cama', 'quarto', { tipo: 'quinzenal', dia: 0 }, 15, 'leve', 'manha'),
    m('Lavar roupa', 'lavanderia', { tipo: 'dias', dias: [2, 6] }, 15, 'leve', 'qualquer'),
    m('Dobrar e guardar roupa', 'lavanderia', { tipo: 'dias', dias: [0, 3] }, 25, 'leve', 'qualquer'),
    m('Cuidar das plantas', 'sala', { tipo: 'intervalo', n: 3 }, 10, 'leve', 'qualquer'),
    m('Limpar a geladeira', 'cozinha', { tipo: 'mensal', dia: 10 }, 40, 'medio', 'qualquer'),
    m('Organizar a despensa', 'cozinha', { tipo: 'mensal', dia: 20 }, 30, 'leve', 'qualquer'),
    m('Lavar os tênis', 'lavanderia', { tipo: 'mensal', dia: 15 }, 25, 'medio', 'qualquer'),
    m('Limpar o filtro do ar', 'quarto', { tipo: 'meses', n: 1 }, 20, 'leve', 'qualquer', { manutencao: true }),
    m('Trocar o refil de água', 'cozinha', { tipo: 'meses', n: 6 }, 10, 'leve', 'qualquer', { manutencao: true }),
    m('Revisar o extintor', 'geral', { tipo: 'meses', n: 12 }, 10, 'leve', 'qualquer', { manutencao: true, obs: 'Conferir a validade e o ponteiro na faixa verde.' }),
    m('Backup dos arquivos', 'geral', { tipo: 'meses', n: 1 }, 15, 'leve', 'qualquer', { manutencao: true, obs: 'Fotos do celular e documentos do computador.' })
  ];

  function criarPessoa(p, posicao = 0) {
    const cores = Object.keys(CORES);
    return { id: novoId(), nome: 'Pessoa', inicial: '', cor: cores[posicao % cores.length], artigo: '', rotina: rotinaModelo('livre'), teto: { uteis: 8, fds: 14 }, foto: '', avatar: '', pin: '', prefs: { ...CD.perfis.PREFS }, aniversario: '', crianca: false, ativa: true, ...p };
  }

  function estadoInicial(hoje) {
    return {
      versao: VERSAO_DADOS,
      criadoEm: hoje,
      alteradoEm: '',
      boasVindas: true,
      pessoas: [
        criarPessoa({ id: 'p1', nome: 'Patrick', artigo: 'o', cor: 'ciano', rotina: rotinaModelo('home') }),
        criarPessoa({ id: 'p2', nome: 'Lara', artigo: 'a', cor: 'roxo', rotina: rotinaModelo('fora', '20:00') })
      ],
      meta: { uteis: { p1: 60, p2: 40 }, fds: { p1: 50, p2: 50 } },
      excecoes: [], tarefas: [], historico: [], creditos: [], projetos: [], compras: [], dicas: [], conquistas: 0, mutirao: null, saida: null,
      config: { tema: 'escuro', minutosHome: 15, resumoVisto: '', backupEm: '' }
    };
  }

  /* ---------- Limpeza ---------- */
  const texto = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[ \t\r\f\v]+/g, ' ').trim().slice(0, max) : '');
  const inteiro = (v, min, max, padrao) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.round(Number(v)))) : padrao);
  const numero = (v, padrao = 0) => (Number.isFinite(v) && v >= 0 ? v : padrao);
  const um = (v, lista, padrao) => ((Array.isArray(lista) ? lista : Object.keys(lista)).includes(v) ? v : padrao);
  const lista = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const data = (v, padrao = '') => (D.valida(v) ? v : padrao);
  const hora = (v) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '');
  const id = (v) => (typeof v === 'string' && /^[\w-]{1,80}$/.test(v) ? v : novoId());
  const refId = (v) => (typeof v === 'string' && /^[\w-]{1,80}$/.test(v) ? v : '');
  const ids = (v) => (Array.isArray(v) ? [...new Set(v.map(refId).filter(Boolean))] : []);
  const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const janelas = (v) => { const l = Array.isArray(v) ? JANELAS.map((j) => j.id).filter((j) => v.includes(j)) : []; return l.length && l.length < 4 ? l : null; };

  function limparFreq(f) {
    f = objeto(f);
    const dia = inteiro(f.dia, 0, 6, 6);
    switch (f.tipo) {
      case 'dias': {
        const dias = [...new Set((Array.isArray(f.dias) ? f.dias : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
        return dias.length ? { tipo: 'dias', dias } : { tipo: 'diaria' };
      }
      case 'intervalo': return { tipo: 'intervalo', n: inteiro(f.n, 1, 365, 3) };
      case 'semanal': return { tipo: 'semanal', dia };
      case 'quinzenal': return { tipo: 'quinzenal', dia };
      case 'mensal': return { tipo: 'mensal', dia: inteiro(f.dia, 1, 31, 1) };
      case 'meses': return { tipo: 'meses', n: inteiro(f.n, 1, 60, 3) };
      case 'unica': return { tipo: 'unica', data: data(f.data) };
      default: return { tipo: 'diaria' };
    }
  }
  function limparMotivo(v) {
    v = objeto(v);
    const r = { cod: texto(v.cod, 20) || 'livre' };
    if (refId(v.outro)) r.outro = v.outro;
    if (texto(v.por, 20)) r.por = texto(v.por, 20);
    if (hora(v.hora)) r.hora = v.hora;
    if (inteiro(v.real, 1, 480, 0)) r.real = inteiro(v.real, 1, 480, 0);
    if (data(v.saiuDe)) { r.saiuDe = v.saiuDe; r.porque = texto(v.porque, 20); }
    return r;
  }
  function limparOcorrencia(o, pessoas) {
    if (!o || !data(o.data)) return null;
    const antes = limparOcorrencia(o.antes && { ...o.antes, antes: null }, pessoas);
    return {
      vence: data(o.vence, o.data), fixo: o.fixo === true, data: o.data, janela: um(o.janela, JANELAS.map((j) => j.id), 'noite'),
      resp: ids(o.resp).filter((x) => pessoas.some((p) => p.id === x)), ...(inteiro(o.vez, 0, 999, 0) ? { vez: inteiro(o.vez, 0, 999, 0) } : {}), motivo: limparMotivo(o.motivo), aviso: texto(o.aviso, 20),
      // Mudou por causa da rotina de um dia: qual, e o lugar que tinha.
      ...(data(o.rotina) && antes ? { rotina: o.rotina, antes: { data: antes.data, janela: antes.janela, resp: antes.resp, motivo: antes.motivo, aviso: antes.aviso, fixo: antes.fixo } } : {})
    };
  }
  function limparTarefa(t, pessoas) {
    t = objeto(t);
    const nome = texto(t.nome, 80);
    if (!nome) return null;
    return {
      id: id(t.id), nome, comodo: um(t.comodo, COMODOS, 'geral'), freq: limparFreq(t.freq), minutos: inteiro(t.minutos, 1, 480, 15),
      esforco: um(t.esforco, ESFORCOS, 'leve'), janela: um(t.janela, JANELAS.map((j) => j.id), 'qualquer'),
      quem: t.quem === 'juntos' || pessoas.some((p) => p.id === t.quem) ? t.quem : 'qualquer',
      obs: texto(t.obs, 500), manutencao: t.manutencao === true, pausada: t.pausada === true, pedeFoto: t.pedeFoto === true,
      ultima: t.ultima && data(t.ultima.data) ? { data: t.ultima.data, por: ids(t.ultima.por) } : null,
      proxima: limparOcorrencia(t.proxima, pessoas)
    };
  }
  const foto = (v) => (typeof v === 'string' && v.length <= MAX_FOTO && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v) ? v : '');
  function limparPrefs(v) {
    v = objeto(v);
    const { PREFS, FONTES } = CD.perfis;
    return { tema: um(v.tema, TEMAS, ''), fonte: um(v.fonte, FONTES, PREFS.fonte), contraste: v.contraste === true, claroDe: hora(v.claroDe) || PREFS.claroDe, claroAte: hora(v.claroAte) || PREFS.claroAte, perguntarTempo: v.perguntarTempo !== false };
  }
  function limparPessoa(p, k) {
    p = objeto(p);
    const nome = texto(p.nome, 24) || `Pessoa ${k + 1}`;
    const rotina = Array.isArray(p.rotina) && p.rotina.length === 7 ? p.rotina : rotinaModelo('livre');
    return {
      id: id(p.id), nome, inicial: texto(p.inicial, 2), cor: um(p.cor, CORES, Object.keys(CORES)[k % 6]), artigo: um(p.artigo, ['a', 'o'], ''),
      rotina: rotina.map((r) => { r = objeto(r); return { ...Object.fromEntries(JANELAS.map((j) => [j.id, um(r[j.id], SITUACOES, 'livre')])), chega: hora(r.chega) }; }),
      teto: { uteis: inteiro(objeto(p.teto).uteis, 1, 60, 8), fds: inteiro(objeto(p.teto).fds, 1, 60, 14) },
      foto: foto(p.foto), avatar: CD.avatares.existe(p.avatar) ? p.avatar : '', pin: /^[a-z0-9]{1,8}$/.test(p.pin) ? p.pin : '', prefs: limparPrefs(p.prefs), aniversario: D.valida(`2000-${p.aniversario}`) ? p.aniversario : '', crianca: p.crianca === true, ativa: p.ativa !== false
    };
  }
  function limparMeta(meta, pessoas) {
    const parte = (o) => Object.fromEntries(pessoas.map((p) => [p.id, inteiro(objeto(o)[p.id], 0, 100, Math.round(100 / pessoas.length))]));
    meta = objeto(meta);
    return { uteis: parte(meta.uteis), fds: parte(meta.fds) };
  }
  function limparProjeto(p) {
    p = objeto(p);
    const nome = texto(p.nome, 80);
    return nome && {
      id: id(p.id), nome, comodo: um(p.comodo, COMODOS, 'geral'), status: um(p.status, STATUS, 'ideia'), obs: texto(p.obs, 1000),
      custo: p.custo === null || p.custo === undefined ? null : numero(p.custo, null), itens: lista(p.itens).map((i) => ({ id: id(i.id), nome: texto(i.nome, 80), ok: i.ok === true })).filter((i) => i.nome),
      criadoEm: data(p.criadoEm), feitoEm: data(p.feitoEm)
    };
  }

  const limparCredito = (x) => ({ id: id(x.id), data: x.data, de: x.de, para: x.para, pontos: numero(x.pontos), saldo: numero(x.saldo), tarefa: refId(x.tarefa), nome: texto(x.nome, 80), vence: data(x.vence, x.data) });
  /** O que só alguns registros têm: o que foi reaberto ou corrigido, e o que a conclusão mudou nos favores. */
  function extrasDoRegistro(h, creditoVale) {
    const r = {};
    if (numero(h.quando)) r.quando = h.quando;
    if (h.tipo === 'reaberta' && ['hoje', 'original'].includes(h.pendente)) r.pendente = h.pendente;
    if (h.tipo === 'feito' && h.tempo in CD.tempo.RESPOSTAS) r.tempo = h.tempo;
    const passos = lista(h.passos).filter((p) => ['reaberta', 'corrigida'].includes(p.o) && data(p.em)).slice(-10).map((p) => {
      const a = objeto(p.antes);
      return { o: p.o, por: refId(p.por), em: p.em, antes: { por: ids(a.por), data: data(a.data, p.em), hora: hora(a.hora) }, ...(p.pulou === true ? { pulou: true } : {}) };
    });
    if (passos.length) r.passos = passos;
    const abateu = lista(h.abateu).filter((a) => refId(a.id) && numero(a.pontos)).map((a) => ({ id: a.id, pontos: a.pontos }));
    if (abateu.length) r.abateu = abateu;
    const favores = lista(h.favores).filter(creditoVale).map(limparCredito);
    if (favores.length) r.favores = favores;
    return r;
  }

  /** Exceção comum ou rotina de um dia. A do dia é uma por pessoa e data: o nome vem delas, e a repetida some em limparEstado. */
  function limparExcecao(x) {
    const r = { id: id(x.id), pessoa: x.pessoa, tipo: x.tipo, de: x.de, ate: x.ate, janelas: janelas(x.janelas), chega: hora(x.chega) };
    if (x.rotina !== true || x.de !== x.ate || !(x.tipo in CD.rotina.SITUACOES)) return r;
    const sai = hora(x.sai);
    const fora = x.tipo === 'presencial';
    if (fora && !(sai && r.chega > sai)) return r;
    return {
      ...r, id: CD.rotina.idDoDia(x.pessoa, x.de), janelas: null, sai: fora ? sai : '', chega: fora ? r.chega : '', rotina: true, arrumada: x.arrumada === true,
      escolhas: lista(x.escolhas).filter((y) => refId(y.tarefa) && refId(y.quem)).slice(0, 100).map((y) => ({ tarefa: y.tarefa, quem: y.quem }))
    };
  }

  function limparEstado(bruto, hoje) {
    const e = objeto(bruto);
    const base = estadoInicial(hoje);
    let pessoas = lista(e.pessoas).slice(0, 30).map(limparPessoa);
    pessoas = pessoas.filter((p, k) => pessoas.findIndex((x) => x.id === p.id) === k);
    if (!pessoas.some((p) => p.ativa)) pessoas = base.pessoas;
    const existe = (x) => pessoas.some((p) => p.id === x);
    const c = objeto(e.config);
    const creditoVale = (x) => existe(x.de) && existe(x.para) && !!data(x.data);
    return CD.tempo.medirTudo({
      versao: VERSAO_DADOS, criadoEm: data(e.criadoEm, hoje), alteradoEm: texto(e.alteradoEm, 30), boasVindas: e.boasVindas === true,
      pessoas, meta: limparMeta(e.meta || base.meta, pessoas),
      excecoes: lista(e.excecoes).filter((x) => existe(x.pessoa) && x.tipo in EXCECOES && data(x.de) && data(x.ate) && x.de <= x.ate)
        .map(limparExcecao).filter((x, k, l) => !x.rotina || l.findIndex((y) => y.id === x.id) === k),
      tarefas: lista(e.tarefas).map((t) => limparTarefa(t, pessoas)).filter(Boolean),
      historico: lista(e.historico).filter((h) => data(h.data)).map((h) => ({
        id: id(h.id), tipo: um(h.tipo, ['feito', 'pulou', 'reaberta'], 'feito'), tarefa: refId(h.tarefa), nome: texto(h.nome, 80), comodo: um(h.comodo, COMODOS, 'geral'),
        data: h.data, hora: hora(h.hora), por: ids(h.por), resp: ids(h.resp), pontos: numero(h.pontos), minutos: numero(h.minutos), janela: um(h.janela, JANELAS.map((j) => j.id), 'noite'),
        vence: data(h.vence, h.data), planejada: data(h.planejada, h.data),
        partilha: Object.fromEntries(Object.entries(objeto(h.partilha)).filter(([k, v]) => refId(k) && Number.isFinite(v)).map(([k, v]) => [k, Math.min(1, Math.max(0, v))])),
        ...extrasDoRegistro(h, creditoVale)
      })).sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0)),
      creditos: lista(e.creditos).filter(creditoVale).map(limparCredito), conquistas: inteiro(e.conquistas, 0, 9999, 0),
      projetos: lista(e.projetos).map(limparProjeto).filter(Boolean),
      mutirao: e.mutirao && lista(e.mutirao.itens).length ? {
        criadoEm: data(e.mutirao.criadoEm, hoje),
        itens: lista(e.mutirao.itens).filter((i) => existe(i.por)).map((i) => ({ id: id(i.id), tarefa: refId(i.tarefa), nome: texto(i.nome, 80), comodo: um(i.comodo, COMODOS, 'geral'), minutos: inteiro(i.minutos, 1, 480, 10), por: i.por, feito: i.feito === true }))
      } : null,
      compras: lista(e.compras).slice(0, CD.compras.LIMITE).map((c) => ({ id: refId(c.id), nome: texto(c.nome, 60), falta: c.falta === true, em: data(c.em, hoje) })).filter((c) => c.id && c.nome),
      dicas: lista(e.dicas).slice(-500).map((d) => ({ id: refId(d.id), tarefa: refId(d.tarefa), em: data(d.em), nunca: d.nunca === true })).filter((d) => d.id && d.tarefa && d.em),
      saida: e.saida && lista(e.saida.itens).some((i) => texto(i.nome, 80)) ? {
        criadoEm: data(e.saida.criadoEm, hoje), tipo: um(e.saida.tipo, ['saida', 'viagem'], 'saida'), volta: data(e.saida.volta),
        itens: lista(e.saida.itens).slice(0, 60).map((i) => ({ id: id(i.id), nome: texto(i.nome, 80), por: existe(i.por) ? i.por : '', feito: i.feito === true })).filter((i) => i.nome)
      } : null,
      config: { tema: um(c.tema, TEMAS, 'escuro'), minutosHome: inteiro(c.minutosHome, 5, 60, 15), resumoVisto: data(c.resumoVisto), backupEm: data(c.backupEm) }
    });
  }

  /* ---------- Backup ---------- */
  const criarBackup = (estado, quando) => JSON.stringify({ app: MARCA, versaoApp: VERSAO_APP, exportadoEm: quando, dados: estado }, null, 1);

  /** Confere o arquivo e devolve { dados, exportadoEm } ou { erro }. */
  function lerBackup(conteudo, hoje) {
    let b;
    try { b = JSON.parse(conteudo); } catch (_) { return { erro: 'Este arquivo não é um backup: o conteúdo não pôde ser lido.' }; }
    if (!b || b.app !== MARCA || !b.dados || !Array.isArray(b.dados.tarefas)) return { erro: 'Este arquivo não é um backup do Casa em Dia.' };
    if (b.dados.versao > VERSAO_DADOS) return { erro: 'Este backup é de uma versão mais nova do app. Atualize o Casa em Dia e tente de novo.' };
    return { dados: limparEstado(migrar(b.dados), hoje), exportadoEm: texto(b.exportadoEm, 30) };
  }
  /** O que estava guardado, pronto para usar, ou null se está danificado: não abre, ou perdeu uma das partes que todo quadro tem. */
  function ler(conteudo, hoje) {
    try {
      const x = migrar(JSON.parse(conteudo));
      return ['pessoas', 'tarefas', 'historico'].every((k) => Array.isArray(x[k])) && x.pessoas.length ? limparEstado(x, hoje) : null;
    } catch (_) { return null; }
  }
  function migrar(dados) {
    while (dados && dados.versao < VERSAO_DADOS && MIGRACOES[dados.versao]) dados = MIGRACOES[dados.versao](dados);
    return dados;
  }

  /** Acrescenta do backup só o que não existe aqui, pelo id. Nada do que está no aparelho muda. */
  function juntar(atual, backup) {
    const r = structuredClone(atual);
    const conta = {};
    const nomes = new Set(r.tarefas.map((t) => t.nome.toLowerCase()));
    for (const chave of ['pessoas', 'tarefas', 'historico', 'projetos', 'excecoes', 'creditos', 'compras', 'dicas']) {
      const tenho = new Set(r[chave].map((x) => x.id));
      let novos = backup[chave].filter((x) => !tenho.has(x.id));
      if (chave === 'tarefas') novos = novos.filter((t) => !nomes.has(t.nome.toLowerCase()));
      r[chave].push(...structuredClone(novos));
      conta[chave] = novos.length;
      if (chave === 'pessoas') for (const p of novos) for (const k of ['uteis', 'fds']) r.meta[k][p.id] = 0;
    }
    r.historico.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
    return { dados: r, conta };
  }

  /* ---------- Colar uma lista de nomes ---------- */
  const normal = (v) => v.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const PISTAS = [
    [/louca|prato/, 0], [/lixo|recicl/, 1], [/banheiro|box|vaso/, 2], [/aspirar|varrer/, 3], [/passar pano|pano/, 4], [/cama|lencol/, 5],
    [/dobrar|guardar roupa|passar roupa/, 7], [/lavar roupa|roupa/, 6], [/planta|regar/, 8], [/geladeira/, 9], [/despensa/, 10], [/tenis|sapato/, 11],
    [/filtro/, 12], [/refil/, 13], [/extintor/, 14], [/backup/, 15]
  ];
  /** Uma tarefa por linha. Reconhece o que se parece com o modelo e já sugere frequência, duração e esforço. */
  function lerLista(conteudo, existentes = []) {
    const vistos = new Set(existentes.map((t) => normal(t.nome)));
    const saida = [];
    for (const linha of conteudo.split(/\r?\n/)) {
      const nome = texto(linha.replace(/^\s*(?:[-*•·]|\d+[.)]|\[[ x]?\])\s*/i, ''), 80);
      const chave = normal(nome);
      if (!chave || vistos.has(chave)) continue;
      vistos.add(chave);
      const pista = PISTAS.find(([r]) => r.test(chave));
      saida.push({ ...(pista ? structuredClone(MODELO[pista[1]]) : m('', 'geral', { tipo: 'semanal', dia: 6 }, 15, 'leve', 'qualquer')), nome, reconhecida: !!pista });
    }
    return saida.slice(0, 60);
  }

  CD.modelo = {
    VERSAO_APP, VERSAO_DADOS, MAX_FOTO, COMODOS, ESFORCOS, CORES, TEMAS, STATUS, MAX_PESSOAS, MODELO, novoId, criarPessoa, estadoInicial,
    limparEstado, limparTarefa, limparFreq, limparPessoa, limparProjeto, limparMeta, migrar, ler, criarBackup, lerBackup, juntar, lerLista, normal
  };
})();
