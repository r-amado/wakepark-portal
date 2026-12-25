"use client";

import { useMemo, useState } from "react";
import { DocActions } from "@/components/DocActions";
import { matchesQuery, useDocuments } from "@/components/useDocuments";
import { yearOf } from "@/lib/format";

export default function EntidadesPage() {
  const { documents, error, loading } = useDocuments();
  const [entityQuery, setEntityQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("todos");
  const [previewId, setPreviewId] = useState<string | null>(null);

  const entities = useMemo(() => {
    const set = new Set<string>();
    for (const doc of documents) for (const entity of doc.entities) set.add(entity);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt"));
  }, [documents]);

  const visibleEntities = entities.filter((entity) => entity.toLowerCase().includes(entityQuery.trim().toLowerCase()));
  const years = useMemo(() => Array.from(new Set(documents.map((doc) => yearOf(doc.date)))), [documents]);

  const filtered = documents.filter((doc) => {
    const entityOk = !selected || doc.entities.includes(selected) || doc.entity === selected;
    return entityOk && matchesQuery(doc, query) && (year === "todos" || yearOf(doc.date) === year);
  });

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Por interlocutor</p>
          <h1>Pesquisa por entidade</h1>
          <p className="lede">Escolha uma entidade para ver todos os documentos trocados com ela, com âmbito, data, sentido e descarga.</p>
        </div>
      </div>
      <div className="filters">
        <input
          value={entityQuery}
          onChange={(event) => setEntityQuery(event.target.value)}
          placeholder="Procurar entidade"
          aria-label="Procurar entidade"
        />
        <select value={year} onChange={(event) => setYear(event.target.value)} aria-label="Filtrar por ano">
          <option value="todos">Todos os anos</option>
          {years.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <div className="chips">
        <button className={`chip ${selected === "" ? "active" : ""}`} type="button" onClick={() => setSelected("")}>Todas</button>
        {visibleEntities.map((entity) => (
          <button
            key={entity}
            className={`chip ${selected === entity ? "active" : ""}`}
            type="button"
            onClick={() => setSelected(entity)}
          >
            {entity}
          </button>
        ))}
      </div>
      <div className="field">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Pesquisa livre em títulos, âmbitos, datas e entidades"
          aria-label="Pesquisa livre"
        />
      </div>
      {loading ? <p>A carregar…</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <p className="small">{filtered.length} documento{filtered.length === 1 ? "" : "s"}{selected ? ` · ${selected}` : ""}</p>
      {filtered.map((doc) => (
        <article className="doc-card" key={doc.id}>
          <div className="meta-line">
            <span className="pill">{doc.id}</span>
            <span>{doc.date_display}</span>
            <span>{doc.direction}</span>
          </div>
          <h3>{doc.title}</h3>
          <p className="scope"><strong>Âmbito. </strong>{doc.scope}</p>
          <div className="row">
            <DocActions doc={doc} />
            <button className="btn ghost" type="button" onClick={() => setPreviewId(previewId === doc.id ? null : doc.id)}>
              {previewId === doc.id ? "Ocultar pré-visualização" : "Pré-visualização imediata"}
            </button>
          </div>
          {previewId === doc.id ? (
            <iframe className="viewer" style={{ marginTop: 12 }} title={`Pré-visualização de ${doc.id}`} src={`/api/documents/${doc.id}/file`} />
          ) : null}
        </article>
      ))}
    </>
  );
}
