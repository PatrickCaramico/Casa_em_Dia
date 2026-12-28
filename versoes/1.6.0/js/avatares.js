/* Casa em Dia: avatares ilustrados para quem não quer pôr foto. O fundo é sempre a cor da pessoa, então nenhum tem cor própria de fundo. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});

  const PELES = { a: '#ffd9bd', b: '#eeb58c', c: '#c98a5e', d: '#8d5a3b', e: '#5f3a28' };
  const TRACO = '#2a1a2e';
  const c = (x, y, r, cor) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>`;
  const p = (d, cor) => `<path fill="${cor}" d="${d}"/>`;
  const l = (d, w = 1.8, cor = TRACO) => `<path fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;

  /** Cada cabelo tem a parte de trás (antes do rosto) e a da frente. */
  const CABELOS = {
    curto: [() => '', (k) => p('M10.5 23C9.5 12 16 7 24.5 7S38.5 12.5 37.5 23c-1.5-4-4-6.5-7.5-8-5 2.5-15 1.5-19.5 8z', k)],
    topete: [() => '', (k) => p('M10.5 23c-1-7 1-11 5-13 3-5 13-7 18-3 4 2 5 9 4 16-1.5-4-3-7-6-8-6 1-12 0-15-1-3 2-5 5-6 9z', k)],
    longo: [(k) => p('M8 25C8 12 14.5 6 24 6s16 6 16 19v16H8z', k), (k) => p('M10.5 23.500C10.5 12.5 17 8.5 24 8.500s13.5 4 13.5 15c-5.5-1.5-10.5-5-12.5-9.5-3 4.5-9 8-14.5 9.500z', k)],
    franja: [(k) => p('M8.5 24C8.5 12 15 6.5 24 6.500S39.5 12 39.5 24v9.500c-4 2-27 2-31 0z', k), (k) => p('M10.5 21.500C10.5 12 17 8 24 8s13.5 4 13.5 13.500c-8-3-19-3-27 0z', k)],
    coque: [(k) => c(24, 6.5, 5.5, k), (k) => p('M10.5 23C10 13 16 9 24 9s14 4 13.5 14c-3-5-7.5-8-13.5-8s-10.5 3-13.5 8z', k)],
    cachos: [(k) => [[11, 25, 5], [9.5, 18, 5], [13, 11.5, 5.5], [20, 7.5, 5.5], [28, 7.5, 5.5], [35, 11.5, 5.5], [38.5, 18, 5], [37, 25, 5]].map((x) => c(...x, k)).join(''), (k) => [[15, 14, 4], [21, 12, 4], [27, 12, 4], [33, 14, 4]].map((x) => c(...x, k)).join('')],
    black: [(k) => c(24, 18.5, 17, k), (k) => p('M11.5 21c1-7 6-10.5 12.5-10.500S35.5 14 36.5 21c-3-3.5-7-5-12.5-5s-9.5 1.5-12.5 5z', k)],
    rabo: [(k) => p('M34 10c8 0 10 7 8 14s-3 8-1 13c-8-2-9-10-7-16z', k), (k) => p('M10.5 23C9.5 12.5 16 7.5 24 7.500s14.5 5 13.5 15.500c-3.5-2-8-6-9.5-9.5-4 5-11 8-17.5 9.500z', k)],
    grisalho: [(k) => c(11, 22, 4, k) + c(37, 22, 4, k), () => ''],
    lenco: [(k) => p('M8.5 26C8 12 15 6 24 6s16 6 15.5 20c0 8-4 13-7 15h-17c-3-2-7-7-7-15z', k), (k) => p('M10.5 24C10 13 17 9 24 9s14 4 13.5 15c-3-6-7.5-9-13.5-9s-10.5 3-13.5 9z', k)]
  };
  const EXTRAS = {
    oculos: `<g fill="none" stroke="${TRACO}" stroke-width="1.6"><circle cx="18.5" cy="25" r="4.3"/><circle cx="29.5" cy="25" r="4.3"/><path d="M22.8 25h2.4"/></g>`,
    brincos: c(10.5, 30, 1.7, '#ffd34d') + c(37.5, 30, 1.7, '#ffd34d')
  };
  function gente({ pele, cabelo, tom, roupa, barba, extra }) {
    const [tras, frente] = CABELOS[cabelo];
    const t = PELES[pele];
    return `${tras(tom)}${p('M7 48c1-9 8-12 17-12s16 3 17 12z', roupa)}${p('M19.5 31h9v6.500a4.5 4.5 0 0 1-9 0z', t)}${c(24, 24, 13, t)}
      ${barba ? p('M11.2 25c1 9 5.5 13.5 12.8 13.500S35.8 34 36.8 25c-2 3.5-4 4.5-6.3 4.5-4.3-1.5-8.7-1.5-13 0-2.3 0-4.3-1-6.3-4.500z', barba) : ''}
      ${frente(tom)}${c(18.5, 25, 1.6, TRACO)}${c(29.5, 25, 1.6, TRACO)}${l('M20.2 31c2 2 5.6 2 7.6 0', 1.8, barba ? '#fff' : TRACO)}${extra ? EXTRAS[extra] : ''}`;
  }

  const LISTA = {
    curto: ['Cabelo curto', gente({ pele: 'b', cabelo: 'curto', tom: '#3b2419', roupa: '#34406e' })],
    barba: ['Barba', gente({ pele: 'a', cabelo: 'topete', tom: '#5b3420', barba: '#5b3420', roupa: '#2f5d50' })],
    longo: ['Cabelo longo', gente({ pele: 'b', cabelo: 'longo', tom: '#2b1a17', roupa: '#b8325e' })],
    cachos: ['Cachos', gente({ pele: 'c', cabelo: 'cachos', tom: '#3a1f16', roupa: '#e8804a', extra: 'brincos' })],
    black: ['Black power', gente({ pele: 'd', cabelo: 'black', tom: '#1f1418', roupa: '#f0b429' })],
    franja: ['Franja', gente({ pele: 'a', cabelo: 'franja', tom: '#c4562f', roupa: '#3c5fb0' })],
    oculos: ['Óculos', gente({ pele: 'a', cabelo: 'topete', tom: '#d9a441', roupa: '#5a3d8a', extra: 'oculos' })],
    coque: ['Coque', gente({ pele: 'e', cabelo: 'coque', tom: '#1c1215', roupa: '#d14a8b', extra: 'brincos' })],
    rabo: ['Rabo de cavalo', gente({ pele: 'a', cabelo: 'rabo', tom: '#8a4b25', roupa: '#1f7a72' })],
    lenco: ['Lenço', gente({ pele: 'c', cabelo: 'lenco', tom: '#7a4fc9', roupa: '#4a2f86' })],
    careca: ['Careca com barba', gente({ pele: 'd', cabelo: 'grisalho', tom: '#8d5a3b', barba: '#241619', roupa: '#eef0ff' })],
    grisalho: ['Grisalho', gente({ pele: 'b', cabelo: 'grisalho', tom: '#d5d8e6', roupa: '#7b3b3b', extra: 'oculos' })],
    gato: ['Gato', `${p('M9 21 10 5l11 7.500zM39 21 38 5l-11 7.500z', '#4a4464')}${p('M12 16l.7-6 5 3.500zM36 16l-.7-6-5 3.500z', '#f2a3b8')}${p('M7 27C7 16 14 11 24 11s17 5 17 16-7 16-17 16S7 38 7 27z', '#4a4464')}${c(17, 25, 3.4, '#ffe08a')}${c(31, 25, 3.4, '#ffe08a')}${c(17, 25, 1.5, TRACO)}${c(31, 25, 1.5, TRACO)}${p('M21.8 30h4.400L24 32.600z', '#f2a3b8')}${l('M24 32.600c0 3-4 3.4-5 1.400M24 32.600c0 3 4 3.4 5 1.400M5 28l7 1.500M5 34l7-1.500M43 28l-7 1.500M43 34l-7-1.5', 1.4, '#fff')}`],
    cachorro: ['Cachorro', `${p('M9 26C9 14 15 9 24 9s15 5 15 17-6 17-15 17S9 38 9 26z', '#f3d3a4')}${p('M13 11C5 11 3 19 5 29c4 3 8 0 9-6zM35 11c8 0 10 8 8 18-4 3-8 0-9-6z', '#8a5634')}${p('M26 9c8 0 12 5 13 14-3 7-11 6-13-1z', '#b9794a')}${c(18, 23, 2, TRACO)}${c(30, 23, 2, TRACO)}${p('M20 28.500c0-2.5 8-2.5 8 0S25.5 33 24 33s-4-2-4-4.500z', TRACO)}${p('M21.5 35.500h5V39a2.5 2.5 0 0 1-5 0z', '#ee6f86')}${l('M24 33v2.500M18 35c2.5 1.5 9.5 1.5 12 0', 1.6)}`],
    planta: ['Cacto', `${p('M17 34V15a7 7 0 0 1 14 0v19z', '#3e9e5c')}${p('M17 27h-3a5.5 5.5 0 0 1-5.5-5.500V19a2.5 2.5 0 0 1 5 0v2c0 1 .5 1.5 1.5 1.500h2zM31 25h3a5.5 5.5 0 0 0 5.5-5.500V17a2.5 2.5 0 0 0-5 0v2c0 1-.5 1.5-1.5 1.500h-2z', '#2f8049')}${c(24, 7.5, 3, '#ff8fc0')}${p('M13.5 33h21l-2 11a2 2 0 0 1-2 1.600h-13a2 2 0 0 1-2-1.600z', '#c4562f')}${c(21, 20, 1.5, TRACO)}${c(27, 20, 1.5, TRACO)}${l('M21.8 24.500c1.3 1.3 3.1 1.3 4.4 0', 1.6)}`],
    robo: ['Robô', `${l('M24 12V6', 2.4)}${c(24, 5.5, 2.6, '#ff7a90')}${p('M10 13h28a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V17a4 4 0 0 1 4-4z', '#e4e8ff')}${p('M13 18h22a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z', '#1b1e3c')}${c(18, 25, 2.8, '#3ee6f0')}${c(30, 25, 2.8, '#3ee6f0')}${l('M20 36h8', 2)}`]
  };

  const existe = (id) => Object.hasOwn(LISTA, id);
  const desenhar = (id) => `<svg viewBox="0 0 48 48" aria-hidden="true">${LISTA[id][1]}</svg>`;
  CD.avatares = { NOMES: Object.fromEntries(Object.entries(LISTA).map(([id, [nome]]) => [id, nome])), existe, desenhar };
})();
