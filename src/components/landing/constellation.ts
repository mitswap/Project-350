/** Where the papers land: a five-pointed star, shared by the 3D and still heroes. */
export type Point = { x: number; y: number };

const CORNERS = 10;
const OUTER = 1;
const INNER = 0.45;

/** The ten corners, clockwise from the top tip. y points up. */
export const STAR_CORNERS: Point[] = Array.from(
  { length: CORNERS },
  (_, index) => {
    const angle = Math.PI / 2 - (index * 2 * Math.PI) / CORNERS;
    const radius = index % 2 === 0 ? OUTER : INNER;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  },
);

/** One paper on each corner and one halfway along each edge. */
export const PAPER_SPOTS: Point[] = STAR_CORNERS.flatMap((corner, index) => {
  const next = STAR_CORNERS[(index + 1) % CORNERS]!;
  return [corner, { x: (corner.x + next.x) / 2, y: (corner.y + next.y) / 2 }];
});
