# Spesifikasjon – SPARQL-workbench mot Grep

Dette dokumentet er den omforente spec-en etter gjennomgang av [instruksjoner.md](instruksjoner.md).
`instruksjoner.md` beholdes som opprinnelig idébeskrivelse; dette dokumentet gjelder ved uenighet.

## Formål

En webbasert SPARQL-workbench for Grep der man skriver en SPARQL-spørring i klartekst,
kjører den mot et valgt endepunkt, og får resultatet som en paginert tabell.
Inspirert av GraphDB Workbench (se [screenshot.png](screenshot.png)), men med mørkt tema.

## Endepunkter

Listen ligger server-side (env-var / konfigfil). Bare visningsnavnet vises i UI-et.

| Visningsnavn      | URL                                                    | Merknad                                   |
|-------------------|--------------------------------------------------------|-------------------------------------------|
| Beta              | `https://sparql-beta-data.udir.no/repositories/201906` | Default. Jena Fuseki                      |
| Prod              | `https://sparql-data.udir.no/repositories/201906`      | GraphDB; går over til Fuseki 9. nov. 2026 |
| Sandkassen        | `https://grep-fuseki-v3.fly.dev/ds/query`              | Fuseki på Fly.io (grep-jena-fuseki). Prod-data + ontologi og normalisering. Kald start 10–20 s |

- De tidligere Azure-endepunktene (Fuseki Dev / Fuseki Beta, `ca-sparql-*`) er fjernet etter at
  Beta-domenet gikk over til Fuseki.
- Alle tre er nåbare fra offentlig internett, så backend-proxyen fungerer for alle.
- Endepunktet har en egen tidsgrense på 2 minutter.
- **Dokumentasjon per endepunkt:** et innebygd endepunkt kan ha `docs` (tittel og en liste med sider) i
  `lib/endpoints.ts`. Når det er valgt, viser topplinjen et ikon (sandkasse med spade, `components/SandboxIcon.tsx`)
  til venstre for `?`. Ikonet åpner `/dokumentasjon?endepunkt=<navn>`, en liten wiki med sidemeny. Hver side
  (`&side=<id>`) er en Markdown-fil som ligger i sitt eget repo på GitHub. Den hentes derfra (hurtigbufret i
  1 minutt i appen og 5 minutter hos GitHub) og vises med `react-markdown` og `remark-gfm`.
  - Lenker mellom sidene skrives som vanlige GitHub-lenker i filene (relative i samme repo, fulle mellom repoer).
    De blir lenker innenfor wikien når målet er en av sidene. Lenker til repoets forside går til README-siden.
    Andre relative lenker pekes til GitHub.
  - Overskrifter får samme anker som på GitHub, så `#`-lenker virker begge steder.
  - ```` ```mermaid ````-blokker tegnes som diagram (`components/Mermaid.tsx`, lastes bare ved behov). GitHub tegner
    de samme blokkene selv.
  - I dag har bare Sandkassen dokumentasjon: brukerveiledningen (`docs/bruk.md`) og driftsdokumentasjonen
    (`README.md`) i grep-jena-fuseki, og README og `docs/` i laereplan-prompt, som er en anvendelse av Sandkassen.
    To grupper går i dybden, begge fra grep-jena-fuseki: «Ontologien» (`docs/ontologi/`, fem sider) og
    «Koblede kunnskapsgrafer» (`docs/koblinger/`, fem sider om STYRK-08, ESCO, NUS og ISCED).
  - `/hjelp` (skrivehjelpen i editoren) lenker til wikien, og sidemenyen lenker tilbake.

### Egendefinerte endepunkter

Tannhjul til høyre for endepunktsvalget åpner en modal der brukeren kan legge til / fjerne
egne endepunkter (URL + visningsnavn). Disse lagres i `localStorage`. De innebygde
kan ikke fjernes.

**Ute av scope nå:** Test- og QA-endepunktene (`sparql-test-data` / `sparql-qa-data`),
fordi de kun er nåbare via Udir-VPN og dermed ikke fra Vercel.

## Arkitektur

- **Frontend:** Next.js (App Router, TypeScript), mørkt tema. Editor: CodeMirror 6 med SPARQL-støtte.
- **Backend:** Next.js Route Handler som proxy mot valgt endepunkt.
- **Hosting:** Vercel. Repo: `https://github.com/aremjolsnes/sparql.git`
- Ingen database, ingen innlogging i denne versjonen. Appen er åpen.

### Backend-proxy

- `fetch` med `POST`, `Content-Type: application/x-www-form-urlencoded`, body `query=<encodet>`.
- `Accept: application/sparql-results+json`.
- Streamer upstream-responsen videre til klienten (ikke bufre), for å unngå Vercels
  responsstørrelsesgrense ved store resultater.
- Måler tidsbruk (wall-clock) på serveren og returnerer dette til frontend.
- **Backstop-grense:** hvis spørringen ikke selv inneholder `LIMIT`, legg på `LIMIT 50000`
  (konfigurerbart). Treffes taket, vises en tydelig melding i UI-et om at resultatet er avkortet.
- **Feilhåndtering:** ved HTTP 400 fra endepunktet, vis parser-/feilmeldingen fra responsen
  i et rødt panel i UI-et.
- `maxDuration` for funksjonen settes så høyt Vercel-planen tillater (Hobby: 60 s, Pro: 300 s).
  Endepunktets egen grense er 2 min; på Hobby-plan kan lange spørringer bli kuttet ved 60 s.

## Paginering

**Hent-alt, paginer i visningen.**

- Backend henter hele resultatsettet i ett kall.
- Frontend holder hele settet i minne, men rendrer kun én side om gangen (1000 rader/side).
- Gir eksakt totaltall («av N») gratis, uten separat COUNT-spørring.
- Ingen `LIMIT`/`OFFSET`-injisering, ingen spørrings-omskriving, ingen ustabil radrekkefølge
  mellom sider.
- Sortering gjøres i spørringen (`ORDER BY`), så settet kommer i ønsket rekkefølge.

Pagineringslenker: sidene nummereres `1 2 3 …`. Gjeldende side er ikke klikkbar; øvrige er.
Plasseres mellom skrivefeltet og resultatet, til høyre. «Last ned som …» plasseres til
venstre for pagineringen.

## Prefikser

Faste prefikser appen kjenner:

```
PREFIX d:    <http://psi.udir.no/kl06/>
PREFIX u:    <http://psi.udir.no/ontologi/kl06/>
PREFIX st:   <https://data.udir.no/kl06/v201906/status/status_>
PREFIX rdf:  <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX xsd:  <http://www.w3.org/2001/XMLSchema#>
```

Ved klikk på «Kjør»:
1. Skann spørringen for prefiks-tokens (`d:`, `u:`, `st:`, `rdf:`, `rdfs:`, `xsd:`) som
   brukes, men ikke allerede er deklarert med en `PREFIX`-linje.
2. Sett inn de manglende `PREFIX`-linjene øverst i spørringen.
3. Oppdater editor-innholdet så endringen er synlig for brukeren.
4. Kjør spørringen.

Brukerens egne, ekstra prefikser skal beholdes. Tokens inne i strenger/IRI-er skal ignoreres.

**Prefikser per endepunkt:** `Endpoint.prefixes` slås sammen med de faste. Sandkassen har i tillegg
(`SANDBOX_PREFIXES` i `lib/prefixes.ts`):

```sparql
PREFIX udir: <http://psi.udir.no/ontologi/>
PREFIX owl:  <http://www.w3.org/2002/07/owl#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX dcterms: <http://purl.org/dc/terms/>
PREFIX schema: <https://schema.org/>
PREFIX text: <http://jena.apache.org/text#>
PREFIX styrk: <http://psi.udir.no/ontologi/styrk08/>
PREFIX isco: <http://data.europa.eu/esco/isco/>
PREFIX dcat: <http://www.w3.org/ns/dcat#>
PREFIX void: <http://rdfs.org/ns/void#>
PREFIX nus: <http://psi.udir.no/ontologi/nus/>
PREFIX iscedf: <http://data.europa.eu/esco/isced-f/>
PREFIX isced2011: <http://psi.udir.no/ontologi/isced2011/>
PREFIX esco: <http://data.europa.eu/esco/model#>
PREFIX sssom: <https://w3id.org/sssom/>
PREFIX semapv: <https://w3id.org/semapv/vocab/>
```

De settes bare inn når Sandkassen er valgt, men brukes alltid til å forkorte URI-er i resultatene.

## Layout

Mørkt tema. Ikke pixel-tro kopi av GraphDB – funksjonaliteten er det viktige.

- **Øverst til venstre:** overskrift «SPARQL-workbench mot Grep».
- **Øverst til høyre:** endepunktsvalg (nedtrekk med visningsnavn) + tannhjul for endepunkt-modal.
- **Øverst til høyre, knapperad:** «Kun editor» / «Editor og resultater» / «Kun resultater».
  Midterste valgt som default.
- **Faner** over skrivefeltet:
  - Én fane vises i utgangspunktet, med en liten «+»-fane til høyre som lager ny fane.
  - Nye faner heter «Uten navn» (grå skrift) til de navngis.
  - Dobbeltklikk på fanen for å skrive inn navn; navngitt fane vises med normal (svart/hvit) skrift.
  - Faner, navn og spørringstekst persisteres i `localStorage`.
- **Skrivefelt:** ferdigutfylt med en enkel `?s ?p ?o`-spørring.
  - Knapp nederst til høyre: «Kjør». Hurtigtast: Ctrl+Enter / Cmd+Enter.
- **Mellom skrivefelt og resultat:** «Last ned som …» (til venstre) og paginering (til høyre).
  Menyen laster ned hele resultatet som CSV, .MD (markdown-tabell) eller spørring + .MD, eller kopierer det for Teams
  (HTML-tabell, pluss tabulatorseparert tekst for Excel) eller som Markdown. Ikke bare siden som vises.
- **Over tabellen, høyrejustert:** statuslinje, f.eks.
  «Viser resultater fra 1 til 1000 av 2158. Spørringen tok 0,5 sek, 2026-09-10 12:14».
  Aktuelle tall, faktisk tidsbruk, og dato/klokkeslett for kjøringen.
- **Resultattabell:** første rad er kolonneoverskrifter fra `head.vars` (SELECT-variablene,
  i rekkefølge). Sticky header, horisontal scroll ved brede tabeller.

## Resultathåndtering

- **SELECT:** tabell fra `results.bindings`.
- **ASK:** vis `true` / `false`.
- **CONSTRUCT / DESCRIBE:** vis rå respons med en melding om at grafresultat ikke tabuleres
  (kan bygges ut senere).
- Celler:
  - IRI: vis forkortet form (`prefiks:lokalnavn`, kjente prefikser inkl. kjente
    endepunkt-varianter av `st:`) i tabellen, gjør den klikkbar mot full URI (`title`
    viser full URI ved hover). CSV-eksport bruker fortsatt full URI, ikke forkortet form.
  - Typet literal: vis verdi (evt. med datatype-indikator).
  - Literal med språktagg: vis verdi med `@nb`-tagg.
  - Ubundet variabel: tom celle.
- **CSV-nedlasting:** korrekt escaping (anførselstegn, komma, linjeskift) og vern mot
  formel-injeksjon (celler som starter med `= + - @` prefikses).
- Ingen klikk-sortering eller kolonnefilter i UI-et i denne versjonen – sortering gjøres i
  spørringen.

## Feil og grensetilfeller

- Syntaksfeil / HTTP 400: vis endepunktets feilmelding i rødt panel.
- Timeout: tydelig melding om at spørringen brukte for lang tid.
- Avkortet resultat (backstop `LIMIT` truffet): tydelig melding.
- Nettverksfeil mot endepunkt: tydelig melding.
- Tegnsett: UTF-8 hele veien (æ ø å).

## Innlogging, lagrede spørringer og fane-synk (lagt til)

**Prinsipp:** appen er fortsatt **åpen** – innlogging er valgfritt og låser bare opp
per-bruker-lagring. Ingen proxy/redirect-gating.

**Auth:** Supabase Auth (e-post + passord), eget Supabase-prosjekt på Free-planen
(org «Ares Grep-sparql», Frankfurt). Klient-side auth med `@supabase/ssr`.
Miljøvariabler: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
`SUPABASE_SECRET_KEY`.

**Brukere:** admin oppretter brukere på `/admin` med e-post + midlertidig passord
(`auth.admin.createUser`), ingen invitasjons-e-post. Brukeren bytter passord selv via
«Bytt passord» i topplinja. `aremjolsnes@gmail.com` tvinges til `admin` av DB-trigger.
`/api/admin/users` er beskyttet med `Authorization: Bearer <access_token>` + admin-sjekk
via secret-nøkkelen. Første admin må opprettes manuelt i Supabase (Auth → Users).

**Avvik i Grep-dataene:** `/admin/avvik` viser åpne issues i sandkasse-repoet
(`/api/admin/avvik`, samme beskyttelse); `/admin` lenker dit med antallet, og «Admin» i topplinja får en blå boble som lenker rett dit.
Den nattlige innlastingen i grep-jena-fuseki lager én issue per kontroll som finner noe, «Avvik: <kontroll>»
med etiketten `avvik`, og bare de hentes. Brødteksten (en tabell) gjengis med react-markdown. Kontrollene
er beskrevet i grep-jena-fuseki/docs/kontroller.md.
Over hver tabell er en meny, «Last ned som …», for å laste den ned som CSV (semikolon, BOM), kopiere den for Teams (HTML med stilen
på hvert element, pluss tabulatorseparert tekst for Excel) og kopiere den som Markdown (components/TabellEksport.tsx). Den samme menyen står over tabellene på /admin, /admin/huskeliste og
dokumentasjonssidene (der på engelsk med &lang=en); rader og celler merket data-ikke-eksport, og kolonner med tom overskrift, tas ikke med.

**Huskeliste til de fagansvarlige:** `/admin/huskeliste` (`/api/admin/huskeliste`, samme beskyttelse) viser to lister fra
sandkassen, uten LK06: titler som mangler på engelsk eller nordsamisk (publiserte læreplaner, fagkoder, opplæringsfag,
programområder og utdanningsprogram som gjelder i dag, uten voksenopplæring og privatskoler, med dato for sist endret), og skrivefeil med grav aksent der det skal være akutt («idè» for
«idé»), med forslag til retting. Skrivefeilene bruker samme spørring som kontrollen i grep-jena-fuseki og meldes også
som avvik. Svaret bufres en time.
Repoet er offentlig, så GitHub-API-et brukes uten token; `GITHUB_TOKEN` og `GITHUB_REPO` er
valgfrie. Svaret bufres fem minutter. Lagt til 2026-11-20 fordi GitHubs e-postvarsel til den
tildelte ikke kom fram.

**DB (Postgres + RLS «kun egne rader»):**
- `profiles` (id = auth-bruker, email, role, created_at) – fylles av trigger på `auth.users`.
- `saved_queries` (id, user_id, title, query, endpoint_name, created_at, updated_at).
- `user_tabs` (user_id PK, data jsonb, active_id, updated_at) – hele fane-arrayen som blob.

**Frontend:**
- Innlogget: faner synkes til `user_tabs` (debouncet ~0,8 s). Ved lasting sammenlignes
  tidsstempler (`user_tabs.updated_at` mot en lokal `localStorage`-tidsstempel satt ved hver
  lokale lagring) – sist skrevet vinner, ikke DB ubetinget. Unngår at en refresh eller
  navigering rett etter en redigering (før den debouncede skylagringen rekker å fullføre)
  mister endringen ved at DB-en (fortsatt med forrige versjon) overskriver den ferske lokale.
  Utlogget: `localStorage` som før.
- «Lagre spørring» (tittel foreslått fra fanenavn / første linje) + «Lagrede»-nedtrekk i
  editor-verktøylinja → åpner valgt spørring i **ny fane**. `endpoint_name` lagres og vises
  som informasjon under tittelen, men styrer ikke lenger aktivt endepunkt ved åpning – man
  velger selv endepunkt og trykker «Kjør» (idé 8, se Docs/ideer-ai-stotte.md). Overskriv /
  gi nytt navn / slett.

**Drift:** `/api/health` gjør et lite DB-kall; `vercel.json` cron (`0 6 * * *`) kaller den
daglig så gratis-Supabase ikke pauses etter 7 dager.

**CASE-API:** `/ims/case/v1p1/...` (`app/ims/case/v1p1/[...sti]/route.ts`, `lib/case.ts`) serverer
LK20-læreplanene fra Grep-sandkassen i CASE 1.1-format (1EdTech), bare `GET`, åpent og med CORS.
Pakkene lages hver natt av `scripts/lag-case.py` i grep-jena-fuseki og legges i grenen `case-pakker`
der; ruten henter filene fra raw.githubusercontent.com (kan overstyres med `CASE_DATA_URL`), holder dem
i minnet i en time og lar Vercels CDN mellomlagre svarene. Endepunktene og kartleggingen er dokumentert
i `docs/koblinger/case.md` i grep-jena-fuseki.

Migrasjon: `supabase/migrations/001_auth_and_storage.sql`.

## Ute av scope (kan bygges ut senere)

- Invitasjons-e-post (bruker admin-opprettet passord i stedet).
- Test- og QA-endepunkter (VPN).
- Klikk-sortering og kolonnefilter i resultattabellen.
- Flere nedlastingsformater enn CSV.
- Pivot-tabell / diagram-visninger (jf. GraphDB).
