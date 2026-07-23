import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const CELL_COLORS = ["#FF7A50", "#2FB8A6", "#9B7BFF", "#FF6FA8"];

export default function AppleIcon() {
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
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 120, height: 120 }}>
          <div style={{ display: "flex", gap: 16, flex: 1 }}>
            <div style={{ flex: 1, background: CELL_COLORS[0], borderRadius: 16 }} />
            <div style={{ flex: 1, background: CELL_COLORS[1], borderRadius: 16 }} />
          </div>
          <div style={{ display: "flex", gap: 16, flex: 1 }}>
            <div style={{ flex: 1, background: CELL_COLORS[2], borderRadius: 16 }} />
            <div style={{ flex: 1, background: CELL_COLORS[3], borderRadius: 16 }} />
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
