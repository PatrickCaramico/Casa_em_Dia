/* Gera os PNG a partir de icones/icone.svg: node ferramentas/icones.mjs [começo do nome]. Usa o navegador dos testes. */
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const pasta = fileURLToPath(new URL('../icones/', import.meta.url));
const svg = readFileSync(pasta + 'icone.svg', 'utf8');
const cheio = svg.replace('rx="112"', '').replace(/(<path d="M76)/, '<g transform="translate(51 51) scale(.8)">$1').replace('</svg>', '</g></svg>');
const fonte = readFileSync(fileURLToPath(new URL('../fontes/bricolage.woff2', import.meta.url))).toString('base64');
const nav = await chromium.launch({ channel: process.env.NAVEGADOR || undefined });
const so = process.argv[2] || '';
const foto = async (nome, w, h, corpo, fundo) => {
  if (!nome.startsWith(so)) return;
  const p = await nav.newPage({ viewport: { width: w, height: h } });
  await p.setContent(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${fonte});font-weight:200 800}*{margin:0}body{background:${fundo || 'transparent'}}svg{display:block;width:100%;height:100%}</style>${corpo}`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: pasta + nome, omitBackground: !fundo });
  await p.close();
};
await foto('icone-192.png', 192, 192, svg);
await foto('icone-512.png', 512, 512, svg);
await foto('icone-180.png', 180, 180, svg.replace('rx="112"', ''), '#12142a');
await foto('icone-cheio.png', 512, 512, cheio, '#12142a');
await foto('compartilhar.png', 1200, 630, `<div style="display:flex;align-items:center;gap:50px;height:630px;padding:0 90px;box-sizing:border-box;color:#eef0ff"><div style="width:360px;height:360px;flex:none">${svg}</div><div style="font-family:B"><b style="font-size:104px;letter-spacing:-3px;line-height:1">Casa em Dia</b><p style="font-size:42px;line-height:1.25;margin-top:22px;color:#adb3d8">A divisão justa é a que cabe na rotina de vocês.</p></div></div>`, '#0a0b1a');
// Um para cada atalho do ícone do app (manifest.json), com o mesmo traço dos ícones de dentro.
const traco = (d, cor) => `<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#12142a"/><path transform="translate(9 9) scale(1.25)" d="${d}" fill="none" stroke="${cor}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
await foto('atalho-hoje.png', 192, 192, traco('M4 11.2 12 4.5l8 6.7M6 9.6V19.5h12V9.6M10 19.5v-5h4v5', '#ffc65c'));
await foto('atalho-minutos.png', 192, 192, traco('M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M12 7.5V12l3 2', '#3ee6f0'));
await foto('atalho-acabou.png', 192, 192, traco('M3.5 5H6l2.2 10h9.3L20 8H7M9.5 19h.01M16.5 19h.01', '#c08bff'));
await nav.close();
