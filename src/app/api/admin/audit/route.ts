import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const rows = await sql(
    `select email, action, document_id, detail, ip, created_at
     from audit_log
     order by created_at desc
     limit 300`,
  );
  return Response.json({ entries: rows }, { headers: { "cache-control": "private, no-store" } });
}
