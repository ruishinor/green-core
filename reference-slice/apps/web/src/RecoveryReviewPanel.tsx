import * as React from "react";
import { PERSONAL_WORKSPACE_ID, isPersonalOnlyField, ItemFields as FieldsSchema, type ItemFields, type Geometry, type Style } from "@gc/domain";
import type { RecoveryReview } from "./recovery-review.ts";
import type { RecoveryChoice, SavedRecoveryChoice } from "./recovery-choice.ts";
import { KindIcon } from "./KindIcon.tsx";
import { GeometryThumb, geometryText, distanceText, metres } from "./geometry-thumb.tsx";
import { t as appWords } from "./i18n.ts";

// "Velg endring": a change the group's map did not take as it was. For each disputed value the person
// sees their version and the group's version side by side and picks one (GC-ADR-005 A23). Nothing is
// preselected. The choice goes through the existing protocol (recovery-choice.ts): keeping the group's
// version stores a local decision; keeping one's own sends a NEW change based on the group's current
// version, so a choice made against an older version is refused there.
const copy = {
  nb: {
    title: "Velg endring", empty: "Ingenting å velge.",
    rejected: "Ble ikke tatt imot",
    mine: "Din versjon", theirs: "Gruppens versjon",
    unknown: "Henter gruppens versjon …",
    pending: "Du har endringer på dette som ikke er sendt ennå.",
    partial: "Resten av endringen er lagret.",
    tombstone: "Dette er slettet fra gruppens kart.", deleteIntent: "Du prøvde å slette dette.",
    keepChosen: "Behold valgt", queued: "Din versjon sendes.", kept: "Du beholdt gruppens versjon.", failed: "Fikk ikke lagret valget. Prøv igjen når kartet er oppdatert.",
    notSet: "Tomt", changed: "Endret", dismiss: "OK", dismissed: "Lukket.", apart: (d: string) => `${d} fra hverandre`,
    tasks: (n: number) => n === 1 ? "1 oppgave" : `${n} oppgaver`, linked: "Koblet", none: "Ingen",
    labels: { title:"Tittel", note:"Notat", geometry:"Plassering", style:"Farge", verification:"Bekreftelse", sourceType:"Kilde", workStatus:"Status", observedAt:"Observert", validUntil:"Gyldig til", kind:"Type", relatedItemId:"Kobling", priority:"Prioritet", dueAt:"Frist", prerequisiteTaskIds:"Avhengigheter", waypointNames:"Navn på stopp", referenceName:"Referanse",sortKey:"Rekkefølge",locationLabel:"Sted",copiedFrom:"Kopiert fra" },
  },
  en: {
    title: "Choose a version", empty: "Nothing to choose.",
    rejected: "Not accepted",
    mine: "Your version", theirs: "The group's version",
    unknown: "Getting the group's version …",
    pending: "You have changes to this that haven't been sent yet.",
    partial: "The rest of the change was saved.",
    tombstone: "This was deleted from the group's map.", deleteIntent: "You tried to delete this.",
    keepChosen: "Keep selected", queued: "Your version will be sent.", kept: "You kept the group's version.", failed: "Couldn't save your choice. Try again once the map is up to date.",
    notSet: "Empty", changed: "Changed", dismiss: "OK", dismissed: "Closed.", apart: (d: string) => `${d} apart`,
    tasks: (n: number) => n === 1 ? "1 task" : `${n} tasks`, linked: "Linked", none: "None",
    labels: { title:"Title", note:"Note", geometry:"Position", style:"Colour", verification:"Verification", sourceType:"Source", workStatus:"Status", observedAt:"Observed", validUntil:"Valid until", kind:"Type", relatedItemId:"Link", priority:"Priority", dueAt:"Deadline", prerequisiteTaskIds:"Dependencies", waypointNames:"Stop names", referenceName:"Reference",sortKey:"Order",locationLabel:"Place",copiedFrom:"Copied from" },
  },
} as const;
type Language = keyof typeof copy;
type Words = typeof copy[Language];
const label = (w: Words, key: string) => (w.labels as Record<string, string>)[key] ?? key;

/** A value as a person reads it: words, a date, a colour, never raw JSON. */
function Value({ field, value, other, w, language, side }: { field: string; value: unknown; other?: unknown; w: Words; language: Language; side: "own" | "group" }) {
  const empty = value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length);
  if (empty) return <span className="recovery-empty">{w.notSet}</span>;
  const locale = language === "en" ? "en-GB" : "nb-NO";
  switch (field) {
    case "geometry": {
      const g = value as Geometry, o = other as Geometry | null | undefined;
      const shapes = [...(o ? [{ geometry: o, tone: side === "own" ? "group" as const : "own" as const, strong: false }] : []), { geometry: g, tone: side, strong: true }];
      const gap = g.type === "Point" && o?.type === "Point" ? metres(g.coordinates.slice(0, 2) as [number, number], o.coordinates.slice(0, 2) as [number, number]) : null;
      return <span className="recovery-geo"><GeometryThumb shapes={shapes} size={84}/><span>{geometryText(g, language)}{gap !== null && gap >= 1 && side === "own" && <span className="meta-line">{w.apart(distanceText(gap, language))}</span>}</span></span>;
    }
    case "style": { const s = value as Style; return <span className="recovery-swatch"><span aria-hidden="true" style={{ background: s.fill, borderColor: s.stroke }}/>{s.fill}</span>; }
    case "workStatus": return <>{appWords.workStatuses[value as ItemFields["workStatus"]] ?? w.changed}</>;
    case "verification": return <>{(appWords.verifications as Record<string, string>)[value as string] ?? w.changed}</>;
    case "sourceType": return <>{(appWords.sources as Record<string, string>)[value as string] ?? w.changed}</>;
    case "priority": return <>{appWords.priorities[value as "low" | "normal" | "high"] ?? w.changed}</>;
    case "kind": return <>{appWords.kindName(String(value))}</>;
    case "observedAt": case "validUntil": case "dueAt":
      return <time dateTime={String(value)}>{new Date(String(value)).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</time>;
    case "prerequisiteTaskIds": return <>{w.tasks((value as unknown[]).length)}</>;
    case "relatedItemId": return <>{w.linked}</>;
    case "waypointNames": return <>{(value as { name: string }[]).map(n => n.name).join(", ")}</>;
    default: return typeof value === "string" ? <span className="recovery-text">{value}</span> : <>{w.changed}</>;
  }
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
  const w = copy[language];
  const titleId = React.useId();
  if (workspaceId === PERSONAL_WORKSPACE_ID) return null;
  const scoped = reviews.filter(r => r.entry.workspaceId === workspaceId);
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return <section aria-labelledby={headingLevel ? titleId : undefined} aria-label={headingLevel ? undefined : w.title} className="recovery-review">
    {headingLevel && <Heading id={titleId}>{w.title}</Heading>}
    {scoped.length === 0 ? <p>{w.empty}</p> : <ul>{scoped.map(review => {
      const { entry, pendingChanges } = review;
      const op = entry.op, result = entry.result;
      const conflict = result.status === "conflict";
      const fields = op.type === "delete" ? [] : Object.entries(op.fields);
      // Partial application is possible. Compare only disputed fields when the response identifies them;
      // never imply that every submitted field failed.
      const disputed = conflict ? new Set(result.conflictingFields) : null;
      const compared = fields.filter(([key]) => !disputed || disputed.has(key));
      const choices = compared.map(([key]) => key).filter(key => Object.hasOwn(FieldsSchema.shape, key) && !isPersonalOnlyField(key));
      const pulled = pendingChanges ? null : review.lastPulled;
      const kind = pulled?.fields.kind ?? (op.type === "create" ? op.fields.kind : undefined);
      const name = pulled?.fields.title || (op.type === "create" ? op.fields.title : "") || (kind ? appWords.untitled(kind) : "");
      const canChoose = !!onChoice && conflict && op.type === "patch" && !!pulled && !pulled.deleted && choices.length > 0;
      return <li key={entry.opId} className="recovery-card" data-op={entry.opId}>
        <div className="recovery-head">{kind && <KindIcon kind={kind}/>}<div>
          <strong>{name}</strong>
          <span className="meta-line">{conflict ? compared.map(([k]) => label(w, k)).join(", ") : w.rejected}</span>
        </div></div>
        {conflict && op.type === "patch" && disputed && fields.some(([key]) => !disputed.has(key)) && <p className="meta-line">{w.partial}</p>}
        {pendingChanges && <p>{w.pending}</p>}
        {!pendingChanges && !pulled && <p className="meta-line">{w.unknown}</p>}
        {pulled?.deleted && <p>{w.tombstone}</p>}
        {op.type === "delete" && <p>{w.deleteIntent}</p>}
        {review.choice ? <p role="status">{review.choice.kind === "queued" ? w.queued : review.choice.kind === "dismissed" ? w.dismissed : w.kept}</p> :
          review.choiceUnavailable ? <p role="alert">{w.failed}</p> :
          canChoose ? <ChooseVersion key={entry.opId + ":" + pulled!.version} opId={entry.opId} version={pulled!.version}
            fields={choices} mine={op.fields} theirs={pulled!.fields} language={language} onChoice={onChoice!}/> :
          // Without a choice to make, both versions are shown side by side, read-only.
          <>{op.type !== "delete" && compared.length > 0 && <dl className="recovery-compare">{compared.map(([key, value]) => <div key={key}>
              {compared.length > 1 && <dt className="recovery-field-name">{label(w, key)}</dt>}
              <dt>{w.mine}</dt><dd><Value field={key} value={value} other={pulled?.fields[key as keyof ItemFields]} w={w} language={language} side="own"/></dd>
              {pulled && <><dt>{w.theirs}</dt><dd><Value field={key} value={pulled.fields[key as keyof ItemFields]} other={value} w={w} language={language} side="group"/></dd></>}
            </div>)}</dl>}
            {onDismiss && !pendingChanges && (!conflict || op.type !== "patch") && <DismissButton label={w.dismiss} failed={w.failed} onDismiss={() => onDismiss(entry.opId)}/>}</>}
      </li>;
    })}</ul>}
  </section>;
}

/** One radio pair per disputed value; one primary action. A single value needs no extra heading. */
function ChooseVersion({ opId, version, fields, mine, theirs, language, onChoice }: {
  opId: string; version: number; fields: string[]; mine: Partial<ItemFields>; theirs: ItemFields; language: Language;
  onChoice: (opId: string, choice: RecoveryChoice) => Promise<SavedRecoveryChoice>;
}) {
  const w = copy[language], group = React.useId();
  const [picked, setPicked] = React.useState<Record<string, "own" | "group">>({});
  const [saved, setSaved] = React.useState<SavedRecoveryChoice | null>(null);
  const [busy, setBusy] = React.useState(false), [failed, setFailed] = React.useState(false);
  const lock = React.useRef(false);
  const ready = fields.every(f => picked[f]);
  async function confirm() {
    if (lock.current || saved || !ready) return;
    lock.current = true; setBusy(true); setFailed(false);
    const own = fields.filter(f => picked[f] === "own");
    try { setSaved(await onChoice(opId, own.length ? { kind: "propose", version, fields: own } : { kind: "keep", version })); }
    catch { setFailed(true); }
    finally { lock.current = false; setBusy(false); }
  }
  if (saved) return <p role="status">{saved.kind === "queued" ? w.queued : w.kept}</p>;
  return <div className="recovery-choose">
    {fields.map(field => <fieldset key={field} disabled={busy} className="recovery-field">
      <legend className={fields.length === 1 ? "visually-hidden" : undefined}>{label(w, field)}</legend>
      {(["own", "group"] as const).map(side => {
        const value = side === "own" ? mine[field as keyof ItemFields] : theirs[field as keyof ItemFields];
        const other = side === "own" ? theirs[field as keyof ItemFields] : mine[field as keyof ItemFields];
        return <label key={side} className={`recovery-option${picked[field] === side ? " is-picked" : ""}`}>
          <input type="radio" name={`${group}-${field}`} checked={picked[field] === side} onChange={() => setPicked(p => ({ ...p, [field]: side }))}/>
          <span className="recovery-option-text"><strong>{side === "own" ? w.mine : w.theirs}</strong>
            <Value field={field} value={value} other={other} w={w} language={language} side={side}/></span>
        </label>;
      })}
    </fieldset>)}
    <div className="recovery-actions">
      <button type="button" className="primary" disabled={!ready || busy} onClick={() => void confirm()}>{w.keepChosen}</button>
    </div>
    {failed && <p role="alert">{w.failed}</p>}
  </div>;
}

function DismissButton({ label, failed, onDismiss }: { label: string; failed: string; onDismiss: () => Promise<void> }) {
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState(false);
  return <p><button type="button" disabled={busy} onClick={() => { setBusy(true); setError(false); onDismiss().catch(() => setError(true)).finally(() => setBusy(false)); }}>{label}</button>
    {error && <span role="alert"> {failed}</span>}</p>;
}
