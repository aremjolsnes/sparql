"use client";

import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { useAuth } from "@/components/AuthProvider";
import Boble from "@/components/Boble";
import TabellEksport from "@/components/TabellEksport";
import RepoFot, { WORKBENCH_REPO, repoFraGithubUrl } from "@/components/RepoFot";
import { useAvvik } from "@/lib/useAvvik";

export default function AvvikPage() {
  const { enabled, loading, user, profile, accessToken } = useAuth();
  const isAdmin = profile?.role === "admin";
  const avvik = useAvvik(accessToken, isAdmin);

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

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">
          Avvik i Grep-dataene
          {avvik.antall !== null && avvik.antall > 0 && <Boble antall={avvik.antall} />}
        </h1>
        <Link href="/admin" className="text-link hover:underline text-sm">
          Til admin
        </Link>
      </div>

      <AvvikPanel avvik={avvik} />

      <RepoFot
        kilder={[
          { rolle: "Siden", repo: WORKBENCH_REPO },
          ...(avvik.url
            ? [{ rolle: "Avvikene (issues)", repo: repoFraGithubUrl(avvik.url)!.repo, url: avvik.url }]
            : []),
        ]}
      />
    </div>
  );
}

/** Markdown fra GitHub-issuen: en overskrift og en tabell per kontroll. Tabellene kan lastes ned og kopieres. */
const markdownKomponenter = (navn: string): Components => ({
  h3: ({ children }) => <h3 className="text-sm font-semibold mt-4">{children}</h3>,
  p: ({ children }) => <p className="text-sm leading-relaxed">{children}</p>,
  a: ({ href, children }) => (
    <a href={href} className="text-link hover:underline" target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code className="font-mono text-[0.85em] rounded bg-panel-2 px-1 py-0.5">{children}</code>
  ),
  table: ({ children }) => (
    <TabellEksport navn={navn}>
      <div className="overflow-auto">
        <table className="text-xs border-collapse">{children}</table>
      </div>
    </TabellEksport>
  ),
  th: ({ children }) => (
    <th className="border border-border bg-panel-2 px-2 py-1 text-left font-semibold">{children}</th>
  ),
  td: ({ children }) => <td className="border border-border px-2 py-1 align-top">{children}</td>,
});

/**
 * Åpne avviksissues i sandkasse-repoet, én per kontroll i den nattlige innlastingen. GitHub varsler den som er tildelt, men e-posten kommer ikke alltid fram, så
 * denne siden viser det samme. Lukkes issuen (ingen avvik lenger), forsvinner den herfra.
 */
function AvvikPanel({ avvik }: { avvik: ReturnType<typeof useAvvik> }) {
  const { issues, url, feil } = avvik;

  return (
    <section className="space-y-3">
      <p className="text-xs text-muted">
        Den nattlige innlastingen til sandkassen melder data som bør sjekkes i Grep som åpne issues i
        repoet, én per kontroll. Issuen oppdateres når avvikene endrer seg, og lukkes når alt er rettet.
        {url && (
          <>
            {" "}
            <a
              href={`${url}?q=is%3Aissue+label%3Aavvik`}
              className="text-link hover:underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Alle avviksissues på GitHub
            </a>
          </>
        )}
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
          Klarte ikke å hente issues: {feil}
        </p>
      )}
      {!feil && issues === null && <p className="text-sm text-muted">Henter fra GitHub …</p>}
      {issues && issues.length === 0 && (
        <p className="text-sm rounded border border-border bg-panel px-3 py-2">
          Ingen åpne avvik. Siste innlasting fant ingenting som må ses på.
        </p>
      )}
      {issues?.map((i) => (
        <details key={i.number} open className="border border-border rounded bg-panel">
          <summary className="cursor-pointer px-4 py-2 text-sm flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <a
              href={i.url}
              className="text-link hover:underline font-medium"
              target="_blank"
              rel="noopener noreferrer"
            >
              #{i.number} {i.title}
            </a>
            <span className="text-xs text-muted">
              oppdatert {new Date(i.updated_at).toLocaleString("nb-NO")}
              {" · "}
              {i.comments === 1 ? "1 kommentar" : `${i.comments} kommentarer`}
              {i.assignees.length > 0 && ` · tildelt ${i.assignees.join(", ")}`}
            </span>
          </summary>
          <div className="px-4 pb-4 space-y-2 border-t border-border pt-3">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownKomponenter(i.title)}>
              {i.body}
            </ReactMarkdown>
          </div>
        </details>
      ))}
    </section>
  );
}
