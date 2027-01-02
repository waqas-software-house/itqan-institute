"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInView } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Box,
  Pause,
  Play,
} from "lucide-react";
import { useMotionCapabilities } from "@/features/motion";
import { CourseCard3D } from "./CourseCard3D";
import type { LiveCourse } from "./normalizeCourse";

interface CourseRing3DProps {
  courses: LiveCourse[];
  defaultView?: "carousel" | "grid";
  isRTL?: boolean;
  maxRingItems?: number;
}

export function CourseRing3D({
  courses,
  defaultView = "carousel",
  isRTL = false,
  maxRingItems = 10,
}: CourseRing3DProps) {
  const { reducedMotion, isCompact } = useMotionCapabilities();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(rootRef, { amount: 0.1 });
  const [view, setView] = useState<"carousel" | "grid">(defaultView);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  const ringCourses = useMemo(
    () => courses.slice(0, Math.max(1, maxRingItems)),
    [courses, maxRingItems]
  );
  const ringCount = ringCourses.length;
  const stepDeg = ringCount > 0 ? 360 / ringCount : 360;

  const cardWidth = isCompact ? 262 : 298;
  const radius = useMemo(() => {
    if (ringCount <= 1) return 0;
    const minRadius = isCompact ? 250 : 390;
    const computed = Math.round(
      (cardWidth + (isCompact ? 22 : 42)) /
        (2 * Math.tan(Math.PI / ringCount))
    );
    return Math.max(minRadius, computed);
  }, [ringCount, cardWidth, isCompact]);

  const effectiveView = reducedMotion || ringCount < 3 ? "grid" : view;

  const dragRef = useRef({
    active: false,
    startX: 0,
    startRot: 0,
    moved: false,
  });

  // Compute front-most active course index from rotation angle
  const activeIndex = useMemo(() => {
    if (ringCount === 0) return 0;
    const normalized = ((-rotationDeg % 360) + 360) % 360;
    return Math.round(normalized / stepDeg) % ringCount;
  }, [rotationDeg, ringCount, stepDeg]);

  // Smooth continuous auto-rotation (paused off-screen)
  useEffect(() => {
    if (
      effectiveView !== "carousel" ||
      isPaused ||
      isInteracting ||
      reducedMotion ||
      !inView ||
      ringCount < 3
    ) {
      return;
    }

    let rafId = 0;
    let lastTime = 0;
    const degPerSecond = isRTL ? -7.5 : 7.5;

    const tick = (now: number) => {
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      setRotationDeg((prev) => prev - degPerSecond * dt);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [effectiveView, isPaused, isInteracting, reducedMotion, inView, ringCount, isRTL]);

  const snapToStep = useCallback(
    (rawDeg: number) => Math.round(rawDeg / stepDeg) * stepDeg,
    [stepDeg]
  );

  const stepPrev = useCallback(() => {
    setRotationDeg((prev) => snapToStep(prev) + (isRTL ? -stepDeg : stepDeg));
  }, [snapToStep, stepDeg, isRTL]);

  const stepNext = useCallback(() => {
    setRotationDeg((prev) => snapToStep(prev) - (isRTL ? -stepDeg : stepDeg));
  }, [snapToStep, stepDeg, isRTL]);

  const goToIndex = useCallback(
    (index: number) => {
      const targetDeg = -index * stepDeg;
      setRotationDeg((prev) => {
        const delta = ((((targetDeg - prev) % 360) + 540) % 360) - 180;
        return prev + delta;
      });
    },
    [stepDeg]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startRot: rotationDeg,
      moved: false,
    };
    setIsInteracting(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragRef.current.moved = true;
    }
    if (dragRef.current.moved) {
      setRotationDeg(dragRef.current.startRot + dx * 0.28);
    }
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    const didMove = dragRef.current.moved;
    dragRef.current.active = false;
    setIsInteracting(false);
    if (didMove) {
      setRotationDeg((prev) => snapToStep(prev));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (effectiveView !== "carousel") return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepNext();
    } else if (e.key === " ") {
      e.preventDefault();
      setIsPaused((p) => !p);
    }
  };

  const handleCardClick = (idx: number) => (e: React.MouseEvent) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      return;
    }
    if (effectiveView === "carousel" && idx !== activeIndex) {
      e.preventDefault();
      goToIndex(idx);
    }
  };

  if (courses.length === 0) return null;

  return (
    <div
      ref={rootRef}
      className="w-full focus:outline-none"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Courses showcase"
    >
      {/* Controls Bar: Pause/Play + View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          {effectiveView === "carousel" && (
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              aria-pressed={isPaused}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--background-card)] border border-[var(--border)] hover:border-[#C9A84C] text-[#0D4D2F] dark:text-[#F3E3AD] font-semibold shadow-sm transition-colors"
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Play Orbit</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause Orbit</span>
                </>
              )}
            </button>
          )}
          {effectiveView === "carousel" && (
            <span className="hidden sm:inline text-[var(--text-muted)]">
              Drag to rotate 360° · Click center card to open
            </span>
          )}
        </div>

        {!reducedMotion && ringCount >= 3 && (
          <div className="inline-flex items-center p-1 rounded-xl bg-[var(--background-card)] border border-[var(--border)] shadow-sm">
            <button
              type="button"
              onClick={() => setView("carousel")}
              aria-pressed={effectiveView === "carousel"}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                effectiveView === "carousel"
                  ? "bg-gradient-to-r from-[#0D4D2F] to-[#1A7A4A] text-white shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[#0D4D2F]"
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D 360°</span>
            </button>
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-pressed={effectiveView === "grid"}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                effectiveView === "grid"
                  ? "bg-gradient-to-r from-[#0D4D2F] to-[#1A7A4A] text-white shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[#0D4D2F]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Plain Grid</span>
            </button>
          </div>
        )}
      </div>

      {effectiveView === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {courses.map((course) => (
            <CourseCard3D key={course.id} course={course} isActive enableTilt />
          ))}
        </div>
      ) : (
        <div className="relative">
          {/* True 3D 360° Cylindrical Stage */}
          <div
            className="relative h-[470px] sm:h-[495px] flex items-center justify-center overflow-hidden select-none cursor-grab active:cursor-grabbing"
            style={{
              perspective: isCompact ? "1050px" : "1500px",
              touchAction: "pan-y",
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onMouseEnter={() => setIsInteracting(true)}
            onMouseLeave={() => {
              if (!dragRef.current.active) setIsInteracting(false);
            }}
            onFocus={() => setIsInteracting(true)}
            onBlur={() => setIsInteracting(false)}
          >
            {/* Subtle Floor Halo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-6 w-[78%] max-w-2xl h-16 rounded-full blur-2xl opacity-35"
              style={{
                background:
                  "radial-gradient(ellipse at center, rgba(13, 77, 47, 0.45) 0%, rgba(201, 168, 76, 0.25) 45%, transparent 72%)",
              }}
            />

            <div
              className="relative w-full h-full flex items-center justify-center will-change-transform"
              style={{
                transformStyle: "preserve-3d",
                transform: `translateZ(-${radius}px) rotateY(${rotationDeg.toFixed(2)}deg)`,
                transition:
                  dragRef.current.active || (!isPaused && !isInteracting)
                    ? "none"
                    : "transform 480ms cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              {ringCourses.map((course, idx) => {
                const itemAngle = idx * stepDeg;
                const relative =
                  ((((itemAngle + rotationDeg) % 360) + 540) % 360) - 180;
                const absRel = Math.abs(relative);
                const isFront = idx === activeIndex;
                const opacity =
                  absRel <= 45
                    ? 1
                    : absRel <= 95
                      ? 0.72
                      : absRel <= 140
                        ? 0.36
                        : 0.14;

                return (
                  <div
                    key={course.id}
                    className={`absolute h-[425px] sm:h-[445px] transition-opacity duration-300 ${
                      isFront ? "z-30" : "z-10"
                    }`}
                    style={{
                      width: `${cardWidth}px`,
                      transform: `rotateY(${itemAngle}deg) translateZ(${radius}px)`,
                      backfaceVisibility: "hidden",
                      opacity,
                    }}
                  >
                    <CourseCard3D
                      course={course}
                      isActive={isFront}
                      enableTilt={false}
                      onCardClick={handleCardClick(idx)}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Navigation Arrows & Dots */}
          <div className="mt-5 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={stepPrev}
              aria-label="Previous course"
              className="w-11 h-11 rounded-full bg-[var(--background-card)] border border-[var(--border)] hover:border-[#C9A84C] text-[#0D4D2F] dark:text-[#F3E3AD] hover:bg-[#0D4D2F] hover:text-white flex items-center justify-center shadow-sm transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 max-w-[230px] overflow-x-auto py-1 px-1">
              {ringCourses.map((course, idx) => (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`View ${course.title}`}
                  className={`h-2 rounded-full transition-all duration-300 shrink-0 ${
                    idx === activeIndex
                      ? "w-7 bg-gradient-to-r from-[#C9A84C] to-[#0D4D2F]"
                      : "w-2 bg-[#0D4D2F]/25 hover:bg-[#C9A84C]/65"
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={stepNext}
              aria-label="Next course"
              className="w-11 h-11 rounded-full bg-[var(--background-card)] border border-[var(--border)] hover:border-[#C9A84C] text-[#0D4D2F] dark:text-[#F3E3AD] hover:bg-[#0D4D2F] hover:text-white flex items-center justify-center shadow-sm transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
