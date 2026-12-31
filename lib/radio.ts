import { cleanUploadUrl } from "@/lib/uploads";
import type {
  MediaItem,
  RadioConfig,
  RadioPayload,
  RadioTrack,
  SoundcloudTrack,
} from "@/types/content";

/** Аудиоформаты локальной ротации (результат конвертации в /api/upload). */
const LOCAL_AUDIO_RE = /\.(mp3|m4a|ogg|wav|aac|flac)$/i;
/** Максимум звуков SoundCloud, попадающих в расписание. */
const MAX_SOUNDCLOUD_TRACKS = 100;

/** Проверка ссылки SoundCloud (сет / плейлист / профиль / трек). */
export function isSoundcloudUrl(value: string): boolean {
  return /^https?:\/\/(www\.|m\.)?soundcloud\.com\/[A-Za-z0-9_\-/]+$/i.test(
    value.trim(),
  );
}

function normalizeSoundcloudTracks(
  value: unknown,
): SoundcloudTrack[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((entry) => {
      const item = (entry ?? {}) as Partial<SoundcloudTrack>;
      const title =
        typeof item.title === "string" ? item.title.trim().slice(0, 200) : "";
      const artist =
        typeof item.artist === "string"
          ? item.artist.trim().slice(0, 200) || undefined
          : undefined;
      const durationSec = Number(item.durationSec);
      if (!title || !Number.isFinite(durationSec) || durationSec <= 0) {
        return null;
      }
      return {
        title,
        ...(artist ? { artist } : {}),
        durationSec: Math.round(durationSec * 100) / 100,
      };
    })
    .filter((track): track is SoundcloudTrack => track !== null)
    .slice(0, MAX_SOUNDCLOUD_TRACKS);
}

/**
 * Нормализация тела PUT /api/radio.
 * Обновление пополевое: непереданные поля сохраняются из текущего конфига.
 */
export function normalizeRadioConfig(body: unknown): Partial<RadioConfig> {
  if (!body || typeof body !== "object") return {};
  const input = body as Record<string, unknown>;
  const result: Partial<RadioConfig> = {};

  if ("enabled" in input) result.enabled = Boolean(input.enabled);
  if ("source" in input) {
    result.source = input.source === "soundcloud" ? "soundcloud" : "local";
  }
  if ("soundcloudUrl" in input) {
    const url =
      typeof input.soundcloudUrl === "string" ? input.soundcloudUrl.trim() : "";
    result.soundcloudUrl = url || undefined;
  }
  if ("soundcloudTracks" in input) {
    result.soundcloudTracks = normalizeSoundcloudTracks(input.soundcloudTracks);
  }
  if ("localTrackIds" in input) {
    const ids = Array.isArray(input.localTrackIds) ? input.localTrackIds : [];
    const clean = ids
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter(Boolean);
    result.localTrackIds = Array.from(new Set(clean));
  }
  if ("showOnHome" in input) result.showOnHome = Boolean(input.showOnHome);
  if ("showOnVenue" in input) result.showOnVenue = Boolean(input.showOnVenue);
  if ("label" in input) {
    result.label =
      typeof input.label === "string" ? input.label.trim().slice(0, 80) : "";
  }

  return result;
}

export interface LocalRotationEntry {
  item: MediaItem;
  url: string;
}

/**
 * Локальные записи ротации в порядке конфига:
 * только существующие media с аудиофайлом в /uploads.
 */
export function resolveLocalEntries(
  config: RadioConfig,
  media: MediaItem[],
): LocalRotationEntry[] {
  const byId = new Map(media.map((item) => [item.id, item]));
  const entries: LocalRotationEntry[] = [];

  for (const id of config.localTrackIds) {
    const item = byId.get(id);
    if (!item) continue;
    const url = cleanUploadUrl(item.url);
    if (!url || !url.startsWith("/uploads/")) continue;
    if (!LOCAL_AUDIO_RE.test(url)) continue;
    entries.push({ item, url });
  }

  return entries;
}

/** Расписание «эфира» для клиента: треки + длительности + метка времени сервера. */
export function buildRadioPayload(
  config: RadioConfig,
  media: MediaItem[],
  serverTimeMs: number = Date.now(),
): RadioPayload {
  let tracks: RadioTrack[];

  if (config.source === "soundcloud") {
    tracks = (config.soundcloudTracks ?? []).map((track, index) => ({
      id: `sc-${index}`,
      title: track.title || `SoundCloud track ${index + 1}`,
      artist: track.artist,
      url: "",
      durationSec: track.durationSec,
    }));
  } else {
    tracks = resolveLocalEntries(config, media).map(({ item, url }) => ({
      id: item.id,
      title: item.title,
      artist: item.artist?.trim() || undefined,
      url,
      durationSec:
        typeof item.durationSec === "number" && item.durationSec > 0
          ? item.durationSec
          : 0,
    }));
  }

  const totalSec =
    Math.round(
      tracks.reduce((sum, track) => sum + (track.durationSec || 0), 0) * 100,
    ) / 100;
  const synced = tracks.length > 0 && tracks.every((track) => track.durationSec > 0);

  return {
    enabled: config.enabled,
    source: config.source,
    soundcloudUrl: config.soundcloudUrl,
    soundcloudFetchedAt: config.soundcloudFetchedAt,
    localTrackIds: config.localTrackIds,
    showOnHome: config.showOnHome,
    showOnVenue: config.showOnVenue,
    label: config.label,
    tracks,
    totalSec,
    serverTimeMs,
    synced,
  };
}
