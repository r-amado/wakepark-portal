import { randomBytes } from "node:crypto";
import { assertSameOriginMutation, audit, requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { nextDocumentId } from "@/lib/documents";

export const dynamic = "force-dynamic";

const MAX_BYTES = 30 * 1024 * 1024;

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Selecione um ficheiro PDF." }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return Response.json({ error: "O PDF deve ter entre 1 byte e 30 MB." }, { status: 400 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 4).toString() !== "%PDF") {
    return Response.json({ error: "O ficheiro não é um PDF válido." }, { status: 400 });
  }

  const title = String(form.get("title") ?? "").trim();
  const date = String(form.get("date") ?? "").trim();
  const dateDisplay = String(form.get("date_display") ?? "").trim() || date;
  const entity = String(form.get("entity") ?? "").trim();
  const direction = String(form.get("direction") ?? "").trim();
  const scope = String(form.get("scope") ?? "").trim();
  const source = String(form.get("source") ?? "").trim() || "Carregado no portal";
  const pages = Number(form.get("pages") ?? 0);
  const entitiesRaw = String(form.get("entities") ?? entity);
  const entities = entitiesRaw
    .split(/[;,]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);

  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !entity || !direction || !scope || !Number.isInteger(pages) || pages < 1) {
    return Response.json({ error: "Preencha título, data, entidade, sentido, âmbito e número de páginas." }, { status: 400 });
  }

  const id = await nextDocumentId();
  const filename = `${id}_${randomBytes(4).toString("hex")}.pdf`;
  await sql(
    `insert into documents
      (id, date, date_display, entity, entities, direction, title, scope, pages, filename, size_bytes, source, storage)
     values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,'blob')`,
    [id, date, dateDisplay, entity, JSON.stringify(entities.length ? entities : [entity]), direction, title, scope, pages, filename, bytes.length, source],
  );
  await sql("insert into document_blobs (document_id, bytes) values ($1, $2)", [id, bytes]);
  await audit(admin.email, "documento_carregado", request, id, title);
  return Response.json({ ok: true, id });
}
