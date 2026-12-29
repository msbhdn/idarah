import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

const SHOW_DELAY_MS = 150;
const TRICKLE_INTERVAL_MS = 200;
const FINISH_FADE_MS = 200;
const RESET_DELAY_MS = 250;

export function NavigationProgress() {
  const isActive = useRouterState({
    select: (s) => s.status === "pending" || s.isLoading,
  });
  const barRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(false);
  const progressRef = useRef(0);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    let delayTimer: ReturnType<typeof setTimeout> | undefined;
    let trickleTimer: ReturnType<typeof setInterval> | undefined;
    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;

    if (isActive) {
      bar.style.transition = "none";
      bar.style.opacity = "0";
      bar.style.transform = "scaleX(0)";
      visibleRef.current = false;
      progressRef.current = 0;

      delayTimer = setTimeout(() => {
        visibleRef.current = true;
        progressRef.current = 0.18;
        void bar.offsetWidth;
        bar.style.transition = "transform 200ms ease-out, opacity 150ms ease-out";
        bar.style.opacity = "1";
        bar.style.transform = "scaleX(0.18)";

        trickleTimer = setInterval(() => {
          const next = progressRef.current + Math.max(0.01, (0.9 - progressRef.current) * 0.2);
          progressRef.current = Math.min(0.9, next);
          bar.style.transform = `scaleX(${progressRef.current})`;
        }, TRICKLE_INTERVAL_MS);
      }, SHOW_DELAY_MS);
    } else if (visibleRef.current) {
      visibleRef.current = false;
      progressRef.current = 1;
      bar.style.transition = "transform 180ms ease-out, opacity 150ms ease-out";
      bar.style.transform = "scaleX(1)";

      fadeTimer = setTimeout(() => {
        bar.style.opacity = "0";
        resetTimer = setTimeout(() => {
          if (!visibleRef.current) {
            bar.style.transition = "none";
            bar.style.transform = "scaleX(0)";
          }
        }, RESET_DELAY_MS);
      }, FINISH_FADE_MS);
    }

    return () => {
      if (delayTimer) clearTimeout(delayTimer);
      if (trickleTimer) clearInterval(trickleTimer);
      if (fadeTimer) clearTimeout(fadeTimer);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [isActive]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-70 h-0.5 overflow-hidden"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-primary opacity-0 motion-reduce:transition-none!"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
