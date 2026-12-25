import { open, readFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.join(process.cwd(), "private", "explore3d");

export type MapPoint = { x: number; z: number };

export type AerialPin = { x: number; y: number };

export type MapPos = {
  x: number;
  z: number;
  width: number;
  depth: number;
  rotation_deg?: number;
  center?: MapPoint;
  oriented_size_m?: { length: number; width: number };
  polygon?: [number, number][];
};

export type ExploreZone = {
  id: string;
  code: string;
  name: string;
  category: string;
  area_m2: number;
  area_label: string;
  short_summary: string;
  description_paragraphs: string[];
  highlights: string[];
  map_pos: MapPos;
  render_file: string;
  extra_renders?: string[];
  render_source?: string;
  map_pos_note?: string;
  island_polygon?: [number, number][];
  bird_towers?: { label?: string; x: number; z: number; where?: string }[];
  aerial_pin?: AerialPin;
};

export type ExploreCatalog = {
  project: string;
  parcel: string;
  disclaimer: string;
  overview: {
    render_file: string;
    note: string;
    aerial_video?: string;
    poster_file?: string;
    render_source?: string;
  };
  zones: ExploreZone[];
  additional_zones: ExploreZone[];
  orientation?: { north_deg?: number };
  coordinate_system: {
    frame_size_m_approx: { width: number; depth: number };
    orientation?: { north_deg?: number };
    threejs_hint?: string;
  };
};

export async function loadExploreCatalog(): Promise<ExploreCatalog> {
  const raw = await readFile(path.join(ROOT, "zones.json"), "utf8");
  return JSON.parse(raw) as ExploreCatalog;
}

export function allZones(catalog: ExploreCatalog): ExploreZone[] {
  return [...catalog.zones, ...catalog.additional_zones];
}

export function allowedMediaName(file: string): string | null {
  if (!/^[a-z0-9-]+\.(webp|mp4)$/.test(file)) return null;
  return file;
}

export function mediaType(file: string): string {
  return file.endsWith(".mp4") ? "video/mp4" : "image/webp";
}

async function allowedMedia(file: string): Promise<string | null> {
  const safe = allowedMediaName(file);
  if (!safe) return null;
  const catalog = await loadExploreCatalog();
  const allowed = new Set<string>([
    path.basename(catalog.overview.render_file),
    path.basename(catalog.overview.poster_file ?? catalog.overview.render_file),
  ]);
  if (catalog.overview.aerial_video) allowed.add(path.basename(catalog.overview.aerial_video));
  for (const zone of allZones(catalog)) {
    allowed.add(path.basename(zone.render_file));
    for (const extra of zone.extra_renders ?? []) allowed.add(path.basename(extra));
  }
  if (!allowed.has(safe)) return null;
  const resolved = path.resolve(ROOT, "renders", safe);
  if (!resolved.startsWith(path.resolve(ROOT, "renders") + path.sep)) return null;
  return resolved;
}

export type MediaByteRange = { start: number; end: number };

export function parseMediaRange(header: string | null, size: number): MediaByteRange | null | "invalid" {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return "invalid";
  const hasStart = match[1] !== "";
  const hasEnd = match[2] !== "";
  if (!hasStart && !hasEnd) return "invalid";

  let start: number;
  let end: number;
  if (!hasStart && hasEnd) {
    const suffix = Number(match[2]);
    if (!Number.isInteger(suffix) || suffix <= 0) return "invalid";
    start = Math.max(size - suffix, 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = hasEnd ? Number(match[2]) : size - 1;
    if (!Number.isInteger(start) || !Number.isInteger(end)) return "invalid";
  }
  if (start < 0 || end < start || start >= size) return "invalid";
  return { start, end: Math.min(end, size - 1) };
}

async function statMedia(resolved: string, file: string): Promise<{ path: string; size: number; type: string } | null> {
  try {
    const handle = await open(resolved, "r");
    try {
      const stat = await handle.stat();
      if (!stat.isFile()) return null;
      return { path: resolved, size: stat.size, type: mediaType(file) };
    } finally {
      await handle.close();
    }
  } catch {
    return null;
  }
}

export async function mediaFile(file: string): Promise<{ path: string; size: number; type: string } | null> {
  const resolved = await allowedMedia(file);
  if (!resolved) return null;
  return statMedia(resolved, file);
}

const CATCH_ALL_MEDIA: Record<string, string> = {
  "wakepark-drone-promo.mp4": "wakepark-drone-promo.mp4",
  "vista-aerea-global.webp": "renders/vista-aerea-global.webp",
};

export async function explorePathMedia(segments: string[]): Promise<{ path: string; size: number; type: string } | null> {
  if (segments.length !== 1) return null;
  const file = allowedMediaName(segments[0] ?? "");
  if (!file) return null;
  const relative = CATCH_ALL_MEDIA[file];
  if (!relative) return null;
  const resolved = path.resolve(ROOT, relative);
  if (!resolved.startsWith(path.resolve(ROOT) + path.sep)) return null;
  return statMedia(resolved, file);
}

export async function readMediaRange(filePath: string, start: number, end: number): Promise<Buffer> {
  const length = end - start + 1;
  const handle = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buffer, 0, length, start);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}
