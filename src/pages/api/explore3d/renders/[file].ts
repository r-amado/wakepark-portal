import type { NextApiRequest, NextApiResponse } from "next";
import { requireUser } from "@/lib/auth";
import { mediaFile, parseMediaRange, readMediaRange } from "@/lib/explore3d";

export const config = {
  api: {
    responseLimit: false,
    externalResolver: true,
  },
};

function requestFrom(req: NextApiRequest): Request {
  const host = req.headers.host ?? "localhost";
  const forwarded = req.headers["x-forwarded-proto"];
  const proto = (Array.isArray(forwarded) ? forwarded[0] : forwarded) ?? "http";
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (!value) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  return new Request(`${proto}://${host}${req.url ?? "/"}`, { method: req.method, headers });
}

function applyMediaHeaders(res: NextApiResponse, type: string, length: number) {
  res.setHeader("content-type", type);
  res.setHeader("accept-ranges", "bytes");
  res.setHeader("cache-control", "private, no-store");
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("content-length", String(length));
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).json({ error: "Método não permitido." });
    return;
  }

  const user = await requireUser(requestFrom(req));
  if (user instanceof Response) {
    res.status(401).setHeader("cache-control", "private, no-store").json({ error: "Autenticação necessária." });
    return;
  }

  const file = Array.isArray(req.query.file) ? req.query.file[0] : req.query.file;
  const media = file ? await mediaFile(file) : null;
  if (!media) {
    res.status(404).json({ error: "Ficheiro não encontrado." });
    return;
  }

  const rangeHeader = Array.isArray(req.headers.range) ? req.headers.range[0] : req.headers.range ?? null;
  const range = parseMediaRange(rangeHeader, media.size);
  if (range === "invalid") {
    res.status(416);
    res.setHeader("content-range", `bytes */${media.size}`);
    res.setHeader("accept-ranges", "bytes");
    res.setHeader("cache-control", "private, no-store");
    res.end();
    return;
  }

  const start = range ? range.start : 0;
  const end = range ? range.end : media.size - 1;
  const length = end - start + 1;
  applyMediaHeaders(res, media.type, length);
  if (range) {
    res.status(206);
    res.setHeader("content-range", `bytes ${start}-${end}/${media.size}`);
  } else {
    res.status(200);
  }

  if (req.method === "HEAD") {
    res.end();
    return;
  }

  const bytes = await readMediaRange(media.path, start, end);
  res.end(bytes);
}
