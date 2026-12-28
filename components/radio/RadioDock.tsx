"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { radioHasSource, useRadio } from "@/lib/radio-store";
import { RadioEqualizer, RadioTransport } from "@/components/radio/RadioControls";
import { MarqueeText } from "@/components/radio/MarqueeText";

const COLLAPSED_KEY = "raam.radio.dock.collapsed";

/**
 * Плавающий мини-плеер (док) — появляется после первого запуска радио
 * и живёт на всех публичных страницах, переживая client-side переходы.
 * Показывает исполнителя и текущий сет эфира; можно свернуть/развернуть.
 */
export function RadioDock() {
  const pathname = usePathname();
  const radio = useRadio();
  const payload = radio.payload;
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    // Док рендерится только на клиенте (до первого Play он null и в SSR,
    // и при гидрации), поэтому чтение localStorage здесь безопасно.
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
    } catch {
      /* приватный режим / заблокированное хранилище */
    }
  }

  // В админке плеер не нужен
  if (pathname?.startsWith("/admin")) return null;
  if (!radioHasSource(payload) || !radio.activated) return null;

  const title = radio.title || "RAAM Radio";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-4 sm:bottom-5">
      <div
        role="region"
        aria-label="Radio player"
        className={cn(
          "pointer-events-auto flex items-center rounded-full border border-[#E82919]/35 bg-[#0d0908]/92 shadow-[0_18px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl",
          collapsed
            ? "gap-2 py-2 pl-3 pr-2"
            : "w-full max-w-md gap-3 px-4 py-2 sm:gap-4 sm:px-5 sm:py-2.5",
        )}
      >
        <RadioEqualizer active={radio.playing} className="h-5 w-11 shrink-0" />

        {/* Исполнитель + трек: плавно скрываются при сворачивании */}
        <div
          aria-hidden={collapsed}
          className={cn(
            "min-w-0 overflow-hidden transition-all duration-300 ease-out",
            collapsed ? "max-w-0 opacity-0" : "max-w-72 flex-1 opacity-100",
          )}
        >
          <div className="min-w-0 pr-1">
            {radio.artist ? (
              <p className="truncate text-[0.6rem] uppercase tracking-[0.22em] text-stone-400">
                {radio.artist}
              </p>
            ) : null}
            <MarqueeText text={title} className="text-xs text-stone-100 sm:text-sm" />
          </div>
        </div>

        <RadioTransport size="sm" showVolume={false} />

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={
            collapsed ? "Expand radio player" : "Collapse radio player"
          }
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-400 transition hover:bg-white/6 hover:text-white"
        >
          {collapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>
    </div>
  );
}
