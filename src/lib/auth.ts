import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";
import { ensureDocumentsSeeded } from "./documents";

export const SESSION_COOKIE = "wp_session";
const SESSION_DAYS = 7;
const OTP_MINUTES = 10;

export type Role = "viewer" | "admin";

export type SessionUser = {
  email: string;
  name: string | null;
  organization: string | null;
  role: Role;
};

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;
}

export function mailConfigured(): boolean {
  const resend = (process.env.RESEND_API_KEY ?? "").trim() !== "";
  const smtp =
    (process.env.SMTP_HOST ?? "").trim() !== "" &&
    (process.env.SMTP_USER ?? "").trim() !== "" &&
    (process.env.SMTP_PASS ?? "").trim() !== "";
  return resend || smtp;
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 80) || "unknown";
  return request.headers.get("x-real-ip")?.slice(0, 80) || "unknown";
}

export function assertSameOriginMutation(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site) {
    return Response.json({ error: "Pedido recusado." }, { status: 403 });
  }
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") {
    return Response.json({ error: "Pedido recusado." }, { status: 403 });
  }
  return null;
}

async function secret(name: string): Promise<string> {
  const rows = await sql<{ value: string }>("select value from app_secrets where name = $1", [name]);
  if (rows[0]?.value) return rows[0].value;
  const value = randomBytes(32).toString("hex");
  await sql(
    "insert into app_secrets (name, value) values ($1, $2) on conflict (name) do nothing",
    [name, value],
  );
  const again = await sql<{ value: string }>("select value from app_secrets where name = $1", [name]);
  return again[0]?.value ?? value;
}

export async function ensureAuthReady(): Promise<void> {
  await ensureDocumentsSeeded();
  await secret("otp_pepper");
  const existing = await sql<{ value: string }>("select value from app_secrets where name = $1", [
    "local_bootstrap_key",
  ]);
  if (!existing[0] && !(process.env.PORTAL_BOOTSTRAP_KEY ?? "").trim()) {
    const key = randomBytes(18).toString("base64url");
    await sql(
      "insert into app_secrets (name, value) values ($1, $2) on conflict (name) do nothing",
      ["local_bootstrap_key", key],
    );
    const stored = await sql<{ value: string }>("select value from app_secrets where name = $1", [
      "local_bootstrap_key",
    ]);
    if (stored[0]?.value && process.env.NODE_ENV !== "production") {
      console.info(`[portal] Chave de arranque local (apenas consola do servidor): ${stored[0].value}`);
    } else if (stored[0]?.value && !(process.env.CURSOR_APP_ID ?? "").trim()) {
      console.info(`[portal] Chave de arranque local (apenas consola do servidor): ${stored[0].value}`);
    }
  }
}

async function pepper(): Promise<string> {
  return secret("otp_pepper");
}

export async function hashOtp(email: string, code: string): Promise<string> {
  return createHmac("sha256", await pepper()).update(`${email}:${code}`).digest("hex");
}

export function hashToken(token: string): string {
  return createHmac("sha256", "wake-park-session").update(token).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const now = new Date();
  const rows = await sql<{ window_start: string | Date; count: number }>(
    "select window_start, count from rate_limits where key = $1",
    [key],
  );
  const row = rows[0];
  if (!row || now.getTime() - new Date(row.window_start).getTime() > windowMs) {
    await sql(
      `insert into rate_limits (key, window_start, count) values ($1, $2, 1)
       on conflict (key) do update set window_start = excluded.window_start, count = 1`,
      [key, now.toISOString()],
    );
    return true;
  }
  if (row.count >= limit) return false;
  await sql("update rate_limits set count = count + 1 where key = $1", [key]);
  return true;
}

export async function findAllowlist(email: string): Promise<SessionUser | null> {
  const rows = await sql<{ email: string; name: string | null; organization: string | null; role: Role }>(
    "select email, name, organization, role from allowlist where email = $1",
    [email],
  );
  return rows[0] ?? null;
}

export async function createOtp(email: string): Promise<string> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const id = randomBytes(16).toString("hex");
  const expires = new Date(Date.now() + OTP_MINUTES * 60_000).toISOString();
  await sql("update otp_codes set used_at = now() where email = $1 and used_at is null", [email]);
  await sql(
    "insert into otp_codes (id, email, code_hash, expires_at) values ($1, $2, $3, $4)",
    [id, email, await hashOtp(email, code), expires],
  );
  return code;
}

export async function consumeOtp(email: string, code: string): Promise<boolean> {
  if (!/^\d{6}$/.test(code)) return false;
  const rows = await sql<{ id: string; code_hash: string; expires_at: string | Date }>(
    `select id, code_hash, expires_at from otp_codes
     where email = $1 and used_at is null
     order by created_at desc limit 1`,
    [email],
  );
  const row = rows[0];
  if (!row) return false;
  if (new Date(row.expires_at).getTime() < Date.now()) return false;
  const expected = await hashOtp(email, code);
  if (!safeEqual(row.code_hash, expected)) return false;
  const updated = await sql<{ id: string }>(
    "update otp_codes set used_at = now() where id = $1 and used_at is null returning id",
    [row.id],
  );
  return updated.length === 1;
}

export async function createSession(email: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const id = randomBytes(16).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60_000).toISOString();
  await sql(
    "insert into sessions (id, token_hash, email, expires_at) values ($1, $2, $3, $4)",
    [id, hashToken(token), email, expires],
  );
  return token;
}

export function sessionCookie(token: string, request: Request): string {
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const secure = proto === "https" ? "; Secure" : "";
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie(request: Request): string {
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const secure = proto === "https" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  await ensureAuthReady();
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const rows = await sql<{ email: string; expires_at: string | Date }>(
    "select email, expires_at from sessions where token_hash = $1",
    [hashToken(token)],
  );
  const session = rows[0];
  if (!session || new Date(session.expires_at).getTime() < Date.now()) return null;
  return findAllowlist(session.email);
}

export async function requireUser(request: Request): Promise<SessionUser | Response> {
  const user = await getSessionUser(request);
  if (!user) {
    return Response.json({ error: "Autenticação necessária." }, { status: 401, headers: { "cache-control": "private, no-store" } });
  }
  return user;
}

export async function requireAdmin(request: Request): Promise<SessionUser | Response> {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (user.role !== "admin") {
    return Response.json({ error: "Acesso reservado a administradores." }, { status: 403 });
  }
  return user;
}

export async function destroySession(request: Request): Promise<void> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return;
  await sql("delete from sessions where token_hash = $1", [hashToken(token)]);
}

export async function audit(
  email: string | null,
  action: string,
  request: Request,
  documentId?: string | null,
  detail?: string | null,
): Promise<void> {
  await sql(
    "insert into audit_log (id, email, action, document_id, detail, ip) values ($1,$2,$3,$4,$5,$6)",
    [randomBytes(12).toString("hex"), email, action, documentId ?? null, detail ?? null, clientIp(request)],
  );
}

export async function bootstrapKeyMatches(candidate: string): Promise<boolean> {
  const envKey = (process.env.PORTAL_BOOTSTRAP_KEY ?? "").trim();
  const local = await sql<{ value: string }>("select value from app_secrets where name = $1", ["local_bootstrap_key"]);
  const expected = envKey || local[0]?.value || "";
  if (!expected || !candidate) return false;
  const left = createHmac("sha256", "bootstrap").update(candidate).digest();
  const right = createHmac("sha256", "bootstrap").update(expected).digest();
  return timingSafeEqual(left, right);
}

export async function cookieSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const request = new Request("http://local.invalid", { headers: { cookie: `${SESSION_COOKIE}=${token}` } });
  return getSessionUser(request);
}
