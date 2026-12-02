import Link from "next/link";
import KodeBlokk from "@/components/KodeBlokk";
import RepoFot, { WORKBENCH_REPO } from "@/components/RepoFot";

function Example({
  before,
  after,
  note,
}: {
  before: string;
  after: string;
  note?: string;
}) {
  return (
    <div className="space-y-1.5">
      <KodeBlokk className="whitespace-pre-wrap">{before}</KodeBlokk>
      <KodeBlokk className="whitespace-pre-wrap">{after}</KodeBlokk>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 border border-border rounded bg-panel p-4">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="space-y-3 text-sm">{children}</div>
    </section>
  );
}

export default function HjelpPage() {
  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Hjelp: verktøystøtte i editoren (Workbench)</h1>
        <Link href="/" className="text-link hover:underline text-sm">
          Til workbench
        </Link>
      </div>

      <blockquote
        className="border-l-4 pl-3 py-1 text-sm text-muted"
        style={{ borderColor: "var(--accent)" }}
      >
        Se også{" "}
        <Link href="/dokumentasjon?endepunkt=Sandkassen" className="text-link hover:underline">
          Sandkassen
        </Link>
        : dokumentasjonen for Grep-sandkassen og det som er bygget på den.
      </blockquote>

      <p className="text-sm text-muted">
        Editoren har fem former for skrivehjelp, alle fremkalt med <b>Ctrl+Space</b> (eller
        automatisk dropdown mens du skriver, for de to første). Bakgrunn og utviklingshistorikk
        står i{" "}
        <a
          href="https://github.com/aremjolsnes/sparql/blob/main/Docs/ideer-ai-stotte.md"
          className="text-link hover:underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          Docs/ideer-ai-stotte.md
        </a>
        .
      </p>

      <Section title="1. u:-fullføring">
        <p>
          Skriv <code className="font-mono">u:</code> hvor som helst i en trippel, så foreslår
          editoren klasser (rett etter <code className="font-mono">a</code>) eller properties
          (ellers) fra Grep-ontologien. Forslagene innsnevres automatisk til properties som
          faktisk passer typen du allerede har deklarert i samme blokk.
        </p>
        <Example
          before={"?s a u:fagk"}
          after={"?s a u:fagkode"}
          note="Rett etter “a”: kun klasser foreslås."
        />
        <Example
          before={"?s a u:fagkode ;\n   u:ko"}
          after={"?s a u:fagkode ;\n   u:kode"}
          note="Ellers: properties, innsnevret til dem med domain som matcher u:fagkode."
        />
      </Section>

      <Section title="2. Gyldighet-mønster-snippet">
        <p>
          For koblinger som selv har en gyldighetsperiode (bNode-mønsteret beskrevet i{" "}
          <a
            href="https://github.com/Utdanningsdirektoratet/Grep_SPARQL/wiki/Blanke-noder-for-gyldighetsinformasjon-i-referanseobjekter"
            className="text-link hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Grepwiki
          </a>
          ): skriv <code className="font-mono">u:</code> i property-posisjon og velg
          «gyldighet-mønster» fra dropdownen. Setter inn hele sjekken (bNode, regex mot kode,
          nullpunkt-/evighetsdatoer for delvis manglende gyldighet) med tab-stopp for kode og
          dato.
        </p>
        <p className="text-muted text-xs">
          Husk en eksplisitt kolonneliste i SELECT (ikke <code className="font-mono">*</code>) og
          utelat <code className="font-mono">?bnode</code> – ellers kan flere blanke noder med
          samme innhold gi tilsynelatende duplikate rader.
        </p>
      </Section>

      <Section title="3. #+ regex: / #+ filter: (AI-hjelp)">
        <p>
          Skriv en kommentarlinje som beskriver hva du vil matche/filtrere på, med{" "}
          <code className="font-mono">#+ regex:</code> eller{" "}
          <code className="font-mono">#+ filter:</code> foran beskrivelsen. Cursor på linja,
          trykk <b>Ctrl+Space</b>, vent på forslaget (nettverkskall, tar noen sekunder), og trykk{" "}
          <b>Enter</b> for å sette det inn i stedet for kommentarlinja.
        </p>
        <p>
          <code className="font-mono">#+ filter:</code> gir alltid en komplett{" "}
          <code className="font-mono">FILTER(...)</code>-linje.{" "}
          <code className="font-mono">#+ regex:</code> gir som standard et bart{" "}
          <code className="font-mono">regex(...)</code>-uttrykk du kombinerer selv – men følger
          beskrivelsen hvis den selv sier hva resultatet skal brukes til.
        </p>

        <Example
          before={
            "?s a u:fagkode ;\n   u:kode ?kode .\n#+ filter: kode starter på NOR eller ENG"
          }
          after={'FILTER (regex(str(?kode), "^(NOR|ENG)", "i"))'}
        />

        <Example
          before={
            "?s a u:fagkode ;\n   u:kode ?kode .\n#+ regex: kode starter på NOR eller ENG, uavhengig av store/små bokstaver"
          }
          after={'regex(str(?kode), "^(NOR|ENG)", "i")'}
          note="Bart uttrykk – sett selv inn i en FILTER(...) eller kombinér med && / || / !."
        />

        <Example
          before={
            "?s a u:fagkode ;\n   u:kode ?kode .\n#+ regex: bind sant/usant til variabelen ?erNordisk avhengig av om kode starter på NOR eller ENG, behold alle rader også de som ikke matcher"
          }
          after={'BIND(IF(regex(str(?kode), "^(NOR|ENG)"), true, false) AS ?erNordisk)'}
          note="Legitim “bind ... til”-bruk: alltid bundet (true/false), alle rader beholdes."
        />

        <div className="rounded border p-3 text-xs" style={{ borderColor: "var(--accent)" }}>
          <b>Fallgruve:</b> be aldri om å “binde” noe til en variabel når du egentlig vil{" "}
          <i>ekskludere</i> rader som ikke matcher – det gir en betinget binding som lar
          ikke-matchende rader stå med variabelen ubundet («–» i tabellen), ikke filtrert bort.{" "}
          <code className="font-mono">SELECT DISTINCT</code> hjelper ikke her, siden alle de
          ubundne radene kollapser til én ekstra «–»-rad i tillegg til de ekte treffene. Skriv
          «filtrer på …» når du vil ekskludere rader; reserver «bind … til» for når du faktisk
          vil beholde alle radene og legge på en utledet verdi.
        </div>
      </Section>

      <Section title="4. #+ semester: (regelbasert, ikke AI)">
        <p>
          Skriv <code className="font-mono">#+ semester: ?variabel</code> på en kommentarlinje
          (eller en friere frase som inneholder variabelen, f.eks.{" "}
          <code className="font-mono">#+ semester: ?fS til dato</code>) for å konvertere en
          variabel som allerede er bundet via en <code className="font-mono">foerste-semester</code>
          - eller <code className="font-mono">siste-semester</code>-property (f.eks.{" "}
          <code className="font-mono">u:foerste-semester ?fS .</code>) til en dato-variabel. Cursor
          på linja, trykk <b>Ctrl+Space</b> og <b>Enter</b>. I motsetning til #3/#5 er dette rent
          regelbasert (ingen nettverkskall) – hvilken property som bandt variabelen slås opp
          tekstlig i spørringen, så forslaget er umiddelbart.
        </p>
        <Example
          before={"?s u:foerste-semester ?fS .\n#+ semester: ?fS til dato"}
          after={
            '?s u:foerste-semester ?fS .\nBIND (xsd:date(CONCAT(STRAFTER(STRAFTER(str(?fS), "semester_"), "_"), IF(CONTAINS(str(?fS), "hoest"), "-08-01", "-01-01"))) AS ?fSDato)'
          }
          note='"Første"-siden gir start av semesteret (vår → 01-01, høst → 08-01).'
        />
        <p className="text-muted text-xs">
          For et ferskt property-par (ikke en variabel du allerede har) – bruk i stedet
          «semester-varighet» fra <code className="font-mono">u:</code>-dropdownen i
          property-posisjon, som setter inn hele spennet fra start av «første» til slutt av
          «siste»-semesteret med et FILTER mot en gitt dato.
        </p>
        <p>
          Hvis variabelen kan være <i>ubundet</i> (f.eks. fordi du selv har skrevet trippelen som
          binder den som <code className="font-mono">OPTIONAL</code>) – bruk{" "}
          <code className="font-mono">#+ semester++:</code> i stedet for{" "}
          <code className="font-mono">#+ semester:</code>. Da settes resultatet til en
          sentinel-verdi når variabelen mangler, i stedet for å stå ubundet: tidligst mulig dato
          (<code className="font-mono">0001-01-01</code>) hvis det er{" "}
          <i>første</i>-semesteret som mangler, senest mulig dato (
          <code className="font-mono">9999-12-31</code>) hvis det er <i>siste</i>-semesteret som
          mangler.
        </p>
        <Example
          before={"?s OPTIONAL { ?s u:foerste-semester ?fS . }\n#+ semester++: ?fS"}
          after={
            '?s OPTIONAL { ?s u:foerste-semester ?fS . }\nBIND (COALESCE(xsd:date(CONCAT(STRAFTER(STRAFTER(str(?fS), "semester_"), "_"), IF(CONTAINS(str(?fS), "hoest"), "-08-01", "-01-01"))), "0001-01-01"^^xsd:date) AS ?fSDato)'
          }
          note='Matcher ikke OPTIONAL-en (?fS ubundet) → ?fSDato blir "0001-01-01" i stedet for ubundet. Snippeten rører ikke selve OPTIONAL-en – den skriver du selv.'
        />
      </Section>

      <Section title="5. #+? (AI-beskrivelse av spørringen)">
        <p>
          Motsatt retning av #3: sett inn en linje med bare{" "}
          <code className="font-mono">#+?</code> (f.eks. øverst i spørringen), cursor på linja,
          trykk <b>Ctrl+Space</b> og <b>Enter</b>. Linja erstattes med en kort forklaring av hva
          spørringen gjør, satt inn som en eller flere <code className="font-mono">#</code>
          -kommentarlinjer.
        </p>
        <Example
          before={
            "#+?\n?s a u:fagkode ;\n   u:kode ?kode .\nFILTER (regex(str(?kode), \"^(NOR|ENG)\"))"
          }
          after={
            "# Henter fagkoder som starter på NOR eller ENG.\n?s a u:fagkode ;\n   u:kode ?kode .\nFILTER (regex(str(?kode), \"^(NOR|ENG)\"))"
          }
        />
      </Section>

      <RepoFot kilder={[{ rolle: "Siden", repo: WORKBENCH_REPO }]} />
    </div>
  );
}
