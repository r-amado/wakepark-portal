import Link from "next/link";
import type { DocumentRecord } from "@/lib/types";

export function DocActions({ doc }: { doc: DocumentRecord }) {
  return (
    <div className="row">
      <Link className="btn secondary" href={`/documentos/${doc.id}`}>
        Pré-visualizar
      </Link>
      <a className="btn" href={`/api/documents/${doc.id}/download`}>
        Descarregar PDF
      </a>
    </div>
  );
}
