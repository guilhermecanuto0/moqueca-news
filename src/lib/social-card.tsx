import "server-only";
import { readFile } from "fs/promises";
import path from "path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { Article } from "./types";
import { getCategory } from "./types";

/**
 * Artes do Instagram no modelo do manual da marca:
 * - feed:  1080 × 1350 (4:5)  — foto em cima, título serifado branco sobre azul-marinho, onda rosa
 * - story: 1080 × 1920 (9:16) — monograma no topo, foto, título, "link na bio", onda turquesa
 */
export type CardFormat = "feed" | "story";

const SIZE: Record<CardFormat, { width: number; height: number }> = {
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
};

const INK = "#0b1f2a";
const TURQ = "#40c3d6";
const ROSA = "#ec3f97";

let fontsCache: { name: string; data: Buffer; weight: 700 | 800; style: "normal" }[] | null = null;
async function fonts() {
  if (fontsCache) return fontsCache;
  const dir = path.join(process.cwd(), "src", "assets", "fonts");
  const load = (f: string) => readFile(path.join(dir, f));
  fontsCache = [
    { name: "Serif", data: await load("SourceSerif4-Bold.ttf"), weight: 700, style: "normal" },
    { name: "Serif", data: await load("SourceSerif4-ExtraBold.ttf"), weight: 800, style: "normal" },
    { name: "Inter", data: await load("Inter-Bold.ttf"), weight: 700, style: "normal" },
    { name: "Inter", data: await load("Inter-ExtraBold.ttf"), weight: 800, style: "normal" },
  ];
  return fontsCache;
}

/** Baixa a foto no servidor e devolve como data URL (evita bloqueio de hotlink) */
async function photoDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MoquecaNewsBot/1.0)" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    // normaliza para JPEG (o gerador não lê WebP/AVIF)
    const jpg = await sharp(Buffer.from(await res.arrayBuffer())).rotate().jpeg({ quality: 88 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch {
    return null;
  }
}

function Monogram({ size }: { size: number }) {
  const s = size / 96;
  return (
    <div style={{ width: size, height: size, borderRadius: size, background: TURQ, display: "flex", position: "relative" }}>
      <svg width={size} height={size} viewBox="0 0 96 96" style={{ position: "absolute", left: 0, top: 0 }}>
        <path d="M34 24c0-4 3-6 5-6M48 21c0-4.5 3-6.5 5-6.5M62 24c0-4 3-6 5-6" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <circle cx="72" cy="66" r="6" fill={ROSA} />
      </svg>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: size,
          top: 22 * s,
          display: "flex",
          justifyContent: "center",
          fontFamily: "Serif",
          fontWeight: 700,
          fontSize: 54 * s,
          color: INK,
          lineHeight: 1,
        }}
      >
        m
      </div>
    </div>
  );
}

function Wave({ color, height }: { color: string; height: number }) {
  return (
    <svg width="1080" height={height} viewBox="0 0 400 40" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: 0 }}>
      <path d="M0 20 Q50 5 100 20 T200 20 T300 20 T400 20 V40 H0Z" fill={color} />
    </svg>
  );
}

function Photo({ src, color, width, height, radius = 0 }: { src: string | null; color: string; width: number; height: number; radius?: number }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} width={width} height={height} style={{ width, height, objectFit: "cover", borderRadius: radius }} alt="" />
    );
  }
  return (
    <div
      style={{
        width,
        height,
        borderRadius: radius,
        display: "flex",
        position: "relative",
        overflow: "hidden",
        backgroundImage: `linear-gradient(135deg, ${color} 0%, ${color} 45%, ${TURQ} 120%)`,
      }}
    >
      <svg width={width} height={height * 0.4} viewBox="0 0 400 80" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: 0 }}>
        <path d="M0 40 Q50 15 100 40 T200 40 T300 40 T400 40 V80 H0Z" fill="#fff" fillOpacity="0.25" />
        <path d="M0 55 Q50 35 100 55 T200 55 T300 55 T400 55 V80 H0Z" fill="#fff" fillOpacity="0.25" />
      </svg>
    </div>
  );
}

function Tag({ name, color, size }: { name: string; color: string; size: number }) {
  return (
    <div
      style={{
        display: "flex",
        background: color,
        color: "#fff",
        fontFamily: "Inter",
        fontWeight: 800,
        fontSize: size,
        letterSpacing: size * 0.1,
        padding: `${size * 0.45}px ${size * 0.9}px`,
        borderRadius: size * 0.35,
      }}
    >
      {name.toUpperCase()}
    </div>
  );
}

/** Tamanho do título conforme o comprimento, para caber sem cortar */
function titleSize(title: string, base: number) {
  const n = title.length;
  if (n <= 55) return base;
  if (n <= 80) return Math.round(base * 0.88);
  if (n <= 105) return Math.round(base * 0.78);
  return Math.round(base * 0.68);
}

function Brand({ size }: { size: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.35 }}>
      <Monogram size={size} />
      <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 800, fontSize: size * 0.42, color: "#fff" }}>moqueca.news</div>
    </div>
  );
}

export async function renderCard(a: Article, format: CardFormat): Promise<Buffer> {
  const cat = getCategory(a.category);
  const color = cat?.color ?? ROSA;
  const photo = await photoDataUrl(a.image_url);
  const { width, height } = SIZE[format];

  const node =
    format === "feed" ? (
      <div style={{ width, height, background: INK, display: "flex", flexDirection: "column", position: "relative" }}>
        <Photo src={photo} color={color} width={1080} height={700} />
        <div style={{ position: "absolute", left: 64, top: 672, display: "flex" }}>
          <Tag name={cat?.name ?? ""} color={color} size={26} />
        </div>
        <div
          style={{
            display: "flex",
            padding: "84px 64px 0",
            fontFamily: "Serif",
            fontWeight: 800,
            fontSize: titleSize(a.title, 70),
            lineHeight: 1.12,
            color: "#fff",
            letterSpacing: -0.5,
          }}
        >
          {a.title}
        </div>
        {a.subtitle && a.title.length <= 95 && (
          <div
            style={{
              display: "block",
              padding: "28px 64px 0",
              fontFamily: "Inter",
              fontWeight: 700,
              fontSize: 32,
              lineHeight: 1.35,
              color: "#93b0b9",
              lineClamp: 2,
            }}
          >
            {a.subtitle}
          </div>
        )}
        <div style={{ position: "absolute", left: 64, bottom: 110, display: "flex" }}>
          <Brand size={84} />
        </div>
        <Wave color={ROSA} height={70} />
      </div>
    ) : (
      <div style={{ width, height, background: INK, display: "flex", flexDirection: "column", alignItems: "flex-start", position: "relative" }}>
        <div style={{ display: "flex", padding: "250px 90px 0" }}>
          <Brand size={96} />
        </div>
        <div style={{ display: "flex", margin: "60px 90px 0" }}>
          <Photo src={photo} color={color} width={900} height={620} radius={28} />
        </div>
        <div style={{ display: "flex", margin: "60px 90px 0" }}>
          <Tag name={cat?.name ?? ""} color={color} size={30} />
        </div>
        <div
          style={{
            display: "flex",
            padding: "36px 90px 0",
            fontFamily: "Serif",
            fontWeight: 800,
            fontSize: titleSize(a.title, 76),
            lineHeight: 1.12,
            color: "#fff",
            letterSpacing: -0.5,
          }}
        >
          {a.title}
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, display: "flex", justifyContent: "center" }}>
          <div
            style={{
              display: "flex",
              background: "#fff",
              color: INK,
              fontFamily: "Inter",
              fontWeight: 800,
              fontSize: 38,
              padding: "22px 48px",
              borderRadius: 60,
            }}
          >
            Leia no link da bio ↑
          </div>
        </div>
        <Wave color={TURQ} height={120} />
      </div>
    );

  const png = await new ImageResponse(node, { width, height, fonts: await fonts() }).arrayBuffer();
  // Instagram exige JPEG
  return sharp(Buffer.from(png)).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
