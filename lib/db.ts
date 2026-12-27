import { readFile, writeFile } from "fs/promises";
import { join } from "path";
import type { Artist, MediaItem, Project, RadioConfig, VenuePageContent } from "@/types/content";
import type { StreamConfig } from "@/data/stream";

const DB_PATH = join(process.cwd(), "data", "db.json");

/* ─── Simple mutex for serializing write operations ─── */
let dbLock: Promise<void> = Promise.resolve();

async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = dbLock;
  let resolve: () => void;
  dbLock = new Promise<void>((r) => {
    resolve = r;
  });
  await prev;
  try {
    return await fn();
  } finally {
    resolve!();
  }
}

interface DbData {
  artists: Artist[];
  projects: Project[];
  stream: StreamConfig;
  venue: VenuePageContent;
  media: MediaItem[];
  radio: RadioConfig;
}

async function readDb(): Promise<DbData> {
  try {
    const raw = await readFile(DB_PATH, "utf-8");
    return await ensureDbShape(JSON.parse(raw) as DbData);
  } catch {
    const { seedArtists } = await import("@/data/seed");
    const { seedProjects } = await import("@/data/projects");
    const { streamConfig } = await import("@/data/stream");
    const { seedVenue } = await import("@/data/venue");
    const { radioConfig } = await import("@/data/radio");
    const initial: DbData = {
      artists: seedArtists,
      projects: seedProjects,
      stream: streamConfig,
      venue: seedVenue,
      media: [],
      radio: radioConfig,
    };
    await writeFile(DB_PATH, JSON.stringify(initial, null, 2), "utf-8");
    return initial;
  }
}

async function ensureDbShape(data: DbData): Promise<DbData> {
  if (!Array.isArray(data.artists)) {
    data.artists = [];
  }
  if (!Array.isArray(data.projects)) {
    data.projects = [];
  }
  if (!data.stream || typeof data.stream !== "object") {
    const { streamConfig } = await import("@/data/stream");
    data.stream = streamConfig;
  }
  if (!data.venue || typeof data.venue !== "object") {
    const { seedVenue } = await import("@/data/venue");
    data.venue = seedVenue;
  } else if (!Array.isArray(data.venue.heroColumns)) {
    // Старая форма db.json: фон hero без колонок 9:16
    data.venue.heroColumns = [];
  }

  // Легаси: поле logo удалено из модели — вычищаем остатки старых db.json
  delete (data.venue as { logo?: string }).logo;
  if (!data.venue.production || !data.venue.coaching) {
    const { seedVenue } = await import("@/data/venue");
    if (!data.venue.production) data.venue.production = seedVenue.production;
    if (!data.venue.coaching) data.venue.coaching = seedVenue.coaching;
  }
  if (!Array.isArray(data.media)) {
    data.media = [];
  }

  // Live Radio: старые db.json без ключа radio получают дефолты
  {
    const { radioConfig } = await import("@/data/radio");
    if (!data.radio || typeof data.radio !== "object") {
      data.radio = { ...radioConfig };
    } else {
      data.radio = { ...radioConfig, ...data.radio };
      if (!Array.isArray(data.radio.localTrackIds)) {
        data.radio.localTrackIds = [];
      }
      if (data.radio.source !== "soundcloud") {
        data.radio.source = "local";
      }
      if (
        data.radio.soundcloudTracks !== undefined &&
        !Array.isArray(data.radio.soundcloudTracks)
      ) {
        data.radio.soundcloudTracks = undefined;
      }
      // Легаси: поле shuffle удалено — радио теперь синхронное расписание
      delete (data.radio as { shuffle?: boolean }).shuffle;
    }
  }

  return data;
}

async function writeDb(data: DbData): Promise<void> {
  await writeFile(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export async function getArtists(): Promise<Artist[]> {
  const db = await readDb();
  return db.artists;
}

export async function getArtist(id: string): Promise<Artist | undefined> {
  const artists = await getArtists();
  return artists.find((a) => a.id === id);
}

export async function createArtist(artist: Artist): Promise<Artist> {
  return withLock(async () => {
    const db = await readDb();
    db.artists.push(artist);
    await writeDb(db);
    return artist;
  });
}

export async function updateArtist(
  id: string,
  data: Partial<Artist>,
): Promise<Artist | null> {
  return withLock(async () => {
    const db = await readDb();
    const index = db.artists.findIndex((a) => a.id === id);
    if (index === -1) {
      return null;
    }
    db.artists[index] = { ...db.artists[index], ...data, id };
    await writeDb(db);
    return db.artists[index];
  });
}

export async function deleteArtist(id: string): Promise<boolean> {
  return withLock(async () => {
    const db = await readDb();
    const index = db.artists.findIndex((a) => a.id === id);
    if (index === -1) {
      return false;
    }
    db.artists.splice(index, 1);
    await writeDb(db);
    return true;
  });
}

export async function getStreamConfig(): Promise<StreamConfig> {
  const db = await readDb();
  return db.stream;
}

export async function updateStreamConfig(
  data: Partial<StreamConfig>,
): Promise<StreamConfig> {
  return withLock(async () => {
    const db = await readDb();
    db.stream = { ...db.stream, ...data };
    await writeDb(db);
    return db.stream;
  });
}

export async function getProjects(): Promise<Project[]> {
  const db = await readDb();
  return [...db.projects].sort((a, b) => a.order - b.order);
}

export async function getProject(id: string): Promise<Project | undefined> {
  const projects = await getProjects();
  return projects.find((project) => project.id === id);
}

export async function createProject(project: Project): Promise<Project> {
  return withLock(async () => {
    const db = await readDb();
    db.projects.push(project);
    await writeDb(db);
    return project;
  });
}

export async function updateProject(
  id: string,
  data: Partial<Project>,
): Promise<Project | null> {
  return withLock(async () => {
    const db = await readDb();
    const index = db.projects.findIndex((project) => project.id === id);
    if (index === -1) {
      return null;
    }

    db.projects[index] = { ...db.projects[index], ...data, id };
    await writeDb(db);
    return db.projects[index];
  });
}

export async function deleteProject(id: string): Promise<boolean> {
  return withLock(async () => {
    const db = await readDb();
    const index = db.projects.findIndex((project) => project.id === id);
    if (index === -1) {
      return false;
    }

    db.projects.splice(index, 1);
    await writeDb(db);
    return true;
  });
}

/* ─── Radio Stream Bar (venue page) ─── */

export async function getVenue(): Promise<VenuePageContent> {
  const db = await readDb();
  return db.venue;
}

export async function updateVenue(
  data: Partial<VenuePageContent>,
): Promise<VenuePageContent> {
  return withLock(async () => {
    const db = await readDb();
    db.venue = { ...db.venue, ...data };
    await writeDb(db);
    return db.venue;
  });
}

/* ─── Media archive ─── */

export async function getMedia(): Promise<MediaItem[]> {
  const db = await readDb();
  return [...db.media].sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
  );
}

export async function getMediaItem(id: string): Promise<MediaItem | undefined> {
  const media = await getMedia();
  return media.find((item) => item.id === id);
}

export async function createMedia(item: MediaItem): Promise<MediaItem> {
  return withLock(async () => {
    const db = await readDb();
    db.media.push(item);
    await writeDb(db);
    return item;
  });
}

export async function updateMedia(
  id: string,
  data: Partial<MediaItem>,
): Promise<MediaItem | null> {
  return withLock(async () => {
    const db = await readDb();
    const index = db.media.findIndex((item) => item.id === id);
    if (index === -1) {
      return null;
    }
    db.media[index] = { ...db.media[index], ...data, id };
    await writeDb(db);
    return db.media[index];
  });
}

export async function deleteMedia(id: string): Promise<boolean> {
  return withLock(async () => {
    const db = await readDb();
    const index = db.media.findIndex((item) => item.id === id);
    if (index === -1) {
      return false;
    }

    db.media.splice(index, 1);
    await writeDb(db);
    return true;
  });
}

/* ─── Live Radio (ротация сетов) ─── */

export async function getRadio(): Promise<RadioConfig> {
  const db = await readDb();
  return db.radio;
}

export async function updateRadio(
  data: Partial<RadioConfig>,
): Promise<RadioConfig> {
  return withLock(async () => {
    const db = await readDb();
    db.radio = { ...db.radio, ...data };
    await writeDb(db);
    return db.radio;
  });
}
