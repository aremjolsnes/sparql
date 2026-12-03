"use client";

import { useRef, useState, type ReactNode } from "react";
import { filnavn, raderFraTabell, somCsv, somHtml, somMarkdown, somTsv } from "@/lib/tabellEksport";

/** Nærmeste overskrift (h1–h4) før elementet på siden, til filnavnet */
function overskriftFoer(el: HTMLElement): string {
  let funnet = "";
  for (const h of Array.from(document.querySelectorAll("h1, h2, h3, h4"))) {
    if (h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) funnet = h.textContent ?? "";
  }
  return funnet.replace(/\(\d+\)\s*$/, "").trim(); // uten antallet i parentes
}

const TEKST = {
  nb: {
    csv: "Last ned CSV",
    teams: "Kopier for Teams",
    teamsTittel: "Kopierer som HTML-tabell, som Teams, Outlook og Word limer inn som tabell (og Excel som kolonner)",
    md: "Kopier som Markdown",
    kopiertTeams: "Kopiert. Lim inn i Teams",
    kopiertTekst: "Kopiert som tekst (nettleseren tillot ikke HTML)",
    kopiertMd: "Kopiert som Markdown",
    feil: "Klarte ikke å kopiere",
  },
  en: {
    csv: "Download CSV",
    teams: "Copy for Teams",
    teamsTittel: "Copies as an HTML table, which Teams, Outlook and Word paste as a table (and Excel as columns)",
    md: "Copy as Markdown",
    kopiertTeams: "Copied. Paste into Teams",
    kopiertTekst: "Copied as text (the browser did not allow HTML)",
    kopiertMd: "Copied as Markdown",
    feil: "Could not copy",
  },
};

/**
 * En tabell med knapper over: last ned som CSV, kopier for Teams (HTML, som Teams limer inn som tabell) og
 * kopier som Markdown. Leser cellene fra tabellen slik den står på siden, så den virker for alle tabeller
 * (se data-ikke-eksport i lib/tabellEksport.ts). Filnavnet er navn, med overskriften over tabellen etter
 * når medOverskrift er satt.
 */
export default function TabellEksport({
  navn,
  medOverskrift = false,
  en = false,
  children,
}: {
  navn: string;
  medOverskrift?: boolean;
  en?: boolean;
  children: ReactNode;
}) {
  const t = TEKST[en ? "en" : "nb"];
  const ref = useRef<HTMLDivElement>(null);
  const [melding, setMelding] = useState("");

  function rader() {
    const tabell = ref.current?.querySelector("table");
    return tabell ? raderFraTabell(tabell) : [];
  }

  function vis(tekst: string) {
    setMelding(tekst);
    setTimeout(() => setMelding(""), 2500);
  }

  function lastNed() {
    const blob = new Blob([somCsv(rader())], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const overskrift = medOverskrift && ref.current ? overskriftFoer(ref.current) : "";
    a.download = `${filnavn(overskrift ? `${navn} ${overskrift}` : navn)}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function kopierForTeams() {
    const r = rader();
    try {
      // HTML for Teams, Outlook og Word; tabulatorseparert tekst for Excel og steder som bare tar ren tekst
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([somHtml(r)], { type: "text/html" }),
          "text/plain": new Blob([somTsv(r)], { type: "text/plain" }),
        }),
      ]);
      vis(t.kopiertTeams);
    } catch {
      try {
        await navigator.clipboard.writeText(somTsv(r));
        vis(t.kopiertTekst);
      } catch {
        vis(t.feil);
      }
    }
  }

  async function kopierMarkdown() {
    try {
      await navigator.clipboard.writeText(somMarkdown(rader()));
      vis(t.kopiertMd);
    } catch {
      vis(t.feil);
    }
  }

  const knapp = "border border-border rounded px-2 py-0.5 hover:bg-panel-2";
  return (
    <div ref={ref} className="space-y-1">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button type="button" onClick={lastNed} className={knapp}>
          {t.csv}
        </button>
        <button type="button" onClick={kopierForTeams} className={knapp} title={t.teamsTittel}>
          {t.teams}
        </button>
        <button type="button" onClick={kopierMarkdown} className={knapp}>
          {t.md}
        </button>
        <span role="status" className="text-muted">
          {melding}
        </span>
      </div>
      {children}
    </div>
  );
}
