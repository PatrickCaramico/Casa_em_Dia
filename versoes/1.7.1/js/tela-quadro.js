/* Casa em Dia: o quadro da cozinha (tela cheia, letra grande, relógio) e a folha da semana para a geladeira. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const R = CD.resumos;
  const { esc, ico, avatar, avatares, acao, botao, janela, avisar, $ } = CD.ui;
  const { ativas } = CD.equilibrio;
  const { loja, app } = CD;

  /* ---------- Quadro da cozinha ---------- */
  const agora = () => D.hora(D.agora());
  function desenhar(e, op) {
    const { hoje } = op;
    const lista = R.deHoje(e, hoje);
    const tarde = CD.acoes.atrasadas(e, hoje);
    const feitas = e.historico.filter((h) => h.data === hoje && h.tipo === 'feito');
    const luzes = [...feitas.map((h) => R.pessoa(e, h.por[0]).cor), ...Array(lista.length + tarde.length).fill('')];
    const linha = (t) => `<li><button type="button" class="q-tarefa" ${acao('feito', { id: t.id })}><i>${ico('ok')}</i><span><span class="so-leitor">Feito: </span><b>${esc(t.nome)}</b><small>${t.proxima.data < hoje ? 'de outro dia' : CD.disponibilidade.janela(t.proxima.janela).nome}, ${R.duracao(t.minutos)}</small></span></button></li>`;
    const tudo = [...tarde, ...lista];
    const grupos = ativas(e).map((p) => ({ cor: p.cor, topo: `${avatar(p, 'grande')}<h2>${esc(p.nome)}</h2>`, l: tudo.filter((t) => String(t.proxima.resp) === p.id) }));
    const juntos = tudo.filter((t) => t.proxima.resp.length !== 1);
    if (juntos.length) grupos.push({ cor: '', topo: `<span class="quem">${avatares(juntos[0].proxima.resp)}</span><h2>Juntos</h2>`, l: juntos });
    const mercado = CD.compras.quantos(e);
    const manut = CD.equilibrio.abertas(e).filter((t) => t.manutencao && t.proxima.data <= D.somar(hoje, 7));
    const pe = [...CD.rotina.rotinas(e, hoje).map((x) => R.fraseRotina(e, x)), mercado ? `${R.plural(mercado, 'item', 'itens')} no mercado` : '', manut.length ? `Manutenção por perto: ${R.juntar(manut.slice(0, 3).map((t) => t.nome))}` : ''].filter(Boolean);
    return `<section class="q-topo"><div class="q-casa">${CD.casa.desenhar(luzes, CD.enfeites.ver(e, hoje).desenhos)}</div><div><time id="q-hora">${agora()}</time><p>${R.maiuscula(D.nomeDia(hoje))}, ${D.longa(hoje)}</p><h1 tabindex="-1">${esc(R.fraseDoDia(e, hoje))}</h1></div></section>
      <div class="q-pessoas">${grupos.map((g) => `<section class="painel"${g.cor ? ` data-cor="${g.cor}"` : ''}><header>${g.topo}</header>${g.l.length ? `<ul>${g.l.map(linha).join('')}</ul>` : '<p class="folga">Livre por hoje</p>'}</section>`).join('')}</div>
      <footer class="q-pe"><p>${esc(pe.join('. '))}</p><div class="linha">${document.fullscreenEnabled ? botao('Tela cheia', 'quadro-cheia', {}, { classe: 'sutil', icone: 'tela' }) : ''}<a class="b sutil" href="#hoje">${ico('fechar')}<span>Sair do quadro</span></a></div></footer>`;
  }
  let trava = null;
  /** Mantém a tela acesa enquanto o quadro está aberto, se o aparelho deixar. */
  async function acesa() {
    const quer = app.tela === 'quadro' && !document.hidden;
    if (!quer && trava) { trava.release().catch(() => {}); trava = null; }
    if (!quer || trava || !navigator.wakeLock) return;
    try { trava = await navigator.wakeLock.request('screen'); trava.addEventListener('release', () => { trava = null; }); } catch (_) { /* bateria fraca ou sem permissão: a tela apaga como de costume */ }
  }
  setInterval(() => { const h = $('#q-hora'); if (h && h.textContent !== agora()) h.textContent = agora(); }, 5000);
  document.addEventListener('visibilitychange', acesa);
  addEventListener('hashchange', () => { acesa(); if (app.tela !== 'quadro' && document.fullscreenElement) document.exitFullscreen().catch(() => {}); });

  /* ---------- Folha da semana para a geladeira ---------- */
  const LARGURA = 1240;
  const ALTURA = 1754; // A4 a 150 pontos por polegada
  const endereco = () => (/^https?:$/.test(location.protocol) ? location.href.split('#')[0] : '');
  async function pintar(e, op, comNomes) {
    await Promise.all(['800 60px Bricolage', '600 30px Figtree', '500 30px Figtree'].map((f) => document.fonts.load(f)));
    const previsao = CD.rodizio.projetar(e, 7, op);
    const c = Object.assign(document.createElement('canvas'), { width: LARGURA, height: ALTURA });
    const g = c.getContext('2d');
    const escrever = (t, x, y, fonte, tinta, largura = 900) => {
      g.font = fonte; g.fillStyle = tinta; g.textAlign = 'left';
      let s = t;
      while (g.measureText(s).width > largura && s.length > 2) s = `${s.slice(0, -2)}…`;
      g.fillText(s, x, y);
      return g.measureText(s).width;
    };
    // Sempre clara, para gastar pouca tinta. As cores são as do tema claro, que têm contraste no branco.
    const COR = { ciano: '#138fa3', roxo: '#8a55e0', ambar: '#b07a0c', rosa: '#d14a8b', verde: '#2f8f55', azul: '#2f6fd6' };
    const [tinta, suave] = ['#1b1530', '#554c6e'];
    g.fillStyle = '#fff'; g.fillRect(0, 0, LARGURA, ALTURA);
    escrever('A semana da casa', 80, 140, '800 72px Bricolage, sans-serif', tinta);
    escrever(`De ${D.curta(op.hoje)} a ${D.curta(D.somar(op.hoje, 6))}`, 80, 196, '500 34px Figtree, sans-serif', suave);
    let x = 80;
    if (comNomes) for (const p of ativas(e)) { g.fillStyle = COR[p.cor]; g.beginPath(); g.arc(x + 13, 247, 13, 0, 7); g.fill(); x += 38 + escrever(p.nome, x + 38, 258, '600 32px Figtree, sans-serif', tinta, 260) + 36; }
    const url = endereco();
    const m = url && CD.qr.gerar(url);
    if (m) {
      const lado = Math.floor(190 / m.length);
      const [qx, qy] = [LARGURA - 80 - m.length * lado, 62];
      g.fillStyle = '#000';
      m.forEach((l, a) => l.forEach((preto, b) => { if (preto) g.fillRect(qx + b * lado, qy + a * lado, lado, lado); }));
    }
    const dias = Array.from({ length: 7 }, (_, k) => { const data = D.somar(op.hoje, k); return { data, l: previsao.filter((v) => v.data === data) }; });
    const unidades = dias.reduce((s, d) => s + Math.max(1, d.l.length) + 0.55, 0);
    const h = Math.min(56, (ALTURA - 320 - 70) / unidades);
    const letra = Math.min(34, h * 0.68);
    let y = 320;
    for (const d of dias) {
      const n = Math.max(1, d.l.length);
      g.fillStyle = '#dcd3ee'; g.fillRect(80, y, LARGURA - 160, 2);
      const nomeDia = escrever(R.maiuscula(D.nomeDia(d.data)), 80, y + h * 0.95, `700 ${letra * 1.05}px Bricolage, sans-serif`, tinta, 180);
      escrever(`${D.partes(d.data)[2]}/${D.partes(d.data)[1]}`, 92 + nomeDia, y + h * 0.95, `500 ${letra * 0.85}px Figtree, sans-serif`, suave, 80);
      if (!d.l.length) escrever('Livre', 350, y + h * 0.95, `500 ${letra}px Figtree, sans-serif`, suave);
      d.l.forEach((v, k) => {
        const base = y + h * (k + 0.95);
        const q = letra * 0.82;
        g.strokeStyle = suave; g.lineWidth = 2.5; g.strokeRect(350, base - q, q, q);
        let px = 350 + q + 18;
        if (comNomes) for (const id of v.resp) { g.fillStyle = COR[R.pessoa(e, id).cor]; g.beginPath(); g.arc(px + q * 0.4, base - q * 0.45, q * 0.4, 0, 7); g.fill(); px += q; }
        escrever(v.nome, px + 8, base, `600 ${letra}px Figtree, sans-serif`, tinta, 540);
        if (comNomes && v.resp.length) escrever(R.nomes(e, v.resp), 930, base, `500 ${letra * 0.85}px Figtree, sans-serif`, suave, 230);
      });
      y += h * (n + 0.55);
    }
    escrever(m ? 'O quadro muda durante a semana. Aponte a câmera para o código e veja como está agora.' : 'O quadro muda durante a semana. O app sempre tem a versão de agora.', 80, ALTURA - 46, '500 26px Figtree, sans-serif', suave, LARGURA - 160);
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }
  function geladeira() {
    const op = loja.op();
    const nome = `semana-da-casa-${op.hoje}.png`;
    let blob = null;
    let url = '';
    janela({
      titulo: 'Folha para a geladeira', classe: 'gaveta', rotulo: 'Compartilhar',
      corpo: `<fieldset class="marcas"><legend>Mostrar</legend>${CD.ui.marcar('nomes', 'Quem faz', true)}</fieldset><img id="previa-semana" alt="Prévia da folha com as tarefas dos próximos 7 dias" width="${LARGURA}" height="${ALTURA}"><p class="dica">Em tamanho A4, pronta para imprimir.${CD.nuvem.s ? ' O código QR abre o app, mas não leva o convite da casa.' : ''}</p>`,
      rodape: botao('Baixar', 'folha-baixar', {}, { classe: 'sutil', icone: 'baixar' }),
      ligar: (el) => {
        const montar = async () => {
          blob = await pintar(loja.estado, op, new FormData($('form', el)).has('nomes'));
          URL.revokeObjectURL(url);
          url = URL.createObjectURL(blob);
          $('#previa-semana', el).src = url;
        };
        app.acoes['folha-baixar'] = () => { if (blob) CD.ui.baixar(nome, blob); };
        el.addEventListener('change', montar);
        el.addEventListener('close', () => URL.revokeObjectURL(url));
        montar();
      },
      enviar: () => {
        const arquivo = new File([blob], nome, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [arquivo] })) navigator.share({ files: [arquivo] }).catch(() => {});
        else { CD.ui.baixar(nome, blob); avisar('Imagem baixada. É só imprimir.'); }
      }
    });
  }

  app.registrar('quadro', { titulo: 'Quadro da cozinha', desenhar, ligar: () => { acesa(); } }, {
    geladeira,
    'quadro-cheia': () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => avisar('Este aparelho não deixou abrir em tela cheia.')); }
  });
})();
