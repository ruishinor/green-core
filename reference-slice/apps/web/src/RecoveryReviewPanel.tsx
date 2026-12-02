import * as React from "react";
import { PERSONAL_WORKSPACE_ID, type ItemFields } from "@gc/domain";
import type { RecoveryReview } from "./recovery-review.ts";

const copy = {
  nb: {
    title: "Endringer som trenger gjennomgang", empty: "Ingen endringer å gjennomgå.",
    intro: "Dette er lagrede forsøk på å endre delte objekter. Ingenting sendes, slettes eller godkjennes her.",
    conflict: "Endring i konflikt", rejected: "Avvist endring", compare: "Sammenlign verdier",
    attempted: "Din lagrede endring", pulled: "Sist nedlastede verdi",
    unknown: "Sist nedlastede verdi er ukjent. Hent oppdaterte data før du vurderer en ny endring.",
    stale: "Verdiene kan ha endret seg siden siste nedlasting.", pending: "Andre lokale endringer venter.",
    partial: "Andre felt i det samme forsøket kan allerede være lagret på serveren.",
    tombstone: "Sist nedlastede versjon er slettet.", deleteIntent: "Forsøket gjaldt sletting.",
    notSet: "Ikke angitt", version: "Versjon", noAction: "Behold forsøket til det kan gjennomgås med en bekreftet konto.",
    labels: { title:"Tittel", note:"Notat", geometry:"Geometri", style:"Utseende", verification:"Bekreftelse", sourceType:"Kildetype", workStatus:"Oppgavestatus", observedAt:"Observert", validUntil:"Gyldig til", kind:"Type", relatedItemId:"Tilknyttet objekt", priority:"Prioritet", dueAt:"Frist", prerequisiteTaskIds:"Forutsetninger" },
  },
  en: {
    title: "Changes to review", empty: "No changes to review.",
    intro: "These are saved attempts to change shared items. Nothing is sent, deleted or approved here.",
    conflict: "Conflicting change", rejected: "Rejected change", compare: "Compare values",
    attempted: "Your saved change", pulled: "Last downloaded value",
    unknown: "The last downloaded value is unknown. Fetch updated data before considering a new edit.",
    stale: "Values may have changed since the last download.", pending: "Other local changes are pending.",
    partial: "Other fields in the same attempt may already have been saved on the server.",
    tombstone: "The last downloaded version is deleted.", deleteIntent: "The attempt was to delete this item.",
    notSet: "Not set", version: "Version", noAction: "Keep the attempt until it can be reviewed with a verified account.",
    labels: { title:"Title", note:"Note", geometry:"Geometry", style:"Appearance", verification:"Verification", sourceType:"Source type", workStatus:"Task status", observedAt:"Observed", validUntil:"Valid until", kind:"Type", relatedItemId:"Related item", priority:"Priority", dueAt:"Deadline", prerequisiteTaskIds:"Prerequisites" },
  },
} as const;
type Language = keyof typeof copy;

function display(value: unknown, notSet: string): string {
  if (value === null || value === undefined || value === "") return notSet;
  return typeof value === "string" ? value : (JSON.stringify(value) ?? notSet);
}

/** A read-only presentation seam. The authenticated workspace controller must
 * obtain and revoke the account-scoped data; this component is not that boundary.
 * Deliberately not mounted in the personal-only application.
 */
export function RecoveryReviewPanel({ workspaceId, reviews, language = "nb" }: {
  workspaceId: string;
  reviews: readonly RecoveryReview[];
  language?: Language;
}) {
  const t = copy[language];
  const titleId = React.useId();
  if (workspaceId === PERSONAL_WORKSPACE_ID) return null;
  const scoped = reviews.filter(r => r.entry.workspaceId === workspaceId);
  return <section aria-labelledby={titleId} className="recovery-review">
    <h2 id={titleId}>{t.title}</h2>
    <p>{t.intro}</p>
    {scoped.length === 0 ? <p>{t.empty}</p> : <ul>{scoped.map(review => {
      const {entry, pendingChanges} = review;
      const op = entry.op;
      const conflict = entry.result.status === "conflict";
      const result = entry.result;
      const fields = op.type === "delete" ? [] : Object.entries(op.fields);
      // Partial application is possible. Compare only disputed fields when the
      // response identifies them; never imply that every submitted field failed.
      const disputed = conflict && result.status === "conflict" ? new Set(result.conflictingFields) : null;
      const compared = fields.filter(([key]) => !disputed || disputed.has(key));
      const pulled = pendingChanges ? null : review.lastPulled;
      return <li key={entry.opId}>
        <details>
          <summary>{conflict ? t.conflict : t.rejected} · <time dateTime={entry.recordedAt}>{entry.recordedAt}</time></summary>
          {conflict && op.type === "patch" && <p>{t.partial}</p>}
          {pendingChanges && <p>{t.pending}</p>}
          {!pulled ? <p>{t.unknown}</p> : <p>{t.version} {pulled.version}. {pulled.deleted ? t.tombstone : t.stale}</p>}
          {op.type === "delete" ? <p>{t.deleteIntent}</p> : <details>
            <summary>{t.compare}</summary>
            {compared.map(([key,value]) => <div key={key} style={{overflowWrap:"anywhere"}}>
              <h3>{t.labels[key as keyof ItemFields] ?? key}</h3>
              <dl>
                <dt>{t.attempted}</dt><dd style={{whiteSpace:"pre-wrap"}}>{display(value,t.notSet)}</dd>
                <dt>{t.pulled}</dt><dd style={{whiteSpace:"pre-wrap"}}>{pulled ? display(pulled.fields[key as keyof ItemFields],t.notSet) : t.unknown}</dd>
              </dl>
            </div>)}
          </details>}
          <p>{t.noAction}</p>
        </details>
      </li>;
    })}</ul>}
  </section>;
}
