import { requireUser } from "@/lib/auth";
import { explorePathMedia, parseMediaRange, readMediaRange } from "@/lib/explore3d";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function mediaHeaders(type: string, length: number): Headers {
  return new Headers({
    "content-type": type,
    "accept-ranges": "bytes",
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
    "content-length": String(length),
  });
}

async function serve(request: Request, pathSegments: string[], includeBody: boolean): Promise<Response> {
  const user = await requireUser(request);
  if (user instanceof Response) return user;

  const media = await explorePathMedia(pathSegments);
  if (!media) {
    return Response.json({ error: "Ficheiro não encontrado." }, { status: 404 });
  }

  const range = parseMediaRange(request.headers.get("range"), media.size);
  if (range === "invalid") {
    return new Response(null, {
      status: 416,
      headers: {
        "content-range": `bytes */${media.size}`,
        "accept-ranges": "bytes",
        "cache-control": "private, no-store",
      },
    });
  }

  const start = range ? range.start : 0;
  const end = range ? range.end : media.size - 1;
  const length = end - start + 1;
  const headers = mediaHeaders(media.type, length);
  if (range) headers.set("content-range", `bytes ${start}-${end}/${media.size}`);

  if (!includeBody) {
    return new Response(null, { status: range ? 206 : 200, headers });
  }

  const bytes = await readMediaRange(media.path, start, end);
  return new Response(new Uint8Array(bytes), { status: range ? 206 : 200, headers });
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return serve(request, path, true);
}

export async function HEAD(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return serve(request, path, false);
}
