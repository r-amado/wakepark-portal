import { requireUser } from "@/lib/auth";
import { getDocument } from "@/lib/documents";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  const document = await getDocument(id);
  if (!document) return Response.json({ error: "Documento não encontrado." }, { status: 404 });
  return Response.json({ document }, { headers: { "cache-control": "private, no-store" } });
}
