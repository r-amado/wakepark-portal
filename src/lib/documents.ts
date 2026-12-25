import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import catalog from "../../data/catalog.json";
import { sql } from "./db";

export type DocumentRecord = {
  id: string;
  date: string;
  date_display: string;
  entity: string;
  entities: string[];
  direction: string;
  title: string;
  scope: string;
  pages: number;
  filename: string;
  size_bytes: number;
  source: string;
  storage: "file" | "blob";
};

type CatalogEntry = Omit<DocumentRecord, "storage">;

const PRIVATE_DIR = path.join(process.cwd(), "private", "documents");

let seedPromise: Promise<void> | null = null;

export function ensureDocumentsSeeded(): Promise<void> {
  seedPromise ??= seedDocuments().catch((error) => {
    seedPromise = null;
    throw error;
  });
  return seedPromise;
}

async function seedDocuments(): Promise<void> {
  const entries = catalog as CatalogEntry[];
  for (const entry of entries) {
    const filePath = safeDocumentPath(entry.filename);
    let size = entry.size_bytes;
    if (filePath) {
      const info = await stat(filePath).catch(() => null);
      if (info) size = info.size;
    }
    await sql(
      `insert into documents
        (id, date, date_display, entity, entities, direction, title, scope, pages, filename, size_bytes, source, storage)
       values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,'file')
       on conflict (id) do nothing`,
      [
        entry.id,
        entry.date,
        entry.date_display,
        entry.entity,
        JSON.stringify(entry.entities),
        entry.direction,
        entry.title,
        entry.scope,
        entry.pages,
        entry.filename,
        size,
        entry.source,
      ],
    );
  }
}

export function safeDocumentPath(filename: string): string | null {
  if (!filename || filename.includes("\0") || filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return null;
  }
  if (!/^[A-Za-z0-9._-]+\.pdf$/i.test(filename)) return null;
  const resolved = path.resolve(PRIVATE_DIR, filename);
  if (!resolved.startsWith(path.resolve(PRIVATE_DIR) + path.sep)) return null;
  return resolved;
}

function mapRow(row: Record<string, unknown>): DocumentRecord {
  const entities = row.entities;
  return {
    id: String(row.id),
    date: String(row.date),
    date_display: String(row.date_display),
    entity: String(row.entity),
    entities: Array.isArray(entities) ? entities.map(String) : JSON.parse(String(entities)),
    direction: String(row.direction),
    title: String(row.title),
    scope: String(row.scope),
    pages: Number(row.pages),
    filename: String(row.filename),
    size_bytes: Number(row.size_bytes),
    source: String(row.source),
    storage: row.storage === "blob" ? "blob" : "file",
  };
}

export async function listDocuments(): Promise<DocumentRecord[]> {
  await ensureDocumentsSeeded();
  const rows = await sql<Record<string, unknown>>(
    `select id, date, date_display, entity, entities, direction, title, scope, pages, filename, size_bytes, source, storage
     from documents
     order by date asc, id asc`,
  );
  return rows.map(mapRow);
}

export async function getDocument(id: string): Promise<DocumentRecord | null> {
  await ensureDocumentsSeeded();
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return null;
  const rows = await sql<Record<string, unknown>>(
    `select id, date, date_display, entity, entities, direction, title, scope, pages, filename, size_bytes, source, storage
     from documents where id = $1`,
    [id],
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function readDocumentBytes(doc: DocumentRecord): Promise<Buffer | null> {
  if (doc.storage === "blob") {
    const rows = await sql<{ bytes: Buffer | Uint8Array }>(
      "select bytes from document_blobs where document_id = $1",
      [doc.id],
    );
    const bytes = rows[0]?.bytes;
    if (!bytes) return null;
    return Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  }
  const filePath = safeDocumentPath(doc.filename);
  if (!filePath) return null;
  try {
    return await readFile(filePath);
  } catch {
    return null;
  }
}

export async function nextDocumentId(): Promise<string> {
  const rows = await sql<{ id: string }>("select id from documents where id like 'U%' order by id desc limit 1");
  const last = rows[0]?.id;
  const n = last ? Number(last.slice(1)) + 1 : 1;
  return `U${String(Number.isFinite(n) ? n : 1).padStart(2, "0")}`;
}
