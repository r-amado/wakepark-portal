"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type User = { email: string; name: string | null; organization: string | null; role: "viewer" | "admin" };

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (response) => {
        if (response.status === 401) {
          router.replace("/entrar");
          return;
        }
        const data = (await response.json()) as { user: User };
        setUser(data.user);
      })
      .catch(() => router.replace("/entrar"));
  }, [router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/entrar");
  }

  const links = [
    { href: "/", label: "Linha temporal" },
    { href: "/indice", label: "Índice geral" },
    { href: "/entidades", label: "Pesquisa por entidade" },
    { href: "/explorar", label: "Explorar em 3D" },
    { href: "/video", label: "Vídeo" },
  ];
  if (user?.role === "admin") links.push({ href: "/administracao", label: "Administração" });

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <strong>Wake Park de Setúbal</strong>
            <span>Arquivo documental · 2016–2026</span>
          </div>
          <nav>
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`${pathname === link.href ? "active" : ""} ${link.href === "/video" ? "nav-video" : ""}`.trim()}
              >
                {link.label}
              </Link>
            ))}
            <button className="nav-btn btn ghost" type="button" onClick={logout}>
              Sair
            </button>
          </nav>
        </div>
      </header>
      <div className="page">{children}</div>
      <footer className="footer">
        <div className="footer-inner">
          Acesso reservado. Sessão de {user?.name || user?.email || "…"}.
          {user?.organization ? ` · ${user.organization}` : ""}
        </div>
      </footer>
    </div>
  );
}
