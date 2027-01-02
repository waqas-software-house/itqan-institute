"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, Box } from "lucide-react";
import { useMotionCapabilities } from "./useMotionCapabilities";

interface Carousel3DProps<T> {
  items: T[];
  renderItem: (item: T, index: number, isActive: boolean) => React.ReactNode;
  getKey: (item: T) => string | number;
  defaultView?: "carousel" | "grid";
  isRTL?: boolean;
  gridClassName?: string;
}

export function Carousel3D<T>({
  items,
  renderItem,
  getKey,
  defaultView = "carousel",
  isRTL = false,
  gridClassName = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6",
}: Carousel3DProps<T>) {
  const { reducedMotion, isCompact } = useMotionCapabilities();
  const [view, setView] = useState<"carousel" | "grid">(defaultView);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragStartX, setDragStartX] = useState<number | null>(null);

  const count = items.length;
  const effectiveView = reducedMotion ? "grid" : view;

  useEffect(() => {
    if (activeIndex >= count && count > 0) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  const goPrev = useCallback(() => {
    if (count === 0) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const goNext = useCallback(() => {
    if (count === 0) return;
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (effectiveView !== "carousel") return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (isRTL) goNext();
      else goPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (isRTL) goPrev();
      else goNext();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragStartX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartX === null) return;
    const dx = e.clientX - dragStartX;
    setDragStartX(null);
    if (Math.abs(dx) > 50) {
      if (dx < 0) {
        if (isRTL) goPrev();
        else goNext();
      } else {
        if (isRTL) goNext();
        else goPrev();
      }
    }
  };

  const getOffset = (idx: number) => {
    if (count === 0) return 0;
    let diff = idx - activeIndex;
    const half = count / 2;
    if (diff > half) diff -= count;
    if (diff < -half) diff += count;
    return diff;
  };

  if (count === 0) return null;

  return (
    <div className="w-full" onKeyDown={handleKeyDown} tabIndex={0}>
      {/* View Switcher */}
      {!reducedMotion && (
        <div className="flex justify-center sm:justify-end mb-7">
          <div className="inline-flex items-center p-1 rounded-xl bg-[var(--background-card)] border border-[var(--border)] shadow-sm backdrop-blur-md">
            <button
              type="button"
              onClick={() => setView("carousel")}
              aria-pressed={effectiveView === "carousel"}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                effectiveView === "carousel"
                  ? "bg-gradient-to-r from-[#0D4D2F] to-[#1A7A4A] text-white shadow-md"
                  : "text-[var(--text-secondary)] hover:text-[var(--primary)]"
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D Carousel</span>
            </button>
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-pressed={effectiveView === "grid"}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                effectiveView === "grid"
                  ? "bg-gradient-to-r from-[#0D4D2F] to-[#1A7A4A] text-white shadow-md"
                  : "text-[var(--text-secondary)] hover:text-[var(--primary)]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid View</span>
            </button>
          </div>
        </div>
      )}

      {effectiveView === "grid" ? (
        <div className={gridClassName}>
          {items.map((item, idx) => (
            <div key={getKey(item)} className="h-full">
              {renderItem(item, idx, true)}
            </div>
          ))}
        </div>
      ) : (
        <div className="relative">
          {/* 3D Coverflow Stage */}
          <div
            className="relative h-[500px] sm:h-[520px] flex items-center justify-center overflow-hidden select-none"
            style={{ perspective: "1500px", touchAction: "pan-y" }}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => setDragStartX(null)}
          >
            {items.map((item, idx) => {
              const rawOffset = getOffset(idx);
              const dirOffset = isRTL ? -rawOffset : rawOffset;
              const abs = Math.abs(rawOffset);
              if (abs > 2) return null;

              const spread = isCompact ? 155 : 275;
              const translateX = dirOffset * spread;
              const translateZ = abs === 0 ? 70 : abs === 1 ? -75 : -190;
              const rotateY = abs === 0 ? 0 : dirOffset > 0 ? -24 : 24;
              const scale = abs === 0 ? 1 : abs === 1 ? 0.87 : 0.74;
              const opacity = abs === 0 ? 1 : abs === 1 ? 0.78 : 0.35;

              return (
                <div
                  key={getKey(item)}
                  onClick={() => {
                    if (abs !== 0) setActiveIndex(idx);
                  }}
                  className={`absolute w-[290px] sm:w-[340px] md:w-[360px] h-[460px] sm:h-[470px] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    abs === 0 ? "z-30" : abs === 1 ? "z-20 cursor-pointer" : "z-10 cursor-pointer"
                  }`}
                  style={{
                    transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                    opacity,
                    transformStyle: "preserve-3d",
                    filter: abs === 0 ? "none" : "brightness(0.92)",
                  }}
                >
                  {renderItem(item, idx, abs === 0)}
                </div>
              );
            })}
          </div>

          {/* Controls */}
          <div className="mt-6 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={isRTL ? goNext : goPrev}
              aria-label="Previous item"
              className="w-11 h-11 rounded-full bg-[var(--background-card)] border border-[var(--border)] hover:border-[#C9A84C] text-[#0D4D2F] dark:text-[#F3E3AD] hover:bg-[#0D4D2F] hover:text-white flex items-center justify-center shadow-md transition-all duration-200"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 max-w-[220px] overflow-x-auto py-1 px-2">
              {items.map((item, idx) => (
                <button
                  key={getKey(item)}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 shrink-0 ${
                    idx === activeIndex
                      ? "w-7 bg-gradient-to-r from-[#C9A84C] to-[#0D4D2F]"
                      : "w-2 bg-[#0D4D2F]/25 hover:bg-[#C9A84C]/60"
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={isRTL ? goPrev : goNext}
              aria-label="Next item"
              className="w-11 h-11 rounded-full bg-[var(--background-card)] border border-[var(--border)] hover:border-[#C9A84C] text-[#0D4D2F] dark:text-[#F3E3AD] hover:bg-[#0D4D2F] hover:text-white flex items-center justify-center shadow-md transition-all duration-200"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
