import { NextRequest, NextResponse } from "next/server";
import { join } from "path";
import { verifyToken } from "@/lib/auth";
import { probeDurationSec } from "@/lib/audio-duration";
import { getMedia, getRadio, updateMedia, updateRadio } from "@/lib/db";
import {
  buildRadioPayload,
  isSoundcloudUrl,
  normalizeRadioConfig,
  resolveLocalEntries,
} from "@/lib/radio";
import { cleanUploadUrl } from "@/lib/uploads";
import type { MediaItem } from "@/types/content";

/** URL загрузки (/uploads/...) → абсолютный путь на диске. */
function uploadFilePath(url: string): string {
  const rel = cleanUploadUrl(url).replace(/^\/+/, "");
  return join(process.cwd(), "public", rel);
}

/** Досчитывает длительности локальных сетов (в памяти, без записи в БД). */
async function withLocalDurations(
  config: Awaited<ReturnType<typeof getRadio>>,
  media: MediaItem[],
): Promise<MediaItem[]> {
  if (config.source !== "local") return media;

  const missing = resolveLocalEntries(config, media).filter(
    ({ item }) => !(item.durationSec && item.durationSec > 0),
  );
  if (missing.length === 0) return media;

  const durations = await Promise.all(
    missing.map(({ url }) => probeDurationSec(uploadFilePath(url))),
  );
  const byId = new Map<string, number>();
  missing.forEach(({ item }, index) => {
    if (durations[index] > 0) byId.set(item.id, durations[index]);
  });

  return media.map((item) => {
    const durationSec = byId.get(item.id);
    return durationSec ? { ...item, durationSec } : item;
  });
}

export async function GET() {
  const [config, media] = await Promise.all([getRadio(), getMedia()]);
  const withDurations = await withLocalDurations(config, media);
  return NextResponse.json(
    buildRadioPayload(config, withDurations, Date.now()),
  );
}

export async function PUT(request: NextRequest) {
  const token = request.cookies.get("admin_token")?.value;
  if (!token || !(await verifyToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const rawUrl =
    typeof body.soundcloudUrl === "string" ? body.soundcloudUrl.trim() : "";
  if (rawUrl && !isSoundcloudUrl(rawUrl)) {
    return NextResponse.json(
      { error: "Enter a valid SoundCloud URL (soundcloud.com/...)" },
      { status: 400 },
    );
  }

  const current = await getRadio();
  const partial = normalizeRadioConfig(body);

  // Ссылка на SoundCloud сменилась, а длительности не прислали — старые невалидны
  if (
    partial.soundcloudUrl !== undefined &&
    partial.soundcloudUrl !== current.soundcloudUrl &&
    !("soundcloudTracks" in body)
  ) {
    partial.soundcloudTracks = [];
  }

  // Отметка свежести метаданных SoundCloud: ставим при перечитывании треков
  // и сбрасываем, если ссылка сменилась без новых данных
  if (partial.soundcloudTracks !== undefined) {
    partial.soundcloudFetchedAt =
      partial.soundcloudTracks.length > 0
        ? new Date().toISOString()
        : undefined;
  }

  const config = await updateRadio(partial);

  // Локальные сеты: досчитать и зафиксировать длительности в записях медиа
  if (config.source === "local") {
    const media = await getMedia();
    for (const { item, url } of resolveLocalEntries(config, media)) {
      if (item.durationSec && item.durationSec > 0) continue;
      const durationSec = await probeDurationSec(uploadFilePath(url));
      if (durationSec > 0) {
        await updateMedia(item.id, { durationSec });
      }
    }
  }

  const media = await getMedia();
  const withDurations = await withLocalDurations(config, media);
  return NextResponse.json(
    buildRadioPayload(config, withDurations, Date.now()),
  );
}
