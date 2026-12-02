/** Et repo på GitHub under aremjolsnes, med navnet mappen har lokalt hvis det er et annet */
export type Repo = { github: string; lokalt?: string };

/** Repoet Workbench-appen selv ligger i (mappen heter sparql-workbench lokalt) */
export const WORKBENCH_REPO: Repo = { github: "aremjolsnes/sparql", lokalt: "sparql-workbench" };

export type RepoKilde = {
  /** Hva som kommer fra repoet, for eksempel «Siden» eller «Innholdet» */
  rolle: string;
  repo: Repo;
  /** Fil i repoet, vises etter repoet */
  fil?: string;
  /** Lenke, hvis den skal gå et annet sted enn til forsiden av repoet */
  url?: string;
};

/**
 * Liten, nedtonet linje nederst på en side som sier hvilket repo siden (og innholdet) kommer fra,
 * så det er lett å vite hvor man skal rette noe.
 */
export default function RepoFot({ kilder }: { kilder: RepoKilde[] }) {
  return (
    <footer className="mt-10 pt-3 border-t border-border text-[11px] text-muted opacity-75">
      {kilder.map((k, i) => {
        const kortNavn = k.repo.github.split("/")[1];
        const navn = k.repo.lokalt ?? kortNavn;
        return (
          <span key={i}>
            {i > 0 && " · "}
            {k.rolle}:{" "}
            <a
              href={k.url ?? `https://github.com/${k.repo.github}`}
              className="hover:underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {navn}
              {k.fil && `/${k.fil}`}
            </a>
            {navn !== kortNavn && ` (GitHub: ${k.repo.github})`}
          </span>
        );
      })}
    </footer>
  );
}

/** Repo og fil ut fra en GitHub-adresse som https://github.com/eier/repo/blob/main/sti/fil.md */
export function repoFraGithubUrl(url: string): { repo: Repo; fil?: string } | null {
  const m = url.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)(?:\/blob\/[^/]+\/(.+))?/);
  return m ? { repo: { github: m[1] }, fil: m[2] } : null;
}
