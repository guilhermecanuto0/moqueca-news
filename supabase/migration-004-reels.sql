-- Reels do Instagram: situação da geração e id da publicação no WoopSocial
alter table public.articles
  add column if not exists reel_status text,          -- null | gerando | postado | erro
  add column if not exists ig_reel_post_id text,
  add column if not exists reel_updated_at timestamptz;
