-- Casa em Dia: nuvem opcional para os aparelhos da casa verem o mesmo quadro.
-- Cole tudo no SQL Editor do seu projeto Supabase e clique em Run. Pode rodar de novo sem perder dados.
--
-- Como a proteção funciona:
--   * As tabelas ficam no schema "casa_privado", que a API não publica, com Row Level Security ligada e nenhuma política:
--     com a chave pública ninguém lê nem grava nelas direto.
--   * O site só chama as funções cd_* abaixo, e todas exigem a senha da casa, derivada do código de convite no aparelho.
--     O banco guarda só o hash dela, e o código em si nunca chega aqui.
--   * O conteúdo também chega cifrado com o código. Quem abre o banco vê tamanhos, datas e o tipo de cada registro, não os nomes nem as tarefas.
--   * A chave pública pode ficar no site. A secreta (sb_secret_... ou service_role) nunca deve sair do painel.

create schema if not exists casa_privado;
revoke all on schema casa_privado from public, anon, authenticated;

create table if not exists casa_privado.casas (
  id uuid primary key default gen_random_uuid(),
  hash bytea not null unique,
  contador bigint not null default 0,
  criada_em timestamptz not null default now(),
  usada_em timestamptz not null default now()
);
-- Um registro é uma tarefa, uma conclusão, uma pessoa... `valor` nulo quer dizer apagado.
create table if not exists casa_privado.registros (
  casa uuid not null references casa_privado.casas on delete cascade,
  chave text not null check (length(chave) between 1 and 120),
  valor text check (length(valor) <= 150000),
  quando bigint not null,
  aparelho text not null check (length(aparelho) <= 40),
  seq bigint not null,
  primary key (casa, chave)
);
create index if not exists registros_seq on casa_privado.registros (casa, seq);
alter table casa_privado.casas enable row level security;
alter table casa_privado.registros enable row level security;
revoke all on all tables in schema casa_privado from public, anon, authenticated;

create or replace function casa_privado.hash(senha text) returns bytea language sql immutable set search_path = '' as
$$ select pg_catalog.sha256(pg_catalog.convert_to('casa-em-dia:' || senha, 'UTF8')) $$;

create or replace function public.cd_criar(senha text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if senha is null or senha !~ '^[0-9a-f]{64}$' then raise exception 'senha_invalida'; end if;
  -- Freio contra quem tente encher o banco: nenhuma família cria tantas casas.
  if (select count(*) from casa_privado.casas where criada_em > now() - interval '1 hour') >= 30 then raise exception 'muitas_casas'; end if;
  insert into casa_privado.casas (hash) values (casa_privado.hash(senha));
  return jsonb_build_object('ok', true);
end $$;

-- Recebe as mudanças do aparelho e devolve o que ele ainda não viu. Em cada registro vale quem mexeu por último.
create or replace function public.cd_sincronizar(senha text, desde bigint, aparelho text, mudancas jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c casa_privado.casas;
  m jsonb;
  agora bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  q bigint;
  ap text := cd_sincronizar.aparelho;
  mudou integer;
  saida jsonb;
  ultimo bigint;
begin
  if jsonb_typeof(mudancas) <> 'array' or jsonb_array_length(mudancas) > 300 then raise exception 'pedido_invalido'; end if;
  -- "for update": dois aparelhos ao mesmo tempo entram em fila, e nenhuma mudança fica com número repetido.
  select * into c from casa_privado.casas where hash = casa_privado.hash(senha) for update;
  if not found then raise exception 'casa_inexistente'; end if;
  for m in select * from jsonb_array_elements(mudancas) loop
    q := least((m->>'quando')::bigint, agora + 60000); -- relógio adiantado não ganha para sempre
    insert into casa_privado.registros as r (casa, chave, valor, quando, aparelho, seq)
      values (c.id, m->>'chave', m->>'valor', q, ap, c.contador + 1)
      on conflict (casa, chave) do update set valor = excluded.valor, quando = excluded.quando, aparelho = excluded.aparelho, seq = excluded.seq
      where (excluded.quando, excluded.aparelho) > (r.quando, r.aparelho);
    get diagnostics mudou = row_count;
    if mudou > 0 then c.contador := c.contador + 1; end if;
  end loop;
  if (select count(*) from casa_privado.registros where casa = c.id) > 30000 then raise exception 'casa_cheia'; end if;
  update casa_privado.casas set contador = c.contador, usada_em = now() where id = c.id;
  select coalesce(jsonb_agg(jsonb_build_object('chave', x.chave, 'valor', x.valor, 'quando', x.quando, 'seq', x.seq) order by x.seq), '[]'), max(x.seq)
    into saida, ultimo
    from (select * from casa_privado.registros r where r.casa = c.id and r.seq > coalesce(desde, 0) order by r.seq limit 500) x;
  return jsonb_build_object('registros', saida, 'seq', coalesce(ultimo, desde, 0), 'mais', coalesce(ultimo, 0) > 0 and ultimo < c.contador, 'agora', agora);
end $$;

create or replace function public.cd_apagar(senha text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from casa_privado.casas where hash = casa_privado.hash(senha);
  if not found then raise exception 'casa_inexistente'; end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function casa_privado.hash(text) from public, anon, authenticated;
revoke all on function public.cd_criar(text), public.cd_sincronizar(text, bigint, text, jsonb), public.cd_apagar(text) from public, anon, authenticated;
grant execute on function public.cd_criar(text), public.cd_sincronizar(text, bigint, text, jsonb), public.cd_apagar(text) to anon, authenticated;
