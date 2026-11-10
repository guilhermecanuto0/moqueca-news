-- moqueca.news — Pacote 1: mais lidas, urgente e "atualizado há"
-- Cole no SQL Editor do Supabase e clique em Run (pode rodar mais de uma vez).

alter table public.articles add column if not exists views      integer     not null default 0;
alter table public.articles add column if not exists breaking   boolean     not null default false;
alter table public.articles add column if not exists updated_at timestamptz;

create index if not exists articles_most_read_idx on public.articles (status, published_at desc, views desc);

-- soma +1 visualização de forma segura (sem conflito entre acessos simultâneos)
create or replace function public.increment_views(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.articles set views = views + 1 where id = p_id and status = 'published';
$$;

revoke all on function public.increment_views(uuid) from public, anon, authenticated;

-- confere: deve listar views, breaking e updated_at
select column_name, data_type from information_schema.columns
where table_name = 'articles' and column_name in ('views','breaking','updated_at');
