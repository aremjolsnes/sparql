import {
  UUID,
  dokumentLenke,
  hentDokumenter,
  hentElementtyper,
  hentPakke,
  medPakkeLenke,
  pakkeFor,
} from "@/lib/case";

export const runtime = "nodejs";

/**
 * CASE 1.1 (1EdTech) for LK20-læreplanene i Grep-sandkassen. Bare lesing (GET).
 *
 *   /ims/case/v1p1/CFDocuments                alle læreplanene (limit og offset støttes)
 *   /ims/case/v1p1/CFDocuments/{id}           én læreplan
 *   /ims/case/v1p1/CFPackages/{id}            hele læreplanen
 *   /ims/case/v1p1/CFItems/{id}               ett kompetansemålsett, kompetansemål eller kjerneelement
 *   /ims/case/v1p1/CFItemAssociations/{id}    elementet og koblingene til og fra det i læreplanen
 *   /ims/case/v1p1/CFAssociations/{id}        én kobling
 *   /ims/case/v1p1/CFItemTypes/{id}           én elementtype (som CFItemTypeSet)
 *
 * Dataene lages av scripts/lag-case.py i grep-jena-fuseki. Se docs/koblinger/case.md der.
 */

const HODER = {
  "Access-Control-Allow-Origin": "*",
  // Dataene endres én gang i døgnet. CDN-et svarer fra mellomlageret og henter nytt i bakgrunnen.
  "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
};

function svar(data: unknown) {
  return Response.json(data, { headers: HODER });
}

/** Feilsvar i CASE-formatet (imsx_StatusInfo). */
function feil(status: number, kodeMinor: string, beskrivelse: string) {
  return Response.json(
    {
      imsx_codeMajor: "failure",
      imsx_severity: "error",
      imsx_description: beskrivelse,
      imsx_codeMinor: {
        imsx_codeMinorField: [{ imsx_codeMinorFieldName: "sourcedId", imsx_codeMinorFieldValue: kodeMinor }],
      },
    },
    { status, headers: { ...HODER, "Cache-Control": "public, s-maxage=300" } },
  );
}

const ukjent = (id: string) => feil(404, "unknownobject", `Fant ikke ${id}.`);

function tall(verdi: string | null, standard: number) {
  const n = Number(verdi);
  return verdi !== null && Number.isInteger(n) && n >= 0 ? n : standard;
}

export async function GET(request: Request, ctx: RouteContext<"/ims/case/v1p1/[...sti]">) {
  const { sti } = await ctx.params;
  const url = new URL(request.url);
  const base = `${url.origin}/ims/case/v1p1`;
  const [ressurs, id, ...rest] = sti;

  try {
    if (ressurs === "CFDocuments" && id === undefined) {
      const alle = (await hentDokumenter())?.CFDocuments ?? [];
      const offset = tall(url.searchParams.get("offset"), 0);
      const limit = tall(url.searchParams.get("limit"), alle.length);
      return svar({ CFDocuments: alle.slice(offset, offset + limit).map((d) => medPakkeLenke(d, base)) });
    }

    if (id === undefined || rest.length > 0) return feil(404, "unknownobject", "Ukjent adresse.");
    if (!UUID.test(id)) return feil(400, "invalid_sourcedId", `${id} er ikke en UUID.`);

    switch (ressurs) {
      case "CFPackages": {
        const p = await hentPakke(id);
        return p ? svar(p) : ukjent(id);
      }
      case "CFDocuments": {
        const p = await hentPakke(id);
        return p ? svar(medPakkeLenke(p.CFDocument, base)) : ukjent(id);
      }
      case "CFItems":
      case "CFItemAssociations": {
        const p = await pakkeFor(id);
        const item = p?.CFItems.find((i) => i.identifier === id);
        if (!p || !item) return ukjent(id);
        const lenke = dokumentLenke(p, base);
        const element = { ...item, CFDocumentURI: lenke };
        if (ressurs === "CFItems") return svar(element);
        // I et CFAssociationSet er koblingene på pakkeform, uten CFDocumentURI.
        const koblinger = p.CFAssociations.filter(
          (a) => a.originNodeURI.identifier === id || a.destinationNodeURI.identifier === id,
        );
        return svar({ CFItem: element, CFAssociations: koblinger });
      }
      case "CFAssociations": {
        const p = await pakkeFor(id);
        const a = p?.CFAssociations.find((k) => k.identifier === id);
        return p && a ? svar({ ...a, CFDocumentURI: dokumentLenke(p, base) }) : ukjent(id);
      }
      case "CFItemTypes": {
        // Svaret er et CFItemTypeSet. Elementtypene i Sandkassen har ingen undertyper, så settet har bare én.
        const t = (await hentElementtyper())?.CFItemTypes.find((e) => e.identifier === id);
        return t ? svar({ CFItemTypes: [t] }) : ukjent(id);
      }
      default:
        return feil(404, "unknownobject", `${ressurs} er ikke støttet. Se docs/koblinger/case.md i grep-jena-fuseki.`);
    }
  } catch (e) {
    return feil(502, "server_busy", e instanceof Error ? e.message : "Kunne ikke hente CASE-dataene.");
  }
}
