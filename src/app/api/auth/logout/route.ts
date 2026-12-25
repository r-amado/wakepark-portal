import { assertSameOriginMutation, audit, clearSessionCookie, destroySession, getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await getSessionUser(request);
  await destroySession(request);
  if (user) await audit(user.email, "sessao_terminada", request);
  return Response.json(
    { ok: true },
    { headers: { "set-cookie": clearSessionCookie(request), "cache-control": "private, no-store" } },
  );
}
