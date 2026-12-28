import { ImageResponse } from "next/og";

export const alt =
  "EasyPrep: see which topics your exam keeps asking, rated from 1 to 5 stars";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// This renderer cannot read CSS variables; these are the dark theme's tokens.
const CANVAS = "#0a1122";
const SURFACE = "#131d35";
const TEXT = "#eef3fb";
const MUTED = "#b0bdd4";
const PRIMARY = "#4fe3c1";
const STAR = "#ffc845";
const STAR_EMPTY = "#8795b0";

const STAR_PATH =
  "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z";
const ROWS = [
  { width: 330, stars: 5 },
  { width: 250, stars: 4 },
  { width: 290, stars: 2 },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 72,
        background: CANVAS,
        color: TEXT,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 560 }}>
        <div style={{ fontSize: 40, color: PRIMARY }}>EasyPrep</div>
        <div style={{ fontSize: 68, lineHeight: 1.1, marginTop: 24 }}>
          See which topics your exam keeps asking
        </div>
        <div style={{ fontSize: 30, color: MUTED, marginTop: 28 }}>
          Your past papers, rated topic by topic.
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {ROWS.map((row) => (
          <div
            key={row.width}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 20,
              width: 420,
              padding: 28,
              borderRadius: 24,
              background: SURFACE,
              border: `2px solid ${STAR_EMPTY}`,
            }}
          >
            <div
              style={{
                width: row.width,
                height: 16,
                borderRadius: 8,
                background: MUTED,
              }}
            />
            <div style={{ display: "flex", gap: 8 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <svg key={n} width="40" height="40" viewBox="0 0 24 24">
                  <path
                    d={STAR_PATH}
                    fill={n <= row.stars ? STAR : SURFACE}
                    stroke={n <= row.stars ? STAR : STAR_EMPTY}
                    strokeWidth="1.5"
                  />
                </svg>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>,
    size,
  );
}
