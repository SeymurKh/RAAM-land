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
 * Mobile radio card in the RSB hero (stacked layout, per mobile mockup).
 * Top: LIVE badge + label. Middle: RSB logo + equalizer, artist + track.
 * Controls: play/pause only (the broadcast is synced, no skipping) + volume.
 */
export function RadioHeroCardMobile() {
  const radio = useRadio();
  const payload = radio.payload;
  const label = payload?.label || "Radio Stream Bar";
  const title =
    radio.title || (payload?.source === "soundcloud" ? "SoundCloud" : "RAAM Radio");

  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-[#E82919]/55 bg-[linear-gradient(180deg,#120b0a_0%,#0a0706_55%,#150b0a_100%)] px-5 py-5">
      <RadioTopoLines />

      {/* Top: LIVE badge + label */}
      <div className="relative flex items-center gap-3">
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#E82919] px-3 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-white">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/80" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
          </span>
          Live
        </span>
        <p className="min-w-0 flex-1 truncate text-[0.6rem] uppercase tracking-[0.28em] text-stone-300/70">
          {label}
        </p>
        {!radioHasSource(payload) ? (
          <span className="shrink-0 text-[0.55rem] uppercase tracking-[0.24em] text-stone-400/60">
            Off air
          </span>
        ) : null}
      </div>

      {/* Middle: RSB logo + waveform */}
      <div className="relative mt-4 flex items-center justify-between gap-4">
        <Image
          src="/assets/images/rsb-logo.png"
          alt="Radio Stream Bar"
          width={500}
          height={189}
          sizes="160px"
          className="h-auto w-32 shrink-0"
        />
        <RadioEqualizer
          active={radio.playing}
          className="h-8 w-32 shrink-0"
        />
      </div>

      {/* Artist + track */}
      <div className="relative mt-3 min-h-8">
        {radio.artist ? (
          <p className="truncate text-[0.6rem] uppercase tracking-[0.26em] text-[#E82919]">
            {radio.artist}
          </p>
        ) : null}
        <MarqueeText
          text={title}
          className="text-[0.65rem] uppercase tracking-[0.24em] text-stone-200/80"
        />
      </div>

      {/* Transport: play/pause only + volume */}
      <div className="relative mt-4">
        <RadioTransport />
      </div>

      {radio.error ? (
        <p className="relative mt-3 text-center text-[0.55rem] uppercase tracking-[0.18em] text-amber-400/90">
          {radio.error}
        </p>
      ) : null}
    </div>
  );
}
