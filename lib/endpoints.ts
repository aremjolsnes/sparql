import { SANDBOX_PREFIXES } from "@/lib/prefixes";

/** En side i dokumentasjonen til et endepunkt: en Markdown-fil i et GitHub-repo. */
export type DocPage = {
  /** Kort navn i adressen: /dokumentasjon?endepunkt=<name>&side=<id> */
  id: string;
  /** Navn i sidemenyen */
  label: string;
  /** Overskrift for gruppen i sidemenyen. Sider med samme gruppe står sammen. */
  group: string;
  /** Rå Markdown-fil som hentes og vises */
  markdownUrl: string;
  /** Siden der filen ligger (GitHub), for lenken «Kilde» og for relative lenker i filen */
  sourceUrl: string;
  /** Andre GitHub-adresser som skal føre hit, for eksempel forsiden til repoet for en README */
  aliases?: string[];
  /** Engelsk navn i sidemenyen (vises med &lang=en) */
  labelEn?: string;
  /** Engelsk overskrift for gruppen i sidemenyen */
  groupEn?: string;
  /** Den engelske utgaven av filen (samme navn med .en.md). Mangler den, vises den norske. */
  markdownUrlEn?: string;
  /** Siden der den engelske filen ligger (GitHub) */
  sourceUrlEn?: string;
};

/** Lager en DocPage for en Markdown-fil på main i et repo under github.com/aremjolsnes. */
function githubSide(
  side: Pick<DocPage, "id" | "label" | "group" | "labelEn" | "groupEn">,
  repo: string,
  fil: string,
): DocPage {
  const repoUrl = `https://github.com/aremjolsnes/${repo}`;
  // Den engelske utgaven ligger ved siden av den norske, så relative lenker og bilder virker likt
  const filEn = fil.replace(/\.md$/, ".en.md");
  return {
    ...side,
    markdownUrl: `https://raw.githubusercontent.com/aremjolsnes/${repo}/refs/heads/main/${fil}`,
    sourceUrl: `${repoUrl}/blob/main/${fil}`,
    markdownUrlEn: `https://raw.githubusercontent.com/aremjolsnes/${repo}/refs/heads/main/${filEn}`,
    sourceUrlEn: `${repoUrl}/blob/main/${filEn}`,
    // README-en er forsiden til repoet, så lenker til repoet skal føre til den
    aliases: fil === "README.md" ? [repoUrl] : undefined,
  };
}

const SANDKASSEN = { group: "Sandkassen", groupEn: "The sandbox" };
const ONTOLOGIEN = { group: "Ontologien", groupEn: "The ontology" };
const KOBLINGER = { group: "Koblede kunnskapsgrafer", groupEn: "Linked knowledge graphs" };
const LAEREPLAN_PROMPT = { group: "Anvendelse: laereplan-prompt", groupEn: "Application: laereplan-prompt" };

export type Endpoint = {
  /** Visningsnavn i nedtrekksmenyen */
  name: string;
  /** Full URL til query-endepunktet */
  url: string;
  /** Innebygde endepunkter kan ikke fjernes i UI-et */
  builtin?: boolean;
  /**
   * Ekstra prefikser for dette endepunktet, eller overstyringer av FIXED_PREFIXES. Slås sammen
   * med de faste i ensurePrefixes, så brukeren kan skrive `udir:` osv. uten PREFIX-linje.
   * Sandkassen bruker det til sine egne navnerom (udir:, owl:, skos:, dcterms:, schema:, text:, styrk:, isco:, dcat:, void:, nus:, iscedf:, isced2011:, esco:, sssom:, semapv:).
   */
  prefixes?: Record<string, string>;
  /**
   * Brukerdokumentasjon for endepunktet, som en liten wiki. Når den finnes, vises et ikon i topplinjen
   * som åpner /dokumentasjon?endepunkt=<name>. Sidene er Markdown-filer som ligger i sine egne repoer
   * på GitHub og hentes derfra. Lenker mellom sidene skrives som vanlige GitHub-lenker i filene, og
   * gjøres om til lenker innenfor wikien når de vises her.
   */
  docs?: {
    /** Navn på wikien, vist i topplinjen og over sidemenyen */
    title: string;
    /** Engelsk navn på wikien (vises med &lang=en) */
    titleEn?: string;
    /** Sidene. Den første er forsiden. */
    pages: DocPage[];
  };
};

/**
 * Innebygde endepunkter. Test/QA er utelatt med vilje – de er kun nåbare via Udir-VPN.
 * Beta kjører Jena Fuseki; Prod kjører GraphDB fram til Fuseki-byttet 9. november 2026.
 * Sandkassen er Fuseki på Fly.io med samme data pluss ontologi og normalisering.
 */
export const BUILTIN_ENDPOINTS: Endpoint[] = [
  {
    name: "Beta",
    url: "https://sparql-beta-data.udir.no/repositories/201906",
    builtin: true,
  },
  {
    name: "Prod",
    url: "https://sparql-data.udir.no/repositories/201906",
    builtin: true,
  },
  {
    // Grep-sandkassen (repo aremjolsnes/grep-jena-fuseki): Prod-dumpen lastet inn nattlig, med
    // ontologi og normaliserte grafer. Fly-maskinen stopper ved inaktivitet, så første spørring
    // etter en pause kan bruke 10–20 sekunder ekstra på oppstart.
    name: "Sandkassen",
    url: "https://grep-fuseki-v3.fly.dev/ds/query",
    builtin: true,
    prefixes: SANDBOX_PREFIXES,
    docs: {
      title: "Sandkassen: Dokumentasjon",
      titleEn: "The sandbox: Documentation",
      pages: [
        githubSide(
          { id: "bruk", label: "Brukerveiledning", labelEn: "User guide", ...SANDKASSEN },
          "grep-jena-fuseki",
          "docs/bruk.md",
        ),
        githubSide(
          { id: "drift", label: "Drift og oppsett", labelEn: "Operations and setup", ...SANDKASSEN },
          "grep-jena-fuseki",
          "README.md",
        ),
        githubSide(
          { id: "ontologi", label: "Hva den er", labelEn: "What it is", ...ONTOLOGIEN },
          "grep-jena-fuseki",
          "docs/ontologi/oversikt.md",
        ),
        githubSide(
          { id: "ontologi-klasser", label: "Klasser og egenskaper", labelEn: "Classes and properties", ...ONTOLOGIEN },
          "grep-jena-fuseki",
          "docs/ontologi/klasser-og-egenskaper.md",
        ),
        githubSide(
          { id: "ontologi-sporringer", label: "Bruk i spørringer", labelEn: "Use in queries", ...ONTOLOGIEN },
          "grep-jena-fuseki",
          "docs/ontologi/sporringer.md",
        ),
        githubSide(
          { id: "ontologi-utledning", label: "Utledning (R1–R5)", labelEn: "Inference (R1–R5)", ...ONTOLOGIEN },
          "grep-jena-fuseki",
          "docs/ontologi/utledning.md",
        ),
        githubSide(
          { id: "ontologi-begrepssystemer", label: "Begrepssystemer (SKOS)", labelEn: "Concept schemes (SKOS)", ...ONTOLOGIEN },
          "grep-jena-fuseki",
          "docs/ontologi/begrepssystemer.md",
        ),
        githubSide(
          { id: "koblinger", label: "Oversikt", labelEn: "Overview", ...KOBLINGER },
          "grep-jena-fuseki",
          "docs/koblinger/oversikt.md",
        ),
        githubSide(
          { id: "koblinger-styrk", label: "Yrker: STYRK-08 og ISCO-08", labelEn: "Occupations: STYRK-08 and ISCO-08", ...KOBLINGER },
          "grep-jena-fuseki",
          "docs/koblinger/styrk.md",
        ),
        githubSide(
          { id: "koblinger-esco", label: "ESCO: yrker og ferdigheter", labelEn: "ESCO: occupations and skills", ...KOBLINGER },
          "grep-jena-fuseki",
          "docs/koblinger/esco.md",
        ),
        githubSide(
          { id: "koblinger-km-esco", label: "Kompetansemål og ESCO", labelEn: "Competence aims and ESCO", ...KOBLINGER },
          "grep-jena-fuseki",
          "docs/koblinger/km-esco.md",
        ),
        githubSide(
          { id: "koblinger-nus", label: "Utdanninger: NUS og ISCED", labelEn: "Education: NUS and ISCED", ...KOBLINGER },
          "grep-jena-fuseki",
          "docs/koblinger/nus.md",
        ),
        githubSide(
          { id: "laereplan-prompt", label: "Oversikt", labelEn: "Overview", ...LAEREPLAN_PROMPT },
          "laereplan-prompt",
          "README.md",
        ),
        githubSide(
          { id: "laereplan-prompt-demo", label: "Demomanus", labelEn: "Demo script", ...LAEREPLAN_PROMPT },
          "laereplan-prompt",
          "docs/demomanus.md",
        ),
        githubSide(
          { id: "laereplan-prompt-oeving", label: "Øving", labelEn: "Rehearsal", ...LAEREPLAN_PROMPT },
          "laereplan-prompt",
          "docs/oeving.md",
        ),
        githubSide(
          { id: "laereplan-prompt-kostnad", label: "Kostnad", labelEn: "Cost", ...LAEREPLAN_PROMPT },
          "laereplan-prompt",
          "docs/kostnad.md",
        ),
      ],
    },
  },
];

export const DEFAULT_ENDPOINT_NAME = "Beta";

/** Antall rader per side i visningen. */
export const PAGE_SIZE = 1000;
