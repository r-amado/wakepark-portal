import {
  assertSameOriginMutation,
  audit,
  bootstrapKeyMatches,
  clientIp,
  createSession,
  ensureAuthReady,
  findAllowlist,
  isEmail,
  mailConfigured,
  normalizeEmail,
  rateLimit,
  sessionCookie,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  await ensureAuthReady();

  if (mailConfigured()) {
    return Response.json(
      { error: "O envio de códigos já está configurado. Utilize o código recebido por correio eletrónico." },
      { status: 409 },
    );
  }

  const ip = clientIp(request);
  if (!(await rateLimit(`bootstrap-ip:${ip}`, 8, 15 * 60_000))) {
    return Response.json({ error: "Demasiadas tentativas. Tente novamente dentro de alguns minutos." }, { status: 429 });
  }

  let body: { email?: string; bootstrapKey?: string };
  try {
    body = (await request.json()) as { email?: string; bootstrapKey?: string };
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const email = normalizeEmail(body.email ?? "");
  const key = (body.bootstrapKey ?? "").trim();
  if (!isEmail(email) || key.length < 8) {
    return Response.json({ error: "Indique o endereço de administrador e a chave de arranque." }, { status: 400 });
  }

  const user = await findAllowlist(email);
  const keyOk = await bootstrapKeyMatches(key);
  if (!user || user.role !== "admin" || !keyOk) {
    await audit(email, "arranque_recusado", request);
    return Response.json({ error: "Não foi possível validar o acesso de administração." }, { status: 401 });
  }

  const token = await createSession(email);
  await audit(email, "sessao_arranque", request);
  return Response.json(
    { ok: true, user },
    { headers: { "set-cookie": sessionCookie(token, request), "cache-control": "private, no-store" } },
  );
}
