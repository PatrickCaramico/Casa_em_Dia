/* Um Postgres de verdade, dentro do Node, com o mesmo nuvem/supabase.sql que vai para o Supabase. */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export async function abrirNuvem() {
  const db = await PGlite.create();
  await db.exec('create role anon; create role authenticated;');
  const sql = readFileSync(new URL('../nuvem/supabase.sql', import.meta.url), 'utf8');
  await db.exec(sql);
  await db.exec(sql); // rodar de novo não pode quebrar nem apagar nada
  await db.exec('set role anon;'); // daqui em diante, só o que a chave pública consegue
  const ARGS = { cd_criar: ['senha'], cd_sincronizar: ['senha', 'desde', 'aparelho', 'mudancas'], cd_apagar: ['senha'] };
  let fila = Promise.resolve();
  const pedir = (funcao, dados) => (fila = fila.catch(() => {}).then(async () => {
    const args = ARGS[funcao].map((a) => (a === 'mudancas' ? JSON.stringify(dados[a]) : dados[a]));
    const { rows } = await db.query(`select public.${funcao}(${ARGS[funcao].map((a, k) => `${a} => $${k + 1}`).join(', ')}) as r`, args);
    return rows[0].r;
  }));
  return { db, pedir };
}
