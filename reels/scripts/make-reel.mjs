// Gera o reel de uma notícia com HyperFrames
// Uso: npm run reel -- <id-ou-slug> [--script roteiro.json] [--no-render]
import "./env.mjs";
import { cp, mkdir, rm, writeFile, readFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { makeScript } from "./roteiro.mjs";
import { MARCAS, marcaDosArgs, semOpcoes } from "./marcas.mjs";
import { revisar, inspecionarVideo } from "./banca.mjs";

const REELS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const CATEGORIES = {
  "espirito-santo": { name: "Espírito Santo", color: "#d61f7e" },
  "grande-vitoria": { name: "Grande Vitória", color: "#0e8fa3" },
  interior: { name: "Interior", color: "#0b7a8a" },
  politica: { name: "Política", color: "#a3196a" },
  economia: { name: "Economia", color: "#0c6977" },
  brasil: { name: "Brasil", color: "#1f3a5f" },
  esportes: { name: "Esportes", color: "#c4247a" },
  cultura: { name: "Cultura", color: "#0a8496" },
};

export async function getArticle(idOrSlug) {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const col = /^[0-9a-f-]{36}$/.test(idOrSlug) ? "id" : "slug";
  const { data, error } = await sb.from("articles").select("*").eq(col, idOrSlug).single();
  if (error) throw new Error(`Notícia não encontrada: ${error.message}`);
  return data;
}

/** Foto nítida (cartão) e versão desfocada/escura (fundo da capa) */
async function preparePhotos(a, dir, color, pb = false) {
  let buf = null;
  if (a.image_url) {
    try {
      const res = await fetch(a.image_url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; MoquecaNewsBot/1.0)" },
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) buf = Buffer.from(await res.arrayBuffer());
    } catch {
      /* sem foto: usa arte da marca */
    }
  }
  if (!buf) {
    buf = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#40c3d6"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><path d="M0 560 Q150 500 300 560 T600 560 T900 560 T1200 560 V800 H0Z" fill="#fff" fill-opacity=".25"/></svg>`,
    );
  }
  const base = sharp(buf).rotate();
  // Correio: foto em preto e branco com contraste e leve sépia, como impressa em jornal
  const photo = base.clone().resize(1200, 800, { fit: "cover" });
  if (pb) photo.grayscale().linear(1.18, -18).tint({ r: 112, g: 96, b: 74 });
  await photo.jpeg({ quality: 90 }).toFile(path.join(dir, "photo.jpg"));
  await base
    .clone()
    .resize(270, 480, { fit: "cover" })
    .blur(12)
    .modulate({ brightness: 0.42, saturation: 1.1 })
    .resize(1080, 1920)
    .blur(6)
    .jpeg({ quality: 80 })
    .toFile(path.join(dir, "blur.jpg"));
}

export async function makeReel(idOrSlug, { scriptFile, render = true, outDir, marca = MARCAS.moqueca } = {}) {
  const a = await getArticle(idOrSlug);
  const category = marca.editoria(a, CATEGORIES);
  const buildComposition = marca.composicao;
  const extras = { city: a.city, sourceName: a.source_name };
  console.log(`▶ ${a.title}`);

  let script = scriptFile ? JSON.parse(await readFile(scriptFile, "utf8")) : await makeScript(a, marca.roteiroQuem);
  // Correio: nada vai ao ar sem o OK da banca de revisão
  if (marca.id === "correio") script = await revisar("cartao", script, a);
  console.log("  roteiro:", JSON.stringify(script, null, 1));

  const build = path.join(REELS, "build", marca.id === "moqueca" ? a.slug : `${marca.id}-${a.slug}`);
  await rm(build, { recursive: true, force: true });
  await mkdir(build, { recursive: true });
  await cp(path.join(REELS, "template", "assets"), path.join(build, "assets"), { recursive: true });
  await preparePhotos(a, path.join(build, "assets"), category.color, marca.fotoPB);
  await writeFile(path.join(build, "roteiro.json"), JSON.stringify(script, null, 2));

  const credit = a.image_url && a.source_name ? `Foto: Reprodução ${a.source_name}` : "";
  // trilha de fundo: o loop "Plantão" repetido até o fim do vídeo, com entrada e saída suaves
  const loop = path.join(build, "assets", "music", "plantao.wav");
  let music = false;
  if (existsSync(loop)) {
    const { duration: total } = buildComposition({ script, category, credit, ...extras });
    const r = spawnSync("ffmpeg", [
      "-v", "error", "-y", "-stream_loop", "-1", "-i", loop, "-t", String(total),
      "-af", `afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, total - 2.5)}:d=2.5`,
      path.join(build, "assets", "music.wav"),
    ]);
    music = r.status === 0;
    if (!music) console.warn("  (sem trilha: ffmpeg falhou)");
  }
  await rm(path.join(build, "assets", "music"), { recursive: true, force: true });

  const { html, duration } = buildComposition({ script, category, credit, music, musicVolume: marca.musicaVolume, ...extras });
  await writeFile(path.join(build, "index.html"), html);
  console.log(`  composição: ${build} (${duration}s)`);

  if (!render) return { build, script, article: a };

  const out = path.join(outDir ?? path.join(REELS, marca.pastaSaida), `${a.slug}.mp4`);
  await mkdir(path.dirname(out), { recursive: true });
  const bin = path.join(REELS, "node_modules", ".bin", "hyperframes");
  const r = spawnSync(bin, ["render", build, "-o", out, "--quality", "delivery", "--quiet"], { stdio: "inherit" });
  if (r.status !== 0 || !existsSync(out)) throw new Error("Falha ao renderizar o reel");
  console.log(`✔ reel: ${out}`);
  if (marca.id === "correio") inspecionarVideo(out, { comVoz: false });
  return { out, build, script, article: a };
}

// CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const id = semOpcoes(args).find((x) => !x.endsWith(".json"));
  const si = args.indexOf("--script");
  if (!id) {
    console.error("Uso: npm run reel -- <id-ou-slug> [--marca correio] [--script roteiro.json] [--no-render]");
    process.exit(1);
  }
  makeReel(id, { scriptFile: si >= 0 ? args[si + 1] : undefined, render: !args.includes("--no-render"), marca: marcaDosArgs(args) }).catch((e) => {
    console.error("✖", e.message);
    process.exit(1);
  });
}
