"use client";

import { useSyncExternalStore } from "react";
import { radioPositionAt } from "@/lib/radio-schedule";
import {
  createHiddenSoundcloudWidget,
  soundArtist,
  waitWidgetReady,
  widgetGetter,
  type HiddenWidget,
  type SoundcloudSound,
  type SoundcloudWidget,
} from "@/lib/soundcloud";
import type { RadioPayload, RadioTrack } from "@/types/content";

/*
 * Live Radio — «настоящий эфир»: у всех слушателей в один и тот же момент
 * играет один и тот же трек в одной и той же позиции.
 *
 * Сервер отдаёт расписание (порядок, длительности, serverTimeMs), клиент
 * вычисляет позицию: (nowUtc / 1000) mod totalSec (см. lib/radio-schedule).
 * Переключать вперёд/назад нельзя — только play/pause для себя; после паузы
 * воспроизведение возвращается в живую позицию эфира.
 *
 * Один экземпляр <audio> / SoundCloud-виджета живёт вне React-дерева, поэтому
 * все UI-точки (hero RSB, карточка в #live, док) управляют одним потоком,
 * а звук не обрывается при переходах главная ↔ Radio Stream Bar.
 */

const VOLUME_KEY = "raam.radio.volume";
const SYNC_INTERVAL_MS = 10_000;
const DRIFT_LIMIT_SEC = 3;
const MIN_SEEK_SEC = 1;

export interface RadioState {
  /** Конфиг с сервера загружен (успешно или нет). */
  loaded: boolean;
  payload: RadioPayload | null;
  playing: boolean;
  /** Пользователь хоть раз запускал радио (условие показа дока). */
  activated: boolean;
  title: string;
  /** Исполнитель текущего сета (пусто — не показываем строку). */
  artist: string;
  /** 0..1 */
  volume: number;
  error: string | null;
}

const INITIAL_STATE: RadioState = {
  loaded: false,
  payload: null,
  playing: false,
  activated: false,
  title: "",
  artist: "",
  volume: 0.8,
  error: null,
};

let state: RadioState = INITIAL_STATE;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function patch(next: Partial<RadioState>) {
  state = { ...state, ...next };
  emit();
}

/** Обновляет пару «исполнитель + трек» из расписания (только при изменении). */
function patchTrack(track: RadioTrack) {
  const artist = track.artist ?? "";
  if (state.title !== track.title || state.artist !== artist) {
    patch({ title: track.title, artist });
  }
}

/**
 * Применяет метаданные звука SoundCloud (приоритет — живой ответ виджета).
 * Артист берётся из publisher_metadata.artist (кредит артиста), фолбэк —
 * uploader и затем кэш расписания.
 */
function applyScSound(
  sound: SoundcloudSound | null | undefined,
  fallback?: RadioTrack,
) {
  const title =
    (sound?.title ? String(sound.title) : "").trim() || fallback?.title || "";
  const artist = soundArtist(sound ?? undefined) || fallback?.artist || "";
  const next: Partial<RadioState> = {};
  if (title && title !== state.title) next.title = title;
  if (artist && artist !== state.artist) next.artist = artist;
  if (Object.keys(next).length > 0) patch(next);
}

/** Есть ли что играть (фича включена и источник настроен). */
export function radioHasSource(payload: RadioPayload | null): boolean {
  if (!payload || !payload.enabled) return false;
  if (payload.source === "soundcloud") return Boolean(payload.soundcloudUrl);
  return payload.tracks.length > 0;
}

/* ─── Громкость (localStorage) ─── */

function readStoredVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_KEY);
    const parsed = raw === null ? Number.NaN : Number(raw);
    if (Number.isFinite(parsed)) return Math.min(1, Math.max(0, parsed));
  } catch {
    /* приватный режим / заблокированное хранилище */
  }
  return INITIAL_STATE.volume;
}

function storeVolume(value: number) {
  try {
    window.localStorage.setItem(VOLUME_KEY, String(value));
  } catch {
    /* ignore */
  }
}

/* ─── Часы эфира ─── */

/** Поправка на расхождение часов клиента и сервера. */
let clockSkewMs = 0;

function liveNowMs(): number {
  return Date.now() + clockSkewMs;
}

interface LiveTarget {
  index: number;
  offsetSec: number;
  track: RadioTrack;
}

/** Что играет в эфире прямо сейчас (по расписанию). */
function livePosition(): LiveTarget | null {
  const payload = state.payload;
  if (!payload || !payload.synced) return null;
  const position = radioPositionAt(
    payload.tracks,
    payload.totalSec,
    liveNowMs(),
  );
  if (!position) return null;
  const track = payload.tracks[position.index];
  if (!track) return null;
  return { index: position.index, offsetSec: position.offsetSec, track };
}

/** Пользователь хочет слушать эфир (для авто-подхвата и ресинка). */
let desiredPlaying = false;

/* ─── Загрузка расписания ─── */

let loadPromise: Promise<void> | null = null;

function loadRadio(): Promise<void> {
  if (loadPromise) return loadPromise;
  loadPromise = fetch("/api/radio", { cache: "no-store" })
    .then((response) => response.json() as Promise<RadioPayload>)
    .then((payload) => {
      clockSkewMs = Number.isFinite(payload.serverTimeMs)
        ? payload.serverTimeMs - Date.now()
        : 0;
      const live = radioPositionAt(
        payload.tracks,
        payload.totalSec,
        liveNowMs(),
      );
      const initialTrack = live
        ? payload.tracks[live.index]
        : payload.tracks[0];
      patch({
        loaded: true,
        payload,
        volume: readStoredVolume(),
        title: initialTrack?.title ?? "",
        artist: initialTrack?.artist ?? "",
      });
      startTicker();
    })
    .catch(() => {
      patch({ loaded: true, payload: null });
    });
  return loadPromise;
}

/* ─── Общий тикер: заголовок + подтягивание к эфиру ─── */

let tickTimer: number | null = null;

function startTicker() {
  if (tickTimer !== null || typeof window === "undefined") return;
  tickTimer = window.setInterval(tick, SYNC_INTERVAL_MS);
}

function tick() {
  const payload = state.payload;
  if (!payload) return;

  const live = livePosition();
  if (!desiredPlaying) {
    // даже на паузе показываем актуальный сет эфира
    if (live) patchTrack(live.track);
    return;
  }

  if (payload.source === "soundcloud") void resyncSoundcloud();
  else void resyncLocal();
}

/* ─── Локальный эфир: <audio> по расписанию ─── */

let audioEl: HTMLAudioElement | null = null;
let fallbackIndex = 0; // последовательный проигрыш, если длительностей нет
const brokenIds = new Set<string>();

function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (audioEl) return audioEl;

  const audio = new Audio();
  audio.preload = "none";
  audio.volume = state.volume;

  audio.addEventListener("playing", () => patch({ playing: true, error: null }));
  audio.addEventListener("pause", () => patch({ playing: false }));
  audio.addEventListener("ended", () => {
    if (!desiredPlaying) return;
    if (!state.payload?.synced) fallbackIndex += 1;
    void startLocal();
  });
  audio.addEventListener("error", () => {
    const payload = state.payload;
    if (!payload) return;
    const src = audio.getAttribute("src") ?? "";
    const broken = payload.tracks.find((track) => track.url === src);
    if (broken) brokenIds.add(broken.id);
    if (brokenIds.size >= payload.tracks.length) {
      desiredPlaying = false;
      patch({ playing: false, error: "Radio stream unavailable" });
      return;
    }
    void startLocal();
  });

  audioEl = audio;
  return audio;
}

/** Цель воспроизведения: живая позиция эфира (или последовательный фолбэк). */
function localTarget(): { index: number; offsetSec: number } | null {
  const payload = state.payload;
  if (!payload || payload.tracks.length === 0) return null;

  if (!payload.synced) {
    return { index: fallbackIndex % payload.tracks.length, offsetSec: 0 };
  }

  const live = livePosition();
  if (!live) return null;

  // битые файлы пропускаем (эфир при этом «идёт» по расписанию)
  let index = live.index;
  let offsetSec = live.offsetSec;
  for (let step = 0; step < payload.tracks.length; step += 1) {
    if (!brokenIds.has(payload.tracks[index].id)) break;
    index = (index + 1) % payload.tracks.length;
    offsetSec = 0;
  }
  return { index, offsetSec };
}

function loadAudioSource(audio: HTMLAudioElement, url: string): Promise<void> {
  if (audio.getAttribute("src") === url) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      audio.removeEventListener("loadedmetadata", done);
      audio.removeEventListener("error", done);
      resolve();
    };
    audio.addEventListener("loadedmetadata", done);
    audio.addEventListener("error", done);
    audio.src = url;
    audio.load();
  });
}

async function startLocal(depth = 0): Promise<void> {
  const payload = state.payload;
  const audio = ensureAudio();
  if (!payload || !audio) return;

  const target = localTarget();
  if (!target) return;
  const track = payload.tracks[target.index];

  await loadAudioSource(audio, track.url);

  // Позиция пересчитывается после загрузки метаданных — компенсируем задержку
  const actual = localTarget();
  if (actual && actual.index !== target.index && depth < 2) {
    await startLocal(depth + 1);
    return;
  }

  const finalTarget = actual ?? target;
  const finalTrack = payload.tracks[finalTarget.index];
  patchTrack(finalTrack);
  patch({ error: null });

  if (
    finalTarget.offsetSec > MIN_SEEK_SEC &&
    Number.isFinite(audio.duration) &&
    audio.duration > 0
  ) {
    const targetTime = Math.min(
      finalTarget.offsetSec,
      Math.max(0, audio.duration - 0.5),
    );
    if (Math.abs(audio.currentTime - targetTime) > MIN_SEEK_SEC) {
      try {
        audio.currentTime = targetTime;
      } catch {
        /* метаданные ещё не готовы — догоним на ресинке */
      }
    }
  }

  try {
    await audio.play();
  } catch {
    // Автоплей заблокирован браузером — остаёмся на паузе
    desiredPlaying = false;
    patch({ playing: false });
  }
}

async function resyncLocal(): Promise<void> {
  const payload = state.payload;
  const audio = audioEl;
  if (!payload || !audio || !payload.synced || !desiredPlaying) return;

  const live = livePosition();
  if (!live) return;

  if (audio.getAttribute("src") !== live.track.url) {
    // Эфир уже перешёл на другой сет — переключаемся
    await startLocal();
    return;
  }

  patchTrack(live.track);

  if (Math.abs(audio.currentTime - live.offsetSec) > DRIFT_LIMIT_SEC) {
    try {
      audio.currentTime = live.offsetSec;
    } catch {
      /* ignore */
    }
  }
}

/* ─── SoundCloud: скрытый виджет по расписанию ─── */

let scHandle: HiddenWidget | null = null;
let scWidget: SoundcloudWidget | null = null;
let scWidgetUrl: string | null = null;
let scPromise: Promise<SoundcloudWidget | null> | null = null;

function ensureSoundcloud(url: string): Promise<SoundcloudWidget | null> {
  if (scWidget && scWidgetUrl === url) return Promise.resolve(scWidget);
  if (scPromise && scWidgetUrl === url) return scPromise;

  scWidgetUrl = url;
  scPromise = (async () => {
    const hidden = await createHiddenSoundcloudWidget(url);
    if (!hidden) return null;

    // Виджет привязан к URL — при смене ссылки поднимаем новый iframe
    scHandle?.destroy();
    scHandle = hidden;
    scWidget = null;

    const widget = hidden.widget;
    await waitWidgetReady(widget);

    const events = window.SC?.Widget.Events;
    if (events) {
      widget.bind(events.PLAY, () => {
        patch({ playing: true, error: null });
        // «Исполнитель + трек» из самого виджета: publisher_metadata.artist
        // (кредит артиста), фолбэк — uploader
        widget.getCurrentSound((sound) => applyScSound(sound));
      });
      widget.bind(events.PAUSE, () => patch({ playing: false }));
      widget.bind(events.FINISH, () => {
        if (!desiredPlaying) return;
        if (state.payload?.synced) {
          void startSoundcloud();
        } else {
          widget.skip(0);
          widget.play();
        }
      });
      widget.bind(events.ERROR, () =>
        patch({ playing: false, error: "SoundCloud stream unavailable" }),
      );
    }

    widget.setVolume(Math.round(state.volume * 100));
    scWidget = widget;
    return widget;
  })();

  return scPromise;
}

async function startSoundcloud(): Promise<void> {
  const payload = state.payload;
  if (!payload?.soundcloudUrl) return;

  const widget = await ensureSoundcloud(payload.soundcloudUrl);
  if (!widget) {
    patch({ playing: false, error: "SoundCloud player unavailable" });
    return;
  }
  widget.setVolume(Math.round(state.volume * 100));

  if (payload.synced) {
    const live = livePosition();
    if (live) {
      patchTrack(live.track);
      patch({ error: null });
      widget.skip(live.index);
      widget.play();
      // после старта доводим позицию до эфирной
      window.setTimeout(() => {
        void resyncSoundcloud(true);
      }, 1200);
      return;
    }
  }

  // Без длительностей — просто играем плейлист с начала
  widget.play();
}

async function resyncSoundcloud(force = false): Promise<void> {
  const payload = state.payload;
  const widget = scWidget;
  if (!payload || !widget || !payload.synced) return;
  if (!desiredPlaying && !force) return;

  const live = livePosition();
  if (!live) return;

  const currentIndex = await widgetGetter<number>((callback) =>
    widget.getCurrentSoundIndex(callback),
  );
  if (currentIndex === null) {
    patchTrack(live.track);
    return;
  }

  if (currentIndex !== live.index) {
    // Broadcast moved to another track — switch and take live metadata
    patchTrack(live.track);
    widget.skip(live.index);
    widget.play();
    widget.seekTo(Math.round(live.offsetSec * 1000));
    widget.getCurrentSound((sound) => applyScSound(sound, live.track));
    return;
  }

  // Same track: live SoundCloud metadata wins (artist credits may change on
  // SoundCloud), the cached schedule is only a fallback.
  widget.getCurrentSound((sound) => applyScSound(sound, live.track));

  const positionMs = await widgetGetter<number>((callback) =>
    widget.getPosition(callback),
  );
  if (positionMs === null) return;

  if (Math.abs(positionMs / 1000 - live.offsetSec) > DRIFT_LIMIT_SEC) {
    widget.seekTo(Math.round(live.offsetSec * 1000));
  }
}

/* ─── Публичные действия: только play/pause и громкость ─── */

export async function radioPlay(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!state.payload) await loadRadio();

  const payload = state.payload;
  if (!radioHasSource(payload)) {
    patch({ error: "Radio is not configured yet" });
    return;
  }

  desiredPlaying = true;
  patch({ activated: true, error: null });

  if (payload!.source === "soundcloud") {
    await startSoundcloud();
    return;
  }

  await startLocal();
}

export function radioPause(): void {
  desiredPlaying = false;
  if (state.payload?.source === "soundcloud") {
    scWidget?.pause();
    return;
  }
  audioEl?.pause();
}

export function radioToggle(): void {
  if (state.playing) radioPause();
  else void radioPlay();
}

export function radioSetVolume(value: number): void {
  const volume = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  patch({ volume });
  if (audioEl) audioEl.volume = volume;
  if (scWidget) scWidget.setVolume(Math.round(volume * 100));
  storeVolume(volume);
}

/* ─── Подписка React ─── */

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void loadRadio();
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): RadioState {
  return state;
}

function getServerSnapshot(): RadioState {
  return INITIAL_STATE;
}

/** Состояние радио для компонентов (одна подписка на всё приложение). */
export function useRadio(): RadioState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/* Возврат на вкладку: фоновые табы тормозят таймеры — подтягиваемся к эфиру сразу */
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
}
