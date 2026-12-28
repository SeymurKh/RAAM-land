"use client";

import Image from "next/image";
import Link from "next/link";
import { radioHasSource, useRadio } from "@/lib/radio-store";
import {
  RadioEqualizer,
  RadioTopoLines,
  RadioTransport,
} from "@/components/radio/RadioControls";
import { MarqueeText } from "@/components/radio/MarqueeText";

/**
 * Горизонтальная карточка Live Radio для секции #live на главной.
 * Скрывается, если фича выключена или источник не настроен.
 */
export function RadioCard() {
  const radio = useRadio();
  const payload = radio.payload;
  const canPlay = radioHasSource(payload);
  const label = payload?.label || "Live radio stream";
  const title = radio.title || "RAAM Radio";

  if (!canPlay) return null;

  return (
    <div className="relative flex h-full flex-col justify-between gap-5 overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0b0a09]/92 px-6 py-6 sm:px-7 sm:py-7">
      <RadioTopoLines opacity={0.14} />

      <div className="relative flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#E82919] px-3 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-white">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/80" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
          </span>
          Live
        </span>
        <Image
          src="/assets/images/rsb-logo.png"
          alt="Radio Stream Bar"
          width={500}
          height={189}
          sizes="140px"
          className="h-auto w-32"
        />
      </div>

      <div className="relative flex items-center gap-4">
        <RadioEqualizer
          active={radio.playing}
          className="h-8 w-24 shrink-0"
        />
        <div className="min-w-0">
          <p className="text-[0.6rem] uppercase tracking-[0.3em] text-stone-300/55">
            {label}
          </p>
          {radio.artist ? (
            <p className="mt-1 truncate text-xs uppercase tracking-[0.24em] text-[#E82919]">
              {radio.artist}
            </p>
          ) : null}
          <MarqueeText text={title} className="mt-1 text-sm text-stone-100" />
        </div>
      </div>

      <RadioTransport />

      {radio.error ? (
        <p className="relative text-center text-[0.55rem] uppercase tracking-[0.18em] text-amber-400/90">
          {radio.error}
        </p>
      ) : null}

      <Link
        href="/radio-stream-bar"
        className="relative text-center text-[0.6rem] uppercase tracking-[0.28em] text-stone-400 transition hover:text-white"
      >
        Open Radio Stream Bar &rarr;
      </Link>
    </div>
  );
}
