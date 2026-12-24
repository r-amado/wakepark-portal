import { requireUser } from "@/lib/auth";
import { loadExploreCatalog } from "@/lib/explore3d";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const catalog = await loadExploreCatalog();
  return Response.json(catalog, { headers: { "cache-control": "private, no-store" } });
}
