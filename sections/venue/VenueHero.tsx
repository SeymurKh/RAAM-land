"use client";

import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { MotionReveal } from "@/components/MotionReveal";
import { RadioHeroCard } from "@/components/radio/RadioHeroCard";
import { RadioHeroCardMobile } from "@/components/radio/RadioHeroCardMobile";
import { radioHasSource, useRadio } from "@/lib/radio-store";
import { cn } from "@/lib/utils";
import type { HeroMedia, VenuePageContent } from "@/types/content";
import type { ReactNode } from "react";

/** RSB section anchors for hero tags (free text from admin -> page section). */
const VENUE_TAG_ANCHORS: Record<string, string> = {
  streaming: "#venue-live",
  live: "#venue-live",
  music: "#venue-bar",
  bar: "#venue-bar",
  menu: "#venue-menu",
  events: "#venue-events",
  event: "#venue-events",
  production: "#venue-production",
  coaching: "#venue-coaching",
  courses: "#venue-coaching",
  contacts: "#venue-contacts",
  contact: "#venue-contacts",
};

/** Section anchor for a tag (undefined -> the tag stays plain text). */
function venueTagAnchor(tag: string): string | undefined {
  const key = tag.toLowerCase().replace(/[^a-z]/g, "");
  return VENUE_TAG_ANCHORS[key];
}

/** Frame of the 9:16 column slot — shared by media and the radio card. */
function SlotFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative aspect-auto h-[42vh] w-full shrink-0 snap-center overflow-hidden rounded-2xl border border-[#E82919]/55 sm:aspect-[9/16] sm:h-auto sm:max-h-full sm:rounded-3xl">
      {children}
    </div>
  );
}

/** Column content: video, image or gradient placeholder. */
function HeroColumnMedia({ media }: { media?: HeroMedia }) {
  return (
    <>
      {media?.kind === "video" ? (
        <video
          src={media.src}
          poster={media.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : media?.kind === "image" ? (
        <Image
          src={media.src}
          alt={media.alt ?? ""}
          fill
          sizes="(min-width: 640px) 33vw, 90vw"
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_35%,rgba(226,59,59,0.14),transparent_55%),linear-gradient(180deg,#141010,#080706_85%)]" />
      )}
    </>
  );
}

/** One media column inside the slot frame. */
function HeroColumn({ media }: { media?: HeroMedia }) {
  return (
    <SlotFrame>
      <HeroColumnMedia media={media} />
    </SlotFrame>
  );
}

/** Desktop background: 3 columns 9:16 (radio card takes the third slot). */
function HeroColumns({
  columns,
  radioSlot,
}: {
  columns: HeroMedia[];
  radioSlot?: ReactNode;
}) {
  const slots: (HeroMedia | undefined)[] = [0, 1, 2].map((i) => columns[i]);

  return (
    <div className="relative hidden w-full justify-center overflow-hidden px-3 pb-2 pt-16 sm:absolute sm:inset-x-0 sm:bottom-20 sm:top-16 sm:flex sm:px-0 sm:pb-0 sm:pt-0">
      {/* Red glow behind the columns */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[16%] top-[26%] h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(232,41,25,0.55),transparent_65%)] blur-3xl" />
        <div className="absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(232,41,25,0.5),transparent_65%)] blur-3xl" />
        <div className="absolute bottom-[16%] right-[12%] h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,rgba(232,41,25,0.55),transparent_65%)] blur-3xl" />
      </div>
      <div className="flex w-full max-w-7xl snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-4 sm:snap-none sm:gap-4 sm:overflow-visible sm:px-6 lg:px-12">
        {slots.map((media, index) => {
          const isRadioSlot = index === 2 && Boolean(radioSlot);
          return (
            <div
              key={isRadioSlot ? "radio-slot" : (media?.id ?? `empty-${index}`)}
              className={
                isRadioSlot
                  ? // z-20: the radio card must sit above the hero content layer and
                    // overlays, otherwise the text block intercepts play/pause clicks
                    "relative z-20 flex h-full w-[85vw] items-center sm:w-1/3 sm:min-w-0"
                  : "flex h-full w-[85vw] items-center sm:w-1/3 sm:min-w-0"
              }
            >
              {isRadioSlot ? (
                <SlotFrame>{radioSlot}</SlotFrame>
              ) : (
                <HeroColumn media={media} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Mobile media card: single video + title + headline over a bottom scrim. */
function MobileHeroMedia({
  media,
  firstWord,
  restWords,
  headline,
}: {
  media?: HeroMedia;
  firstWord: string;
  restWords: string;
  headline: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-[#E82919]/55">
      <HeroColumnMedia media={media} />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(8,7,6,0.18)_0%,rgba(8,7,6,0.06)_34%,rgba(8,7,6,0.7)_72%,rgba(8,7,6,0.94)_100%)]" />
      <div className="relative flex min-h-[46svh] flex-col justify-end gap-3 px-5 pb-5 pt-6">
        <h1 className="font-bebas text-[clamp(2.6rem,13vw,4rem)] leading-[0.86] tracking-wide text-stone-50">
          <span className="block">{firstWord.toUpperCase()}</span>
          {restWords ? (
            <span className="block">{restWords.toUpperCase()}</span>
          ) : null}
        </h1>
        <p className="max-w-xs text-[0.7rem] uppercase leading-5 tracking-[0.14em] text-stone-100/80">
          {headline}
        </p>
      </div>
    </div>
  );
}

/** Tags row: section anchors (buttons) on desktop, plain rows on mobile. */
function VenueTags({
  tags,
  variant,
}: {
  tags: string[];
  variant: "mobile" | "desktop";
}) {
  if (tags.length === 0) return null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center",
        variant === "mobile" ? "gap-x-5 gap-y-0" : "gap-x-4 gap-y-2",
      )}
    >
      {tags.map((tag) => {
        const anchor = venueTagAnchor(tag);
        const dot = (
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E82919] transition group-hover:scale-125 group-hover:shadow-[0_0_10px_rgba(232,41,25,0.9)]" />
        );

        if (variant === "mobile") {
          const mobileClass =
            "group inline-flex min-h-10 items-center gap-3 py-2 text-[0.7rem] uppercase tracking-[0.3em] text-stone-200/80";
          return anchor ? (
            <a
              key={tag}
              href={anchor}
              className={cn(mobileClass, "pointer-events-auto active:text-white")}
            >
              {dot}
              {tag}
            </a>
          ) : (
            <span key={tag} className={mobileClass}>
              {dot}
              {tag}
            </span>
          );
        }

        return anchor ? (
          <a
            key={tag}
            href={anchor}
            className="group pointer-events-auto -mx-3 inline-flex items-center gap-4 rounded-full border border-transparent px-3 py-1 text-xs uppercase tracking-[0.32em] text-stone-200/75 transition hover:border-white/15 hover:bg-white/5 hover:text-white active:scale-[0.98]"
          >
            {dot}
            {tag}
          </a>
        ) : (
          <span
            key={tag}
            className="group flex items-center gap-4 text-xs uppercase tracking-[0.32em] text-stone-200/75"
          >
            {dot}
            {tag}
          </span>
        );
      })}
    </div>
  );
}

/** "Explore the space" anchor (circle arrow + label). */
function ExploreLink({ className }: { className?: string }) {
  return (
    <a
      href="#venue-live"
      className={cn(
        "group pointer-events-auto inline-flex items-center gap-4",
        className,
      )}
    >
      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/25 text-stone-100 transition group-hover:border-white/60 group-hover:bg-white/8">
        <ArrowDown
          size={16}
          className="transition-transform duration-500 group-hover:translate-y-1"
        />
      </span>
      <span className="text-xs uppercase tracking-[0.32em] text-stone-200/80">
        Explore the space
      </span>
    </a>
  );
}
interface VenueHeroProps {
  venue: VenuePageContent;
}

export function VenueHero({ venue }: VenueHeroProps) {
  const words = venue.name.trim().split(/\s+/);
  const firstWord = words[0] ?? venue.name;
  const restWords = words.slice(1).join(" ");
  // Live Radio takes the third hero slot (desktop) when enabled in admin
  const radio = useRadio();
  const showRadio =
    Boolean(radio.payload?.showOnVenue) && radioHasSource(radio.payload);

  // Mobile uses a single media item only (no swipe carousel)
  const mobileMedia: HeroMedia | undefined =
    venue.heroColumns[0] ??
    (venue.heroImage
      ? { id: "hero-image", kind: "image", src: venue.heroImage }
      : undefined);

  return (
    <section
      id="venue-hero"
      className="relative isolate flex min-h-[100svh] w-full flex-col items-stretch overflow-hidden sm:flex-row sm:items-end"
    >
      {/* Mobile layout (< 640px): stacked cards */}
      <div
        className="flex w-full flex-col gap-4 px-5 sm:hidden"
        style={{
          paddingTop: "max(1rem, env(safe-area-inset-top))",
          paddingBottom: "max(2.5rem, env(safe-area-inset-bottom))",
        }}
      >
        <MobileHeroMedia
          media={mobileMedia}
          firstWord={firstWord}
          restWords={restWords}
          headline={venue.headline}
        />

        {showRadio ? <RadioHeroCardMobile /> : null}

        <VenueTags tags={venue.tags} variant="mobile" />

        <ExploreLink className="mt-1" />
      </div>

      {/* Desktop layout (>= 640px): 3 columns + overlays + content */}
      {venue.heroColumns.length > 0 || showRadio ? (
        <HeroColumns
          columns={venue.heroColumns}
          radioSlot={showRadio ? <RadioHeroCard /> : undefined}
        />
      ) : venue.heroImage ? (
        <Image
          src={venue.heroImage}
          alt=""
          fill
          priority
          sizes="100vw"
          className="hidden object-cover sm:block"
        />
      ) : (
        <div className="absolute inset-0 hidden bg-[radial-gradient(circle_at_70%_35%,rgba(226,59,59,0.14),transparent_55%),linear-gradient(180deg,#141010,#080706_85%)] sm:block" />
      )}

      {/* Overlays (desktop only) */}
      <div className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(0,0,0,0.5),rgba(0,0,0,0.15)_55%,rgba(0,0,0,0.3))] sm:block" />
      <div className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(180deg,rgba(0,0,0,0.25),transparent_28%,rgba(8,7,6,0.8))] sm:block" />
      <div className="vignette pointer-events-none absolute inset-0 hidden opacity-40 sm:block" />

      {/* Desktop content */}
      <MotionReveal
        direction="none"
        className="pointer-events-none relative z-10 mx-auto hidden w-full min-w-0 max-w-7xl px-5 pb-16 pt-8 sm:block sm:px-6 sm:pb-24 sm:pt-32 lg:px-12"
      >
        <h1 className="font-bebas text-[clamp(3.2rem,10vw,8.5rem)] leading-[0.86] tracking-wide text-stone-50">
          <span className="block">{firstWord.toUpperCase()}</span>
          {restWords ? (
            <span className="block">{restWords.toUpperCase()}</span>
          ) : null}
        </h1>

        <p className="mt-6 max-w-xl break-words text-base uppercase leading-7 tracking-[0.06em] text-stone-100/85 sm:text-lg">
          {venue.headline}
        </p>

        {venue.tags.length > 0 ? (
          <div className="mt-6">
            <VenueTags tags={venue.tags} variant="desktop" />
          </div>
        ) : null}

        <ExploreLink className="mt-8 sm:absolute sm:bottom-4 sm:left-6 sm:z-20 lg:left-12" />
      </MotionReveal>
    </section>
  );
}