"use client";

import React, { useRef, useState } from "react";
import { useMotionCapabilities } from "./useMotionCapabilities";

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  glareColor?: string;
}

export function TiltCard3D({
  children,
  className = "",
  maxTilt = 6,
  glareColor = "rgba(212, 175, 55, 0.22)",
}: TiltCard3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { reducedMotion, isTouch } = useMotionCapabilities();
  const [transform, setTransform] = useState(
    "perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)"
  );
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const disabled = reducedMotion || isTouch || maxTilt <= 0;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * maxTilt * 2;
    const rotateX = (0.5 - py) * maxTilt * 2;
    setTransform(
      `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(8px)`
    );
    setGlare({ x: px * 100, y: py * 100, opacity: 1 });
  };

  const handleMouseEnter = () => {
    if (disabled) return;
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTransform(
      "perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)"
    );
    setGlare((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative will-change-transform ${className}`}
      style={{
        transform: disabled ? undefined : transform,
        transformStyle: disabled ? undefined : "preserve-3d",
        transition: isHovered
          ? "transform 90ms cubic-bezier(0.2, 0.8, 0.2, 1)"
          : "transform 480ms cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      {children}
      {!disabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300 z-30"
          style={{
            opacity: glare.opacity,
            background: `radial-gradient(380px circle at ${glare.x}% ${glare.y}%, ${glareColor}, rgba(255, 255, 255, 0.14) 28%, transparent 62%)`,
            mixBlendMode: "screen",
          }}
        />
      )}
    </div>
  );
}
