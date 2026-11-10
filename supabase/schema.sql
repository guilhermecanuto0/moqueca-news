-- =====================================================================
-- moqueca.news — estrutura do banco (cole no SQL Editor do Supabase)
-- =====================================================================

create extension if not exists "pgcrypto";

create table if not exists public.articles (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title         text not null,
  subtitle      text not null default '',
  body          text not null default '',
  category      text not null check (category in
                  ('espirito-santo','grande-vitoria','interior','politica','economia','brasil','esportes','cultura')),
  city          text,
  tags          text[] not null default '{}',
  image_url     text,
  image_credit  text,
  source_name   text,
  source_url    text unique,
  status        text not null default 'pending' check (status in ('pending','published','rejected')),
  featured      boolean not null default false,
  ai_generated  boolean not null default false,
  relevance     smallint,
  created_at    timestamptz not null default now(),
  published_at  timestamptz,
  -- busca em português (título pesa mais que o texto)
  search        tsvector generated always as (
                  setweight(to_tsvector('portuguese', coalesce(title,'')), 'A') ||
                  setweight(to_tsvector('portuguese', coalesce(subtitle,'')), 'B') ||
                  setweight(to_tsvector('portuguese', coalesce(body,'')), 'C')
                ) stored
);

create index if not exists articles_status_published_idx on public.articles (status, published_at desc);
create index if not exists articles_category_idx        on public.articles (category, published_at desc);
create index if not exists articles_search_idx          on public.articles using gin (search);

-- Segurança: o público só enxerga notícias publicadas.
-- O site e o robô usam a service_role key (no servidor), que ignora o RLS.
alter table public.articles enable row level security;

drop policy if exists "leitura publica das publicadas" on public.articles;
create policy "leitura publica das publicadas" on public.articles
  for select to anon, authenticated
  using (status = 'published');

-- =====================================================================
-- Agendador: chama o robô a cada 2 horas, das 6h às 22h de Brasília (grátis no Supabase)
-- O pg_cron usa horário UTC: 9h–23h e 1h UTC = 6h–22h em Brasília (UTC-3).
-- Antes de rodar, troque SEU_DOMINIO e SEU_CRON_SECRET.
-- (Rode esta parte só depois que o site estiver no ar.)
-- =====================================================================
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
--
-- select cron.schedule(
--   'moqueca-ingest',
--   '0 1,9-23/2 * * *',
--   $$
--   select net.http_get(
--     url     := 'https://SEU_DOMINIO/api/ingest',
--     headers := jsonb_build_object('Authorization', 'Bearer SEU_CRON_SECRET'),
--     timeout_milliseconds := 290000
--   );
--   $$
-- );
