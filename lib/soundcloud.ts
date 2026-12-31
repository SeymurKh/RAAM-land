"use client";

import type { SoundcloudTrack } from "@/types/content";

/*
 * SoundCloud Widget API: загрузка SDK, скрытый iframe-виджет вне вьюпорта,
 * снятие списка звуков (для расписания эфира) и утилиты ожидания.
 * Официальный SDK: https://developers.soundcloud.com/docs/api/html5-widget
 */

const SC_API_SRC = "https://w.soundcloud.com/player/api.js";
const SC_EMBED_BASE = "https://w.soundcloud.com/player/";

export interface SoundcloudSound {
  title?: string;
  /** Владелец (uploader) трека. */
  user?: { username?: string };
  /** Метаданные публикации: artist — имя артиста, отображаемое SoundCloud. */
  publisher_metadata?: { artist?: string };
  /** Длительность, мс. */
  duration?: number;
}

/**
 * Имя артиста трека SoundCloud: приоритет у publisher_metadata.artist
 * (его SoundCloud показывает над названием), фолбэк — uploader (user.username).
 */
export function soundArtist(sound?: SoundcloudSound | null): string | undefined {
  const fromMeta = sound?.publisher_metadata?.artist?.trim();
  if (fromMeta) return fromMeta;
  const fromUser = sound?.user?.username?.trim();
  return fromUser || undefined;
}

export interface SoundcloudWidget {
  bind(event: string, handler: (...args: unknown[]) => void): void;
  unbind?(event: string): void;
  play(): void;
  pause(): void;
  next(): void;
  prev(): void;
  skip(index: number): void;
  seekTo(milliseconds: number): void;
  setVolume(volume: number): void;
  getVolume(callback: (volume: number) => void): void;
  getPosition(callback: (positionMs: number) => void): void;
  getDuration(callback: (durationMs: number) => void): void;
  getCurrentSound(callback: (sound?: SoundcloudSound | null) => void): void;
  getCurrentSoundIndex(callback: (index: number) => void): void;
  getSounds(callback: (sounds: SoundcloudSound[]) => void): void;
}

export interface SoundcloudGlobal {
  Widget: ((iframe: HTMLIFrameElement) => SoundcloudWidget) & {
    Events: Record<string, string>;
  };
}

declare global {
  interface Window {
    SC?: SoundcloudGlobal;
  }
}

export interface HiddenWidget {
  iframe: HTMLIFrameElement;
  widget: SoundcloudWidget;
  destroy(): void;
}

/** URL embed-виджета с нашими параметрами. */
export function soundcloudEmbedSrc(url: string, cacheBust = false): string {
  const params = new URLSearchParams({
    url,
    color: "#E82919",
    auto_play: "false",
    hide_related: "true",
    show_comments: "false",
    show_user: "true",
    show_reposts: "false",
    show_teaser: "false",
    visual: "false",
    // несколько виджетов на странице не должны глушить друг друга
    single_active: "false",
  });
  // Обход CDN-кэша w.soundcloud.com при перечитывании метаданных
  if (cacheBust) params.set("_", String(Date.now()));
  return `${SC_EMBED_BASE}?${params.toString()}`;
}

/** Подключает player/api.js один раз. */
export function loadSoundcloudApi(): Promise<SoundcloudGlobal | null> {
  if (window.SC?.Widget) return Promise.resolve(window.SC);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      "script[data-radio-sc]",
    );
    const finish = () => resolve(window.SC ?? null);
    if (existing) {
      existing.addEventListener("load", finish);
      existing.addEventListener("error", () => resolve(null));
      return;
    }
    const script = document.createElement("script");
    script.src = SC_API_SRC;
    script.async = true;
    script.dataset.radioSc = "1";
    script.addEventListener("load", finish);
    script.addEventListener("error", () => resolve(null));
    document.head.appendChild(script);
  });
}

/** Скрытый виджет 1×1 вне вьюпорта (обязан быть в DOM, иначе не играет). */
export async function createHiddenSoundcloudWidget(
  url: string,
  cacheBust = false,
): Promise<HiddenWidget | null> {
  if (typeof window === "undefined") return null;
  const sc = await loadSoundcloudApi();
  if (!sc) return null;

  const iframe = document.createElement("iframe");
  iframe.src = soundcloudEmbedSrc(url, cacheBust);
  iframe.allow = "autoplay";
  iframe.title = "RAAM Radio";
  iframe.tabIndex = -1;
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;left:-9999px;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;";
  document.body.appendChild(iframe);

  return {
    iframe,
    widget: sc.Widget(iframe),
    destroy: () => iframe.remove(),
  };
}

/** Ждём событие READY виджета (или таймаут). */
export function waitWidgetReady(
  widget: SoundcloudWidget,
  timeoutMs = 5000,
): Promise<boolean> {
  return new Promise((resolve) => {
    const events = window.SC?.Widget.Events;
    if (!events) {
      resolve(false);
      return;
    }
    let settled = false;
    const settle = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    widget.bind(events.READY, () => settle(true));
    window.setTimeout(() => settle(false), timeoutMs);
  });
}

/** Асинхронный getter виджета (postMessage) с таймаутом. */
export function widgetGetter<T>(
  register: (callback: (value: T) => void) => void,
  timeoutMs = 3000,
): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value: T | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    try {
      register((value) => settle(value ?? null));
    } catch {
      settle(null);
    }
    window.setTimeout(() => settle(null), timeoutMs);
  });
}

/**
 * Снимает список треков SoundCloud-плейлиста с длительностями.
 * Вызывается из админки при сохранении ссылки — длительности попадают
 * в конфиг радио и оттуда в общее расписание эфира.
 */
export async function probeSoundcloudTracks(
  url: string,
): Promise<SoundcloudTrack[]> {
  const hidden = await createHiddenSoundcloudWidget(url, true);
  if (!hidden) return [];
  try {
    const ready = await waitWidgetReady(hidden.widget, 6000);
    if (!ready) return [];
    const sounds = await widgetGetter<SoundcloudSound[]>(
      (callback) => hidden.widget.getSounds(callback),
      6000,
    );
    if (!sounds || !Array.isArray(sounds)) return [];
    return sounds
      .map((sound, index) => ({
        title: (sound?.title ?? `SoundCloud track ${index + 1}`).trim(),
        artist: soundArtist(sound),
        durationSec: Math.round(Number(sound?.duration ?? 0) / 10) / 100,
      }))
      .filter((track) => track.durationSec > 0);
  } finally {
    hidden.destroy();
  }
}
