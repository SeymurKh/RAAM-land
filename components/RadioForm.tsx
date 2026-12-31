"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, RefreshCw } from "lucide-react";
import { isLocalUpload } from "@/lib/media";
import { formatDuration } from "@/lib/radio-schedule";
import { probeSoundcloudTracks } from "@/lib/soundcloud";
import type {
  MediaItem,
  RadioPayload,
  RadioSource,
  SoundcloudTrack,
} from "@/types/content";

interface RadioFormProps {
  radio: RadioPayload;
  media: MediaItem[];
  onSaved: (next: RadioPayload) => void;
}

const inputClass =
  "h-12 w-full rounded-xl border border-white/10 bg-black/25 px-4 text-stone-100 outline-none transition focus:border-stone-100/35";
const labelClass =
  "mb-2 block text-xs uppercase tracking-[0.28em] text-stone-300/50";

export function RadioForm({ radio, media, onSaved }: RadioFormProps) {
  const [enabled, setEnabled] = useState(radio.enabled);
  const [source, setSource] = useState<RadioSource>(radio.source);
  const [soundcloudUrl, setSoundcloudUrl] = useState(radio.soundcloudUrl ?? "");
  const [trackIds, setTrackIds] = useState<string[]>(radio.localTrackIds);
  const [scTracks, setScTracks] = useState<SoundcloudTrack[] | null>(null);
  const [scDirty, setScDirty] = useState(false);
  const [showOnHome, setShowOnHome] = useState(radio.showOnHome);
  const [showOnVenue, setShowOnVenue] = useState(radio.showOnVenue);
  const [label, setLabel] = useState(radio.label);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Локально играть можно только загруженные файлы (mp3 в /uploads/media)
  const localAudio = media.filter(
    (item) => item.kind === "audio" && isLocalUpload(item.url),
  );
  // Список: включённые — в порядке ротации, затем остальные
  const ordered = [
    ...trackIds
      .map((id) => localAudio.find((item) => item.id === id))
      .filter((item): item is MediaItem => Boolean(item)),
    ...localAudio.filter((item) => !trackIds.includes(item.id)),
  ];

  // Длительности: из расписания (уже посчитанные) или из записи медиа
  const durationById = new Map<string, number>();
  for (const track of radio.tracks) {
    if (track.durationSec > 0) durationById.set(track.id, track.durationSec);
  }
  for (const item of localAudio) {
    if (item.durationSec && item.durationSec > 0) {
      durationById.set(item.id, item.durationSec);
    }
  }
  const selectedTotalSec = trackIds.reduce(
    (sum, id) => sum + (durationById.get(id) ?? 0),
    0,
  );

  function toggleTrack(id: string) {
    setTrackIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  function moveTrack(id: string, direction: -1 | 1) {
    setTrackIds((current) => {
      const from = current.indexOf(id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      next[from] = current[to];
      next[to] = current[from];
      return next;
    });
  }

  /** Перемешать порядок один раз (порядок сохраняется — эфир у всех одинаковый). */
  function shuffleOrder() {
    setTrackIds((current) => {
      const next = [...current];
      for (let i = next.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  }

  /** SoundCloud tracks shown in the form: freshly read or from the saved schedule. */
  const visibleScTracks: SoundcloudTrack[] =
    scTracks ??
    radio.tracks.map((track) => ({
      title: track.title,
      artist: track.artist,
      durationSec: track.durationSec,
    }));
  const scTotalSec = visibleScTracks.reduce(
    (sum, track) => sum + (track.durationSec || 0),
    0,
  );

  async function rereadSoundcloud() {
    const url = soundcloudUrl.trim();
    if (!url) {
      setError("Paste a SoundCloud URL first");
      return;
    }
    setError(null);
    setStatus("Reading SoundCloud playlist...");
    const probed = await probeSoundcloudTracks(url);
    setStatus(null);
    if (probed.length === 0) {
      setError("Could not read SoundCloud tracks — check the URL or try again");
      return;
    }
    setScTracks(probed);
    setScDirty(true);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    // SoundCloud: всегда перечитываем плейлист при сохранении — так обновляются
    // кредиты артистов (publisher_metadata.artist) и длительности. Если виджет
    // не ответил, а кэш уже есть — сохраняем со старым кэшем.
    let soundcloudTracks: SoundcloudTrack[] | undefined = scTracks ?? undefined;
    const url = soundcloudUrl.trim();
    if (source === "soundcloud" && url && !soundcloudTracks) {
      setStatus("Reading SoundCloud playlist...");
      const probed = await probeSoundcloudTracks(url);
      if (probed.length > 0) {
        soundcloudTracks = probed;
      } else if (radio.tracks.length === 0) {
        setError(
          "Could not read SoundCloud tracks — live sync will be unavailable until re-saved",
        );
      } else {
        setError(
          "Could not re-read SoundCloud tracks — saved with the previous playlist data",
        );
      }
    }
    setStatus(null);

    const response = await fetch("/api/radio", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled,
        source,
        soundcloudUrl: url || undefined,
        localTrackIds: trackIds,
        showOnHome,
        showOnVenue,
        label,
        ...(soundcloudTracks ? { soundcloudTracks } : {}),
      }),
    });

    setSaving(false);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "Save failed");
      return;
    }
    onSaved(data as RadioPayload);
    if (soundcloudTracks) setScTracks(soundcloudTracks);
    setScDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Включение фичи */}
      <div className="rounded-xl border border-white/10 bg-white/3 p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-stone-300/50">
              Radio player
            </p>
            <p className="mt-1 text-sm text-stone-200/70">
              {enabled
                ? "Radio is on: the card is shown in the RSB hero and on the home #live section."
                : "Radio is off: the third hero column shows the video, no radio card on the site."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEnabled((value) => !value)}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors duration-300 ${
              enabled ? "bg-green-500/30" : "bg-red-500/30"
            }`}
            aria-label={enabled ? "Disable radio" : "Enable radio"}
            aria-pressed={enabled}
          >
            <span
              className={`absolute top-1 left-1 h-6 w-6 rounded-full transition-transform duration-300 ${
                enabled ? "translate-x-6 bg-green-400" : "translate-x-0 bg-red-400"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Источник */}
      <div className="rounded-xl border border-white/10 bg-white/3 p-5">
        <p className="text-xs uppercase tracking-[0.28em] text-stone-300/50">
          Source
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          {(
            [
              { value: "local", title: "Uploaded sets", hint: "mp3 from Media archive" },
              { value: "soundcloud", title: "SoundCloud", hint: "set / playlist / profile" },
            ] as const
          ).map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition ${
                source === option.value
                  ? "border-white/25 bg-white/8 text-stone-100"
                  : "border-white/10 bg-transparent text-stone-400 hover:text-stone-200"
              }`}
            >
              <input
                type="radio"
                name="radio-source"
                value={option.value}
                checked={source === option.value}
                onChange={() => setSource(option.value)}
                className="sr-only"
              />
              <span>
                {option.title}
                <span className="block text-[0.65rem] uppercase tracking-[0.16em] text-stone-500">
                  {option.hint}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* SoundCloud URL */}
      {source === "soundcloud" ? (
        <div className="space-y-3">
          <div>
            <label className={labelClass}>SoundCloud URL</label>
            <div className="flex gap-2">
              <input
                className={inputClass}
                value={soundcloudUrl}
                onChange={(event) => {
                  setSoundcloudUrl(event.target.value);
                  setScTracks(null);
                }}
                placeholder="https://soundcloud.com/raamlabel/sets/raam-radio"
              />
              <button
                type="button"
                onClick={rereadSoundcloud}
                disabled={saving || !soundcloudUrl.trim()}
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-4 text-sm text-stone-100 transition hover:bg-white/6 disabled:opacity-50"
              >
                <RefreshCw size={14} />
                Re-read
              </button>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              Paste a link to a set, playlist, profile or single track. Track
              durations and artists are read from SoundCloud — they define the
              shared live schedule (same track for every listener). Press
              Re-read if the playlist changed on SoundCloud.
            </p>
          </div>

          {scDirty ? (
            <p className="text-xs uppercase tracking-[0.2em] text-amber-400/90">
              Unsaved — press Save to apply
            </p>
          ) : radio.soundcloudFetchedAt ? (
            <p className="text-xs uppercase tracking-[0.2em] text-stone-500">
              Playlist read: {" "}
              {new Date(radio.soundcloudFetchedAt).toLocaleString()}
            </p>
          ) : null}

          {visibleScTracks.length > 0 ? (
            <div>
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-stone-400">
                {visibleScTracks.length} tracks · loop {formatDuration(scTotalSec)}
              </p>
              <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {visibleScTracks.map((track, index) => (
                  <div
                    key={`${track.title}-${index}`}
                    className="flex items-center gap-3 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm"
                  >
                    <span className="w-6 shrink-0 text-right text-xs tabular-nums text-stone-500">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-stone-100">
                      {track.artist ? (
                        <span className="text-stone-300">{track.artist} — </span>
                      ) : null}
                      {track.title}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-stone-400">
                      {formatDuration(track.durationSec)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Локальные сеты */}
      {source === "local" ? (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <p className={labelClass}>Local rotation (play order)</p>
            {trackIds.length > 1 ? (
              <button
                type="button"
                onClick={shuffleOrder}
                className="rounded-full border border-white/10 px-4 py-2 text-[0.6rem] uppercase tracking-[0.2em] text-stone-300 transition hover:border-white/25 hover:text-white"
              >
                Shuffle order
              </button>
            ) : null}
          </div>
          {ordered.length === 0 ? (
            <p className="text-sm text-stone-400">
              No audio files yet. Upload mp3 sets in Media → Add Media first.
            </p>
          ) : (
            <div className="space-y-2">
              {ordered.map((item) => {
                const position = trackIds.indexOf(item.id);
                const included = position !== -1;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${
                      included
                        ? "border-white/20 bg-white/6"
                        : "border-white/10 bg-black/20"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={() => toggleTrack(item.id)}
                      aria-label={`Include ${item.title}`}
                      className="h-4 w-4 shrink-0 accent-[#E82919]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-stone-100">
                        {included ? `${position + 1}. ` : ""}
                        {item.artist ? (
                          <span className="text-stone-300">{item.artist} — </span>
                        ) : null}
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-stone-500">{item.url}</p>
                    </div>
                    {durationById.get(item.id) ? (
                      <span className="shrink-0 text-xs tabular-nums text-stone-400">
                        {formatDuration(durationById.get(item.id)!)}
                      </span>
                    ) : null}
                    {included ? (
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => moveTrack(item.id, -1)}
                          disabled={position === 0}
                          aria-label="Move up"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-400 transition hover:text-white disabled:opacity-30"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTrack(item.id, 1)}
                          disabled={position === trackIds.length - 1}
                          aria-label="Move down"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-400 transition hover:text-white disabled:opacity-30"
                        >
                          <ArrowDown size={14} />
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
          {trackIds.length > 0 ? (
            <p className="mt-3 text-xs uppercase tracking-[0.2em] text-stone-400">
              {trackIds.length} sets · loop{" "}
              {selectedTotalSec > 0
                ? formatDuration(selectedTotalSec)
                : "—"}{" "}
              {selectedTotalSec === 0
                ? "(durations are measured on save)"
                : ""}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Caption + видимость */}
      <div>
        <label className={labelClass}>Caption</label>
        <input
          className={inputClass}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Live radio stream"
        />
      </div>

      <div className="flex flex-wrap gap-6">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-200/80">
          <input
            type="checkbox"
            checked={showOnHome}
            onChange={(event) => setShowOnHome(event.target.checked)}
            className="h-4 w-4 accent-[#E82919]"
          />
          Show on home (#live)
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-200/80">
          <input
            type="checkbox"
            checked={showOnVenue}
            onChange={(event) => setShowOnVenue(event.target.checked)}
            className="h-4 w-4 accent-[#E82919]"
          />
          Show in RSB hero (3rd column)
        </label>
      </div>

      {status ? <p className="text-sm text-stone-300">{status}</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}

      <div className="flex items-center gap-4 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full border border-white/15 bg-white/6 px-8 py-3 text-sm font-medium uppercase tracking-[0.2em] text-stone-100 transition hover:bg-white/10 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save"}
        </button>
        {saved ? <span className="text-sm text-green-400">Saved ✓</span> : null}
      </div>
    </form>
  );
}
