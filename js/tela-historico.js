/* Casa em Dia: quem fez o quê, números das semanas e o resumo do mês para compartilhar. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const { esc, ico, avatares, acao, botao, vazio, marcar, janela, avisar, $, $$ } = CD.ui;
  const { ativas } = CD.equilibrio;
  const loja = CD.loja;
  let mes = '';
  let quantos = 40;

  /** Colunas empilhadas por pessoa. Os números de cada semana aparecem ao apontar, ao focar e na tabela. */
  function grafico(e, hoje, eu) {
    const s = R.porSemana(e, hoje);
    const pessoas = e.pessoas.filter((p) => (eu ? p.id === eu : p.ativa) || s.some((x) => x.pessoas[p.id].feito));
    const maximo = Math.max(...s.map((x) => x.total), 1);
    const passo = [5, 10, 20, 25, 50, 100, 200, 500].find((n) => maximo / n <= 4) || 1000;
    const topo = Math.ceil(maximo / passo) * passo;
    const rotulo = (x) => `${D.partes(x.inicio)[2]}/${D.partes(x.inicio)[1]}`;
    const detalhe = (x) => `Semana de ${rotulo(x)}: ${pessoas.map((p) => `${p.nome} ${R.decimal(x.pessoas[p.id].feito)}`).join(', ')}. Total ${R.decimal(x.total)} pontos`;
    return `<ul class="legenda">${pessoas.map((p) => `<li data-cor="${p.cor}"><i class="ponto"></i>${esc(p.nome)}</li>`).join('')}</ul>
      <div class="colunas"><div class="eixo" aria-hidden="true">${Array.from({ length: Math.round(topo / passo) + 1 }, (_, k) => `<span style="bottom:${((k * passo) / topo) * 100}%">${k * passo}</span>`).join('')}</div>
      <ol>${s.map((x) => `<li><button type="button" class="coluna" data-detalhe="${esc(detalhe(x))}" aria-label="${esc(detalhe(x))}"><span class="pilha" style="height:${(x.total / topo) * 100}%">${pessoas.filter((p) => x.pessoas[p.id].feito).map((p) => `<i data-cor="${p.cor}" style="flex-grow:${x.pessoas[p.id].feito}"></i>`).join('')}</span></button><small>${rotulo(x)}</small></li>`).join('')}</ol></div>
      <p class="detalhe" aria-hidden="true">Toque em uma semana para ver os números.</p>
      <details><summary>Ver como tabela</summary><div class="rolar" tabindex="0" role="region" aria-label="Pontos por semana"><table><thead><tr><th scope="col">Semana</th>${pessoas.map((p) => `<th scope="col">${esc(p.nome)}</th>`).join('')}<th scope="col">Total</th></tr></thead><tbody>${s.map((x) => `<tr><th scope="row">${rotulo(x)}</th>${pessoas.map((p) => `<td>${R.decimal(x.pessoas[p.id].feito)}</td>`).join('')}<td>${R.decimal(x.total)}</td></tr>`).join('')}</tbody></table></div></details>`;
  }

  /** Os detalhes que a casa já ganhou, e o próximo. É da casa inteira, mesmo na visão Minhas. */
  function daCasa(casa, hoje) {
    const x = CD.enfeites.ver(casa, hoje);
    const falta = x.proximo && `${x.proximo.faltam === 1 ? 'Mais uma semana em dia traz' : `Mais ${x.proximo.faltam} semanas em dia trazem`} ${x.proximo.nome.toLowerCase()}.`;
    return `<section class="painel" aria-labelledby="enf"><header><div><h2 id="enf">A casa de vocês</h2><p>${R.plural(x.semanas, 'semana em dia', 'semanas em dia')} ao todo. O que a casa ganha não se perde.</p></div></header>
      <div class="enfeites"><div>${CD.casa.desenhar(['ciano', 'roxo', 'ciano', 'roxo'], x.desenhos)}</div><div>${x.ganhos.length || x.epoca ? `<ul>${[...x.ganhos.map((g) => g.nome), ...(x.epoca ? [`${x.epoca}, só nesta época`] : [])].map((n) => `<li>${ico('ok')}<span>${esc(n)}</span></li>`).join('')}</ul>` : ''}<p class="dica">${falta ? esc(falta) : 'A casa está completa. Que beleza!'}</p></div></div></section>`;
  }

  function desenhar(casa, { hoje }) {
    const eu = loja.foco();
    const e = CD.perfis.recorte(casa, eu);
    if (!casa.historico.length) return `<h1 tabindex="-1">Histórico</h1>${vazio('A história começa hoje', 'Quando a primeira tarefa for concluída, ela aparece aqui.')}`;
    mes = mes || hoje.slice(0, 7);
    const m = R.doMes(e, mes);
    const seq = R.sequencia(e, hoje);
    const atrasam = R.maisAtrasadas(e);
    const ultimos = [...e.historico].reverse();
    const dias = new Map();
    for (const h of ultimos.slice(0, quantos)) dias.set(h.data, [...(dias.get(h.data) || []), h]);
    const vizinho = (n) => D.somarMeses(`${mes}-01`, n).slice(0, 7);
    return `<div class="titulo"><h1 tabindex="-1">Histórico</h1>${CD.ui.visao()}</div>
      <section class="painel mes" aria-labelledby="mes"><header><button type="button" class="b-i" ${acao('mes', { n: -1 })} aria-label="Mês anterior"${mes <= casa.historico[0].data.slice(0, 7) ? ' disabled' : ''}>‹</button><h2 id="mes">${m.titulo}</h2><button type="button" class="b-i" ${acao('mes', { n: 1 })} aria-label="Próximo mês"${vizinho(1) > hoje.slice(0, 7) ? ' disabled' : ''}>›</button></header>
        <dl class="numeros"><div><dt>Tarefas feitas</dt><dd>${m.tarefas}</dd></div><div><dt>Tempo de cuidado</dt><dd>${R.duracao(m.minutos)}</dd></div><div><dt>No dia planejado</dt><dd>${m.noDia}%</dd></div><div><dt>Semanas em dia, seguidas</dt><dd>${seq}</dd></div></dl>
        <div class="linha">${botao(eu ? 'Imagem do mês da casa' : 'Imagem do mês', 'mes-imagem', {}, { icone: 'foto', classe: 'forte' })}${botao('Texto para o WhatsApp', 'compartilhar', { tipo: 'mes', mes }, { icone: 'enviar' })}</div></section>
      <div class="duas"><section class="painel" aria-labelledby="g"><header><div><h2 id="g">Esforço por semana</h2><p>1 ponto é igual a 10 minutos de tarefa leve</p></div></header>${grafico(e, hoje, eu)}</section>
      <section class="painel" aria-labelledby="a"><header><div><h2 id="a">As que mais atrasam</h2><p>Talvez peçam outro dia ou frequência</p></div></header>${atrasam.length ? `<ol class="atrasam">${atrasam.map((x) => `<li><b>${esc(x.nome)}</b><small>${R.plural(x.vezes, 'vez', 'vezes')}, ${R.decimal(x.media)} ${x.media === 1 ? 'dia' : 'dias'} em média</small></li>`).join('')}</ol>` : '<p class="folga">Nenhuma até agora. Que casa!</p>'}</section></div>
      ${daCasa(casa, hoje)}
      <section class="painel feitas" aria-labelledby="h"><header><div><h2 id="h">${eu ? 'O que você fez' : 'Quem fez o quê'}</h2></div></header>${[...dias].map(([data, l]) => `<h3>${R.maiuscula(D.relativa(data, hoje))}</h3><ul>${l.map((h) => `<li${h.tipo === 'pulou' ? ' class="apagada"' : ''}>${h.tipo === 'pulou' ? `<span class="avatar vago">${ico('pular')}</span>` : avatares(h.por)}<span>${esc(h.nome)}${h.tipo === 'pulou' ? ' <small>pulada</small>' : ''}</span>${CD.provas.lugar(h)}<time>${h.hora}</time></li>`).join('')}</ul>`).join('')}
        ${ultimos.length > quantos ? botao('Ver mais antigas', 'mais-historico') : ''}</section>`;
  }
  function ligar(el) {
    CD.provas.preencher(el);
    const d = $('.detalhe', el);
    const mostrar = (b) => { d.textContent = b.dataset.detalhe; $$('.coluna', el).forEach((c) => c.classList.toggle('vista', c === b)); };
    for (const b of $$('.coluna', el)) for (const ev of ['mouseenter', 'focus', 'click']) b.addEventListener(ev, () => mostrar(b));
  }

  /* ---------- Imagem do mês ---------- */
  async function pintar(e, op) {
    const m = R.doMes(e, mes);
    await Promise.all(['800 80px Bricolage', '600 40px Figtree'].map((f) => document.fonts.load(f)));
    const estilo = getComputedStyle(document.documentElement);
    const cor = (n) => estilo.getPropertyValue(n).trim();
    const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 });
    const g = c.getContext('2d');
    const escrever = (t, x, y, fonte, tinta, alinhar = 'left', largura = 900) => {
      g.font = fonte; g.fillStyle = tinta; g.textAlign = alinhar;
      let s = t;
      while (g.measureText(s).width > largura && s.length > 2) s = s.slice(0, -2) + '…';
      g.fillText(s, x, y);
    };
    const [titulo, corpo] = ['Bricolage, sans-serif', 'Figtree, sans-serif'];
    g.fillStyle = cor('--fundo'); g.fillRect(0, 0, 1080, 1350);
    // A mesma casa da tela Hoje, com uma janela acesa na cor de quem fez, na proporção do mês.
    const cores = op.nomes ? ativas(e).flatMap((p) => Array(m.total ? Math.round((m.pessoas[p.id].feito / m.total) * 8) : 0).fill(p.cor)).slice(0, 8) : Array(8).fill('ciano');
    const [cx, base] = [540, 660];
    g.fillStyle = cor('--casa-telhado'); g.beginPath(); g.moveTo(250, 330); g.lineTo(cx, 170); g.lineTo(830, 330); g.fill();
    g.fillStyle = cor('--casa-parede'); g.fillRect(300, 330, 480, base - 330);
    for (let k = 0; k < 8; k++) { g.fillStyle = cores[k] ? cor(`--${cores[k]}-b`) : cor('--casa-vidro'); g.beginPath(); g.roundRect(340 + (k % 4) * 105, 362 + Math.floor(k / 4) * 110, 84, 84, 10); g.fill(); }
    g.fillStyle = cor('--casa-telhado'); g.beginPath(); g.roundRect(500, base - 78, 80, 78, [40, 40, 0, 0]); g.fill();
    g.fillStyle = cor('--linha-forte'); g.fillRect(90, base, 900, 4);
    escrever('Casa em Dia', 90, 110, `800 44px ${titulo}`, cor('--texto'));
    escrever(m.titulo, 90, 790, `800 78px ${titulo}`, cor('--texto'));
    const dados = [[String(m.tarefas), m.tarefas === 1 ? 'tarefa feita' : 'tarefas feitas'], op.tempo ? [R.duracao(m.minutos), 'cuidando da casa'] : null, [`${m.noDia}%`, 'no dia planejado']].filter(Boolean);
    dados.forEach(([n, t], k) => { const x = 90 + k * (900 / dados.length); escrever(n, x, 920, `800 84px ${titulo}`, cor('--texto'), 'left', 900 / dados.length - 20); escrever(t, x, 970, `500 32px ${corpo}`, cor('--suave'), 'left', 900 / dados.length - 20); });
    if (op.nomes && m.total) {
      let x = 90;
      const l = ativas(e).filter((p) => m.pessoas[p.id].feito);
      const util = 900 - (l.length - 1) * 6;
      const total = l.reduce((s, p) => s + m.pessoas[p.id].feito, 0);
      l.forEach((p, k) => { const w = (m.pessoas[p.id].feito / total) * util; g.fillStyle = cor(`--${p.cor}`); g.beginPath(); g.roundRect(x, 1050, w, 40, 8); g.fill(); g.beginPath(); g.arc(102 + k * (900 / l.length), 1140, 12, 0, 7); g.fill(); escrever(`${p.nome}: ${R.plural(m.pessoas[p.id].vezes, 'tarefa', 'tarefas')}`, 126 + k * (900 / l.length), 1151, `600 34px ${corpo}`, cor('--texto'), 'left', 900 / l.length - 50); x += w + 6; });
    }
    if (m.favorita) escrever(`Mais repetida: ${m.favorita.nome}, ${m.favorita.vezes}x`, 90, 1260, `500 34px ${corpo}`, cor('--suave'));
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }
  function imagem() {
    let blob = null;
    let url = '';
    janela({
      titulo: 'Imagem do mês', classe: 'gaveta', rotulo: 'Compartilhar',
      corpo: `<fieldset class="marcas"><legend>Mostrar</legend>${marcar('nomes', 'Nomes e divisão', true)}${marcar('tempo', 'Tempo', true)}</fieldset><img id="previa-mes" alt="Prévia do resumo do mês" width="1080" height="1350">`,
      ligar: (el) => {
        const montar = async () => {
          const f = new FormData($('form', el));
          blob = await pintar(loja.estado, { nomes: f.has('nomes'), tempo: f.has('tempo') });
          URL.revokeObjectURL(url);
          url = URL.createObjectURL(blob);
          $('#previa-mes', el).src = url;
        };
        el.addEventListener('change', montar);
        el.addEventListener('close', () => URL.revokeObjectURL(url));
        montar();
      },
      enviar: () => {
        const nome = `casa-em-dia-${mes}.png`;
        const arquivo = new File([blob], nome, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [arquivo] })) navigator.share({ files: [arquivo] }).catch(() => {});
        else { CD.ui.baixar(nome, blob); avisar('Imagem baixada. É só anexar na conversa.'); }
      }
    });
  }
  CD.app.registrar('historico', { titulo: 'Histórico', desenhar, ligar }, {
    mes: (d) => { mes = D.somarMeses(`${mes}-01`, Number(d.n)).slice(0, 7); CD.app.desenhar(); },
    'mais-historico': () => { quantos += 60; CD.app.desenhar(); },
    'mes-imagem': imagem
  });
})();
