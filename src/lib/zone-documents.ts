import type { ExploreZone } from "./explore3d";

const ARCHIVE_SOURCES = ["P21", "P22"];

/** Archive documents cited by a zone, plus the implantation plan and the archived descriptive memory. */
export function relatedDocumentIds(zone: ExploreZone): string[] {
  const text = [zone.name, zone.short_summary, zone.area_label, ...zone.highlights, ...zone.description_paragraphs]
    .join(" ")
    .toLowerCase();
  const ids = new Set(ARCHIVE_SOURCES);
  if (/\bdia\b/.test(text)) ids.add("P07");
  if (text.includes("protocolo")) ids.add("P02");
  if (text.includes("declaração") || text.includes("declaracao")) ids.add("P14");
  if (text.includes("julho de 2025") || text.includes("memória")) ids.add("P21");
  if (text.includes("planta") || text.includes("lt-08")) ids.add("P22");
  return [...ids];
}
