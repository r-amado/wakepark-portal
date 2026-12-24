import { requireUser } from "@/lib/auth";
import { listDocuments } from "@/lib/documents";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const documents = await listDocuments();
  return Response.json(
    { documents },
    { headers: { "cache-control": "private, no-store" } },
  );
}
