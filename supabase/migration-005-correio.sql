-- Correio do Itabira (@correiodoitabira): reels de Cachoeiro de Itapemirim e do Sul do ES
-- 1) status "correio": notícia coletada só para os reels do Correio (nunca aparece no moqueca.news)
alter table public.articles drop constraint if exists articles_status_check;
alter table public.articles
  add constraint articles_status_check check (status in ('pending','published','rejected','correio'));

-- 2) situação do reel do Correio, separada da do Moqueca (a mesma notícia pode virar reel nos dois perfis)
alter table public.articles
  add column if not exists correio_reel_status text,          -- null | gerando | postado | erro
  add column if not exists correio_reel_post_id text,
  add column if not exists correio_reel_updated_at timestamptz;

create index if not exists articles_correio_idx on public.articles (status, created_at desc);
