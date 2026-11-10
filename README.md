# moqueca.news

Portal de notícias do Espírito Santo (e do Brasil) com coleta automática e aprovação manual.

## Como funciona

1. **Robô de coleta** (`src/lib/ingest.ts`) lê os RSS de A Gazeta, g1 ES, Folha Vitória e Agência Brasil (`src/lib/sources.ts`).
2. **IA** (`src/lib/ai.ts`) reescreve cada matéria com texto próprio, escolhe editoria, cidade, tags e dá uma nota de relevância para o ES.
3. Tudo cai na **fila de aprovação** em `/admin`. Nada é publicado sem você aprovar.
4. O site cita e linka a fonte original abaixo de cada notícia.

## Rodar localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000 (site) e http://localhost:3000/admin (painel; senha em `ADMIN_PASSWORD` no `.env.local`).
Sem Supabase configurado, o site roda em **modo demonstração** com banco local em `data/local-db.json`.

## Colocar no ar

1. **Supabase**: crie o projeto, abra o SQL Editor e rode `supabase/schema.sql`.
   Copie a `Project URL` e a `service_role key` (Settings → API) para as variáveis de ambiente.
2. **Chave da IA**: crie grátis em aistudio.google.com (Get API key) e coloque em `GEMINI_API_KEY`.
3. **Vercel**: importe o repositório do GitHub, cadastre as variáveis do `.env.example` e faça o deploy.
4. **Domínio**: em Vercel → Settings → Domains, adicione `moqueca.news` e aponte o DNS no registrador.
5. **Agendador**: no Supabase, rode a parte final (comentada) do `schema.sql` com seu domínio e `CRON_SECRET`.
   O robô passa a rodar a cada 2 horas, das 6h às 22h (horário de Brasília).

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `ADMIN_PASSWORD` | senha do painel `/admin` |
| `CRON_SECRET` | protege `/api/ingest` |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | banco de dados |
| `GEMINI_API_KEY` | reescrita por IA |
| `GEMINI_MODELS` | modelos em ordem de tentativa (padrão `gemini-2.5-flash-lite,gemini-2.5-flash`) |
| `INGEST_MAX_PER_RUN` | máximo de notícias novas por rodada (padrão 6) |
| `INGEST_MIN_RELEVANCE` | nota mínima (0–10) para entrar na fila de aprovação (padrão 6) |
| `NEXT_PUBLIC_SITE_URL` | `https://moqueca.news` em produção |
