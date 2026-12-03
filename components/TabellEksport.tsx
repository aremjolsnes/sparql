"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
    meny: "Last ned som …",
    csv: "CSV-fil",
    csvTittel: "Med semikolon, som Excel med norsk oppsett åpner riktig",
    teams: "Teams (kopierer tabellen)",
    teamsTittel: "Kopierer som HTML-tabell, som Teams, Outlook og Word limer inn som tabell (og Excel som kolonner)",
    md: "Markdown (kopierer tabellen)",
    mdTittel: "Til GitHub, Obsidian og lignende. Teams viser ikke Markdown-tabeller",
    kopiertTeams: "Kopiert. Lim inn i Teams",
    kopiertTekst: "Kopiert som tekst (nettleseren tillot ikke HTML)",
    kopiertMd: "Kopiert som Markdown",
    feil: "Klarte ikke å kopiere",
  },
  en: {
    meny: "Download as …",
    csv: "CSV file",
    csvTittel: "Semicolon-separated, which Excel with Norwegian settings opens correctly",
    teams: "Teams (copies the table)",
    teamsTittel: "Copies as an HTML table, which Teams, Outlook and Word paste as a table (and Excel as columns)",
    md: "Markdown (copies the table)",
    mdTittel: "For GitHub, Obsidian and the like. Teams does not show Markdown tables",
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
  const [aapen, setAapen] = useState(false);
  const menyRef = useRef<HTMLDivElement>(null);

  // Lukkes ved klikk utenfor og med Escape
  useEffect(() => {
    if (!aapen) return;
    const klikk = (e: MouseEvent) => {
      if (menyRef.current && !menyRef.current.contains(e.target as Node)) setAapen(false);
    };
    const tast = (e: KeyboardEvent) => e.key === "Escape" && setAapen(false);
    document.addEventListener("mousedown", klikk);
    document.addEventListener("keydown", tast);
    return () => {
      document.removeEventListener("mousedown", klikk);
      document.removeEventListener("keydown", tast);
    };
  }, [aapen]);

  /** Kjører valget og lukker menyen */
  function velg(handling: () => void) {
    setAapen(false);
    handling();
  }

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

  const valg = "block w-full text-left px-3 py-1.5 hover:bg-panel-2 whitespace-nowrap";
  return (
    <div ref={ref} className="space-y-1">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div ref={menyRef} className="relative">
          <button
            type="button"
            onClick={() => setAapen(!aapen)}
            aria-haspopup="menu"
            aria-expanded={aapen}
            className="border border-border rounded px-2 py-0.5 hover:bg-panel-2"
          >
            {t.meny} ▾
          </button>
          {aapen && (
            <div
              role="menu"
              className="absolute left-0 top-full mt-1 z-40 border border-border rounded bg-panel shadow-xl py-1"
            >
              <button type="button" role="menuitem" onClick={() => velg(lastNed)} className={valg} title={t.csvTittel}>
                {t.csv}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => velg(kopierForTeams)}
                className={valg}
                title={t.teamsTittel}
              >
                {t.teams}
              </button>
              <button type="button" role="menuitem" onClick={() => velg(kopierMarkdown)} className={valg} title={t.mdTittel}>
                {t.md}
              </button>
            </div>
          )}
        </div>
        <span role="status" className="text-muted">
          {melding}
        </span>
      </div>
      {children}
    </div>
  );
}
