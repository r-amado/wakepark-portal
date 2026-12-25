import { assertSameOriginMutation, audit, isEmail, normalizeEmail, requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const rows = await sql(
    "select email, name, organization, role, created_at from allowlist order by role desc, email asc",
  );
  return Response.json({ entries: rows }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  let body: { email?: string; name?: string; organization?: string; role?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const email = normalizeEmail(body.email ?? "");
  const role = body.role === "admin" ? "admin" : "viewer";
  const name = (body.name ?? "").trim().slice(0, 120) || null;
  const organization = (body.organization ?? "").trim().slice(0, 160) || null;
  if (!isEmail(email)) {
    return Response.json({ error: "Indique um endereço de correio eletrónico válido." }, { status: 400 });
  }
  await sql(
    `insert into allowlist (email, name, organization, role)
     values ($1, $2, $3, $4)
     on conflict (email) do update set name = excluded.name, organization = excluded.organization, role = excluded.role`,
    [email, name, organization, role],
  );
  await audit(admin.email, "allowlist_atualizada", request, null, `${email} (${role})`);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const email = normalizeEmail(new URL(request.url).searchParams.get("email") ?? "");
  if (!isEmail(email)) return Response.json({ error: "Endereço inválido." }, { status: 400 });
  if (email === admin.email) {
    return Response.json({ error: "Não pode remover o seu próprio acesso." }, { status: 400 });
  }
  const admins = await sql<{ count: string }>("select count(*)::text as count from allowlist where role = 'admin'");
  const target = await sql<{ role: string }>("select role from allowlist where email = $1", [email]);
  if (target[0]?.role === "admin" && Number(admins[0]?.count ?? 0) <= 1) {
    return Response.json({ error: "Tem de existir pelo menos um administrador." }, { status: 400 });
  }
  await sql("delete from sessions where email = $1", [email]);
  await sql("delete from allowlist where email = $1", [email]);
  await audit(admin.email, "allowlist_removida", request, null, email);
  return Response.json({ ok: true });
}
