import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user) {
    return Response.json({ error: "Autenticação necessária." }, { status: 401, headers: { "cache-control": "private, no-store" } });
  }
  return Response.json({ user }, { headers: { "cache-control": "private, no-store" } });
}
