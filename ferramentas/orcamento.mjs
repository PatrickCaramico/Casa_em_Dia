/* Tamanho do app e tempo de abertura: npm run orcamento. Passar do tamanho faz o comando falhar; passar do tempo só avisa, porque o
   relógio de uma máquina emprestada varia. No GitHub, os dois aparecem como aviso na verificação e na tabela do resumo. */
import { appendFileSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { calcular } from './marca.mjs';
import { QUARTA, viverNaPagina } from '../testes/navegador/comum.mjs';

export const LIMITES = { inteiro: 700, pelaRede: 320, primeira: 2500, seguinte: 1200 };
const PORTA = 4190;
const raiz = new URL('../', import.meta.url);

/** Em KB: tudo o que o app guarda no aparelho para abrir sem internet, e quanto disso passa pela rede (texto comprimido). */
export function tamanho() {
  let [inteiro, pelaRede] = [0, 0];
  for (const a of calcular().arquivos) {
    const b = readFileSync(new URL(a === './' ? 'index.html' : a, raiz));
    inteiro += b.length;
    pelaRede += /\.(woff2|png)$/.test(a) ? b.length : gzipSync(b).length;
  }
  return { inteiro: Math.round(inteiro / 1024), pelaRede: Math.round(pelaRede / 1024) };
}
const mediana = (l) => l.sort((a, b) => a - b)[Math.floor(l.length / 2)];

/** Em ms, até a tela Hoje aparecer pronta com 40 dias de história: celular quatro vezes mais lento que esta máquina, em 4G de uns 10 Mb/s. */
async function abertura() {
  const servidor = spawn(process.execPath, [fileURLToPath(new URL('servir.mjs', import.meta.url)), String(PORTA)], { stdio: 'ignore' });
  const nav = await chromium.launch({ channel: process.env.NAVEGADOR || undefined });
  try {
    const url = `http://127.0.0.1:${PORTA}/`;
    for (let k = 0; k < 50; k++) { try { await fetch(url); break; } catch (_) { await new Promise((r) => { setTimeout(r, 100); }); } }
    const medir = async (comCache) => {
      const c = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: comCache ? 'allow' : 'block' });
      const p = await c.newPage();
      await p.clock.setFixedTime(new Date(QUARTA));
      await p.goto(url);
      await p.evaluate(viverNaPagina, 40);
      if (comCache) { await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); }
      const cdp = await c.newCDPSession(p);
      await cdp.send('Network.enable');
      if (!comCache) {
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
        await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 1.2e6, uploadThroughput: 5e5 });
      }
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const tempos = [];
      for (let k = 0; k < 5; k++) {
        const t0 = process.hrtime.bigint();
        await p.reload({ waitUntil: 'commit' });
        await p.waitForSelector('.heroi');
        tempos.push(Number(process.hrtime.bigint() - t0) / 1e6);
      }
      await c.close();
      return Math.round(mediana(tempos));
    };
    return { primeira: await medir(false), seguinte: await medir(true) };
  } finally { await nav.close(); servidor.kill(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const m = { ...tamanho(), ...await abertura() };
  const NOMES = { inteiro: ['Tamanho do app inteiro', 'KB'], pelaRede: ['Tamanho pela rede, comprimido', 'KB'], primeira: ['Abertura baixando tudo, 4G', 'ms'], seguinte: ['Abertura com o app já guardado', 'ms'] };
  const linhas = Object.entries(NOMES).map(([k, [nome, u]]) => ({ k, nome, valor: `${m[k]} ${u}`, limite: `${LIMITES[k]} ${u}`, passou: m[k] > LIMITES[k] }));
  for (const l of linhas) {
    console.log(`${l.passou ? '!' : ' '} ${l.nome}: ${l.valor} (limite ${l.limite})`);
    if (l.passou && process.env.CI) console.log(`::warning title=Orçamento de desempenho::${l.nome}: ${l.valor}, acima do limite de ${l.limite}`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `| Orçamento | Medido | Limite |\n|---|---|---|\n${linhas.map((l) => `| ${l.passou ? '⚠️ ' : ''}${l.nome} | ${l.valor} | ${l.limite} |`).join('\n')}\n`);
  if (m.inteiro > LIMITES.inteiro || m.pelaRede > LIMITES.pelaRede) process.exitCode = 1;
}
