import { ensureAuthReady, mailConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureAuthReady();
  return Response.json(
    { mailConfigured: mailConfigured() },
    { headers: { "cache-control": "no-store" } },
  );
}
