import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#40c3d6" }}>
        <svg width="140" height="140" viewBox="0 0 64 64">
          <path d="M19 17c0-3 2-4.5 4-4.5M32 15c0-3.5 2-5 4-5M45 17c0-3 2-4.5 4-4.5" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <ellipse cx="32" cy="28" rx="23" ry="5" fill="#c92a7c" />
          <path d="M9.5 29c0 14 10 23 22.5 23s22.5-9 22.5-23" fill="#ec3f97" />
          <rect x="3" y="26.5" width="7" height="4.2" rx="2.1" fill="#c92a7c" />
          <rect x="54" y="26.5" width="7" height="4.2" rx="2.1" fill="#c92a7c" />
        </svg>
      </div>
    ),
    size,
  );
}
