"use client";

import { useEffect, useState } from "react";

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

const SLOW_EFFECTIVE_TYPES = new Set(["slow-2g", "2g", "3g"]);

export function useHeroVideoEligibility(): {
  shouldLoadVideo: boolean;
  isSlowConnection: boolean;
  reducedMotion: boolean;
} {
  const [state, setState] = useState({
    shouldLoadVideo: false,
    isSlowConnection: false,
    reducedMotion: false,
  });

  useEffect(() => {
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const nav = navigator as Navigator & {
      connection?: NetworkInformationLike;
      mozConnection?: NetworkInformationLike;
      webkitConnection?: NetworkInformationLike;
    };
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;

    const evaluate = () => {
      const reduced = reducedMq.matches;
      const saveData = Boolean(conn?.saveData);
      const effectiveType = conn?.effectiveType?.toLowerCase() ?? "";
      const slow = saveData || SLOW_EFFECTIVE_TYPES.has(effectiveType);

      setState({
        shouldLoadVideo: !reduced && !slow,
        isSlowConnection: slow,
        reducedMotion: reduced,
      });
    };

    evaluate();
    reducedMq.addEventListener("change", evaluate);
    conn?.addEventListener?.("change", evaluate);

    return () => {
      reducedMq.removeEventListener("change", evaluate);
      conn?.removeEventListener?.("change", evaluate);
    };
  }, []);

  return state;
}
