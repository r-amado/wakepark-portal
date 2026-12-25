import {
  assertSameOriginMutation,
  audit,
  createOtp,
  findAllowlist,
  isEmail,
  normalizeEmail,
  rateLimit,
  requireAdmin,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  if (!(await rateLimit(`issue-code:${admin.email}`, 20, 15 * 60_000))) {
    return Response.json({ error: "Demasiados códigos emitidos. Aguarde alguns minutos." }, { status: 429 });
  }

  let body: { email?: string };
  try {
    body = (await request.json()) as { email?: string };
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const email = normalizeEmail(body.email ?? "");
  if (!isEmail(email)) return Response.json({ error: "Endereço inválido." }, { status: 400 });
  const allowed = await findAllowlist(email);
  if (!allowed) return Response.json({ error: "Este endereço não está na lista autorizada." }, { status: 404 });

  const code = await createOtp(email);
  await audit(admin.email, "codigo_emitido", request, null, email);
  return Response.json(
    { ok: true, email, code, expiresInMinutes: 10 },
    { headers: { "cache-control": "private, no-store" } },
  );
}
