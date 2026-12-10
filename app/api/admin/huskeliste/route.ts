import { NextRequest } from "next/server";
import { requireAdmin, adminConfigured } from "@/lib/supabase/admin";
import { HUSKELISTE_TYPER, type HuskelisteRad, type HuskelisteSvar, type SkrivefeilRad } from "@/lib/huskeliste";

export const runtime = "nodejs";

/**
 * Huskeliste til de fagansvarlige: publiserte objekter som gjelder i dag, men mangler engelsk eller
 * nordsamisk tittel (ikke et avvik i dataene, men oversettelser som gjenstår), og skrivefeil: grav aksent
 * der det skal være akutt, samme spørring som kontrollen i grep-jena-fuseki/scripts/nattlig-innlasting.sh. Hentes fra Grep-sandkassen
 * (grep-jena-fuseki), som lastes inn hver natt, så svaret bufres en time.
 *
 * LK06 er holdt utenfor (udir:revisjon udir:LK06 i urn:graph:utledet): det er historie. Fagkoder,
 * programområder og opplæringsfag hører til begge revisjonene og har ingen revisjon. Voksenopplæring (fagkoder
 * med V i 4. posisjon, eller merkelappen for_voksenopplaering) og privatskoler (for_privatskoler) er også holdt
 * utenfor. Sist endret er den nyeste u:sist-endret, fordi noen objekter i Udirs data har to (kjent feil).
 */
const ENDEPUNKT = process.env.SANDKASSE_URL || "https://grep-fuseki-v3.fly.dev/ds/query";

const SPORRING = `
PREFIX u: <http://psi.udir.no/ontologi/kl06/>
PREFIX d: <http://psi.udir.no/kl06/>
PREFIX udir: <http://psi.udir.no/ontologi/>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
SELECT ?type ?kode (SAMPLE(?nb) AS ?tittel) (SUBSTR(STR(MAX(?endret)), 1, 10) AS ?sistEndret) ?manglerEng ?manglerSme WHERE {
  VALUES ?type { ${HUSKELISTE_TYPER.map((t) => `u:${t.type}`).join(" ")} }
  GRAPH <urn:graph:grep> {
    ?s a ?type ; u:kode ?kode ; u:status <https://data.udir.no/kl06/v201906/status/status_publisert> .
    OPTIONAL { ?s u:gyldig-til ?til }
    OPTIONAL { ?s u:sist-endret ?endret }
    OPTIONAL { ?s u:tittel ?nb FILTER(LANG(?nb) IN ("nob", "default", "")) }
    FILTER(!(?type = u:fagkode && SUBSTR(?kode, 4, 1) = "V"))
    FILTER NOT EXISTS { ?s u:merkelapper d:for_voksenopplaering }
    FILTER NOT EXISTS { ?s u:merkelapper d:for_privatskoler }
  }
  FILTER(!BOUND(?til) || xsd:date(SUBSTR(STR(?til), 1, 10)) >= xsd:date(SUBSTR(STR(NOW()), 1, 10)))
  FILTER NOT EXISTS { GRAPH <urn:graph:utledet> { ?s udir:revisjon udir:LK06 } }
  BIND(NOT EXISTS { GRAPH <urn:graph:grep> { ?s u:tittel ?e FILTER(LANG(?e) = "eng") } } AS ?manglerEng)
  BIND(NOT EXISTS { GRAPH <urn:graph:grep> { ?s u:tittel ?n FILTER(LANG(?n) = "sme") } } AS ?manglerSme)
  FILTER(?manglerEng || ?manglerSme)
} GROUP BY ?type ?kode ?manglerEng ?manglerSme ORDER BY ?type ?kode
`;

/**
 * Grav aksent der det skal være akutt («idè» for «idé»). è, ì og ù overalt, ò bare utenfor nynorsk (Nynorskordboka
 * tillater òg, ròte, hòl; default er ofte en kopi av nno), à er utelatt («4 à 5»). Ikke utgått, ikke LK06.
 */
const SKRIVEFEIL = `
PREFIX u: <http://psi.udir.no/ontologi/kl06/>
PREFIX udir: <http://psi.udir.no/ontologi/>
SELECT ?k (GROUP_CONCAT(DISTINCT ?e; separator=" og ") AS ?egenskaper) (GROUP_CONCAT(DISTINCT ?spraak; separator=" ") AS ?spraakene) ?ord (SAMPLE(?utdrag0) AS ?utdrag) (SUBSTR(STR(MAX(?endret)), 1, 10) AS ?sistEndret) WHERE {
  GRAPH <urn:graph:grep> {
    ?s ?p ?t
    FILTER(isLiteral(?t) && DATATYPE(?t) IN (<http://www.w3.org/1999/02/22-rdf-syntax-ns#langString>, <http://www.w3.org/2001/XMLSchema#string>))
    FILTER(REGEX(STR(?t), "[èìùÈÌÙòÒ]"))
    FILTER NOT EXISTS { ?s u:status <https://data.udir.no/kl06/v201906/status/status_utgaatt> }
    OPTIONAL { ?s u:kode ?kode }
    OPTIONAL { ?s u:sist-endret ?endret }
  }
  FILTER NOT EXISTS { GRAPH <urn:graph:utledet> { ?s udir:revisjon udir:LK06 } }
  BIND(IF(LANG(?t) = "", "-", LANG(?t)) AS ?spraak)
  BIND(IF(?spraak IN ("nob", "eng", "sme", "-"), "[èìùÈÌÙòÒ]", "[èìùÈÌÙ]") AS ?klasse)
  BIND(CONCAT('[^ ,.;:!?()"]*', ?klasse, '[^ ,.;:!?()"]*') AS ?ordmonster)
  BIND(REPLACE(REPLACE(STR(?t), "<[^>]*>", " "), '[\\\\s"]+', " ") AS ?linje)
  FILTER(REGEX(?linje, ?klasse))
  BIND(REPLACE(?linje, CONCAT("^.*?(", ?ordmonster, ").*$"), "$1", "s") AS ?ord)
  BIND(REPLACE(?linje, CONCAT("^.*?(.{0,40})(", ?ordmonster, ")(.{0,40}).*$"), "…$1$2$3…", "s") AS ?utdrag0)
  BIND(COALESCE(?kode, STR(?s)) AS ?k)
  BIND(STRAFTER(STR(?p), "kl06/") AS ?e)
} GROUP BY ?k ?ord ORDER BY ?k ?ord
`;

type Binding = Record<string, { value: string } | undefined>;

/** SELECT mot sandkassen. Sandkassen lastes inn om natten, så svaret bufres en time (også POST, med force-cache). */
async function sporr(sporring: string): Promise<Binding[]> {
  const res = await fetch(ENDEPUNKT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/sparql-results+json",
    },
    body: new URLSearchParams({ query: sporring }),
    cache: "force-cache",
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`Sandkassen svarte ${res.status}.`);
  const json = (await res.json()) as { results: { bindings: Binding[] } };
  return json.results.bindings;
}

export async function GET(req: NextRequest) {
  if (!adminConfigured()) {
    return Response.json({ error: "Supabase er ikke konfigurert på serveren." }, { status: 503 });
  }
  const caller = await requireAdmin(req);
  if (caller instanceof Response) return caller;

  let titler: Binding[], feil: Binding[];
  try {
    [titler, feil] = await Promise.all([sporr(SPORRING), sporr(SKRIVEFEIL)]);
  } catch (e) {
    return Response.json(
      { error: `Fikk ikke svar fra sandkassen: ${(e as Error).message}` },
      { status: 502 },
    );
  }

  const rader: HuskelisteRad[] = titler.map((b) => ({
    type: (b.type?.value ?? "").replace("http://psi.udir.no/ontologi/kl06/", ""),
    kode: b.kode?.value ?? "",
    tittel: (b.tittel?.value ?? "").trim(),
    sistEndret: b.sistEndret?.value ?? "",
    manglerEngelsk: b.manglerEng?.value === "true",
    manglerNordsamisk: b.manglerSme?.value === "true",
  }));
  const skrivefeil: SkrivefeilRad[] = feil.map((b) => ({
    kode: b.k?.value ?? "",
    egenskaper: b.egenskaper?.value ?? "",
    // default er som regel en kopi av nob eller nno, så den vises bare når den er alene
    spraak: (b.spraakene?.value ?? "").split(" ").filter((x, _, alle) => x !== "default" || alle.length === 1).join(" "),
    ord: b.ord?.value ?? "",
    utdrag: (b.utdrag?.value ?? "").replace(/\s+/g, " ").trim(),
    sistEndret: b.sistEndret?.value ?? "",
  }));

  const svar: HuskelisteSvar = { endepunkt: ENDEPUNKT, hentet: new Date().toISOString(), rader, skrivefeil };
  return Response.json(svar);
}
