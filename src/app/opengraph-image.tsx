import { ImageResponse } from "next/og";
import { PROFILE } from "@/content/site";

export const alt = `${PROFILE.brand} — ${PROFILE.fullName} | ${PROFILE.role}`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#090a0c",
          padding: 48,
          fontFamily: "monospace",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#16181c",
            borderRadius: 32,
            border: "2px solid #2e323a",
            padding: 44,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              color: "#6ee7b7",
              fontSize: 22,
            }}
          >
            <span>root@default.co:~$ menu</span>
            <span style={{ color: "#fb7185" }}>● SIGNAL ONLINE</span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 16,
              background: "#080d0c",
              border: "1px solid rgba(110,231,183,0.3)",
              borderRadius: 18,
              padding: 36,
            }}
          >
            <span
              style={{
                fontSize: 76,
                fontWeight: 700,
                color: "#f4faf8",
                letterSpacing: "-0.03em",
              }}
            >
              {PROFILE.brand}
            </span>
            <span style={{ fontSize: 34, color: "#6ee7b7" }}>
              {PROFILE.fullName} · {PROFILE.role}
            </span>
            <span style={{ fontSize: 24, color: "#a1b5b0" }}>{PROFILE.tagline}</span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              color: "#a1a1aa",
              fontSize: 20,
            }}
          >
            <span>/about · /work-history · /portfolios · /contact</span>
            <span>Interactive 3D Console</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
