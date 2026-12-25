import {
  assertSameOriginMutation,
  audit,
  clientIp,
  consumeOtp,
  createSession,
  ensureAuthReady,
  findAllowlist,
  isEmail,
  normalizeEmail,
  rateLimit,
  sessionCookie,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  await ensureAuthReady();

  const ip = clientIp(request);
  if (!(await rateLimit(`verify-ip:${ip}`, 30, 15 * 60_000))) {
    return Response.json({ error: "Demasiadas tentativas. Tente novamente dentro de alguns minutos." }, { status: 429 });
  }

  let body: { email?: string; code?: string };
  try {
    body = (await request.json()) as { email?: string; code?: string };
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const email = normalizeEmail(body.email ?? "");
  const code = (body.code ?? "").trim();
  if (!isEmail(email) || !/^\d{6}$/.test(code)) {
    return Response.json({ error: "Indique o endereço e o código de 6 dígitos." }, { status: 400 });
  }
  if (!(await rateLimit(`verify-email:${email}`, 8, 15 * 60_000))) {
    return Response.json({ error: "Demasiadas tentativas. Peça um novo código mais tarde." }, { status: 429 });
  }

  const allowed = await findAllowlist(email);
  const ok = allowed ? await consumeOtp(email, code) : false;
  if (!ok || !allowed) {
    await audit(email, "otp_invalido", request);
    return Response.json({ error: "Código inválido ou expirado." }, { status: 401 });
  }

  const token = await createSession(email);
  await audit(email, "sessao_iniciada", request);
  return Response.json(
    { ok: true, user: allowed },
    { headers: { "set-cookie": sessionCookie(token, request), "cache-control": "private, no-store" } },
  );
}
