import { PAPER_SPOTS, STAR_CORNERS } from "./constellation";

const SCALE = 150;
const outline = STAR_CORNERS.map(
  ({ x, y }) => `${(x * SCALE).toFixed(1)},${(-y * SCALE).toFixed(1)}`,
).join(" ");

/** The hero picture without WebGL: the moment the papers have become a star. */
export function HeroStill() {
  return (
    <svg viewBox="-200 -190 400 380" className="size-full" aria-hidden>
      <polygon
        points={outline}
        className="fill-none stroke-star"
        strokeWidth="1.5"
        strokeDasharray="3 5"
      />
      {PAPER_SPOTS.map(({ x, y }, index) => {
        const tilt = ((index * 37) % 25) - 12;
        const isCorner = index % 2 === 0;
        return (
          <g
            key={index}
            transform={`translate(${(x * SCALE).toFixed(1)} ${(-y * SCALE).toFixed(1)}) rotate(${tilt})`}
          >
            <rect
              x="-13"
              y="-18"
              width="26"
              height="36"
              rx="4"
              className="fill-surface stroke-primary"
              strokeWidth="1.25"
            />
            <path
              d="M-8-10H6M-8-4H8M-8 2H4M-8 8H7"
              className="stroke-muted"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {isCorner && (
              <circle cx="13" cy="-18" r="4" className="fill-star" />
            )}
          </g>
        );
      })}
    </svg>
  );
}
