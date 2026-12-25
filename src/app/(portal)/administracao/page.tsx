"use client";

import { FormEvent, useEffect, useState } from "react";
import { ACTION_LABELS } from "@/lib/format";

type Entry = { email: string; name: string | null; organization: string | null; role: "viewer" | "admin"; created_at: string };
type Audit = { email: string | null; action: string; document_id: string | null; detail: string | null; ip: string | null; created_at: string };

export default function AdministracaoPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [issued, setIssued] = useState<{ email: string; code: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function load() {
    const me = await fetch("/api/auth/me");
    if (me.status === 401) {
      window.location.href = "/entrar";
      return;
    }
    const meData = (await me.json()) as { user: { role: string } };
    if (meData.user.role !== "admin") {
      setAllowed(false);
      return;
    }
    setAllowed(true);
    const [list, log] = await Promise.all([fetch("/api/admin/allowlist"), fetch("/api/admin/audit")]);
    if (list.ok) setEntries(((await list.json()) as { entries: Entry[] }).entries);
    if (log.ok) setAudit(((await log.json()) as { entries: Audit[] }).entries);
  }

  useEffect(() => {
    load().catch(() => setError("Não foi possível carregar a administração."));
  }, []);

  async function addEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/admin/allowlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        name: form.get("name"),
        organization: form.get("organization"),
        role: form.get("role"),
      }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error || "Não foi possível guardar o acesso.");
      return;
    }
    formEl.reset();
    setNotice("Acesso guardado.");
    await load();
  }

  async function removeEntry(email: string) {
    setError("");
    const response = await fetch(`/api/admin/allowlist?email=${encodeURIComponent(email)}`, { method: "DELETE" });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error || "Não foi possível remover o acesso.");
      return;
    }
    await load();
  }

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setNotice("Código copiado. Pode enviá-lo por Outlook ou outro correio.");
      return true;
    } catch {
      setCopied(false);
      setNotice("Copie o código manualmente: o browser bloqueou a área de transferência.");
      return false;
    }
  }

  async function issueCodeFor(email: string, copyAfter = false) {
    setError("");
    setNotice("");
    setIssued(null);
    setCopied(false);
    const response = await fetch("/api/admin/issue-code", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await response.json()) as { error?: string; email?: string; code?: string };
    if (!response.ok || !data.code || !data.email) {
      setError(data.error || "Não foi possível emitir o código.");
      return;
    }
    setIssued({ email: data.email, code: data.code });
    if (copyAfter) await copyText(data.code);
  }

  async function issueCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await issueCodeFor(String(form.get("email") ?? ""), true);
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/admin/documents", { method: "POST", body: form });
    const data = (await response.json()) as { error?: string; id?: string };
    if (!response.ok) {
      setError(data.error || "Não foi possível carregar o documento.");
      return;
    }
    formEl.reset();
    setNotice(`Documento ${data.id} adicionado ao arquivo.`);
    await load();
  }

  if (allowed === false) return <p className="error">Esta área é reservada a administradores.</p>;
  if (allowed === null) return <p>A carregar a administração…</p>;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Administração</p>
          <h1>Acessos e arquivo</h1>
          <p className="lede">Gerir endereços autorizados, consultar o registo de acessos e acrescentar documentos.</p>
        </div>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="ok">{notice}</p> : null}

      <div className="admin-grid">
        <section className="panel">
          <h2>Lista de acesso</h2>
          <form onSubmit={addEntry}>
            <div className="field"><label htmlFor="email">Correio eletrónico</label><input id="email" name="email" type="email" required /></div>
            <div className="field"><label htmlFor="name">Nome</label><input id="name" name="name" /></div>
            <div className="field"><label htmlFor="organization">Entidade</label><input id="organization" name="organization" placeholder="Mir Veika ou Câmara Municipal de Setúbal" /></div>
            <div className="field">
              <label htmlFor="role">Função</label>
              <select id="role" name="role" defaultValue="viewer">
                <option value="viewer">Consulta</option>
                <option value="admin">Administração</option>
              </select>
            </div>
            <button className="btn" type="submit">Guardar acesso</button>
          </form>
          <div className="table-wrap" style={{ marginTop: 16 }}>
            <table className="allowlist-table">
              <thead><tr><th>Endereço</th><th>Entidade</th><th>Função</th><th></th></tr></thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.email}>
                    <td data-label="Endereço">{entry.name ? `${entry.name} · ` : ""}{entry.email}</td>
                    <td data-label="Entidade">{entry.organization || "—"}</td>
                    <td data-label="Função">{entry.role === "admin" ? "Administração" : "Consulta"}</td>
                    <td data-label="Ações">
                      <div className="row">
                        <button className="btn secondary" type="button" onClick={() => issueCodeFor(entry.email, true)}>
                          Gerar e copiar código
                        </button>
                        <button className="btn danger" type="button" onClick={() => removeEntry(entry.email)}>Remover</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <h2>Emitir código de acesso</h2>
          <p className="small">Utilização única, válido durante 10 minutos. O código só é mostrado aqui, a um administrador autenticado, para o enviar por Outlook ou outro correio enquanto o envio automático não estiver configurado.</p>
          <form onSubmit={issueCode}>
            <div className="field"><label htmlFor="issue-email">Endereço autorizado</label><input id="issue-email" name="email" type="email" required /></div>
            <button className="btn secondary" type="submit">Gerar e copiar código</button>
          </form>
          {issued ? (
            <div className="note">
              <div>Código para {issued.email}</div>
              <div className="code-reveal">{issued.code}</div>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn secondary" type="button" onClick={() => copyText(issued.code)}>
                  {copied ? "Código copiado" : "Copiar código"}
                </button>
              </div>
              <div className="small">Entregue este código por um canal seguro. Expira em 10 minutos e só pode ser usado uma vez.</div>
            </div>
          ) : null}

          <h2 style={{ marginTop: 28 }}>Novo documento</h2>
          <form onSubmit={upload}>
            <div className="field"><label htmlFor="file">PDF</label><input id="file" name="file" type="file" accept="application/pdf" required /></div>
            <div className="field"><label htmlFor="title">Título</label><input id="title" name="title" required /></div>
            <div className="field"><label htmlFor="date">Data (AAAA-MM-DD)</label><input id="date" name="date" type="date" required /></div>
            <div className="field"><label htmlFor="date_display">Data apresentada</label><input id="date_display" name="date_display" placeholder="24/12/2026" /></div>
            <div className="field"><label htmlFor="entity">Entidade principal</label><input id="entity" name="entity" required /></div>
            <div className="field"><label htmlFor="entities">Entidades (separadas por vírgula)</label><input id="entities" name="entities" /></div>
            <div className="field"><label htmlFor="direction">Sentido</label><input id="direction" name="direction" required /></div>
            <div className="field"><label htmlFor="scope">Âmbito</label><textarea id="scope" name="scope" required /></div>
            <div className="field"><label htmlFor="pages">Páginas</label><input id="pages" name="pages" type="number" min={1} required /></div>
            <div className="field"><label htmlFor="source">Fonte</label><input id="source" name="source" /></div>
            <button className="btn" type="submit">Adicionar ao arquivo</button>
          </form>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        <h2>Registo de acessos e descargas</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Quando</th><th>Endereço</th><th>Ação</th><th>Documento</th><th>Detalhe</th></tr></thead>
            <tbody>
              {audit.map((row, index) => (
                <tr key={`${row.created_at}-${index}`}>
                  <td>{new Date(row.created_at).toLocaleString("pt-PT")}</td>
                  <td>{row.email || "—"}</td>
                  <td>{ACTION_LABELS[row.action] || row.action}</td>
                  <td>{row.document_id || "—"}</td>
                  <td>{row.detail || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
