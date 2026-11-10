import { ImageResponse } from "next/og";

// Imagem que aparece ao compartilhar páginas sem foto (capa, editorias...)
export const alt = "moqueca.news — Notícias do Espírito Santo e do Brasil";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #40c3d6 0%, #36c7dd 55%, #ec3f97 140%)",
          color: "#0b1f2a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <svg width="150" height="150" viewBox="0 0 64 64">
            <path d="M19 17c0-3 2-4.5 4-4.5M32 15c0-3.5 2-5 4-5M45 17c0-3 2-4.5 4-4.5" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" />
            <ellipse cx="32" cy="28" rx="23" ry="5" fill="#c92a7c" />
            <path d="M9.5 29c0 14 10 23 22.5 23s22.5-9 22.5-23" fill="#ec3f97" />
            <rect x="3" y="26.5" width="7" height="4.2" rx="2.1" fill="#c92a7c" />
            <rect x="54" y="26.5" width="7" height="4.2" rx="2.1" fill="#c92a7c" />
          </svg>
          <div style={{ display: "flex", fontSize: 120, fontWeight: 800, letterSpacing: -4 }}>
            moqueca<span style={{ color: "#fff" }}>.news</span>
          </div>
        </div>
        <div style={{ marginTop: 40, fontSize: 46, fontWeight: 600, maxWidth: 950 }}>
          As notícias mais importantes do Espírito Santo e do Brasil
        </div>
        <div style={{ display: "flex", marginTop: 50, height: 14, width: 260, background: "#ec3f97", borderRadius: 7 }} />
      </div>
    ),
    size,
  );
}
