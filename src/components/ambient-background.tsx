"use client";

import { useEffect, useRef } from "react";

export interface AmbientBlob {
  colorVar: string;
  sizeClass: string;
  positionClass: string;
  opacityClass: string;
  durationS: number;
  delayS?: number;
}

/**
 * Ambient decorative layer: slow-drifting blurred blobs plus a soft glow that follows the
 * pointer. Pointer position is written straight to CSS custom properties (never React state) so
 * mousemove never triggers a re-render — position is computed relative to this element's own
 * bounding rect so it stays correct even as the page scrolls under a non-fixed container.
 */
export function AmbientBackground({ blobs }: { blobs: AmbientBlob[] }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    function onPointerMove(e: PointerEvent) {
      const rect = el!.getBoundingClientRect();
      el!.style.setProperty("--glow-x", `${e.clientX - rect.left}px`);
      el!.style.setProperty("--glow-y", `${e.clientY - rect.top}px`);
    }
    window.addEventListener("pointermove", onPointerMove);
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="ambient-glow absolute inset-0" />
      {blobs.map((b, i) => (
        <div
          key={i}
          className={`ambient-blob absolute rounded-full blur-3xl ${b.sizeClass} ${b.positionClass} ${b.opacityClass}`}
          style={{
            background: b.colorVar,
            animationDuration: `${b.durationS}s`,
            animationDelay: `${b.delayS ?? 0}s`,
          }}
        />
      ))}
    </div>
  );
}
