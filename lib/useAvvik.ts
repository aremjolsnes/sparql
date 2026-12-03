"use client";

import { useEffect, useState } from "react";

export type AvvikIssue = {
  number: number;
  title: string;
  url: string;
  body: string;
  created_at: string;
  updated_at: string;
  comments: number;
  assignees: string[];
};

export type AvvikSvar = { url: string; issues: AvvikIssue[] };

/**
 * Antall typer avvik: hver kontroll har sin egen «### »-overskrift i brødteksten, så én issue kan
 * romme flere. En issue uten slike overskrifter teller som én.
 */
export function antallAvvik(issues: AvvikIssue[]): number {
  return issues.reduce((sum, i) => sum + Math.max(1, (i.body.match(/^###\s/gm) ?? []).length), 0);
}

/**
 * Åpne issues i sandkasse-repoet («Avvik i Grep-dataene» fra den nattlige innlastingen), for
 * admin-brukere. Brukes både av bobla ved «Admin» i topplinja av lenken på /admin og av /admin/avvik.
 * `issues` er null til svaret kommer. Uten token hentes ingenting.
 */
export function useAvvik(accessToken: string | null | undefined, aktiv = true) {
  const [svar, setSvar] = useState<AvvikSvar | null>(null);
  const [feil, setFeil] = useState<string | null>(null);

  useEffect(() => {
    if (!aktiv || !accessToken) return;
    let avbrutt = false;
    fetch("/api/admin/avvik", { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
        return json as AvvikSvar;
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
  }, [accessToken, aktiv]);

  const issues = svar?.issues ?? null;
  return { issues, antall: issues ? antallAvvik(issues) : null, url: svar?.url ?? "", feil };
}
