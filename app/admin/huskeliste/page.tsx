"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import TabellEksport from "@/components/TabellEksport";
import RepoFot, { WORKBENCH_REPO } from "@/components/RepoFot";
import { HUSKELISTE_TYPER, medAkutt, type HuskelisteSvar } from "@/lib/huskeliste";

type Spraak = "begge" | "engelsk" | "nordsamisk";

const SANDKASSE_REPO = { github: "aremjolsnes/grep-jena-fuseki" };

function typeNavn(type: string) {
  return HUSKELISTE_TYPER.find((t) => t.type === type)?.navn ?? type;
}

export default function HuskelistePage() {
  const { enabled, loading, user, profile, accessToken } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [svar, setSvar] = useState<HuskelisteSvar | null>(null);
  const [feil, setFeil] = useState<string | null>(null);
  const [spraak, setSpraak] = useState<Spraak>("begge");
  const [type, setType] = useState<string>("alle");

  useEffect(() => {
    if (loading || !isAdmin || !accessToken) return;
    let avbrutt = false;
    fetch("/api/admin/huskeliste", { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
        return json as HuskelisteSvar;
      })
      .then(
        (json) => {
          if (!avbrutt) setSvar(json);
        },
        (e) => {
          if (!avbrutt) setFeil((e as Error).message);
        },
      );
    return () => {
      avbrutt = true;
    };
  }, [loading, isAdmin, accessToken]);

  const synlige = useMemo(() => {
    const rader = svar?.rader ?? [];
    return rader.filter(
      (r) =>
        (type === "alle" || r.type === type) &&
        (spraak === "begge" ||
          (spraak === "engelsk" && r.manglerEngelsk) ||
          (spraak === "nordsamisk" && r.manglerNordsamisk)),
    );
  }, [svar, spraak, type]);

  if (loading) return <div className="p-6 text-muted">Laster …</div>;

  if (!enabled) {
    return <div className="p-6 text-muted">Innlogging er ikke satt opp i dette miljøet.</div>;
  }

  if (!user || !isAdmin) {
    return (
      <div className="p-6 space-y-2">
        <p className="text-sm">Du har ikke tilgang til denne siden.</p>
        <Link href="/" className="text-link hover:underline text-sm">
          Tilbake til workbench
        </Link>
      </div>
    );
  }

  const velg = "bg-panel-2 border border-border rounded px-2 py-1 text-sm";

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Huskeliste til de fagansvarlige</h1>
        <Link href="/admin" className="text-link hover:underline text-sm">
          Til admin
        </Link>
      </div>

      <h2 className="text-base font-semibold">Titler som mangler</h2>
      <p className="text-xs text-muted">
        Publiserte læreplaner, fagkoder, opplæringsfag, programområder og utdanningsprogram som gjelder i dag, men
        mangler engelsk eller nordsamisk tittel. Ikke feil i dataene, men oversettelser som gjenstår. LK06,
        voksenopplæring (fagkoder med V i 4. posisjon, eller merket for voksenopplæring) og privatskoler er holdt
        utenfor. Hentet fra Grep-sandkassen, som lastes inn hver natt.
      </p>

      {feil && (
        <p
          className="text-sm rounded border px-3 py-2"
          style={{
            background: "var(--danger-bg)",
            borderColor: "var(--danger-border)",
            color: "var(--danger-fg)",
          }}
        >
          Klarte ikke å hente lista: {feil}
        </p>
      )}
      {!feil && !svar && (
        <p className="text-sm text-muted">Henter fra sandkassen … (kan ta litt tid hvis den har sovet)</p>
      )}

      {svar && (
        <>
          <TabellEksport navn="huskeliste-oppsummering">
            <div className="border border-border rounded overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-panel-2">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Type</th>
                    <th className="text-right px-3 py-2 font-semibold">Mangler engelsk</th>
                    <th className="text-right px-3 py-2 font-semibold">Mangler nordsamisk</th>
                  </tr>
                </thead>
                <tbody>
                  {HUSKELISTE_TYPER.map((t) => {
                    const rader = svar.rader.filter((r) => r.type === t.type);
                    return (
                      <tr key={t.type} className="border-t border-border">
                        <td className="px-3 py-1.5">{t.navn}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {rader.filter((r) => r.manglerEngelsk).length}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {rader.filter((r) => r.manglerNordsamisk).length}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </TabellEksport>

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm flex items-center gap-2">
              Mangler
              <select value={spraak} onChange={(e) => setSpraak(e.target.value as Spraak)} className={velg}>
                <option value="begge">engelsk eller nordsamisk</option>
                <option value="engelsk">engelsk</option>
                <option value="nordsamisk">nordsamisk</option>
              </select>
            </label>
            <label className="text-sm flex items-center gap-2">
              Type
              <select value={type} onChange={(e) => setType(e.target.value)} className={velg}>
                <option value="alle">alle</option>
                {HUSKELISTE_TYPER.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.navn}
                  </option>
                ))}
              </select>
            </label>
            <span className="text-xs text-muted">{synlige.length} rader</span>
          </div>

          <TabellEksport navn="huskeliste-titler">
            <div className="border border-border rounded overflow-auto max-h-[70vh]">
              <table className="w-full text-sm">
                <thead className="bg-panel-2 sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Type</th>
                    <th className="text-left px-3 py-2 font-semibold">Kode</th>
                    <th className="text-left px-3 py-2 font-semibold">Tittel</th>
                    <th className="text-left px-3 py-2 font-semibold">Sist endret</th>
                    <th className="text-center px-3 py-2 font-semibold">Engelsk</th>
                    <th className="text-center px-3 py-2 font-semibold">Nordsamisk</th>
                  </tr>
                </thead>
                <tbody>
                  {synlige.map((r) => (
                    <tr key={`${r.type}-${r.kode}`} className="border-t border-border">
                      <td className="px-3 py-1.5 text-muted whitespace-nowrap">{typeNavn(r.type)}</td>
                      <td className="px-3 py-1.5 font-mono text-xs whitespace-nowrap">{r.kode}</td>
                      <td className="px-3 py-1.5">{r.tittel}</td>
                      <td className="px-3 py-1.5 tabular-nums whitespace-nowrap">{r.sistEndret}</td>
                      <td className="px-3 py-1.5 text-center">{r.manglerEngelsk ? "mangler" : ""}</td>
                      <td className="px-3 py-1.5 text-center">{r.manglerNordsamisk ? "mangler" : ""}</td>
                    </tr>
                  ))}
                  {synlige.length === 0 && (
                    <tr data-ikke-eksport>
                      <td colSpan={6} className="px-3 py-4 text-muted text-center">
                        Ingenting mangler med dette utvalget.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabellEksport>

          <h2 className="text-base font-semibold pt-4">Skrivefeil: grav aksent der det skal være akutt</h2>
          <p className="text-xs text-muted">
            Ord med grav aksent der norsk har akutt, for eksempel «idè» for «idé» og «èn» for «én», på objekter
            som ikke er utgått. Nynorske former med ò som Nynorskordboka tillater (òg, ròte, hòl), er ikke med.
            LK06 er holdt utenfor. Det samme meldes som avvik på{" "}
            <Link href="/admin/avvik" className="text-link hover:underline">
              /admin/avvik
            </Link>
            .
          </p>
          <TabellEksport navn="huskeliste-skrivefeil">
            <div className="border border-border rounded overflow-auto">
              <table className="w-full text-sm">
                <thead className="bg-panel-2">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Kode</th>
                    <th className="text-left px-3 py-2 font-semibold">Står</th>
                    <th className="text-left px-3 py-2 font-semibold">Bør være</th>
                    <th className="text-left px-3 py-2 font-semibold">Hvor</th>
                    <th className="text-left px-3 py-2 font-semibold">Språk</th>
                    <th className="text-left px-3 py-2 font-semibold">Sist endret</th>
                    <th className="text-left px-3 py-2 font-semibold">Utdrag</th>
                  </tr>
                </thead>
                <tbody>
                  {svar.skrivefeil.map((r) => (
                    <tr key={`${r.kode}-${r.ord}`} className="border-t border-border align-top">
                      <td className="px-3 py-1.5 font-mono text-xs whitespace-nowrap">{r.kode}</td>
                      <td className="px-3 py-1.5 whitespace-nowrap">{r.ord}</td>
                      <td className="px-3 py-1.5 whitespace-nowrap">{medAkutt(r.ord)}</td>
                      <td className="px-3 py-1.5 text-muted">{r.egenskaper}</td>
                      <td className="px-3 py-1.5 text-muted whitespace-nowrap">{r.spraak}</td>
                      <td className="px-3 py-1.5 tabular-nums whitespace-nowrap">{r.sistEndret}</td>
                      <td className="px-3 py-1.5 text-xs">{r.utdrag}</td>
                    </tr>
                  ))}
                  {svar.skrivefeil.length === 0 && (
                    <tr data-ikke-eksport>
                      <td colSpan={7} className="px-3 py-4 text-muted text-center">
                        Ingen funnet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabellEksport>
        </>
      )}

      <RepoFot
        kilder={[
          { rolle: "Siden", repo: WORKBENCH_REPO },
          { rolle: "Dataene", repo: SANDKASSE_REPO },
        ]}
      />
    </div>
  );
}
