/**
 * CASE-API for Grep-sandkassen: leser pakkene som scripts/lag-case.py i grep-jena-fuseki lager hver natt.
 *
 * Pakkene ligger i grenen case-pakker i det offentlige repoet aremjolsnes/grep-jena-fuseki. Filene holdes i minnet
 * i en time per serverinstans, og svarene mellomlagres i Vercels CDN (se app/ims/case/v1p1/[...sti]/route.ts).
 * Dokumentasjon: docs/koblinger/case.md i grep-jena-fuseki.
 */

const DATA_URL = (
  process.env.CASE_DATA_URL ??
  "https://raw.githubusercontent.com/aremjolsnes/grep-jena-fuseki/case-pakker"
).replace(/\/$/, "");

const LEVETID_MS = 60 * 60 * 1000;

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type Json = Record<string, unknown>;
type Lenke = { title: string; identifier: string; uri: string; targetType?: string };
type Kobling = Json & { identifier: string; originNodeURI: Lenke; destinationNodeURI: Lenke };
type Element = Json & { identifier: string };
export type Pakke = {
  CFDocument: Json & { identifier: string; title: string; uri: string };
  CFItems: Element[];
  CFAssociations: Kobling[];
  CFDefinitions?: Json;
};

const minne = new Map<string, { tid: number; data: Promise<unknown> }>();

/** Henter én fil fra pakkegrenen. null betyr at filen ikke finnes. */
async function hent<T>(sti: string): Promise<T | null> {
  const treff = minne.get(sti);
  if (treff && Date.now() - treff.tid < LEVETID_MS) return treff.data as Promise<T | null>;
  const data = fetch(`${DATA_URL}/${sti}`, { cache: "no-store" }).then(async (r) => {
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Kunne ikke hente ${sti}: HTTP ${r.status}`);
    return (await r.json()) as T;
  });
  minne.set(sti, { tid: Date.now(), data });
  data.catch(() => minne.delete(sti)); // feil skal ikke bli liggende i minnet
  return data;
}

export const hentPakke = (id: string) => hent<Pakke>(`CFPackages/${id}.json`);
export const hentDokumenter = () => hent<{ CFDocuments: Pakke["CFDocument"][] }>("CFDocuments.json");
export const hentElementtyper = () => hent<{ CFItemTypes: Element[] }>("CFItemTypes.json");

/** Pakken som inneholder elementet eller koblingen med denne UUID-en. */
export async function pakkeFor(id: string): Promise<Pakke | null> {
  const indeks = await hent<Record<string, string>>(`indeks/${id.slice(0, 2)}.json`);
  const pid = indeks?.[id];
  return pid ? hentPakke(pid) : null;
}

/** Lenken (LinkURI) til et CFDocument, slik frittstående CFItem og CFAssociation skal ha den. */
export function dokumentLenke(p: Pakke, base: string): Lenke {
  return {
    title: p.CFDocument.title,
    identifier: p.CFDocument.identifier,
    uri: `${base}/CFDocuments/${p.CFDocument.identifier}`,
  };
}

/** Et frittstående CFDocument har CFPackageURI i tillegg til feltene i pakken. */
export function medPakkeLenke(d: Pakke["CFDocument"], base: string): Json {
  return {
    ...d,
    CFPackageURI: { title: d.title, identifier: d.identifier, uri: `${base}/CFPackages/${d.identifier}` },
  };
}
