/**
 * Huskeliste til de fagansvarlige: publiserte objekter som gjelder i dag, men mangler engelsk eller nordsamisk
 * tittel (uten voksenopplæring og privatskoler), og skrivefeil (grav aksent der det skal være akutt). Hentes av /api/admin/huskeliste og vises på
 * /admin/huskeliste.
 */

/** Typene som skal ha titler på alle språk, i den rekkefølgen de vises */
export const HUSKELISTE_TYPER = [
  { type: "laereplan_lk20", navn: "Læreplaner (LK20)" },
  { type: "fagkode", navn: "Fagkoder" },
  { type: "opplaeringsfag", navn: "Opplæringsfag" },
  { type: "programomraade", navn: "Programområder" },
  { type: "utdanningsprogram", navn: "Utdanningsprogram" },
] as const;

export type HuskelisteRad = {
  /** Typen uten prefiks, for eksempel «fagkode» */
  type: string;
  kode: string;
  /** Bokmålstittelen, eller standardtittelen hvis det ikke finnes noen */
  tittel: string;
  /** Datoen objektet sist ble endret (åååå-mm-dd), eller tom hvis den mangler */
  sistEndret: string;
  manglerEngelsk: boolean;
  manglerNordsamisk: boolean;
};

/** Et ord med grav aksent der norsk har akutt («idè» for «idé»), samme utvalg som kontrollen i grep-jena-fuseki */
export type SkrivefeilRad = {
  kode: string;
  /** Egenskapene ordet står i, for eksempel «tittel og kortform» */
  egenskaper: string;
  /** Språkene, for eksempel «nob nno» (- for tekst uten språk) */
  spraak: string;
  ord: string;
  /** Teksten rundt ordet */
  utdrag: string;
  /** Datoen objektet sist ble endret (åååå-mm-dd), eller tom hvis den mangler */
  sistEndret: string;
};

export type HuskelisteSvar = {
  endepunkt: string;
  hentet: string;
  rader: HuskelisteRad[];
  skrivefeil: SkrivefeilRad[];
};

const AKUTT: Record<string, string> = { è: "é", ì: "í", ù: "ú", ò: "ó", È: "É", Ì: "Í", Ù: "Ú", Ò: "Ó" };

/** Ordet med akutt i stedet for grav aksent: «idè» → «idé», «èn» → «én» */
export function medAkutt(ord: string): string {
  return ord.replace(/[èìùòÈÌÙÒ]/g, (c) => AKUTT[c]);
}
