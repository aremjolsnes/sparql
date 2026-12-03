import { NextRequest } from "next/server";
import { requireAdmin, adminConfigured } from "@/lib/supabase/admin";
import { HUSKELISTE_TYPER, type HuskelisteRad, type HuskelisteSvar } from "@/lib/huskeliste";

export const runtime = "nodejs";

/**
 * Huskeliste til de fagansvarlige: publiserte objekter som gjelder i dag, men mangler engelsk eller
 * nordsamisk tittel. Ikke et avvik i dataene, men oversettelser som gjenstår. Hentes fra Grep-sandkassen
 * (grep-jena-fuseki), som lastes inn hver natt, så svaret bufres en time.
 *
 * LK06 er holdt utenfor (udir:revisjon udir:LK06 i urn:graph:utledet): det er historie. Fagkoder,
 * programområder og opplæringsfag hører til begge revisjonene og har ingen revisjon.
 */
const ENDEPUNKT = process.env.SANDKASSE_URL || "https://grep-fuseki-v3.fly.dev/ds/query";

const SPORRING = `
PREFIX u: <http://psi.udir.no/ontologi/kl06/>
PREFIX udir: <http://psi.udir.no/ontologi/>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
SELECT ?type ?kode (SAMPLE(?nb) AS ?tittel) ?manglerEng ?manglerSme WHERE {
  VALUES ?type { ${HUSKELISTE_TYPER.map((t) => `u:${t.type}`).join(" ")} }
  GRAPH <urn:graph:grep> {
    ?s a ?type ; u:kode ?kode ; u:status <https://data.udir.no/kl06/v201906/status/status_publisert> .
    OPTIONAL { ?s u:gyldig-til ?til }
    OPTIONAL { ?s u:tittel ?nb FILTER(LANG(?nb) IN ("nob", "default", "")) }
  }
  FILTER(!BOUND(?til) || xsd:date(SUBSTR(STR(?til), 1, 10)) >= xsd:date(SUBSTR(STR(NOW()), 1, 10)))
  FILTER NOT EXISTS { GRAPH <urn:graph:utledet> { ?s udir:revisjon udir:LK06 } }
  BIND(NOT EXISTS { GRAPH <urn:graph:grep> { ?s u:tittel ?e FILTER(LANG(?e) = "eng") } } AS ?manglerEng)
  BIND(NOT EXISTS { GRAPH <urn:graph:grep> { ?s u:tittel ?n FILTER(LANG(?n) = "sme") } } AS ?manglerSme)
  FILTER(?manglerEng || ?manglerSme)
} GROUP BY ?type ?kode ?manglerEng ?manglerSme ORDER BY ?type ?kode
`;

type Binding = Record<string, { value: string } | undefined>;

export async function GET(req: NextRequest) {
  if (!adminConfigured()) {
    return Response.json({ error: "Supabase er ikke konfigurert på serveren." }, { status: 503 });
  }
  const caller = await requireAdmin(req);
  if (caller instanceof Response) return caller;

  let res: Response;
  try {
    res = await fetch(ENDEPUNKT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/sparql-results+json",
      },
      body: new URLSearchParams({ query: SPORRING }),
      // Sandkassen lastes inn om natten, så svaret bufres en time (også POST, med force-cache)
      cache: "force-cache",
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(90_000),
    });
  } catch (e) {
    return Response.json(
      { error: `Fikk ikke svar fra sandkassen: ${(e as Error).message}` },
      { status: 502 },
    );
  }
  if (!res.ok) {
    return Response.json({ error: `Sandkassen svarte ${res.status}.` }, { status: 502 });
  }

  const json = (await res.json()) as { results: { bindings: Binding[] } };
  const rader: HuskelisteRad[] = json.results.bindings.map((b) => ({
    type: (b.type?.value ?? "").replace("http://psi.udir.no/ontologi/kl06/", ""),
    kode: b.kode?.value ?? "",
    tittel: (b.tittel?.value ?? "").trim(),
    manglerEngelsk: b.manglerEng?.value === "true",
    manglerNordsamisk: b.manglerSme?.value === "true",
  }));

  const svar: HuskelisteSvar = { endepunkt: ENDEPUNKT, hentet: new Date().toISOString(), rader };
  return Response.json(svar);
}
