import { audit, requireUser } from "./auth";
import { getDocument, readDocumentBytes } from "./documents";

export async function pdfResponse(request: Request, id: string, download: boolean): Promise<Response> {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const document = await getDocument(id);
  if (!document) return Response.json({ error: "Documento não encontrado." }, { status: 404 });
  const bytes = await readDocumentBytes(document);
  if (!bytes || bytes.subarray(0, 4).toString() !== "%PDF") {
    return Response.json({ error: "O ficheiro PDF não está disponível." }, { status: 404 });
  }
  await audit(user.email, download ? "descarregou_pdf" : "abriu_pdf", request, document.id, document.title);
  const filename = document.filename.replace(/"/g, "");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-length": String(bytes.length),
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
