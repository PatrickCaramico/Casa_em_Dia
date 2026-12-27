/* Casa em Dia: a casa da tela Hoje. Cada tarefa do dia é uma janela, e concluir acende a luz na cor de quem fez.
   Dia cheio, casa mais alta; tudo aceso, sai fumaça da chaminé. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const MAXIMO = 12;

  const pontos = (l, r, cores) => l.map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${r}" data-cor="${cores[k % cores.length]}"/>`).join('');
  const LUZES = ['ambar', 'rosa', 'ciano', 'verde'];
  /** Os detalhes ganhos (js/enfeites.js). `topo` é a altura da parede: o que fica no telhado sobe com a casa. */
  const ENFEITES = {
    lua: () => '<circle class="e-lua" cx="232" cy="34" r="12"/>',
    arvore: () => '<path class="e-tronco" d="M17 206l3-34h6l3 34z"/><path class="e-copa" d="M23 122c13 0 20 9 19 20 7 6 5 20-5 24-9 4-20 4-28 0-10-4-12-18-5-24-1-11 6-20 19-20z"/>',
    flores: () => `<g class="e-caule"><path d="M52 206v-9M241 206v-11M248 206v-7M45 206v-6"/></g><g class="e-luz">${pontos([[52, 195], [241, 193], [248, 197], [45, 198]], 3.2, ['rosa', 'ambar', 'rosa', 'ambar'])}</g>`,
    banco: () => '<path class="e-banco" d="M68 194h32M68 187h32M71 185v21M97 185v21"/>',
    gato: () => '<path class="e-gato" d="M157 206c-3-8 0-14 4-16l-1-8 4 3h4l4-3-1 8c4 3 6 9 4 16zM175 205c6 0 7-6 4-10"/>',
    passarinho: (topo) => `<path class="e-passaro" d="M122 ${topo - 45}c0-6 5-9 10-8l5 2-4 1c0 5-4 7-11 5l-6 2z"/>`,
    luzes: (topo) => `<path class="e-fio" d="M58 ${topo + 5}q36 11 72 0t72 0"/><g class="e-luz">${pontos([[70, topo + 8], [88, topo + 10], [106, topo + 9], [124, topo + 6], [142, topo + 2.5], [160, topo + 0.5], [178, topo + 1], [194, topo + 3.5]], 2.4, ['ambar'])}</g>`,
    natal: (topo) => `<g class="e-luz">${pontos([[52, topo], [68, topo - 9], [84, topo - 18], [100, topo - 27], [116, topo - 36], [130, topo - 44], [144, topo - 36], [160, topo - 27], [176, topo - 18], [192, topo - 9], [208, topo]], 2.8, LUZES)}</g><circle class="e-guirlanda" cx="130" cy="184" r="5"/>`,
    junina: () => `<path class="e-fio" d="M58 167h144"/><g class="e-luz">${Array.from({ length: 9 }, (_, k) => `<path d="M${64 + k * 15.5} 167h9v10l-4.5-3-4.5 3z" data-cor="${LUZES[k % 4]}"/>`).join('')}</g>`
  };

  /** luzes: lista de cores ('' = apagada). enfeites: códigos de ENFEITES. */
  function desenhar(luzes, enfeites = []) {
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
      <path class="chao" d="M8 206.5h244"/><path class="mato" d="M30 206c0-9 4-14 10-14s10 5 10 14zM212 206c0-12 5-18 12-18s12 6 12 18z"/>${Object.keys(ENFEITES).filter((n) => enfeites.includes(n)).map((n) => ENFEITES[n](topo)).join('')}</svg>`;
  }
  CD.casa = { desenhar };
})();
