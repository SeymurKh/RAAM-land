import type { RadioConfig } from "@/types/content";

/**
 * Настройки Live Radio (синхронная ротация сетов).
 * По умолчанию выключено: пока в админке не добавлены сеты / ссылка SoundCloud,
 * плеер не показывается, а третья колонка hero RSB остаётся видео.
 */
export const radioConfig: RadioConfig = {
  enabled: false,
  source: "local",
  soundcloudUrl: undefined,
  localTrackIds: [],
  soundcloudTracks: undefined,
  showOnHome: true,
  showOnVenue: true,
  label: "Live radio stream",
};
