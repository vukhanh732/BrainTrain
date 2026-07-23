import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

// Hex approximations of the four game accent colors (maths/memory/focus/pattern) from
// globals.css — Satori (ImageResponse's renderer) doesn't have access to the page's CSS custom
// properties or oklch(), so these are hand-picked hex equivalents, not a shared source of truth.
const CELL_COLORS = ["#FF7A50", "#2FB8A6", "#9B7BFF", "#FF6FA8"];

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1E1B2C",
          borderRadius: 7,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 3, width: 22, height: 22 }}>
          <div style={{ display: "flex", gap: 3, flex: 1 }}>
            <div style={{ flex: 1, background: CELL_COLORS[0], borderRadius: 3 }} />
            <div style={{ flex: 1, background: CELL_COLORS[1], borderRadius: 3 }} />
          </div>
          <div style={{ display: "flex", gap: 3, flex: 1 }}>
            <div style={{ flex: 1, background: CELL_COLORS[2], borderRadius: 3 }} />
            <div style={{ flex: 1, background: CELL_COLORS[3], borderRadius: 3 }} />
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
