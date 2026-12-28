export type DeviceFacts = {
  reducedMotion: boolean;
  saveData: boolean;
  /** Gigabytes. Undefined where the browser does not say. */
  memory: number | undefined;
  cores: number | undefined;
  /** WebGL 2 on a real graphics chip, not emulated on the processor. */
  hardwareWebgl: boolean;
};

const MIN_MEMORY = 4;
const MIN_CORES = 4;

/** The 3D hero is only for devices that can run it smoothly. */
export function canRun3D(device: DeviceFacts): boolean {
  return (
    !device.reducedMotion &&
    !device.saveData &&
    (device.memory ?? MIN_MEMORY) >= MIN_MEMORY &&
    (device.cores ?? MIN_CORES) >= MIN_CORES &&
    device.hardwareWebgl
  );
}

type ExtendedNavigator = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

export function readDevice(): DeviceFacts {
  const { deviceMemory, connection, hardwareConcurrency } =
    navigator as ExtendedNavigator;
  return {
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    saveData: connection?.saveData ?? false,
    memory: deviceMemory,
    cores: hardwareConcurrency || undefined,
    hardwareWebgl: hasHardwareWebgl(),
  };
}

function hasHardwareWebgl(): boolean {
  try {
    const context = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}
