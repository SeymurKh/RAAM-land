"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDuration } from "@/lib/radio-schedule";
import type { RadioPayload } from "@/types/content";

interface DashboardData {
  artistCount: number;
  projectCount: number;
  isLive: boolean;
  disabled: boolean;
  streamTitle: string;
  mediaCount: number;
  radioEnabled: boolean;
  radioSource: string;
  radioTracks: number;
  radioLoopSec: number;
  radioSynced: boolean;
}

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/artists").then((r) => r.json()),
      fetch("/api/projects").then((r) => r.json()),
      fetch("/api/stream").then((r) => r.json()),
      fetch("/api/media?limit=1").then((r) => r.json()),
      fetch("/api/radio").then((r) => r.json()),
    ]).then(([artists, projects, stream, media, radio]) => {
      const radioPayload = radio as RadioPayload;
      setData({
        artistCount: artists.length,
        projectCount: projects.length,
        isLive: stream.isLive,
        disabled: stream.disabled ?? false,
        streamTitle: stream.streamTitle,
        mediaCount: Number(media.total) || 0,
        radioEnabled: Boolean(radioPayload.enabled),
        radioSource: radioPayload.source,
        radioTracks: radioPayload.tracks.length,
        radioLoopSec: radioPayload.totalSec,
        radioSynced: Boolean(radioPayload.synced),
      });
    });
  }, []);

  if (!data) {
    return <p className="text-stone-400">Loading...</p>;
  }

  const cardClass = "rounded-2xl border border-white/10 bg-[#0b0a09] p-6";
  const labelClass =
    "text-xs uppercase tracking-[0.32em] text-stone-300/50";
  const linkClass =
    "mt-4 inline-block text-xs uppercase tracking-[0.2em] text-stone-400 transition hover:text-white";

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold uppercase tracking-normal">
        Dashboard
      </h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className={cardClass}>
          <p className={labelClass}>Artists</p>
          <p className="mt-3 text-4xl font-semibold text-white">
            {data.artistCount}
          </p>
          <Link href="/admin/artists" className={linkClass}>
            Manage →
          </Link>
        </div>

        <div className={cardClass}>
          <p className={labelClass}>Projects</p>
          <p className="mt-3 text-4xl font-semibold text-white">
            {data.projectCount}
          </p>
          <Link href="/admin/projects" className={linkClass}>
            Manage →
          </Link>
        </div>

        <div className={cardClass}>
          <p className={labelClass}>Stream</p>
          <p className="mt-3 text-4xl font-semibold text-white">
            {data.disabled ? "Disabled" : data.isLive ? "Live" : "Offline"}
          </p>
          <Link href="/admin/stream" className={linkClass}>
            Configure →
          </Link>
        </div>

        <div className={cardClass}>
          <p className={labelClass}>Radio</p>
          <p className="mt-3 text-2xl font-semibold text-white">
            {data.radioEnabled ? "On" : "Off"}
          </p>
          <p className="mt-1 text-sm text-stone-400">
            {data.radioSource} · {data.radioTracks} tracks
            {data.radioLoopSec > 0
              ? ` · loop ${formatDuration(data.radioLoopSec)}`
              : ""}
            {data.radioEnabled && !data.radioSynced ? " · not synced" : ""}
          </p>
          <Link href="/admin/radio" className={linkClass}>
            Configure →
          </Link>
        </div>

        <div className={cardClass}>
          <p className={labelClass}>Media</p>
          <p className="mt-3 text-4xl font-semibold text-white">
            {data.mediaCount}
          </p>
          <Link href="/admin/media" className={linkClass}>
            Manage →
          </Link>
        </div>

        <div className={cardClass}>
          <p className={labelClass}>Site</p>
          <p className="mt-3 text-lg text-stone-200/70">{data.streamTitle}</p>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            View site →
          </a>
        </div>
      </div>
    </div>
  );
}