"use client";

import { Line, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasTexture, MathUtils, type Group, type Mesh } from "three";
import type { Theme } from "@/lib/theme";
import { PAPER_SPOTS, STAR_CORNERS } from "./constellation";

const STAR_RADIUS = 2.6;
const MAX_PIXEL_RATIO = 1.5;
/** Slower than this lowers the resolution, then returns to the picture. */
const MIN_FPS = 30;
/** A stalled tab must not make the papers jump. */
const MAX_FRAME_SECONDS = 0.05;

/** One loop, in seconds: drift, gather into the star, hold, drift apart. */
const GATHER_AT = 2.5;
const HOLD_AT = 5.5;
const SCATTER_AT = 12;
const LOOP = 15;

const COLORS = {
  dark: { paper: "#a9d8e8", ink: "#eef3fb", star: "#ffc845", opacity: 0.7 },
  light: { paper: "#ffffff", ink: "#0a6354", star: "#a86a00", opacity: 0.85 },
};

/** 0 while drifting, 1 when in the star. Later papers follow earlier ones. */
function gathered(time: number, order: number): number {
  const t = time % LOOP;
  const lag = order * 1.2;
  const into = MathUtils.smootherstep(t, GATHER_AT + lag, HOLD_AT - 1.2 + lag);
  const away = MathUtils.smootherstep(t, SCATTER_AT, LOOP);
  return into * (1 - away);
}

/** A repeatable number from 0 to 1, so every visit looks the same. */
function noise(seed: number): number {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}

const PAPERS = PAPER_SPOTS.map((spot, index) => ({
  spot,
  order: index / PAPER_SPOTS.length,
  phase: noise(index) * Math.PI * 2,
  x: (noise(index + 40) - 0.5) * 7,
  y: (noise(index + 80) - 0.5) * 6,
  z: (noise(index + 120) - 0.6) * 4,
  tiltX: (noise(index + 160) - 0.5) * 1.4,
  tiltY: (noise(index + 200) - 0.5) * 1.8,
  tiltZ: (noise(index + 240) - 0.5) * 1.2,
}));

/** Draws a glass question paper: border, heading and lines of text. */
function drawPaper(ink: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 256;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#ffffff";
  pen.globalAlpha = 0.45;
  pen.beginPath();
  pen.roundRect(4, 4, 184, 248, 20);
  pen.fill();
  pen.globalAlpha = 1;
  pen.strokeStyle = ink;
  pen.lineWidth = 4;
  pen.stroke();
  pen.fillStyle = ink;
  pen.fillRect(28, 30, 90, 12);
  [150, 120, 140, 0, 136, 150, 96].forEach((width, row) => {
    pen.fillRect(28, 66 + row * 24, Math.min(width, 136), 6);
  });
  return new CanvasTexture(canvas);
}

function Papers({ theme, paused }: { theme: Theme; paused: boolean }) {
  const colors = COLORS[theme];
  const group = useRef<Group>(null);
  const papers = useRef<(Mesh | null)[]>([]);
  const stars = useRef<(Mesh | null)[]>([]);
  const time = useRef(0);
  const texture = useMemo(() => drawPaper(colors.ink), [colors.ink]);
  useEffect(() => () => texture.dispose(), [texture]);

  const outline = useMemo(
    () =>
      [...STAR_CORNERS, STAR_CORNERS[0]!].map(
        ({ x, y }) => [x * STAR_RADIUS, y * STAR_RADIUS, -0.05] as const,
      ),
    [],
  );
  const outlineRef = useRef<React.ComponentRef<typeof Line>>(null);

  useFrame(({ pointer }, delta) => {
    // While paused, frames are drawn only to follow a new size or theme.
    const step = paused ? 0 : Math.min(delta, MAX_FRAME_SECONDS);
    time.current += step;
    const now = time.current;

    PAPERS.forEach((paper, index) => {
      const mesh = papers.current[index];
      if (!mesh) return;
      const g = gathered(now, paper.order);
      const sway = Math.sin(now * 0.6 + paper.phase);
      const bob = Math.cos(now * 0.45 + paper.phase);
      mesh.position.set(
        MathUtils.lerp(paper.x + sway * 0.25, paper.spot.x * STAR_RADIUS, g),
        MathUtils.lerp(paper.y + bob * 0.3, paper.spot.y * STAR_RADIUS, g),
        MathUtils.lerp(paper.z, sway * 0.06, g),
      );
      mesh.rotation.set(
        MathUtils.lerp(paper.tiltX + bob * 0.2, 0, g),
        MathUtils.lerp(paper.tiltY + sway * 0.3, sway * 0.12, g),
        MathUtils.lerp(paper.tiltZ, 0, g),
      );
      mesh.scale.setScalar(MathUtils.lerp(1, 0.55, g));
    });

    // The gold appears only once every paper is in place.
    const glow = MathUtils.smoothstep(gathered(now, 1), 0.85, 1);
    stars.current.forEach((star, index) => {
      star?.scale.setScalar(glow * (1 + Math.sin(now * 2 + index) * 0.15));
    });
    const line = outlineRef.current;
    if (line) {
      line.visible = glow > 0;
      line.material.opacity = glow * 0.8;
    }

    if (group.current) {
      const { rotation } = group.current;
      rotation.y = MathUtils.damp(rotation.y, pointer.x * 0.25, 3, step);
      rotation.x = MathUtils.damp(rotation.x, -pointer.y * 0.15, 3, step);
    }
  });

  return (
    <group ref={group}>
      {PAPERS.map((paper, index) => (
        <mesh
          key={index}
          ref={(mesh) => {
            papers.current[index] = mesh;
          }}
        >
          <planeGeometry args={[0.9, 1.2]} />
          <meshBasicMaterial
            map={texture}
            color={colors.paper}
            transparent
            opacity={colors.opacity}
            side={2}
            depthWrite={false}
          />
        </mesh>
      ))}
      {STAR_CORNERS.map(({ x, y }, index) => (
        <mesh
          key={index}
          position={[x * STAR_RADIUS, y * STAR_RADIUS, 0.2]}
          scale={0}
          ref={(mesh) => {
            stars.current[index] = mesh;
          }}
        >
          <octahedronGeometry args={[0.13]} />
          <meshBasicMaterial color={colors.star} />
        </mesh>
      ))}
      <Line
        ref={outlineRef}
        points={outline}
        color={colors.star}
        lineWidth={1.5}
        transparent
        opacity={0}
      />
    </group>
  );
}

export type HeroCanvasProps = {
  theme: Theme;
  /** On screen, in a visible tab. */
  visible: boolean;
  paused: boolean;
  onReady: () => void;
  onTooSlow: () => void;
};

export default function HeroCanvas({
  theme,
  visible,
  paused,
  onReady,
  onTooSlow,
}: HeroCanvasProps) {
  const [pixelRatio, setPixelRatio] = useState(MAX_PIXEL_RATIO);

  return (
    <Canvas
      aria-hidden
      frameloop={!visible ? "never" : paused ? "demand" : "always"}
      dpr={[1, pixelRatio]}
      camera={{ position: [0, 0, 9], fov: 42 }}
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: true,
      }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onTooSlow, {
          once: true,
        });
        onReady();
      }}
    >
      <Papers theme={theme} paused={paused} />
      {visible && !paused && (
        <PerformanceMonitor
          // The default also counts fast readings towards its fallback, which
          // would remove the scene from good devices. Only slow ones count here.
          bounds={() => [MIN_FPS, Infinity]}
          onDecline={() => {
            if (pixelRatio > 1) setPixelRatio(1);
            else onTooSlow();
          }}
        />
      )}
    </Canvas>
  );
}
