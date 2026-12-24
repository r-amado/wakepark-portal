"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { matchesQuery, useDocuments } from "@/components/useDocuments";
import { formatBytes, yearOf } from "@/lib/format";
import type { DocumentRecord } from "@/lib/types";

type SortKey = "id" | "date" | "title" | "entity" | "pages";

export default function IndicePage() {
  const { documents, error, loading } = useDocuments();
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("todos");
  const [sort, setSort] = useState<SortKey>("id");
  const [dir, setDir] = useState<1 | -1>(1);
  const [preview, setPreview] = useState<DocumentRecord | null>(null);

  const years = useMemo(() => Array.from(new Set(documents.map((doc) => yearOf(doc.date)))), [documents]);

  const rows = useMemo(() => {
    const filtered = documents.filter((doc) => matchesQuery(doc, query) && (year === "todos" || yearOf(doc.date) === year));
    return [...filtered].sort((a, b) => {
      const left = String(a[sort]);
      const right = String(b[sort]);
      if (sort === "pages") return (a.pages - b.pages) * dir;
      return left.localeCompare(right, "pt") * dir;
    });
  }, [documents, query, year, sort, dir]);

  function toggle(key: SortKey) {
    if (sort === key) setDir((value) => (value === 1 ? -1 : 1));
    else {
      setSort(key);
      setDir(1);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">P01–P33 e documentos posteriores</p>
          <h1>Índice geral</h1>
          <p className="lede">Tabela ordenável de todos os documentos do arquivo, com pré-visualização e descarga individual.</p>
        </div>
      </div>
      <div className="filters">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar no índice" aria-label="Pesquisar no índice" />
        <select value={year} onChange={(event) => setYear(event.target.value)} aria-label="Filtrar por ano">
          <option value="todos">Todos os anos</option>
          {years.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      {loading ? <p>A carregar o índice…</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th aria-sort={sort === "id" ? (dir === 1 ? "ascending" : "descending") : "none"}><button type="button" onClick={() => toggle("id")}>Ref.</button></th>
              <th aria-sort={sort === "date" ? (dir === 1 ? "ascending" : "descending") : "none"}><button type="button" onClick={() => toggle("date")}>Data</button></th>
              <th aria-sort={sort === "title" ? (dir === 1 ? "ascending" : "descending") : "none"}><button type="button" onClick={() => toggle("title")}>Título</button></th>
              <th aria-sort={sort === "entity" ? (dir === 1 ? "ascending" : "descending") : "none"}><button type="button" onClick={() => toggle("entity")}>Entidade</button></th>
              <th aria-sort={sort === "pages" ? (dir === 1 ? "ascending" : "descending") : "none"}><button type="button" onClick={() => toggle("pages")}>Págs.</button></th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((doc) => (
              <tr key={doc.id}>
                <td>{doc.id}</td>
                <td>{doc.date_display}</td>
                <td>
                  <Link href={`/documentos/${doc.id}`}>{doc.title}</Link>
                  <div className="small">{doc.direction} · {formatBytes(doc.size_bytes)}</div>
                </td>
                <td>{doc.entity}</td>
                <td>{doc.pages}</td>
                <td>
                  <div className="row">
                    <button className="btn secondary" type="button" onClick={() => {
                      setPreview(doc);
                      window.setTimeout(() => document.getElementById("previsualizacao")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                    }}>Pré-visualizar</button>
                    <a className="btn" href={`/api/documents/${doc.id}/download`}>Descarregar PDF</a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {preview ? (
        <section className="panel" id="previsualizacao" style={{ marginTop: 16 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2 style={{ margin: 0 }}>{preview.id} · {preview.title}</h2>
            <button className="btn ghost" type="button" onClick={() => setPreview(null)}>Fechar</button>
          </div>
          <p className="scope">{preview.scope}</p>
          <iframe className="viewer" title={`Pré-visualização de ${preview.id}`} src={`/api/documents/${preview.id}/file`} />
        </section>
      ) : null}
    </>
  );
}
