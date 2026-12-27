"use client";

import { usePathname } from "next/navigation";
import { radioHasSource, useRadio } from "@/lib/radio-store";
import { RadioEqualizer, RadioTransport } from "@/components/radio/RadioControls";

/**
 * Плавающий мини-плеер (док) — появляется после первого запуска радио
 * и живёт на всех публичных страницах, переживая client-side переходы.
 * Показывает текущий сет эфира (без подписи Radio Stream Bar).
 */
export function RadioDock() {
  const pathname = usePathname();
  const radio = useRadio();
  const payload = radio.payload;

  // В админке плеер не нужен
  if (pathname?.startsWith("/admin")) return null;
  if (!radioHasSource(payload) || !radio.activated) return null;

  const title = radio.title || "RAAM Radio";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-4 sm:bottom-5">
      <div
        role="region"
        aria-label="Radio player"
        className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-full border border-[#E82919]/35 bg-[#0d0908]/92 px-4 py-2 shadow-[0_18px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:gap-4 sm:px-5 sm:py-2.5"
      >
        <RadioEqualizer active={radio.playing} className="h-5 w-11 shrink-0" />

        <div className="min-w-0 flex-1">
          {radio.artist ? (
            <p className="truncate text-[0.6rem] uppercase tracking-[0.22em] text-stone-400">
              {radio.artist}
            </p>
          ) : null}
          <p className="truncate text-xs text-stone-100 sm:text-sm">{title}</p>
        </div>

        <RadioTransport size="sm" showVolume={false} />
      </div>
    </div>
  );
}
