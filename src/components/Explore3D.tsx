"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ExploreCatalog, ExploreZone } from "@/lib/explore3d";
import type { DocumentRecord } from "@/lib/types";
import { relatedDocumentIds } from "@/lib/zone-documents";

const PIN_LABELS: Record<string, string> = {
  "lago-principal": "Lago principal",
  "pista-iniciacao": "Pista 2.0",
  "bar-restaurante": "Bar",
  "piscina-ondas": "Piscina de ondas",
  "hortas-pedagogicas": "Hortas",
  "lazer-publico": "Lazer público",
  "sapal-aves": "Sapal",
  estacionamento: "Estacionamento",
  "aldeamento-turistico": "Aldeamento",
};

const PIN_LABELS_NARROW: Record<string, string> = {
  "lago-principal": "Lago",
  "pista-iniciacao": "Pista",
  "bar-restaurante": "Bar",
  "piscina-ondas": "Piscina",
  "hortas-pedagogicas": "Hortas",
  "lazer-publico": "Lazer",
  "sapal-aves": "Sapal",
  estacionamento: "Estac.",
  "aldeamento-turistico": "Aldeam.",
};

const LABEL_SIDE: Record<string, string> = {
  "lago-principal": "right",
  "pista-iniciacao": "right",
  "bar-restaurante": "right",
  "piscina-ondas": "top",
  "hortas-pedagogicas": "top",
  "lazer-publico": "left",
  "sapal-aves": "bottom",
  estacionamento: "bottom",
  "aldeamento-turistico": "left",
};

const NARROW_SIDE: Record<string, string> = {
  "lago-principal": "right",
  "pista-iniciacao": "right",
  "bar-restaurante": "bottom",
  "piscina-ondas": "right",
  "hortas-pedagogicas": "top",
  "lazer-publico": "left",
  "sapal-aves": "top",
  estacionamento: "top",
  "aldeamento-turistico": "left",
};

const SIDE_OPTIONS = ["left", "right", "top", "bottom", "top-right"];

const CATEGORIES = [
  "Exploração Náutica e Apoio",
  "Fruição Pública Gratuita",
  "Conservação Ambiental",
];

const CATEGORY_CLASS: Record<string, string> = {
  "Exploração Náutica e Apoio": "nautica",
  "Fruição Pública Gratuita": "fruicao",
  "Conservação Ambiental": "conservacao",
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.2;
const FOCUS_ZOOM = 2.15;

function mediaUrl(file: string): string {
  return `/api/explore3d/renders/${file.split("/").pop()}`;
}

function zonesOf(catalog: ExploreCatalog): ExploreZone[] {
  return [...catalog.zones, ...catalog.additional_zones];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function Explore3D() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const promoRef = useRef<HTMLElement>(null);
  const promoVideoRef = useRef<HTMLVideoElement>(null);
  const [catalog, setCatalog] = useState<ExploreCatalog | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [error, setError] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderIndex, setRenderIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [labelSides, setLabelSides] = useState<Record<string, string>>(LABEL_SIDE);
  const [narrow, setNarrow] = useState(false);

  const zones = useMemo(() => (catalog ? zonesOf(catalog) : []), [catalog]);
  const selected = zones.find((zone) => zone.id === selectedId) ?? null;
  const selectedIndex = selected ? zones.findIndex((zone) => zone.id === selected.id) : -1;
  const renders = selected ? [selected.render_file, ...(selected.extra_renders ?? [])] : [];
  const related = selected
    ? relatedDocumentIds(selected)
        .map((id) => documents.find((doc) => doc.id === id))
        .filter((doc): doc is DocumentRecord => Boolean(doc))
    : [];

  useEffect(() => {
    fetch("/api/explore3d/zones")
      .then(async (response) => {
        if (response.status === 401) {
          window.location.href = "/entrar";
          return;
        }
        if (!response.ok) throw new Error("zones");
        setCatalog((await response.json()) as ExploreCatalog);
      })
      .catch(() => setError("Não foi possível carregar a planta do parque."));
    fetch("/api/documents")
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { documents: DocumentRecord[] };
        setDocuments(data.documents);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (playing) void video.play().catch(() => setPlaying(false));
    else video.pause();
  }, [playing, catalog]);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !catalog) return;
    const resolve = () => {
      setNarrow(viewport.clientWidth < 560);
      const pins = [...viewport.querySelectorAll<HTMLButtonElement>(".aerial-pin")].filter((pin) => !pin.hidden);
      const bounds = viewport.getBoundingClientRect();
      const dots = pins.map((pin) => pin.querySelector(".aerial-pin-dot")?.getBoundingClientRect()).filter((rect): rect is DOMRect => Boolean(rect));
      const chrome = [viewport.querySelector(".explore-controls"), viewport.querySelector(".explore-north")]
        .map((node) => node?.getBoundingClientRect())
        .filter((rect): rect is DOMRect => Boolean(rect));
      const placed: DOMRect[] = [];
      const next: Record<string, string> = {};
      const hits = (rect: DOMRect, other: DOMRect) =>
        rect.left < other.right + 3 && rect.right > other.left - 3 && rect.top < other.bottom + 3 && rect.bottom > other.top - 3;
      for (const pin of pins) {
        const id = pin.dataset.zone ?? "";
        const label = pin.querySelector<HTMLElement>(".aerial-pin-label");
        if (!label) continue;
        const preferred = (viewport.clientWidth < 560 ? NARROW_SIDE[id] : LABEL_SIDE[id]) ?? "right";
        const order = [preferred, ...SIDE_OPTIONS.filter((side) => side !== preferred)];
        let chosen = preferred;
        let chosenRect = label.getBoundingClientRect();
        let bestScore = Number.POSITIVE_INFINITY;
        for (const side of order) {
          pin.className = pin.className.replace(/side-[a-z-]+/g, `side-${side}`);
          const rect = label.getBoundingClientRect();
          const overflow =
            Math.max(0, bounds.left + 2 - rect.left) +
            Math.max(0, rect.right - (bounds.right - 2)) +
            Math.max(0, bounds.top + 2 - rect.top) +
            Math.max(0, rect.bottom - (bounds.bottom - 2));
          const overlapCount =
            placed.filter((other) => hits(rect, other)).length +
            dots.filter((dot) => hits(rect, dot)).length +
            chrome.filter((box) => hits(rect, box)).length;
          const score = overlapCount * 1000 + overflow;
          if (score < bestScore) {
            bestScore = score;
            chosen = side;
            chosenRect = rect;
          }
          if (score === 0) break;
        }
        placed.push(chosenRect);
        next[id] = chosen;
        pin.className = pin.className.replace(/side-[a-z-]+/g, `side-${chosen}`);
      }
      setLabelSides((current) => {
        const same = Object.keys(next).every((id) => current[id] === next[id]) && Object.keys(current).length === Object.keys(next).length;
        return same ? current : next;
      });
    };
    resolve();
    const observer = new ResizeObserver(() => {
      resolve();
      if (zoom > 1 && selected?.aerial_pin) focusPin(selected.aerial_pin, zoom);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [catalog, category, zoom, selectedId, narrow, selected, pan.x, pan.y]);

  useLayoutEffect(() => {
    if (zoom > 1 && selected?.aerial_pin) focusPin(selected.aerial_pin, zoom);
  }, [selectedId, zoom, selected]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  function viewportSize() {
    const box = viewportRef.current?.getBoundingClientRect();
    return { width: box?.width || 1, height: box?.height || 1 };
  }

  function clampPan(nextZoom: number, x: number, y: number) {
    const { width, height } = viewportSize();
    if (nextZoom <= 1) return { x: 0, y: 0 };
    const minX = width - width * nextZoom;
    const minY = height - height * nextZoom;
    return { x: clamp(x, minX, 0), y: clamp(y, minY, 0) };
  }

  function focusPin(pin: { x: number; y: number }, nextZoom = FOCUS_ZOOM) {
    const { width, height } = viewportSize();
    const x = width / 2 - (pin.x / 100) * width * nextZoom;
    const y = height / 2 - (pin.y / 100) * height * nextZoom;
    const nextPan = clampPan(nextZoom, x, y);
    setZoom((current) => (current === nextZoom ? current : nextZoom));
    setPan((current) => (current.x === nextPan.x && current.y === nextPan.y ? current : nextPan));
  }

  function resetView() {
    setSelectedId(null);
    setLightbox(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function selectZone(id: string) {
    setSelectedId(id);
    setRenderIndex(0);
    setLightbox(false);
    setZoom(FOCUS_ZOOM);
  }

  function changeZoom(delta: number) {
    const next = clamp(Number((zoom + delta).toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    if (next === 1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const pin = selected?.aerial_pin ?? { x: 50, y: 50 };
    const { width, height } = viewportSize();
    const x = width / 2 - (pin.x / 100) * width * next;
    const y = height / 2 - (pin.y / 100) * height * next;
    setZoom(next);
    setPan(clampPan(next, x, y));
  }

  function step(delta: number) {
    if (!zones.length) return;
    const next = (selectedIndex + delta + zones.length) % zones.length;
    selectZone(zones[next].id);
  }

  if (error) return <p className="error">{error}</p>;
  if (!catalog) return <p className="lede">A carregar a vista aérea…</p>;

  const videoFile = catalog.overview.aerial_video ?? "renders/vista-aerea-loop.mp4";
  const posterFile = catalog.overview.poster_file ?? catalog.overview.render_file;
  const north = catalog.orientation?.north_deg ?? catalog.coordinate_system.orientation?.north_deg ?? 0;

  return (
    <div className="explore-root">
      <div className="page-head">
        <div>
          <p className="eyebrow">Herdade das Santas</p>
          <h1>Explorar em 3D</h1>
          <p className="lede">{catalog.parcel}. {catalog.disclaimer}</p>
        </div>
        <div className="row">
          <button
            className="btn"
            type="button"
            onClick={() => {
              const section = promoRef.current;
              if (!section) return;
              const header = document.querySelector(".topbar");
              const offset = (header?.getBoundingClientRect().height ?? 80) + 16;
              const top = section.getBoundingClientRect().top + window.scrollY - offset;
              window.scrollTo({ top, behavior: "smooth" });
              promoVideoRef.current?.focus({ preventScroll: true });
            }}
          >
            Ver vídeo promocional completo (1 min)
          </button>
          <button className="btn secondary" type="button" onClick={resetView}>Vista Aérea Global</button>
        </div>
      </div>

      <div className="chips" role="toolbar" aria-label="Categorias">
        <button className={`chip ${category === null ? "active" : ""}`} type="button" onClick={() => setCategory(null)}>Todas</button>
        {CATEGORIES.map((item) => (
          <button key={item} className={`chip cat-${CATEGORY_CLASS[item]} ${category === item ? "active" : ""}`} type="button" onClick={() => setCategory(item)}>
            {item}
          </button>
        ))}
      </div>

      <div className={`explore-stage ${selected ? "with-panel" : ""}`}>
        <div className="explore-viewport" ref={viewportRef}>
          <div
            className={`explore-aerial-stage ${zoom > 1 ? "is-zoomed" : ""}`}
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            <video
              ref={videoRef}
              className="explore-video"
              src={mediaUrl(videoFile)}
              poster={mediaUrl(posterFile)}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              aria-label="Vista aérea fotorrealista do Wake Park de Setúbal"
            />
            <div className="explore-pins">
              {zones.map((zone) => {
                const pin = zone.aerial_pin;
                if (!pin) return null;
                const visible = !category || zone.category === category;
                const side = labelSides[zone.id] ?? LABEL_SIDE[zone.id] ?? "right";
                return (
                  <button
                    key={zone.id}
                    type="button"
                    data-zone={zone.id}
                    className={`aerial-pin cat-${CATEGORY_CLASS[zone.category] ?? "nautica"} side-${side} ${selectedId === zone.id ? "selected" : ""}`}
                    style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                    hidden={!visible}
                    onClick={() => selectZone(zone.id)}
                  >
                    <span className="aerial-pin-dot" />
                    <span className="aerial-pin-label">{(narrow ? PIN_LABELS_NARROW : PIN_LABELS)[zone.id] ?? zone.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="explore-north" aria-label={`Norte, ${north} graus`}>N</div>
          <div className="explore-controls">
            <button type="button" onClick={() => changeZoom(0.35)} aria-label="Aproximar">+</button>
            <button type="button" onClick={() => changeZoom(-0.35)} aria-label="Afastar">−</button>
            <button type="button" onClick={resetView}>Vista Global</button>
            <button type="button" onClick={() => setPlaying((value) => !value)}>
              {playing ? "Pausar vídeo" : "Reproduzir vídeo"}
            </button>
          </div>
        </div>

        {selected && (
          <aside className="explore-panel panel">
            <p className="eyebrow">{selected.code}</p>
            <h2>{selected.name}</h2>
            <p className={`pill cat-${CATEGORY_CLASS[selected.category] ?? "nautica"}`}>{selected.category}</p>
            <p className="scope">{selected.area_label}</p>
            <p className="lede">{selected.short_summary}</p>
            <div className="explore-render">
              <button className="explore-render-open" type="button" onClick={() => setLightbox(true)}>
                <img src={mediaUrl(renders[renderIndex] ?? selected.render_file)} alt={selected.name} />
              </button>
              <button className="btn ghost" type="button" onClick={() => setLightbox(true)}>Ampliar</button>
            </div>
            {renders.length > 1 && (
              <div className="row">
                {renders.map((file, index) => (
                  <button key={file} className={`chip ${index === renderIndex ? "active" : ""}`} type="button" onClick={() => setRenderIndex(index)}>
                    Vista {index + 1}
                  </button>
                ))}
              </div>
            )}
            <ul className="explore-highlights">
              {selected.highlights.map((item) => <li key={item}>{item}</li>)}
            </ul>
            {selected.description_paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {related.length > 0 && (
              <div className="explore-docs">
                <h3>Documentos do arquivo</h3>
                <ul>
                  {related.map((doc) => (
                    <li key={doc.id}>
                      <Link href={`/documentos/${doc.id}`}>{doc.id} · {doc.title}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="row explore-nav">
              <button className="btn ghost" type="button" onClick={() => step(-1)}>Anterior</button>
              <button className="btn ghost" type="button" onClick={() => step(1)}>Seguinte</button>
              <button className="btn" type="button" onClick={resetView}>Voltar à Vista Aérea</button>
            </div>
          </aside>
        )}
      </div>

      <section className="explore-promo panel" id="video-promocional" ref={promoRef}>
        <p className="eyebrow">Vídeo promocional</p>
        <h2>Voo de drone sobre o Wake Park de Setúbal</h2>
        <p className="lede">Versão completa, com a Serra da Arrábida a norte e o Estuário do Rio Sado a sul.</p>
        <video
          ref={promoVideoRef}
          className="explore-promo-video"
          controls
          playsInline
          preload="metadata"
          poster="/api/explore3d/vista-aerea-global.webp"
          tabIndex={0}
        >
          <source src="/api/explore3d/wakepark-drone-promo.mp4" type="video/mp4" />
        </video>
        <div className="row">
          <a className="btn secondary" href="/api/explore3d/wakepark-drone-promo.mp4" download="wakepark-drone-promo.mp4">
            Descarregar vídeo
          </a>
        </div>
      </section>

      {lightbox && selected && (
        <div className="explore-zoom" role="dialog" aria-modal="true" aria-label={selected.name}>
          <img src={mediaUrl(renders[renderIndex] ?? selected.render_file)} alt={selected.name} />
          <button className="btn" type="button" onClick={() => setLightbox(false)}>Fechar</button>
        </div>
      )}
    </div>
  );
}
