"use client";

import { useEffect, useState } from "react";

export interface MotionCapabilities {
  reducedMotion: boolean;
  isTouch: boolean;
  isCompact: boolean;
}

export function useMotionCapabilities(): MotionCapabilities {
  const [caps, setCaps] = useState<MotionCapabilities>({
    reducedMotion: false,
    isTouch: false,
    isCompact: false,
  });

  useEffect(() => {
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarseMq = window.matchMedia("(pointer: coarse)");
    const compactMq = window.matchMedia("(max-width: 767px)");

    const update = () => {
      setCaps({
        reducedMotion: reducedMq.matches,
        isTouch: coarseMq.matches,
        isCompact: compactMq.matches,
      });
    };

    update();
    reducedMq.addEventListener("change", update);
    coarseMq.addEventListener("change", update);
    compactMq.addEventListener("change", update);

    return () => {
      reducedMq.removeEventListener("change", update);
      coarseMq.removeEventListener("change", update);
      compactMq.removeEventListener("change", update);
    };
  }, []);

  return caps;
}
