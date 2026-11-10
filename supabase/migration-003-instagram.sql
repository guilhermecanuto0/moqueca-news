-- moqueca.news — registra as publicações no Instagram (evita postar a mesma notícia 2 vezes)
alter table public.articles add column if not exists ig_feed_post_id  text;
alter table public.articles add column if not exists ig_story_post_id text;
alter table public.articles add column if not exists ig_posted_at     timestamptz;

select column_name from information_schema.columns
where table_name = 'articles' and column_name like 'ig_%';
