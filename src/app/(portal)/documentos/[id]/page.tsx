"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { formatBytes } from "@/lib/format";
import type { DocumentRecord } from "@/lib/types";

export default function DocumentoPage() {
  const params = useParams<{ id: string }>();
  const documentId = params?.id;
  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!documentId) return;
    fetch(`/api/documents/${documentId}`)
      .then(async (response) => {
        if (response.status === 401) {
          window.location.href = "/entrar";
          return;
        }
        if (!response.ok) {
          setError("Documento não encontrado.");
          return;
        }
        const data = (await response.json()) as { document: DocumentRecord };
        setDoc(data.document);
      })
      .catch(() => setError("Não foi possível abrir o documento."));
  }, [documentId]);

  if (error) return <p className="error">{error}</p>;
  if (!doc) return <p>A abrir o documento…</p>;

  return (
    <>
      <p><Link href="/">← Voltar à linha temporal</Link></p>
      <div className="detail-grid">
        <aside className="panel">
          <p className="eyebrow">{doc.id}</p>
          <h1>{doc.title}</h1>
          <dl>
            <dt>Data</dt>
            <dd>{doc.date_display}</dd>
            <dt>Sentido</dt>
            <dd>{doc.direction}</dd>
            <dt>Entidade principal</dt>
            <dd>{doc.entity}</dd>
            <dt>Entidades</dt>
            <dd>{doc.entities.join(" · ")}</dd>
            <dt>Âmbito</dt>
            <dd>{doc.scope}</dd>
            <dt>Páginas</dt>
            <dd>{doc.pages}</dd>
            <dt>Ficheiro</dt>
            <dd>{doc.filename} · {formatBytes(doc.size_bytes)}</dd>
            <dt>Fonte</dt>
            <dd>{doc.source}</dd>
          </dl>
          <p style={{ marginTop: 16 }}>
            <a className="btn" href={`/api/documents/${doc.id}/download`}>Descarregar PDF</a>
          </p>
        </aside>
        <section>
          <iframe className="viewer" title={`Documento ${doc.id}`} src={`/api/documents/${doc.id}/file`} />
        </section>
      </div>
    </>
  );
}
