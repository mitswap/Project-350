"use client";

import { Pause, Play } from "lucide-react";
import dynamic from "next/dynamic";
import {
  Component,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { canRun3D, readDevice } from "@/lib/hero-mode";
import { currentTheme, onThemeChange } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";

const HeroCanvas = dynamic(() => import("./hero-canvas"), { ssr: false });

/** A failed download or a graphics error leaves the still picture in place. */
class KeepStill extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Calls back once the page has loaded and the browser has nothing to do. */
function whenIdle(callback: () => void): () => void {
  let cancel = () => {};
  const wait = () => {
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(callback, { timeout: 4000 });
      cancel = () => cancelIdleCallback(id);
    } else {
      const id = setTimeout(callback, 500);
      cancel = () => clearTimeout(id);
    }
  };
  if (document.readyState === "complete") wait();
  else window.addEventListener("load", wait, { once: true });
  return () => {
    window.removeEventListener("load", wait);
    cancel();
  };
}

function onReducedMotionChange(listener: () => void) {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

type Mode = "still" | "loading" | "3d";

/**
 * `still` is the server-rendered picture passed as children. The 3D scene fades
 * in over it only on a capable device, and stops when nobody can see it.
 */
export function HeroScene({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("still");
  const [checked, setChecked] = useState(false);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const theme = useSyncExternalStore(
    onThemeChange,
    currentTheme,
    () => "dark" as const,
  );
  const reducedMotion = useSyncExternalStore(
    onReducedMotionChange,
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
  const pageHidden = useSyncExternalStore(
    (listener) => {
      document.addEventListener("visibilitychange", listener);
      return () => document.removeEventListener("visibilitychange", listener);
    },
    () => document.hidden,
    () => false,
  );

  useEffect(
    () =>
      whenIdle(() => {
        if (canRun3D(readDevice())) setMode("loading");
        setChecked(true);
      }),
    [],
  );

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setInView(entry?.isIntersecting ?? false),
    );
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const shown: Mode = reducedMotion ? "still" : mode;
  const visible = inView && !pageHidden;
  const backToStill = () => setMode("still");

  return (
    <div
      ref={box}
      data-hero={shown}
      data-checked={checked}
      data-running={shown === "3d" && visible && !paused}
      className="relative mx-auto aspect-square w-full max-w-lg"
    >
      <div className={cn("motion-ui size-full", shown === "3d" && "opacity-0")}>
        {children}
      </div>
      {shown !== "still" && (
        <div
          className={cn(
            "motion-ui absolute inset-0",
            shown === "loading" && "opacity-0",
          )}
        >
          <KeepStill onError={backToStill}>
            <HeroCanvas
              theme={theme}
              visible={visible}
              paused={paused}
              onReady={() => setMode("3d")}
              onTooSlow={backToStill}
            />
          </KeepStill>
        </div>
      )}
      {shown === "3d" && (
        <Button
          variant="glass"
          size="icon"
          className="absolute right-0 bottom-0"
          aria-label={paused ? "Play the animation" : "Pause the animation"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
        </Button>
      )}
    </div>
  );
}
