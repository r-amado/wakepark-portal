"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DocActions } from "@/components/DocActions";
import { matchesQuery, useDocuments } from "@/components/useDocuments";
import { yearOf } from "@/lib/format";

export default function TimelinePage() {
  const { documents, error, loading } = useDocuments();
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("todos");

  const years = useMemo(() => Array.from(new Set(documents.map((doc) => yearOf(doc.date)))), [documents]);
  const filtered = documents.filter((doc) => matchesQuery(doc, query) && (year === "todos" || yearOf(doc.date) === year));
  const grouped = years
    .filter((item) => year === "todos" || item === year)
    .map((item) => ({ year: item, docs: filtered.filter((doc) => yearOf(doc.date) === item) }))
    .filter((group) => group.docs.length > 0);

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">2016–2026</p>
          <h1>Linha temporal</h1>
          <p className="lede">Interações entre a Mir Veika, Lda. e as entidades do processo, por ordem cronológica.</p>
        </div>
      </div>
      <div className="filters">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Pesquisar título, âmbito, data ou entidade"
          aria-label="Pesquisa livre"
        />
        <select value={year} onChange={(event) => setYear(event.target.value)} aria-label="Filtrar por ano">
          <option value="todos">Todos os anos</option>
          {years.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>
      {loading ? <p>A carregar o arquivo…</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {!loading && filtered.length === 0 ? <p>Nenhum documento corresponde à pesquisa.</p> : null}
      {grouped.map((group) => (
        <section className="year-block" key={group.year}>
          <h2>{group.year}</h2>
          <div className="timeline">
            {group.docs.map((doc) => (
              <article className="doc-card" key={doc.id}>
                <div className="meta-line">
                  <span className="pill">{doc.id}</span>
                  <span>{doc.date_display}</span>
                  <span>{doc.direction}</span>
                  <span>{doc.pages} {doc.pages === 1 ? "página" : "páginas"}</span>
                </div>
                <h3><Link href={`/documentos/${doc.id}`}>{doc.title}</Link></h3>
                <div className="entities">
                  {doc.entities.map((entity) => <span className="pill" key={entity}>{entity}</span>)}
                </div>
                <p className="scope">{doc.scope}</p>
                <DocActions doc={doc} />
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
