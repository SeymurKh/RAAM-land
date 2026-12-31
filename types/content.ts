import type { LucideIcon } from "lucide-react";

export type MediaKind = "image" | "video" | "audio";

export type SocialKind =
  | "instagram"
  | "soundcloud"
  | "spotify"
  | "youtube"
  | "twitch"
  | "mixcloud"
  | "linktree"
  | "apple-music"
  | "telegram"
  | "email"
  | "phone";

export interface ArtistMedia {
  id: string;
  title: string;
  kind: MediaKind;
  provider?: "youtube" | "soundcloud" | "spotify";
  url?: string;
  embedUrl?: string;
  thumbnail?: string;
}

export interface ArtistSocial {
  kind: SocialKind;
  label: string;
  url: string;
}

export interface Artist {
  id: string;
  name: string;
  origin: string;
  role: string;
  genres: string[];
  bio: string[];
  highlights: string[];
  portfolio: ArtistMedia[];
  socials: ArtistSocial[];
  photo?: string;
  imagePosition?: string;
  avatar?: string;
  avatarPosition?: string;
  visual: {
    initials: string;
    position: "high" | "middle" | "low";
    tone: string;
  };
}

export interface ProjectVideo {
  id: string;
  title: string;
  url: string;
}

export interface Project {
  id: string;
  title: string;
  category: string;
  status: "Active" | "Developing" | "Archive" | "Seasonal";
  description: string[];
  accent: string;
  order: number;
  youtubeUrl?: string;
  videos?: ProjectVideo[];
  image?: string;
  imagePosition?: string;
  brightness?: number; // 0-100, default 25
}

export interface Capability {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export interface ContactLink {
  id: string;
  label: string;
  value: string;
  href: string;
  kind: SocialKind;
}

/* ─── Radio Stream Bar (venue page) ─── */

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: string;
  order: number;
}

export interface MenuCategory {
  id: string;
  title: string;
  order: number;
  items: MenuItem[];
  /** Красная плашка-заголовок и правая колонка меню, как в макете. */
  banner?: boolean;
}

export interface ProductionPackage {
  id: string;
  title: string;
  label?: string;
  tagline?: string;
  description?: string;
  bullets: string[];
  result?: string;
  price?: string;
  order: number;
}

export interface ServiceItem {
  id: string;
  name: string;
  price: string;
  order: number;
}

export interface ServiceGroup {
  id: string;
  title: string;
  order: number;
  items: ServiceItem[];
}

export interface CoursePrice {
  id: string;
  label: string;
  price: string;
  order: number;
}

export interface Course {
  id: string;
  title: string;
  note?: string;
  order: number;
  prices: CoursePrice[];
}

export interface ProductionSection {
  eyebrow: string;
  title: string;
  description: string[];
  packages: ProductionPackage[];
  servicesTitle: string;
  services: ServiceGroup[];
}

export interface CoachingSection {
  eyebrow: string;
  title: string;
  description: string[];
  courses: Course[];
}
export interface VenueImage {
  id: string;
  src: string;
  alt?: string;
}

/** Медиа слота фона hero: фото или видео (колонки 9:16). */
export interface HeroMedia {
  id: string;
  kind: "image" | "video";
  src: string;
  /** Постер для видео (первый кадр, генерируется при загрузке). */
  poster?: string;
  alt?: string;
}

export interface VenuePlatform {
  kind: SocialKind;
  label: string;
  url: string;
}

export interface VenueCTA {
  label: string;
  href: string;
}

export interface VenuePageContent {
  name: string;
  headline: string;
  tags: string[];
  heroImage?: string;
  /** Фон hero: 3 колонки 9:16 (фото/видео). Если пусто — heroImage или градиент. */
  heroColumns: HeroMedia[];
  live: {
    eyebrow: string;
    title: string;
    description: string[];
    platforms: VenuePlatform[];
  };
  events: {
    eyebrow: string;
    title: string;
    description: string[];
    manifesto: string[];
    cta: VenueCTA;
    gallery: VenueImage[];
    /** Показывать медиа-архив под коллажем (по умолчанию скрыт). */
    showArchive?: boolean;
  };
  bar: {
    eyebrow: string;
    title: string;
    description: string[];
    images: VenueImage[];
    menu: MenuCategory[];
  };
  production: ProductionSection;
  coaching: CoachingSection;
  contacts: {
    address: string;
    hours: string;
  };
}

/* ─── Live Radio (синхронная ротация сетов) ─── */

export type RadioSource = "local" | "soundcloud";

export interface SoundcloudTrack {
  title: string;
  /** Исполнитель (user.username из SoundCloud-виджета). */
  artist?: string;
  durationSec: number;
}

export interface RadioConfig {
  enabled: boolean;
  source: RadioSource;
  /** Сет/плейлист/профиль SoundCloud (для source = "soundcloud"). */
  soundcloudUrl?: string;
  /** Порядок локальной ротации: id записей media с аудиофайлом в /uploads. */
  localTrackIds: string[];
  /** Длительности звуков SoundCloud-плейлиста (снимаются виджетом в админке). */
  soundcloudTracks?: SoundcloudTrack[];
  /** Когда последний раз перечитывались метаданные SoundCloud (ISO). */
  soundcloudFetchedAt?: string;
  showOnHome: boolean;
  showOnVenue: boolean;
  label: string;
}

/** Трек ротации, разрешённый для клиента (расписание «эфира»). */
export interface RadioTrack {
  id: string;
  title: string;
  /** Исполнитель (для локальных сетов — поле MediaItem.artist). */
  artist?: string;
  /** URL локального файла; для SoundCloud — пустая строка (играет виджет). */
  url: string;
  durationSec: number;
}

/** Ответ GET /api/radio: расписание «эфира» + метка времени сервера. */
export interface RadioPayload {
  enabled: boolean;
  source: RadioSource;
  soundcloudUrl?: string;
  /** Когда последний раз перечитывались метаданные SoundCloud (ISO). */
  soundcloudFetchedAt?: string;
  localTrackIds: string[];
  showOnHome: boolean;
  showOnVenue: boolean;
  label: string;
  tracks: RadioTrack[];
  /** Суммарная длительность цикла, сек. */
  totalSec: number;
  /** Время сервера в момент ответа — для коррекции расхождения часов. */
  serverTimeMs: number;
  /** true — длительности всех треков известны, синхрон по расписанию возможен. */
  synced: boolean;
}

/* ─── Media archive (grows over time) ─── */

export type ArchiveMediaKind = "photo" | "video" | "audio";
export type ArchiveMediaProvider = "youtube" | "soundcloud" | "spotify";

export interface MediaItem {
  id: string;
  title: string;
  /** Исполнитель (для аудио-сетов — показывается в радио-плеере). */
  artist?: string;
  date: string; // ISO date "YYYY-MM-DD"
  kind: ArchiveMediaKind;
  provider?: ArchiveMediaProvider;
  url?: string;
  image?: string;
  /** Длительность аудио/видео файла, сек (нужна радио-расписанию). */
  durationSec?: number;
}