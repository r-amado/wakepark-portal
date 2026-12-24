import {
  assertSameOriginMutation,
  audit,
  clientIp,
  createOtp,
  ensureAuthReady,
  findAllowlist,
  isEmail,
  mailConfigured,
  normalizeEmail,
  rateLimit,
} from "@/lib/auth";
import { sendOtpEmail } from "@/lib/mail";

export const dynamic = "force-dynamic";

const GENERIC =
  "Se o endereço estiver autorizado, o código de 6 dígitos foi preparado. Verifique o correio eletrónico.";

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  await ensureAuthReady();

  const ip = clientIp(request);
  if (!(await rateLimit(`otp-ip:${ip}`, 20, 15 * 60_000))) {
    return Response.json({ error: "Demasiados pedidos. Tente novamente dentro de alguns minutos." }, { status: 429 });
  }

  let body: { email?: string };
  try {
    body = (await request.json()) as { email?: string };
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const email = normalizeEmail(body.email ?? "");
  if (!isEmail(email)) {
    return Response.json({ error: "Indique um endereço de correio eletrónico válido." }, { status: 400 });
  }
  if (!(await rateLimit(`otp-email:${email}`, 5, 15 * 60_000))) {
    return Response.json({ error: "Demasiados pedidos para este endereço. Tente novamente dentro de alguns minutos." }, { status: 429 });
  }

  const allowed = await findAllowlist(email);
  if (!mailConfigured()) {
    if (allowed) await audit(email, "otp_sem_envio", request, null, "envio de correio ainda não configurado");
    else await audit(email, "otp_pedido_nao_autorizado", request);
    return Response.json({
      ok: true,
      mailConfigured: false,
      message:
        "O envio de códigos por correio eletrónico ainda não está configurado. Um administrador pode emitir um código de acesso no painel de administração.",
    });
  }

  if (!allowed) {
    await audit(email, "otp_pedido_nao_autorizado", request);
    return Response.json({ ok: true, message: GENERIC, mailConfigured: true });
  }

  const code = await createOtp(email);
  try {
    await sendOtpEmail(email, code);
    await audit(email, "otp_enviado", request);
  } catch {
    await audit(email, "otp_envio_falhou", request);
    return Response.json(
      { error: "Não foi possível enviar o código. Tente novamente ou contacte um administrador." },
      { status: 502 },
    );
  }

  return Response.json({ ok: true, mailConfigured: true, message: GENERIC });
}
