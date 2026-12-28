/* Casa em Dia: a rotina de um dia específico. "Amanhã vou para a empresa, das 8h às 19h": vale só para aquela data, e a rotina
   da semana não muda. Aqui fica a regra de quem faz o quê nesse dia, a prévia antes de salvar e a volta ao que era.

   O dia é uma exceção com `rotina: true`, uma por pessoa e data, com nome fixo: dois aparelhos que marquem o mesmo dia têm um
   registro só. A tarefa que muda por causa dela guarda em `antes` o lugar que tinha, e é para lá que volta se o dia for cancelado. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { JANELAS, CHEGA_TARDE, DESCANSO, doDia, bloqueado, chegadaDeCostume } = CD.disponibilidade;
  const { ativas, abertas, pontos, espaco } = CD.equilibrio;
  const SITUACOES = { casa: 'Em casa', home: 'Home office', presencial: 'Na empresa ou fora', folga: 'Folga', viagem: 'Viagem' };
  const OUTRO_DIA = 'depois'; // escolha à mão: "deixa para outro dia"

  const idDoDia = (pessoa, data) => `d-${pessoa}-${data}`.slice(0, 80);
  const rotinas = (estado, data) => estado.excecoes.filter((x) => x.rotina && x.de === data && ativas(estado).some((p) => p.id === x.pessoa));
  /** O quadro como seria sem nenhuma rotina de dia, inclusive o lugar das outras tarefas: senão, quem saiu já receberia compensação na noite em que chega tarde. */
  const semRotinas = (estado) => ({
    ...estado, excecoes: estado.excecoes.filter((x) => !x.rotina),
    tarefas: estado.tarefas.map((t) => (t.proxima && t.proxima.rotina && t.proxima.antes ? { ...t, proxima: { ...t.proxima, ...t.proxima.antes } } : t))
  });
  const pessoaDe = (estado, id) => estado.pessoas.find((p) => p.id === id);

  /** Os horários que a pessoa costuma usar: os da última vez que marcou um dia fora. */
  function costume(estado, pessoa) {
    const ultima = estado.excecoes.filter((x) => x.rotina && x.pessoa === pessoa.id && x.tipo === 'presencial' && x.sai).reduce((a, b) => (a && a.de > b.de ? a : b), null);
    return ultima ? { sai: ultima.sai, chega: ultima.chega } : { sai: '08:00', chega: chegadaDeCostume(pessoa) };
  }

  /* ---------- Onde cada tarefa fica ---------- */
  /**
   * Confere um lugar (`base`: data, período e responsável da rotina normal) contra a rotina do dia. Devolve o lugar novo, ou null se nada muda.
   * Com hora marcada: fica com quem está em casa; se não há ninguém, com quem chega primeiro. Sem hora: espera quem saiu, com
   * uma folga depois da chegada. O que passa do limite da noite, ou encontra a casa vazia, segue para os dias seguintes.
   */
  function lugar(estado, t, base, op) {
    const { data } = base;
    const doDiaTodo = rotinas(estado, data);
    if (!doDiaTodo.length || !base.resp.length) return null;
    const { distribuir, cargas, barra } = CD.rodizio;
    const quando = { hoje: op.hoje, agora: op.agora };
    const carga = cargas(estado, op.hoje, t.id);
    const passou = (j) => data === op.hoje && op.agora >= j.fim;
    const cabe = (ids, j) => !passou(j) && !barra(estado, t, ids, data, j.id, carga);
    const dia = (id) => doDia(estado, pessoaDe(estado, id), data);
    const em = (id, j) => dia(id).janelas[j].situacao;
    const aPartir = (id, j) => { const { chega } = dia(id); return chega ? D.hora(Math.max(D.minutos(chega) + DESCANSO, j.inicio)) : ''; };
    /** Os períodos que terminam depois de a pessoa chegar e respirar. */
    const depoisDeChegar = (id) => { const { chega } = dia(id); return chega ? JANELAS.filter((j) => D.minutos(chega) + DESCANSO < j.fim) : []; };
    const fica = (id, j, motivo, aviso = '') => ({ data, janela: j.id, resp: [id], motivo, aviso });
    function deslizar(porque) {
      const n = distribuir(estado, t, D.somar(data, 1), quando);
      return { ...n, motivo: { ...n.motivo, saiuDe: data, porque } };
    }

    const escolha = doDiaTodo.flatMap((x) => x.escolhas).filter((x) => x.tarefa === t.id && (x.quem === OUTRO_DIA || ativas(estado).some((p) => p.id === x.quem))).at(-1);
    if (escolha && escolha.quem === OUTRO_DIA) return { ...deslizar('escolha'), fixo: true };
    if (escolha && !bloqueado(estado, escolha.quem, data)) {
      const q = escolha.quem;
      const presente = JANELAS.filter((j) => !passou(j) && em(q, j.id) !== 'fora');
      const ordem = [...presente.filter((j) => j.id === base.janela), ...depoisDeChegar(q).filter((j) => presente.includes(j)), ...presente];
      const bom = ordem.find((j) => cabe([q], j));
      return { ...fica(q, bom || ordem[0] || JANELAS[3], { cod: 'combinada' }, bom ? '' : 'apertado'), fixo: true };
    }

    const [dono] = base.resp;
    const janela = JANELAS.find((j) => j.id === base.janela);
    if (base.resp.length > 1) return cabe(base.resp, janela) || passou(janela) ? null : distribuir(estado, t, data, quando);
    const minha = doDiaTodo.find((x) => x.pessoa === dono);
    if (!minha) {
      // Alguém ficou em casa num dia em que normalmente não poderia: entra na divisão desta.
      const normal = semRotinas(estado);
      const ganhou = doDiaTodo.filter((x) => cabe([x.pessoa], janela) && barra(normal, t, [x.pessoa], data, janela.id, carga)).map((x) => x.pessoa);
      if (!ganhou.length || t.quem !== 'qualquer') return null;
      const n = distribuir(estado, t, data, { ...quando, fixarData: true });
      return ganhou.includes(n.resp[0]) ? n : null;
    }

    const comHora = t.janela !== 'qualquer';
    const ausente = em(dono, janela.id) === 'fora';
    if (!comHora && minha.tipo === 'presencial' && CD.recorrencia.folga(t.freq) > 0 && casaVazia(estado, data)) return deslizar('vazia');
    if (cabe([dono], janela)) return null;
    if (minha.tipo !== 'presencial') return distribuir(estado, t, data, quando);

    if (comHora && ausente) {
      const podem = ativas(estado).map((p) => p.id).filter((id) => t.quem === 'qualquer' || t.quem === id);
      if (ativas(estado).some((p) => em(p.id, janela.id) !== 'fora')) {
        const falta = espaco(estado, op.hoje, t.id);
        const emCasa = podem.filter((id) => em(id, janela.id) !== 'fora').sort((a, b) => falta[b] - falta[a]);
        for (const j of [janela, ...JANELAS]) for (const id of emCasa) if (cabe([id], j)) return fica(id, j, { cod: 'so', outro: dono, por: 'fora' });
      } else {
        const chegada = (id) => (dia(id).chega ? D.minutos(dia(id).chega) : 0);
        for (const j of JANELAS.filter((x) => x.inicio > janela.inicio)) {
          const [id] = podem.filter((x) => cabe([x], j)).sort((a, b) => chegada(a) - chegada(b));
          if (id) return fica(id, j, { cod: 'primeiro', hora: aPartir(id, j) }, 'urgente');
        }
      }
    }
    if (!comHora || ausente) {
      const j = depoisDeChegar(dono).find((x) => cabe([dono], x));
      return j ? fica(dono, j, { cod: 'chegada', hora: aPartir(dono, j) }) : deslizar(ausente && !depoisDeChegar(dono).length ? 'fora' : 'noite');
    }
    return distribuir(estado, t, data, quando); // é à noite e passou do limite de quem chega tarde: volta para a divisão da semana
  }
  /** Ninguém em casa da manhã à tarde. */
  function casaVazia(estado, data) {
    return ativas(estado).every((p) => { const { janelas } = doDia(estado, p, data); return ['manha', 'almoco', 'tarde'].every((j) => janelas[j].situacao === 'fora'); });
  }

  const retrato = ({ data, janela, resp, motivo, aviso, fixo }) => ({ data, janela, resp, motivo, aviso, fixo: fixo === true });
  const marcar = (o, novo, data) => ({ ...o, fixo: false, ...novo, rotina: data, antes: retrato(o) });

  /** Uma vez que acaba de nascer. Sem rotina do dia no caminho, é o rodízio de sempre. */
  function nascer(estado, t, vence, op) {
    if (!estado.excecoes.some((x) => x.rotina && x.de >= op.hoje)) return null;
    const base = { vence, fixo: false, ...CD.rodizio.distribuir(semRotinas(estado), t, vence, op) };
    if (!rotinas(estado, base.data).length) return base;
    if (!base.resp.length) return null;
    const novo = lugar(estado, t, base, op);
    return novo ? marcar(base, novo, base.data) : base;
  }

  /* ---------- O dia inteiro ---------- */
  /** Devolve ao lugar de antes o que a rotina deste dia mudou. O que alguém mudou à mão depois já não tem a marca e fica. */
  function voltar(estado, data, hoje) {
    for (const t of abertas(estado)) {
      const { rotina, antes, ...o } = t.proxima;
      if (rotina !== data) continue;
      t.proxima = antes && antes.data >= hoje ? { ...o, ...antes, resp: [...antes.resp] } : o;
    }
  }
  /** Refaz o dia a partir da rotina normal: primeiro o que foi escolhido à mão, depois o que tem hora, depois o que menos pode esperar. */
  function arrumar(estado, data, op) {
    voltar(estado, data, op.hoje);
    const fora = rotinas(estado, data);
    if (!fora.length) return;
    const escolhidas = new Set(fora.flatMap((x) => x.escolhas.map((y) => y.tarefa)));
    const donos = new Set(fora.map((x) => x.pessoa));
    const doDiaTodo = abertas(estado).filter((t) => t.proxima.data === data);
    const fila = [];
    for (const t of doDiaTodo) {
      const o = t.proxima;
      if (!o.resp.some((id) => donos.has(id)) && !escolhidas.has(t.id)) continue;
      if (o.fixo && !escolhidas.has(t.id)) {
        // Data e pessoa já escolhidas à mão antes: ficam. Só o período anda, se a pessoa estiver fora nele.
        const presente = (j) => o.resp.every((id) => doDia(estado, pessoaDe(estado, id), data).janelas[j].situacao !== 'fora');
        if (presente(o.janela)) continue;
        const j = [...JANELAS].reverse().find((x) => presente(x.id));
        if (j) { t.proxima = marcar(o, { ...retrato(o), janela: j.id }, data); continue; }
      }
      fila.push({ t, o });
      t.proxima = null; // sai da conta até ganhar lugar
    }
    const peso = ({ t }) => (escolhidas.has(t.id) ? 0 : t.janela !== 'qualquer' ? 1 : 2);
    fila.sort((a, b) => peso(a) - peso(b) || CD.recorrencia.folga(a.t.freq) - CD.recorrencia.folga(b.t.freq) || pontos(b.t) - pontos(a.t) || (a.t.id < b.t.id ? -1 : 1));
    const colocar = (t, o) => { const novo = lugar(estado, t, o, op); t.proxima = novo ? marcar(o, novo, data) : o; };
    for (const { t, o } of fila) colocar(t, o);
    const naFila = new Set(fila.map((x) => x.t));
    for (const t of doDiaTodo) if (!naFila.has(t) && !t.proxima.fixo) colocar(t, t.proxima);
  }
  /** Ao abrir o app: solta o que ficou de uma rotina cancelada em outro aparelho e, no próprio dia, arruma uma vez com tudo que já nasceu. */
  function conferir(estado, op) {
    const datas = new Set(abertas(estado).map((t) => t.proxima.rotina).filter(Boolean));
    for (const data of datas) if (!rotinas(estado, data).length) voltar(estado, data, op.hoje);
    const deHoje = rotinas(estado, op.hoje);
    if (deHoje.some((x) => !x.arrumada)) { arrumar(estado, op.hoje, op); for (const x of deHoje) x.arrumada = true; }
  }

  /** Marca ou troca a rotina de um dia. novo: { pessoa, data, tipo, sai, chega, escolhas: [{ tarefa, quem }], trocaDe }. `trocaDe`: a que estava sendo editada, se mudou de data. */
  function definir(estado, novo, op) {
    const { pessoa, data, tipo } = novo;
    const fora = tipo === 'presencial';
    if (!pessoaDe(estado, pessoa) || !D.valida(data) || data < op.hoje || !(tipo in SITUACOES) || (fora && !(novo.sai && novo.chega > novo.sai))) return null;
    if (novo.trocaDe && novo.trocaDe !== idDoDia(pessoa, data)) cancelar(estado, novo.trocaDe, op);
    const x = {
      id: idDoDia(pessoa, data), pessoa, tipo, de: data, ate: data, janelas: null, sai: fora ? novo.sai : '', chega: fora ? novo.chega : '',
      rotina: true, arrumada: data === op.hoje, escolhas: (novo.escolhas || []).map(({ tarefa, quem }) => ({ tarefa, quem }))
    };
    estado.excecoes = [...estado.excecoes.filter((y) => y.id !== x.id), x];
    arrumar(estado, data, op);
    return x;
  }
  function cancelar(estado, id, op) {
    const x = estado.excecoes.find((y) => y.id === id && y.rotina);
    if (!x) return null;
    estado.excecoes = estado.excecoes.filter((y) => y !== x);
    arrumar(estado, x.de, op);
    return x;
  }

  /** Uma viagem ou exceção nova diz onde a pessoa está: vale no lugar das rotinas marcadas antes para aqueles dias. */
  function substituir(estado, { pessoa, tipo, de, ate }, op) {
    if (!CD.disponibilidade.DIZEM_ONDE.includes(tipo)) return;
    for (const x of estado.excecoes.filter((y) => y.rotina && y.pessoa === pessoa && y.de >= D.maior(de, op.hoje) && y.de <= ate)) cancelar(estado, x.id, op);
  }

  /* ---------- Prévia ---------- */
  /**
   * Como o dia fica, antes de salvar: vive os dias até lá em duas cópias, com e sem a mudança. É o mesmo código do dia a dia.
   * Devolve [{ tarefa, nome, minutos, tipo, antes, depois, escolha }]; tipo: urgente, muda, espera, desliza, vem ou igual.
   */
  function previa(estado, novo, op) {
    const sem = structuredClone(estado);
    for (const id of [novo.trocaDe, idDoDia(novo.pessoa, novo.data)]) cancelar(sem, id, op);
    const com = structuredClone(sem);
    if (!definir(com, novo, op)) return null;
    CD.rodizio.revisar(sem, op);
    CD.rodizio.revisar(com, op);
    const ate = D.diferenca(op.hoje, novo.data) + 1;
    const normal = CD.rodizio.projetar(sem, ate, op).filter((x) => x.data === novo.data);
    const depois = CD.rodizio.projetar(com, ate + 8, op).filter((x) => x.data >= novo.data);
    const escolhas = new Map((novo.escolhas || []).map((x) => [x.tarefa, x.quem]));
    const linha = (tarefa, a) => {
      const b = depois.find((x) => x.tarefa === tarefa);
      const [adiou, trocou] = [!b || b.data > novo.data, a && b && String(a.resp) !== String(b.resp)];
      const tipo = adiou ? 'desliza' : b.aviso === 'urgente' ? 'urgente' : !a ? 'vem' : trocou ? 'muda' : b.motivo.cod === 'chegada' ? 'espera' : 'igual';
      const { nome, minutos } = a || b;
      return { tarefa, nome, minutos, tipo, antes: a || null, depois: b || null, escolha: escolhas.get(tarefa) || '' };
    };
    const jaTinha = new Set(normal.map((x) => x.tarefa));
    return [...normal.map((a) => linha(a.tarefa, a)), ...depois.filter((b) => b.data === novo.data && !jaTinha.has(b.tarefa)).map((b) => linha(b.tarefa, null))];
  }

  CD.rotina = { SITUACOES, OUTRO_DIA, CHEGA_TARDE, idDoDia, rotinas, costume, casaVazia, nascer, voltar, arrumar, conferir, definir, cancelar, substituir, previa };
})();
