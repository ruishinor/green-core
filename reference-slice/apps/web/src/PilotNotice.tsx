import { useState } from "react";

const copy = {
  nb: {
    label: "Personvern og deltakelse (utkast)",
    language: "Språk i utkastet",
    draft: "Dette er et utkast du kan lese og prøve på enheten din. Det er ikke en avtale du godtar. Pilotgruppen er ikke åpen ennå.",
    sections: [
      ["Hva er Green Core?", "Green Core skal hjelpe en liten, invitert gruppe med å dele kart, notater og planer. Det er ikke en nødtjeneste. Kontakt nødetatene ved behov."],
      ["Hva deles?", "I den planlagte piloten vil gruppen kunne se det du deler, ut fra hvilken tilgang den har. Kontoen din, rollen din, bidragene dine og endringshistorikken kan bli lagret for å holde arbeidet i orden. Private notater skal ikke deles automatisk."],
      ["Hva bør jeg unngå?", "Ikke legg inn helseopplysninger, identitetspapirer, løpende posisjonssporing eller sensitive opplysninger om andre. Et punkt eller notat på kartet kan røpe hvor noen er. Del bare det gruppen trenger."],
      ["Når jeg forlater gruppen", "Når tilgangen din fjernes, skal du ikke kunne hente nye opplysninger fra gruppen. Kopier som er lastet ned, kan fortsatt finnes på enheten din eller hos andre. Noen delte opplysninger kan også måtte beholdes."],
      ["Mine opplysninger", "Du skal kunne be om å se, rette eller slette opplysninger om deg selv og melde fra hvis noe er galt. Før piloten starter, skal vi opplyse hvem som er ansvarlig, hvordan du kan kontakte dem, hvor data lagres, hvorfor de lagres og hvor lenge de beholdes."],
      ["Slik deltar vi", "Bruk øvelsesdata under testing. Sjekk viktige varsler hos kilden, og ikke anta at et varsel betyr at et bestemt sted er farlig. Ikke del gruppens informasjon videre uten avklaring. Meld fra om feil, mistet enhet eller tilgang du ikke skal ha."],
      ["Før oppstart", "Kontaktpunkt, regler for lagring og sletting, hjelp ved problemer og hvordan du kan slutte, må avklares før noen deltar. Dette utkastet samler ikke inn svar og registrerer ikke at du har lest eller godtatt noe."],
    ],
  },
  en: {
    label: "Privacy and participation (draft)",
    language: "Draft language",
    draft: "This is a draft to read and try on your device. It is not an agreement you are accepting. The pilot group is not open yet.",
    sections: [
      ["What is Green Core?", "Green Core is meant to help a small invited group share maps, notes and plans. It is not an emergency service. Contact emergency services when needed."],
      ["What is shared?", "In the planned pilot, people in the group will be able to see what you share, depending on their access. Your account, role, contributions and change history may be stored to keep track of the work. Private notes should not be shared automatically."],
      ["What should I leave out?", "Do not enter health details, identity documents, continuous location tracking or sensitive details about other people. A map point or note can reveal where someone is. Only share what the group needs."],
      ["When I leave the group", "When your access is removed, you should no longer be able to get new information from the group. Copies that were downloaded may remain on your device or with other people. Some shared information may also need to be kept."],
      ["My information", "You should be able to ask to see, correct or delete information about yourself and report a problem. Before the pilot starts, we need to explain who is responsible, how to contact them, where data is stored, why it is stored and how long it is kept."],
      ["How we take part", "Use exercise data while testing. Check important warnings at the source, and do not assume a warning means a particular place is unsafe. Do not pass on group information without checking first. Report mistakes, lost devices or access you should not have."],
      ["Before we start", "We need to agree on who to contact, storage and deletion rules, how to get help and how to leave before anyone joins. This draft does not collect answers or record that you have read or accepted anything."],
    ],
  },
} as const;

/** A local read-only review; never an enrolment or consent control. */
export function PilotNotice({ initialLanguage = "nb" }: { initialLanguage?: "nb" | "en" }) {
  const [language, setLanguage] = useState(initialLanguage);
  const notice = copy[language];
  return <details lang={language}>
    <summary>{notice.label}</summary>
    <label>{notice.language}
      <select value={language} onChange={e => setLanguage(e.target.value === "en" ? "en" : "nb")}>
        <option value="nb" lang="nb">Norsk bokmål</option>
        <option value="en" lang="en">English</option>
      </select>
    </label>
    <p><strong>{notice.draft}</strong></p>
    {notice.sections.map(([heading, body]) => <details key={heading}>
      <summary>{heading}</summary>
      <p>{body}</p>
    </details>)}
  </details>;
}
