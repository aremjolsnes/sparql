/** Faste prefikser i Grep som appen kjenner. */
export const FIXED_PREFIXES: Record<string, string> = {
  d: "http://psi.udir.no/kl06/",
  u: "http://psi.udir.no/ontologi/kl06/",
  st: "https://data.udir.no/kl06/v201906/status/status_",
  rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  rdfs: "http://www.w3.org/2000/01/rdf-schema#",
  xsd: "http://www.w3.org/2001/XMLSchema#",
};

/**
 * Prefikser som bare Sandkassen bruker (grep-jena-fuseki: ontologi, normalisering og utledning).
 * Settes inn automatisk når Sandkassen er valgt (Endpoint.prefixes), og brukes alltid til å
 * forkorte URI-er i resultatene.
 */
export const SANDBOX_PREFIXES: Record<string, string> = {
  udir: "http://psi.udir.no/ontologi/",
  owl: "http://www.w3.org/2002/07/owl#",
  skos: "http://www.w3.org/2004/02/skos/core#",
  dcterms: "http://purl.org/dc/terms/",
  schema: "https://schema.org/",
  text: "http://jena.apache.org/text#",
  styrk: "http://psi.udir.no/ontologi/styrk08/",
  isco: "http://data.europa.eu/esco/isco/",
  dcat: "http://www.w3.org/ns/dcat#",
  void: "http://rdfs.org/ns/void#",
  nus: "http://psi.udir.no/ontologi/nus/",
  iscedf: "http://data.europa.eu/esco/isced-f/",
  isced2011: "http://psi.udir.no/ontologi/isced2011/",
  esco: "http://data.europa.eu/esco/model#",
  sssom: "https://w3id.org/sssom/",
  semapv: "https://w3id.org/semapv/vocab/",
  case: "https://purl.imsglobal.org/spec/case/v1p0/vocab#",
};

/**
 * Kjente varianter av en prefiks-verdi som betyr «samme ting» på ulike endepunkter.
 * Beta-repoet brukte tidligere `beta-data.udir.no` i status-URI-ene (nå har alle
 * endepunkter `data.udir.no`), men gamle spørringer kan fortsatt ha den varianten
 * deklarert – den byttes da til den endepunktet vil ha.
 * Når spørringen har en av disse deklarert og det valgte endepunktet vil ha en annen,
 * bytter vi den ut (men vi rører aldri en verdi som ikke står på lista).
 */
export const KNOWN_PREFIX_VARIANTS: Record<string, string[]> = {
  st: [
    "https://data.udir.no/kl06/v201906/status/status_",
    "https://beta-data.udir.no/kl06/v201906/status/status_",
  ],
};

/**
 * Fjerner strenger, IRI-er og kommentarer fra en spørring slik at vi kan lete etter
 * prefiks-tokens uten å treffe noe som står inne i en literal.
 */
function stripLiterals(query: string): string {
  return query
    .replace(/<[^<>"{}|\\^`\s]*>/g, " ") // IRI-er (IRIREF: ingen mellomrom, så «?a < 5 … ?b > 1» ikke tas for en IRI)
    .replace(/"""[\s\S]*?"""/g, " ") // trippel-hermetegn
    .replace(/'''[\s\S]*?'''/g, " ")
    .replace(/"(?:\\.|[^"\\])*"/g, " ") // vanlige strenger
    .replace(/'(?:\\.|[^'\\])*'/g, " ")
    .replace(/#[^\n]*/g, " "); // linjekommentarer
}

/** Finner prefikser som allerede er deklarert med en PREFIX-linje. */
function declaredPrefixes(query: string): Set<string> {
  const set = new Set<string>();
  const re = /\bPREFIX\s+([A-Za-z][\w.-]*)\s*:/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(query)) !== null) set.add(m[1]);
  return set;
}

/** Finner prefiks-tokens (`u:` osv.) som er i bruk i spørringen. */
function usedPrefixes(strippedQuery: string): Set<string> {
  const set = new Set<string>();
  // prefiks:lokal-navn – prefikset kan være tomt (":foo"), men det bryr vi oss ikke om her.
  // Lokalnavnet kan også være tomt, som i STR(iscedf:), så vi krever ikke noe etter kolon.
  // Bare kjente prefikser legges til, og strenger/IRI-er/kommentarer er alt fjernet.
  const re = /(?:^|[^\w.-])([A-Za-z][\w.-]*):/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(strippedQuery)) !== null) set.add(m[1]);
  return set;
}

/**
 * Idé 6 (se Docs/ideer-ai-stotte.md): alle kjente prefiks-verdier å forkorte
 * mot – faste prefikser pluss alle kjente varianter (i dag kun de to
 * `st:`-variantene). Uavhengig av hvilket endepunkt resultatet kom fra: alle
 * tre endepunktene er strukturelt like, så det holder å kjenne igjen enhver
 * kjent variant i stedet for å tre inn hvilket endepunkt som faktisk ble
 * brukt.
 */
const SHORTEN_TABLE: [prefix: string, value: string][] = [
  ...Object.entries(FIXED_PREFIXES),
  ...Object.entries(SANDBOX_PREFIXES), // udir: er en del av u:, men den lengste verdien sjekkes først
  ...Object.entries(KNOWN_PREFIX_VARIANTS).flatMap(([p, variants]) =>
    variants.map((v): [string, string] => [p, v]),
  ),
].sort((a, b) => b[1].length - a[1].length); // lengste verdi (mest spesifikk) sjekkes først

/**
 * Forkorter en URI til `prefiks:lokalnavn` for visning, f.eks.
 * `http://psi.udir.no/kl06/NOR01-07` → `d:NOR01-07`. Ren visningsfunksjon –
 * rører ikke selve URI-en (brukt til `href`/CSV som før). Returnerer URI-en
 * uendret hvis ingen kjent prefiks matcher, eller hvis lokalnavnet er tomt.
 */
export function shortenUri(uri: string): string {
  for (const [prefix, value] of SHORTEN_TABLE) {
    if (uri.startsWith(value) && uri.length > value.length) {
      return `${prefix}:${uri.slice(value.length)}`;
    }
  }
  return uri;
}

function escapeRe(s: string): string {
  return s.replace(/[-[\]/{}()*+?.\\^$|]/g, "\\$&");
}

export type PrefixResult = {
  /** Spørringen med manglende / justerte PREFIX-linjer. */
  query: string;
  /** Prefikser som ble lagt til. */
  added: string[];
  /** Prefikser der en deklarert verdi ble byttet til endepunktets variant. */
  adjusted: string[];
};

/**
 * - Setter inn PREFIX-linjer for faste prefikser som brukes men ikke er deklarert.
 * - Bytter ut en deklarert prefiks-verdi som er en kjent variant (se
 *   KNOWN_PREFIX_VARIANTS) med den verdien det valgte endepunktet vil ha.
 * Egendefinerte prefiks-verdier røres aldri.
 *
 * @param overrides prefiks-overstyringer for det valgte endepunktet (Endpoint.prefixes)
 */
export function ensurePrefixes(
  query: string,
  overrides: Record<string, string> = {},
): PrefixResult {
  const effective = { ...FIXED_PREFIXES, ...overrides };
  const added: string[] = [];
  const adjusted: string[] = [];
  let out = query;

  // 1) Bytt ut deklarerte prefikser som er en kjent variant, men ikke den valgte.
  for (const p of Object.keys(KNOWN_PREFIX_VARIANTS)) {
    const want = effective[p];
    if (!want) continue;
    const variants = new Set(KNOWN_PREFIX_VARIANTS[p]);
    const re = new RegExp(`(\\bPREFIX\\s+${escapeRe(p)}\\s*:\\s*)<([^>]*)>`, "i");
    const m = out.match(re);
    if (m && variants.has(m[2]) && m[2] !== want) {
      out = out.replace(re, `$1<${want}>`);
      adjusted.push(p);
    }
  }

  // 2) Sett inn manglende, brukte prefikser.
  const stripped = stripLiterals(out);
  const declared = declaredPrefixes(out);
  const used = usedPrefixes(stripped);
  const missing = Object.keys(effective).filter((p) => used.has(p) && !declared.has(p));
  if (missing.length > 0) {
    const lines = missing.map((p) => `PREFIX ${p}: <${effective[p]}>`);
    out = `${lines.join("\n")}\n${out}`;
    added.push(...missing);
  }

  return { query: out, added, adjusted };
}
