"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Single-line label that turns into a scrolling marquee when the text
 * overflows its box. Layout: [text][gap][text][gap] -> translateX(-50%)
 * loops seamlessly. Respects prefers-reduced-motion (falls back to ellipsis).
 */
export function MarqueeText({
  text,
  className,
  gapClassName = "pr-10",
}: {
  text: string;
  className?: string;
  gapClassName?: string;
}) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const copyRef = useRef<HTMLSpanElement>(null);
  const [marquee, setMarquee] = useState(false);
  const [durationSec, setDurationSec] = useState(12);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Refs are read on every call: the copy node is replaced when the mode toggles
    const measure = () => {
      const boxWidth = wrap.clientWidth;
      const copyWidth = copyRef.current?.offsetWidth ?? 0;
      const shouldScroll = !reduced && boxWidth > 0 && copyWidth > boxWidth + 2;
      setMarquee(shouldScroll);
      if (shouldScroll) {
        // ~45 px/s, clamped to 6..30 s
        setDurationSec(
          Math.min(30, Math.max(6, Math.round((copyWidth / 45) * 10) / 10)),
        );
      }
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [text]);

  return (
    <span
      ref={wrapRef}
      className={cn(
        "block",
        marquee ? "relative overflow-hidden whitespace-nowrap" : "truncate",
        className,
      )}
    >
      {marquee ? (
        <span
          className="radio-marquee inline-flex w-max align-top"
          style={{ animationDuration: `${durationSec}s` }}
        >
          <span ref={copyRef} className={gapClassName}>
            {text}
          </span>
          <span aria-hidden="true" className={gapClassName}>
            {text}
          </span>
        </span>
      ) : (
        <span ref={copyRef} className="inline-block whitespace-nowrap">
          {text}
        </span>
      )}
    </span>
  );
}