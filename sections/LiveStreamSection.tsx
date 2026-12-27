"use client";

import { SectionFrame } from "@/components/SectionFrame";
import { FluidButton } from "@/components/FluidButton";
import { StreamPlayer } from "@/components/StreamPlayer";
import { RadioCard } from "@/components/radio/RadioCard";
import { radioHasSource, useRadio } from "@/lib/radio-store";

export function LiveStreamSection() {
  const radio = useRadio();
  const showRadio =
    Boolean(radio.payload?.showOnHome) && radioHasSource(radio.payload);

  return (
    <SectionFrame
      id="live"
      eyebrow="Live"
      title="Stream"
      intro="Watch RAAM live sessions and stay tuned for upcoming broadcasts."
      className="pt-16 sm:pt-10"
    >
      {/* Стрим + Live Radio: на десктопе — две колонки, на мобиле — друг под другом */}
      <div
        className={
          showRadio
            ? "grid items-stretch gap-6 lg:grid-cols-[1.6fr_1fr]"
            : undefined
        }
      >
        <StreamPlayer />
        {showRadio ? <RadioCard /> : null}
      </div>
      <div className="mt-10 flex justify-center">
        <FluidButton href="/radio-stream-bar" className="min-w-52">
          Go to Radio Stream Bar
        </FluidButton>
      </div>
    </SectionFrame>
  );
}
