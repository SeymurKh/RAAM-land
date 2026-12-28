"use client";

import Image from "next/image";
import { radioHasSource, useRadio } from "@/lib/radio-store";
import {
  RadioEqualizer,
  RadioTopoLines,
  RadioTransport,
} from "@/components/radio/RadioControls";
import { MarqueeText } from "@/components/radio/MarqueeText";

/**
 * Карточка Live Radio в hero Radio Stream Bar (третья колонка).
 * Растягивается на весь родительский слот (absolute inset-0).
 */
export function RadioHeroCard() {
  const radio = useRadio();
  const payload = radio.payload;
  const label = payload?.label || "Live radio stream";
  const title =
    radio.title || (payload?.source === "soundcloud" ? "SoundCloud" : "RAAM Radio");

  return (
    <div className="absolute inset-0 flex flex-col justify-between overflow-hidden bg-[linear-gradient(180deg,#120b0a_0%,#0a0706_52%,#150b0a_100%)] px-4 py-4 sm:px-6 sm:py-7">
      <RadioTopoLines />

      {/* Верх: бейдж LIVE */}
      <div className="relative flex items-center justify-between">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#E82919] px-3 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-white">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/80" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
          </span>
          Live
        </span>
        {!radioHasSource(payload) ? (
          <span className="text-[0.55rem] uppercase tracking-[0.28em] text-stone-400/60">
            Off air
          </span>
        ) : null}
      </div>

      {/* Центр: логотип, подпись, эквалайзер, текущий сет */}
      <div className="relative flex flex-col items-center gap-2 text-center sm:gap-4">
        <Image
          src="/assets/images/rsb-logo.png"
          alt="Radio Stream Bar"
          width={500}
          height={189}
          sizes="(min-width: 640px) 210px, 150px"
          className="h-auto w-36 sm:w-52"
        />
        <p className="hidden text-[0.55rem] uppercase tracking-[0.34em] text-stone-300/55 sm:block sm:text-[0.6rem]">
          {label}
        </p>
        <RadioEqualizer
          active={radio.playing}
          className="h-6 w-24 sm:h-8 sm:w-36"
        />
        <div className="min-h-8 w-full space-y-0.5">
          {radio.artist ? (
            <p className="truncate text-[0.6rem] uppercase tracking-[0.26em] text-[#E82919] sm:text-[0.65rem]">
              {radio.artist}
            </p>
          ) : null}
          <MarqueeText
            text={title}
            className="text-[0.6rem] uppercase tracking-[0.24em] text-stone-200/80 sm:text-[0.65rem]"
          />
        </div>
      </div>

      {/* Низ: транспорт + громкость */}
      <div className="relative flex flex-col items-center gap-2 sm:gap-4">
        <RadioTransport />
        {radio.error ? (
          <p className="text-center text-[0.55rem] uppercase tracking-[0.18em] text-amber-400/90">
            {radio.error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
