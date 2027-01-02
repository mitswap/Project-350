import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DURATION, EASE_UI } from "@/components/motion/timing";

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

function tokensIn(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!]),
  );
}

type Rgb = [number, number, number];

/** Paints a #rrggbb or #rrggbbaa color over an opaque one. */
function over(hex: string, below: Rgb = [0, 0, 0]): Rgb {
  const channel = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  const alpha = hex.length === 9 ? channel(7) / 255 : 1;
  return [1, 3, 5].map(
    (i, n) => channel(i) * alpha + below[n]! * (1 - alpha),
  ) as Rgb;
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

const dark = tokensIn(":root");
const themes = {
  dark,
  light: { ...dark, ...tokensIn('[data-theme="light"]') },
};

describe.each(Object.entries(themes))("%s theme contrast", (_name, t) => {
  const canvas = over(t.canvas!);
  // Aurora at full strength, then glass on top: the worst real backgrounds.
  const behind = [
    canvas,
    over(t["aurora-1"]!, canvas),
    over(t["aurora-2"]!, canvas),
  ];
  const backgrounds = [
    ...behind,
    ...behind.map((color) => over(t.glass!, color)),
    ...behind.map((color) => over(t["glass-strong"]!, color)),
    over(t.surface!),
  ];

  it.each(["text", "text-muted", "primary", "accent", "danger"])(
    "%s is readable (4.5:1) on every surface",
    (name) => {
      for (const background of backgrounds) {
        expect(contrast(over(t[name]!), background)).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    },
  );

  it.each(["star", "star-empty", "control-line"])(
    "%s is visible (3:1) on every surface",
    (name) => {
      for (const background of backgrounds) {
        expect(contrast(over(t[name]!), background)).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it.each(["heat-1", "heat-2", "heat-3"])(
    "numbers are readable on %s",
    (name) => {
      expect(contrast(over(t.text!), over(t[name]!))).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );

  it("button text is readable", () => {
    expect(
      contrast(over(t["on-primary"]!), over(t.primary!)),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("motion tokens", () => {
  it.each(Object.entries(DURATION))("%s matches the CSS", (name, seconds) => {
    expect(dark[`duration-${name}`]).toBe(`${seconds * 1000}ms`);
    expect(seconds).toBeGreaterThanOrEqual(0.15);
    expect(seconds).toBeLessThanOrEqual(0.4);
  });

  it("easing matches the CSS", () => {
    expect(dark["ease-ui"]).toBe(`cubic-bezier(${EASE_UI.join(", ")})`);
  });
});
