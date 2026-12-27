import type { RadioTrack } from "@/types/content";

/*
 * Расписание «эфира»: чистая математика без серверных зависимостей,
 * поэтому модуль можно импортировать и в серверных роутах, и в клиентском сторе.
 *
 * Эфир синхронный: в момент nowMs играет трек, на который попадает
 * (nowMs / 1000) mod totalSec. Точка отсчёта — эпоха UTC (0), поэтому
 * расписание детерминировано и не зависит от рестартов/деплоев.
 * Одинаковые часы + одинаковый плейлист = одинаковый трек и позиция у всех.
 */

export interface RadioPosition {
  index: number;
  offsetSec: number;
}

/** Что должно играть в момент nowMs (UTC, мс). null — расписание не посчитать. */
export function radioPositionAt(
  tracks: RadioTrack[],
  totalSec: number,
  nowMs: number,
): RadioPosition | null {
  if (tracks.length === 0 || totalSec <= 0) return null;
  if (tracks.some((track) => !(track.durationSec > 0))) return null;

  const positionSec = (((nowMs / 1000) % totalSec) + totalSec) % totalSec;
  let acc = 0;

  for (let index = 0; index < tracks.length; index += 1) {
    const duration = tracks[index].durationSec;
    if (positionSec < acc + duration) {
      return { index, offsetSec: positionSec - acc };
    }
    acc += duration;
  }

  // Погрешность округления на стыке цикла
  return { index: 0, offsetSec: 0 };
}

/** Формат длительности "m:ss" / "h:mm:ss" для админки. */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
}
