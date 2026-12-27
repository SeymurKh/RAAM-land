import { execFile } from "child_process";
import { existsSync } from "fs";
import { join } from "path";
import { promisify } from "util";
import ffmpegPath from "ffmpeg-static";

const execFileAsync = promisify(execFile);

/**
 * Путь к ffmpeg-бинарю (тот же резолвер, что в /api/upload:
 * ffmpeg-static в dev резолвит __dirname неверно, поэтому есть фолбэк).
 */
function resolveFfmpeg(): string | null {
  const binary = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
  const candidates = [
    ffmpegPath ?? "",
    join(process.cwd(), "node_modules", "ffmpeg-static", binary),
  ];
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  return null;
}

function parseDuration(stderr: string): number {
  const match = stderr.match(/Duration:\s*(\d+):(\d{2}):(\d{2})\.(\d{2,3})/);
  if (!match) return 0;
  const [, hours, minutes, seconds, fraction] = match;
  const frac = Number(fraction) / (fraction.length === 3 ? 1000 : 100);
  const total =
    Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + frac;
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.round(total * 100) / 100;
}

/**
 * Длительность медиафайла в секундах.
 * `ffmpeg -i <file>` без выходного файла завершается с кодом 1, но печатает
 * метаданные в stderr (`Duration: 00:32:10.45`) — оттуда и берём значение.
 * 0 — определить не удалось.
 */
export async function probeDurationSec(filePath: string): Promise<number> {
  const ffmpeg = resolveFfmpeg();
  if (!ffmpeg) {
    console.error("[audio-duration] ffmpeg binary not found");
    return 0;
  }
  try {
    const { stderr } = await execFileAsync(
      ffmpeg,
      ["-hide_banner", "-i", filePath],
      { maxBuffer: 8 * 1024 * 1024 },
    );
    return parseDuration(String(stderr));
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr ?? "";
    return parseDuration(String(stderr));
  }
}
