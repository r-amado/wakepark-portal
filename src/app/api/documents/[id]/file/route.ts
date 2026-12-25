import { pdfResponse } from "@/lib/pdf-response";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return pdfResponse(request, id, false);
}
