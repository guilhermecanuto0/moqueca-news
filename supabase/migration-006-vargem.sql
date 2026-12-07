-- Vargem Alta Agora (@vargemaltaagora): reels só de Vargem Alta (ES)
-- As notícias das fontes do Vargem são guardadas com status "correio" (reels, nunca o site), como as do Correio.
-- Situação do reel do Vargem, separada das outras marcas (a mesma notícia pode virar reel em mais de um perfil).
alter table public.articles
  add column if not exists vargem_reel_status text,          -- null | gerando | postado | story | erro
  add column if not exists vargem_reel_post_id text,
  add column if not exists vargem_reel_updated_at timestamptz;

create index if not exists articles_vargem_city_idx on public.articles (city, created_at desc);
