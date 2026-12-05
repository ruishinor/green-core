import * as React from "react";
import { PERSONAL_WORKSPACE_ID, PERSONAL_PLANNING_FIELDS, ItemFields as FieldsSchema, type ItemFields } from "@gc/domain";
import type { RecoveryReview } from "./recovery-review.ts";
import type { RecoveryChoice, SavedRecoveryChoice } from "./recovery-choice.ts";

const copy = {
  nb: {
    title: "Endringer som trenger valg", empty: "Ingenting å se på.",
    conflict: "Noen andre endret dette samtidig", rejected: "Ble ikke tatt imot", compare: "Se forskjellen",
    attempted: "Din endring", pulled: "Sist hentet fra gruppen",
    unknown: "Siste versjon er ikke hentet ennå.",
    stale: "Kan ha endret seg siden.", pending: "Du har andre endringer som ikke er sendt ennå.",
    partial: "Andre deler av endringen kan allerede være lagret.",
    tombstone: "Dette er slettet fra gruppens kart.", deleteIntent: "Du prøvde å slette dette.",
    choose: "Hva vil du beholde?", keep: "Behold gruppens versjon", propose: "Send min endring på nytt", queued: "Endringen din sendes på nytt.", kept: "Du beholdt gruppens versjon.", failed: "Fikk ikke lagret valget. Prøv igjen når kartet er oppdatert.",
    notSet: "Tomt", dismiss: "OK", dismissed: "Lukket.",
    labels: { title:"Tittel", note:"Notat", geometry:"Plassering", style:"Utseende", verification:"Bekreftelse", sourceType:"Kilde", workStatus:"Status", observedAt:"Observert", validUntil:"Gyldig til", kind:"Type", relatedItemId:"Kobling", priority:"Prioritet", dueAt:"Frist", prerequisiteTaskIds:"Avhengigheter", waypointNames:"Navn på stopp", referenceName:"Referanse",sortKey:"Rekkefølge",locationLabel:"Sted" },
  },
  en: {
    title: "Changes that need a choice", empty: "Nothing here.",
    conflict: "Someone else changed this at the same time", rejected: "Not accepted", compare: "See the difference",
    attempted: "Your change", pulled: "Last fetched from the group",
    unknown: "The latest version hasn't been fetched yet.",
    stale: "May have changed since.", pending: "You have other changes that haven't been sent yet.",
    partial: "Other parts of the change may already be saved.",
    tombstone: "This was deleted from the group's map.", deleteIntent: "You tried to delete this.",
    choose: "What do you want to keep?", keep: "Keep the group's version", propose: "Send my change again", queued: "Your change will be sent again.", kept: "You kept the group's version.", failed: "Couldn't save your choice. Try again once the map is up to date.",
    notSet: "Empty", dismiss: "OK", dismissed: "Closed.",
    labels: { title:"Title", note:"Note", geometry:"Position", style:"Appearance", verification:"Verification", sourceType:"Source", workStatus:"Status", observedAt:"Observed", validUntil:"Valid until", kind:"Type", relatedItemId:"Link", priority:"Priority", dueAt:"Deadline", prerequisiteTaskIds:"Dependencies", waypointNames:"Stop names", referenceName:"Reference",sortKey:"Order",locationLabel:"Place" },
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
export function RecoveryReviewPanel({ workspaceId, reviews, language = "nb", onChoice, onDismiss, headingLevel = 2 }: {
  workspaceId: string;
  reviews: readonly RecoveryReview[];
  language?: Language;
  onChoice?: (opId: string, choice: RecoveryChoice) => Promise<SavedRecoveryChoice>;
  /** Close an entry that has no choice to make (a refused change). */
  onDismiss?: (opId: string) => Promise<void>;
  headingLevel?: 2 | 3 | null;
}) {
  const t = copy[language];
  const titleId = React.useId();
  if (workspaceId === PERSONAL_WORKSPACE_ID) return null;
  const scoped = reviews.filter(r => r.entry.workspaceId === workspaceId);
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const when = (iso: string) => new Date(iso).toLocaleString(language === "en" ? "en-GB" : "nb-NO", { dateStyle: "short", timeStyle: "short" });
  return <section aria-labelledby={headingLevel ? titleId : undefined} aria-label={headingLevel ? undefined : t.title} className="recovery-review">
    {headingLevel && <Heading id={titleId}>{t.title}</Heading>}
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
          <summary>{pulled?.fields.title ? <strong>{pulled.fields.title} · </strong> : null}{conflict ? t.conflict : t.rejected} · <time dateTime={entry.recordedAt}>{when(entry.recordedAt)}</time></summary>
          {conflict && op.type === "patch" && disputed && fields.some(([key]) => !disputed.has(key)) && <p>{t.partial}</p>}
          {pendingChanges && <p>{t.pending}</p>}
          {!pulled ? <p>{t.unknown}</p> : <p>{pulled.deleted ? t.tombstone : t.stale}</p>}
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
          {review.choice ? <p>{review.choice.kind === "queued" ? t.queued : review.choice.kind === "dismissed" ? t.dismissed : t.kept}</p> :
            review.choiceUnavailable ? <p role="alert">{t.failed}</p> :
            onChoice && conflict && op.type === "patch" && pulled && !pulled.deleted && choices.length > 0 ?
            <RecoveryChoiceControls key={entry.opId + ":" + pulled.version} opId={entry.opId} version={pulled.version}
              fields={choices} language={language} onChoice={onChoice}/> :
            onDismiss && !pendingChanges && (!conflict || op.type !== "patch") ? <DismissButton label={t.dismiss} failed={t.failed} onDismiss={() => onDismiss(entry.opId)}/> : null}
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
    {fields.map(field=><label key={field} className="recovery-field">
      <input type="checkbox" checked={selected.includes(field)} onChange={e=>{const checked=e.target.checked;setSelected(old=>checked?[...new Set([...old,field])]:old.filter(x=>x!==field));}}/>
      {t.labels[field as keyof ItemFields]??field}
    </label>)}
    <button type="button" onClick={()=>void choose({kind:"keep",version})}>{t.keep}</button>
    <button type="button" disabled={!selected.length || busy} onClick={()=>void choose({kind:"propose",version,fields:selected})}>{t.propose}</button>
    {failed&&<p role="alert">{t.failed}</p>}
  </fieldset>;
}

function DismissButton({label,failed,onDismiss}:{label:string;failed:string;onDismiss:()=>Promise<void>}) {
  const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(false);
  return <p><button type="button" disabled={busy} onClick={()=>{setBusy(true);setError(false);onDismiss().catch(()=>setError(true)).finally(()=>setBusy(false));}}>{label}</button>
    {error&&<span role="alert"> {failed}</span>}</p>;
}
