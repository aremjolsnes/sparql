/**
 * Gjør om en tabell (første rad er overskriften) til CSV, Markdown, HTML og tabulatorseparert tekst,
 * for nedlasting og for å kopiere tabellen til Teams, Excel eller et Markdown-dokument.
 */

export type Rader = string[][];

/** Det som skal holdes utenfor eksporten: knapper, ikoner, «ingen rader»-rader og lignende */
export const IKKE_EKSPORT = "data-ikke-eksport";

/**
 * Teksten i hver celle i en HTML-tabell, rad for rad (thead og tbody). Rader, celler og deler av celler
 * merket med data-ikke-eksport hoppes over, og det gjør også kolonner der overskriften er tom (knapper).
 */
export function raderFraTabell(tabell: HTMLTableElement): Rader {
  const tekst = (celle: HTMLTableCellElement) => {
    const kopi = celle.cloneNode(true) as HTMLElement;
    kopi.querySelectorAll(`[${IKKE_EKSPORT}], button`).forEach((e) => e.remove());
    return (kopi.textContent ?? "").replace(/\s+/g, " ").trim();
  };
  const rader = Array.from(tabell.rows)
    .filter((rad) => !rad.hasAttribute(IKKE_EKSPORT))
    .map((rad) => Array.from(rad.cells).filter((c) => !c.hasAttribute(IKKE_EKSPORT)).map(tekst));
  const tomme = new Set((rader[0] ?? []).flatMap((v, i) => (v === "" ? [i] : [])));
  return tomme.size ? rader.map((r) => r.filter((_, i) => !tomme.has(i))) : rader;
}

/** CSV med semikolon og byte-order-merke, som Excel med norsk oppsett åpner riktig som UTF-8 */
export function somCsv(rader: Rader): string {
  const felt = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return String.fromCharCode(0xfeff) + rader.map((r) => r.map(felt).join(";")).join("\r\n");
}

/** Markdown-tabell (GitHub-varianten) */
export function somMarkdown(rader: Rader): string {
  if (rader.length === 0) return "";
  const felt = (v: string) => v.replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
  const linje = (r: string[]) => `| ${r.map(felt).join(" | ")} |`;
  const [hode, ...resten] = rader;
  return [linje(hode), `| ${hode.map(() => "---").join(" | ")} |`, ...resten.map(linje)].join("\n");
}

/** Tabulatorseparert: limes inn i Excel som kolonner, og er reserven når HTML ikke kan kopieres */
export function somTsv(rader: Rader): string {
  return rader.map((r) => r.map((v) => v.replace(/[\t\n]/g, " ")).join("\t")).join("\n");
}

/** HTML med stilen på hvert element, fordi Teams og Outlook fjerner klasser og stilark ved innliming */
export function somHtml(rader: Rader): string {
  const esc = (v: string) =>
    v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const kant = "border:1px solid #999;padding:4px 8px;text-align:left;vertical-align:top";
  const [hode, ...resten] = rader;
  const th = (hode ?? []).map((v) => `<th style="${kant};background:#eee">${esc(v)}</th>`).join("");
  const tr = resten.map((r) => `<tr>${r.map((v) => `<td style="${kant}">${esc(v)}</td>`).join("")}</tr>`);
  return `<table style="border-collapse:collapse"><thead><tr>${th}</tr></thead><tbody>${tr.join("")}</tbody></table>`;
}

/** Trygt filnavn: «Avvik: Publisert peker på utgått» → «avvik-publisert-peker-pa-utgatt» */
export function filnavn(tittel: string): string {
  return (
    tittel
      .toLowerCase()
      .replace(/æ/g, "ae")
      .replace(/ø/g, "o")
      .replace(/å/g, "a")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "tabell"
  );
}
