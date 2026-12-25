import nodemailer from "nodemailer";

function fromAddress(): string {
  return (process.env.OTP_FROM_EMAIL ?? "").trim() || "Wake Park de Setúbal <arquivo@wakepark.local>";
}

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  const subject = "Código de acesso ao arquivo do Wake Park de Setúbal";
  const text = [
    "Foi pedido um código de acesso ao arquivo documental do Wake Park de Setúbal.",
    "",
    `Código: ${code}`,
    "",
    "O código é de utilização única e expira em 10 minutos.",
    "Se não pediu este código, ignore esta mensagem.",
  ].join("\n");

  const resendKey = (process.env.RESEND_API_KEY ?? "").trim();
  if (resendKey) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${resendKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress(),
        to: [to],
        subject,
        text,
      }),
    });
    if (!response.ok) {
      throw new Error("resend_failed");
    }
    return;
  }

  const host = (process.env.SMTP_HOST ?? "").trim();
  const user = (process.env.SMTP_USER ?? "").trim();
  const pass = (process.env.SMTP_PASS ?? "").trim();
  if (!host || !user || !pass) {
    throw new Error("mail_unconfigured");
  }
  const port = Number(process.env.SMTP_PORT ?? "587");
  const transporter = nodemailer.createTransport({
    host,
    port: Number.isFinite(port) ? port : 587,
    secure: port === 465,
    auth: { user, pass },
  });
  await transporter.sendMail({
    from: fromAddress(),
    to,
    subject,
    text,
  });
}
