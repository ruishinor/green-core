import * as React from "react";
import { PERSONAL_WORKSPACE_ID, PERSONAL_PLANNING_FIELDS, ItemFields as FieldsSchema, type ItemFields } from "@gc/domain";
import type { RecoveryReview } from "./recovery-review.ts";
import type { RecoveryChoice, SavedRecoveryChoice } from "./recovery-choice.ts";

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
    choose: "Velg hva du vil gjøre", keep: "Behold sist nedlastede verdi", propose: "Lagre valgt endring som et nytt forslag", queued: "Et nytt forslag ble lagret på denne enheten. Sjekk synkroniseringen for status.", kept: "Du valgte å beholde den nedlastede verdien.", failed: "Kunne ikke lagre valget. Hent oppdaterte data og prøv igjen.",
    notSet: "Ikke angitt", version: "Versjon", noAction: "Behold forsøket til det kan gjennomgås med en bekreftet konto.",
    labels: { title:"Tittel", note:"Notat", geometry:"Geometri", style:"Utseende", verification:"Bekreftelse", sourceType:"Kildetype", workStatus:"Oppgavestatus", observedAt:"Observert", validUntil:"Gyldig til", kind:"Type", relatedItemId:"Tilknyttet objekt", priority:"Prioritet", dueAt:"Frist", prerequisiteTaskIds:"Forutsetninger", waypointNames:"Navngitte rutepunkter", referenceName:"Navn eller referanse",sortKey:"Rekkefølge",locationLabel:"Sted" },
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
    choose: "Choose what to do", keep: "Keep the last downloaded value", propose: "Save the selected change as a new proposal", queued: "A new proposal was saved on this device. Check sync status for updates.", kept: "You chose to keep the downloaded value.", failed: "Could not save your choice. Get updated data and try again.",
    notSet: "Not set", version: "Version", noAction: "Keep the attempt until it can be reviewed with a verified account.",
    labels: { title:"Title", note:"Note", geometry:"Geometry", style:"Appearance", verification:"Verification", sourceType:"Source type", workStatus:"Task status", observedAt:"Observed", validUntil:"Valid until", kind:"Type", relatedItemId:"Related item", priority:"Priority", dueAt:"Deadline", prerequisiteTaskIds:"Prerequisites", waypointNames:"Named waypoints", referenceName:"Name or reference",sortKey:"Order",locationLabel:"Location" },
  },
} as const;
type Language = keyof typeof copy;

function display(value: unknown, notSet: string): string {
  if (value === null || value === undefined || value === "") return notSet;
  return typeof value === "string" ? value : (JSON.stringify(value) ?? notSet);
}

/** Read-only by default. The authenticated workspace controller must
 * obtain and revoke the account-scoped data; this component is not that boundary.
 * Deliberately not mounted in the personal-only application.
 */
export function RecoveryReviewPanel({ workspaceId, reviews, language = "nb", onChoice }: {
  workspaceId: string;
  reviews: readonly RecoveryReview[];
  language?: Language;
  onChoice?: (opId: string, choice: RecoveryChoice) => Promise<SavedRecoveryChoice>;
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
      const choices = compared.map(([key])=>key).filter(key=>Object.hasOwn(FieldsSchema.shape,key) && !(PERSONAL_PLANNING_FIELDS as readonly string[]).includes(key));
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
          {review.choice ? <p>{review.choice.kind === "queued" ? t.queued : t.kept}</p> :
            review.choiceUnavailable ? <p role="alert">{t.failed}</p> :
            onChoice && conflict && op.type === "patch" && pulled && !pulled.deleted && choices.length > 0 ?
            <RecoveryChoiceControls key={entry.opId + ":" + pulled.version} opId={entry.opId} version={pulled.version}
              fields={choices} language={language} onChoice={onChoice}/> : <p>{t.noAction}</p>}
        </details>
      </li>;
    })}</ul>}
  </section>;
}

function RecoveryChoiceControls({opId,version,fields,language,onChoice}:{
  opId:string;version:number;fields:string[];language:Language;
  onChoice:(opId:string,choice:RecoveryChoice)=>Promise<SavedRecoveryChoice>;
}) {
  const t=copy[language], [selected,setSelected]=React.useState<string[]>([]);
  const [saved,setSaved]=React.useState<SavedRecoveryChoice|null>(null);
  const [busy,setBusy]=React.useState(false), [failed,setFailed]=React.useState(false);
  const lock=React.useRef(false);
  async function choose(choice:RecoveryChoice) {
    if(lock.current || saved)return;
    lock.current=true;setBusy(true);setFailed(false);
    try { setSaved(await onChoice(opId,choice)); }
    catch { setFailed(true); }
    finally { lock.current=false;setBusy(false); }
  }
  if(saved)return <p role="status">{saved.kind==="queued"?t.queued:t.kept}</p>;
  return <fieldset disabled={busy}>
    <legend>{t.choose}</legend>
    {fields.map(field=><label key={field} style={{display:"block"}}>
      <input type="checkbox" checked={selected.includes(field)} onChange={e=>{const checked=e.target.checked;setSelected(old=>checked?[...new Set([...old,field])]:old.filter(x=>x!==field));}}/>
      {t.labels[field as keyof ItemFields]??field}
    </label>)}
    <button type="button" onClick={()=>void choose({kind:"keep",version})}>{t.keep}</button>
    <button type="button" disabled={!selected.length || busy} onClick={()=>void choose({kind:"propose",version,fields:selected})}>{t.propose}</button>
    {failed&&<p role="alert">{t.failed}</p>}
  </fieldset>;
}
