"use client";

import { useEffect, useState } from "react";
import type { DocumentRecord } from "@/lib/types";

export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/documents")
      .then(async (response) => {
        if (response.status === 401) {
          window.location.href = "/entrar";
          return;
        }
        if (!response.ok) throw new Error("falha");
        const data = (await response.json()) as { documents: DocumentRecord[] };
        setDocuments(data.documents);
      })
      .catch(() => setError("Não foi possível carregar o arquivo."))
      .finally(() => setLoading(false));
  }, []);

  return { documents, error, loading };
}

export function matchesQuery(doc: DocumentRecord, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const hay = [doc.id, doc.title, doc.scope, doc.date, doc.date_display, doc.entity, doc.direction, doc.source, ...doc.entities]
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}
