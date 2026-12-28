import { describe, expect, it } from "vitest";
import { canRun3D, type DeviceFacts } from "./hero-mode";

const capable: DeviceFacts = {
  reducedMotion: false,
  saveData: false,
  memory: 8,
  cores: 8,
  hardwareWebgl: true,
};

describe("canRun3D", () => {
  it("allows a capable device", () => {
    expect(canRun3D(capable)).toBe(true);
  });

  it("allows browsers that hide memory and cores", () => {
    expect(canRun3D({ ...capable, memory: undefined, cores: undefined })).toBe(
      true,
    );
  });

  it.each<Partial<DeviceFacts>>([
    { reducedMotion: true },
    { saveData: true },
    { memory: 2 },
    { cores: 2 },
    { hardwareWebgl: false },
  ])("refuses when %o", (fact) => {
    expect(canRun3D({ ...capable, ...fact })).toBe(false);
  });
});
