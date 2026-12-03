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

## Correio do Itabira (@correiodoitabira)

Segundo perfil que usa a mesma máquina: reels de **Cachoeiro de Itapemirim e do Sul do ES** com visual de jornal impresso clássico.

- **Notícias:** o robô também lê fontes locais (`CORREIO_SOURCES` em `src/lib/sources.ts`). Elas são reescritas pela IA e ficam com status `correio`: servem só para os reels e **nunca aparecem no moqueca.news** (aba "Só Correio" no painel). Notícias do Moqueca com cidade do Sul do ES também entram.
- **Reels:** `node reels/scripts/auto-reel.mjs --marca correio` (ou `make-reel.mjs` / `post-reel.mjs` com `--marca correio`). Marcas, textos da IA e cidades do Sul ficam em `reels/scripts/marcas.mjs`; o visual em `reels/scripts/composicao-correio.mjs`.
- **Agenda:** `.github/workflows/reel-correio.yml`, 5 reels por dia intercalando formatos: cartão (7h17, 12h47), narrado de notícia (10h17, 19h47) e curiosidade (gerada às 15h47, publicada às 19h em ponto; se falhar, ocupa o horário das 19h47).
- **Narrado:** `reels/scripts/narrado.mjs` (voz grátis com as vozes neurais da Microsoft via edge-tts, em `voz.mjs`/`voz_edge.py`; legenda palavra por palavra em `composicao-narrada.mjs`; roteiro da IA em `roteiro-narrado.mjs`, com trava de números). Se a voz falhar, o reel sai como cartão.
- **Pautas de curiosidade:** fila em `reels/pautas/correio.json` (roteiro escrito e checado à mão). As já postadas ficam no Storage do Supabase (`correio/pautas-postadas.json`). Teste local: `node reels/scripts/narrado.mjs pauta [id]`.
- **Acervo de fotos livres:** `reels/acervo/` (Wikimedia Commons, só CC BY, CC0 e domínio público; crédito automático na tela e na legenda).
- **Para ligar:** rode `supabase/migration-005-correio.sql` no SQL Editor e conecte o @correiodoitabira no WoopSocial.

| Variável | Para quê |
|---|---|
| `CORREIO_MAX_PER_RUN` | notícias locais novas por rodada do robô (padrão 4; 0 desliga) |
| `CORREIO_WINDOW_HOURS` | idade máxima da notícia para virar reel do Correio (padrão 30) |
| `WOOPSOCIAL_IG_CORREIO`, `WOOPSOCIAL_IG_MOQUECA` | perfil do Instagram de cada marca no WoopSocial |
| `CORREIO_VOZ`, `CORREIO_VOZ_VELOCIDADE` | voz do narrado (padrão `pt-BR-AntonioNeural`, `+8%`) |
