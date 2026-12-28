import { describe, expect, it } from "vitest";
import { canRun3D, isSoftwareRenderer, type DeviceFacts } from "./hero-mode";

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

describe("isSoftwareRenderer", () => {
  it.each([
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)",
    "llvmpipe (LLVM 15.0.7, 256 bits)",
    "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)",
  ])("detects %s", (name) => {
    expect(isSoftwareRenderer(name)).toBe(true);
  });

  it.each([
    "ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "Adreno (TM) 740",
    "Apple GPU",
  ])("accepts %s", (name) => {
    expect(isSoftwareRenderer(name)).toBe(false);
  });
});
