import { redirect } from "next/navigation";
import { PortalShell } from "@/components/PortalShell";
import { cookieSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await cookieSessionUser();
  if (!user) redirect("/entrar");
  return <PortalShell>{children}</PortalShell>;
}
