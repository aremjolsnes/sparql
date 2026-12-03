/**
 * Huskeliste til de fagansvarlige: publiserte objekter som gjelder i dag, men mangler engelsk eller nordsamisk
 * tittel. Hentes av /api/admin/huskeliste og vises på /admin/huskeliste.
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
  manglerEngelsk: boolean;
  manglerNordsamisk: boolean;
};

export type HuskelisteSvar = { endepunkt: string; hentet: string; rader: HuskelisteRad[] };
