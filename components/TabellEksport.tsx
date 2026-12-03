"use client";

import { useRef, useState, type ReactNode } from "react";
import { filnavn, raderFraTabell, somCsv, somHtml, somMarkdown, somTsv } from "@/lib/tabellEksport";

/**
 * En tabell med knapper over: last ned som CSV, kopier for Teams (HTML, som Teams limer inn som tabell) og
 * kopier som Markdown. Leser cellene fra tabellen slik den står på siden, så den virker for alle tabeller.
 */
export default function TabellEksport({ navn, children }: { navn: string; children: ReactNode }) {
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
    a.download = `${filnavn(navn)}-${new Date().toISOString().slice(0, 10)}.csv`;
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
      vis("Kopiert. Lim inn i Teams");
    } catch {
      try {
        await navigator.clipboard.writeText(somTsv(r));
        vis("Kopiert som tekst (nettleseren tillot ikke HTML)");
      } catch {
        vis("Klarte ikke å kopiere");
      }
    }
  }

  async function kopierMarkdown() {
    try {
      await navigator.clipboard.writeText(somMarkdown(rader()));
      vis("Kopiert som Markdown");
    } catch {
      vis("Klarte ikke å kopiere");
    }
  }

  const knapp = "border border-border rounded px-2 py-0.5 hover:bg-panel-2";
  return (
    <div ref={ref} className="space-y-1">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button type="button" onClick={lastNed} className={knapp}>
          Last ned CSV
        </button>
        <button type="button" onClick={kopierForTeams} className={knapp} title="Kopierer som HTML-tabell">
          Kopier for Teams
        </button>
        <button type="button" onClick={kopierMarkdown} className={knapp}>
          Kopier som Markdown
        </button>
        <span role="status" className="text-muted">
          {melding}
        </span>
      </div>
      {children}
    </div>
  );
}
