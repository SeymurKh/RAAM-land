"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  radioHasSource,
  radioSetVolume,
  radioToggle,
  useRadio,
} from "@/lib/radio-store";

/** Эквалайзер: полосы «пляшут» только во время воспроизведения. */
export function RadioEqualizer({
  active,
  className,
}: {
  active: boolean;
  className?: string;
}) {
  const bars = [10, 22, 14, 30, 18, 26, 12, 24, 16, 28, 20, 12];
  const durations = [0.9, 1.15, 0.8, 1.05, 1.25, 0.95, 1.1, 0.85, 1.2, 1.0, 0.9, 1.15];
  return (
    <svg
      viewBox="0 0 120 32"
      aria-hidden="true"
      fill="currentColor"
      className={cn(
        "text-[#E82919] transition-opacity duration-500",
        !active && "opacity-40",
        className,
      )}
    >
      {bars.map((height, index) => (
        <rect
          key={index}
          x={index * 10}
          y={(32 - height) / 2}
          width="3"
          height={height}
          rx="1.5"
          className="eq-bar"
          style={{
            animationDuration: `${durations[index]}s`,
            animationDelay: `${-index * 0.13}s`,
            animationPlayState: active ? "running" : "paused",
          }}
        />
      ))}
    </svg>
  );
}

/** Замкнутые «топографические» контуры вокруг точки (cx, cy). */
function topoRings(cx: number, cy: number, rings: number): string[] {
  const points = 72;
  return Array.from({ length: rings }, (_, ring) => {
    const base = 24 + ring * 14;
    const amp = 4 + ring * 1.1;
    const parts: string[] = [];
    for (let i = 0; i <= points; i += 1) {
      const theta = (i / points) * Math.PI * 2;
      const r =
        base +
        amp * Math.sin(theta * 3 + ring * 0.9) +
        amp * 0.5 * Math.sin(theta * 5 - ring * 1.7);
      const x = cx + Math.cos(theta) * r;
      const y = cy + Math.sin(theta) * r * 1.35;
      parts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return `${parts.join(" ")} Z`;
  });
}

const TOPO_PATHS = [...topoRings(430, -40, 9), ...topoRings(-40, 770, 9)];

/** Декоративные красные линии фона карточки радио. */
export function RadioTopoLines({
  className,
  opacity = 0.22,
}: {
  className?: string;
  opacity?: number;
}) {
  return (
    <svg
      viewBox="0 0 400 720"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      fill="none"
      stroke="#E82919"
      strokeOpacity={opacity}
      strokeWidth="0.9"
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
    >
      {TOPO_PATHS.map((d, index) => (
        <path key={index} d={d} />
      ))}
    </svg>
  );
}

/** Слайдер громкости с красной заливкой. */
export function RadioVolume({ className }: { className?: string }) {
  const radio = useRadio();
  const percent = Math.round(radio.volume * 100);
  return (
    <div className={cn("flex w-full items-center gap-3", className)}>
      <VolumeX size={14} className="shrink-0 text-stone-400" />
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={percent}
        onChange={(event) => radioSetVolume(Number(event.target.value) / 100)}
        aria-label="Radio volume"
        className="radio-range h-1 w-full cursor-pointer appearance-none rounded-full"
        style={{
          background: `linear-gradient(90deg, #E82919 0%, #E82919 ${percent}%, rgba(255,255,255,0.14) ${percent}%, rgba(255,255,255,0.14) 100%)`,
        }}
      />
      <Volume2 size={14} className="shrink-0 text-stone-400" />
    </div>
  );
}

/**
 * Транспорт радио: только play/pause (+ громкость).
 * Эфир синхронный — переключать треки нельзя, пауза действует лишь на этого слушателя.
 */
export function RadioTransport({
  size = "md",
  showVolume = true,
}: {
  size?: "sm" | "md";
  showVolume?: boolean;
}) {
  const radio = useRadio();
  const canPlay = radioHasSource(radio.payload);
  const compact = size === "sm";
  const iconSize = compact ? 16 : 20;

  return (
    <div
      className={cn(
        "flex flex-col items-center",
        // в доке (compact) — по содержимому: иначе w-full в flex-строке
        // съедает всю ширину пилюли и текстовый блок схлопывается в ноль
        compact ? "w-auto gap-0" : "w-full gap-5",
      )}
    >
      <button
        type="button"
        onClick={radioToggle}
        disabled={!canPlay}
        aria-pressed={radio.playing}
        aria-label={radio.playing ? "Pause radio" : "Play radio"}
        className={cn(
          "inline-flex items-center justify-center rounded-full border text-stone-50 transition disabled:opacity-40",
          "border-[#E82919]/70 bg-[#170b0a]/85 shadow-[0_0_30px_rgba(232,41,25,0.35)] hover:border-[#E82919] hover:shadow-[0_0_44px_rgba(232,41,25,0.55)]",
          compact ? "h-10 w-10" : "h-14 w-14 sm:h-18 sm:w-18",
        )}
      >
        {radio.playing ? (
          <Pause size={iconSize + 2} fill="currentColor" />
        ) : (
          <Play
            size={iconSize + 2}
            fill="currentColor"
            className="translate-x-0.5"
          />
        )}
      </button>

      {showVolume ? <RadioVolume className="max-w-56" /> : null}
    </div>
  );
}
