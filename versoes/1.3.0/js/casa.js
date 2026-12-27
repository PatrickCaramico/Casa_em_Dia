/* Casa em Dia: a casa da tela Hoje. Cada tarefa do dia é uma janela, e concluir acende a luz na cor de quem fez.
   Dia cheio, casa mais alta; tudo aceso, sai fumaça da chaminé. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const MAXIMO = 12;

  /** luzes: lista de cores ('' = apagada). */
  function desenhar(luzes) {
    let l = luzes;
    if (l.length > MAXIMO) { // muitas tarefas: as janelas viram proporção
      const acesas = l.filter(Boolean);
      const n = Math.floor((acesas.length / l.length) * MAXIMO);
      l = [...Array.from({ length: n }, (_, k) => acesas[Math.floor((k * acesas.length) / n)]), ...Array(MAXIMO - n).fill('')];
    }
    const andares = Math.max(1, Math.ceil(l.length / 4));
    const pronta = l.length > 0 && l.every(Boolean);
    const alto = andares * 38 + 14;
    const topo = 206 - 30 - alto; // o térreo tem a porta
    const janelas = [];
    for (let a = 0; a < andares; a++) {
      const linha = l.slice(a * 4, a * 4 + 4);
      const passo = 34;
      const x0 = 130 - ((linha.length - 1) * passo) / 2;
      linha.forEach((cor, k) => {
        const [x, y] = [x0 + k * passo - 11, topo + 14 + (andares - 1 - a) * 38];
        janelas.push(`<g class="vidro${cor ? ' acesa' : ''}"${cor ? ` data-cor="${cor}"` : ''}><rect x="${x}" y="${y}" width="22" height="25" rx="3"/><path d="M${x + 11} ${y}v25M${x} ${y + 12.5}h22"/></g>`);
      });
    }
    return `<svg class="casa${pronta ? ' pronta' : ''}" viewBox="0 0 260 214" aria-hidden="true">
      <g class="estrelas"><circle cx="24" cy="40" r="1.3"/><circle cx="52" cy="18" r="1"/><circle cx="216" cy="26" r="1.4"/><circle cx="240" cy="62" r="1"/><circle cx="14" cy="92" r="1"/><circle cx="198" cy="8" r="1"/></g>
      <g class="fumaca"><circle cx="183" cy="${topo - 40}" r="5"/><circle cx="189" cy="${topo - 53}" r="7"/><circle cx="198" cy="${topo - 68}" r="8.5"/></g>
      <rect class="chamine" x="175" y="${topo - 32}" width="16" height="30" rx="2"/>
      <path class="telhado" d="M44 ${topo + 4} 130 ${topo - 44} 216 ${topo + 4}z"/>
      <rect class="parede" x="58" y="${topo}" width="144" height="${206 - topo}" rx="3"/>
      ${janelas.join('')}
      <path class="porta" d="M118 206v-22a12 12 0 0 1 24 0v22z"/><circle class="macaneta" cx="137" cy="194" r="1.5"/>
      <path class="chao" d="M8 206.5h244"/><path class="mato" d="M30 206c0-9 4-14 10-14s10 5 10 14zM212 206c0-12 5-18 12-18s12 6 12 18z"/></svg>`;
  }
  CD.casa = { desenhar };
})();
