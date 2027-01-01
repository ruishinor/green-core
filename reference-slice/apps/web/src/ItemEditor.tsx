// The ordinary item editor (handbook D-01, D-02, D-12; WP-B1, B2, C1).
// One form state; nothing reaches `items` or the outbox until Save, which writes
// one operation. Typing is journalled locally (drafts table) for crash recovery.
// Direct manipulation passed in as `geometryControls` (colour, waypoints, map edit)
// keeps committing immediately; it is not part of this form.
import { ActionButton } from "./ui/ActionButton.tsx";
import { CloseButton } from "./ui/CloseButton.tsx";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Label, Radio, RadioGroup } from "react-aria-components";
import type { Item, ItemFields } from "@gc/domain";
import type { GreenCoreDB, LocalItem, FormDraft } from "./local-db.ts";
import { EDITABLE_FIELDS, changedFields, draftKey, journalDraft, discardDraft, tabId, type DraftFields } from "./form-drafts.ts";
import { commitItemForm, FormCommitError } from "./repo.ts";
import { localMinuteField, parseLocalMinute } from "./item-time.ts";
import { catalogLabel, t, type Language } from "./i18n.ts";
import { announce } from "./ui/announce.tsx";
import { HelpHint } from "./HelpHint.tsx";
import { LocationSearch } from "./LocationSearch.tsx";
import { pointReadback } from "./location-readback.ts";

type Values = {
  title: string; note: string; workStatus: ItemFields["workStatus"]; referenceName: string; copiedFrom: string;
  priority: "" | NonNullable<ItemFields["priority"]>; dueAt: string; prerequisiteTaskIds: string[];
  relatedItemId: string; sourceType: ItemFields["sourceType"]; verification: ItemFields["verification"];
  observedAt: string; validUntil: string; locationLabel: string;
};
const TIME_FIELDS = ["dueAt", "observedAt", "validUntil"] as const;
const TASK_ONLY = new Set(["workStatus", "priority", "dueAt", "prerequisiteTaskIds", "relatedItemId"]);

function toValues(fields: DraftFields & Pick<ItemFields, "title" | "note" | "workStatus" | "sourceType" | "verification">): Values {
  return {
    title: fields.title, note: fields.note, workStatus: fields.workStatus, referenceName: fields.referenceName ?? "", copiedFrom: fields.copiedFrom ?? "",
    priority: fields.priority ?? "", dueAt: localMinuteField(fields.dueAt ?? null), prerequisiteTaskIds: [...(fields.prerequisiteTaskIds ?? [])],
    relatedItemId: fields.relatedItemId ?? "", sourceType: fields.sourceType, verification: fields.verification,
    observedAt: localMinuteField(fields.observedAt ?? null), validUntil: localMinuteField(fields.validUntil ?? null),
    locationLabel: fields.locationLabel ?? "",
  };
}
/** Convert form values to domain fields. Invalid times are reported, never guessed. */
function toFields(values: Values, kind: ItemFields["kind"]): { fields: DraftFields; errors: Partial<Record<keyof Values, string>> } {
  const errors: Partial<Record<keyof Values, string>> = {};
  const time = (key: typeof TIME_FIELDS[number]) => {
    try { return parseLocalMinute(values[key]); } catch { errors[key] = t.formTimeInvalid; return null; }
  };
  const fields: DraftFields = {
    title: values.title, note: values.note, referenceName: values.referenceName.trim() || null, copiedFrom: values.copiedFrom.trim() || null,
    sourceType: values.sourceType, verification: values.verification, observedAt: time("observedAt"), validUntil: time("validUntil"),
    locationLabel: values.locationLabel.trim() || null,
  };
  if (kind === "task") Object.assign(fields, {
    workStatus: values.workStatus, priority: values.priority || null, dueAt: time("dueAt"),
    prerequisiteTaskIds: values.prerequisiteTaskIds, relatedItemId: values.relatedItemId || null,
  });
  return { fields, errors };
}
/** Stored values in the same shape, for comparison. Absent optional fields compare as null/empty. */
function storedFields(record: LocalItem): DraftFields {
  const out: Record<string, unknown> = {};
  for (const field of EDITABLE_FIELDS) {
    if (record.kind !== "task" && TASK_ONLY.has(field)) continue;
    const value = (record as Record<string, unknown>)[field];
    out[field] = field === "prerequisiteTaskIds" ? (value ?? []) : (value ?? (field === "title" || field === "note" ? "" : null));
  }
  return out as DraftFields;
}
const MORE_KEY = (kind: string) => `gc-more-details-v1:${kind}`;
function readMoreOpen(kind: string): boolean { try { return localStorage.getItem(MORE_KEY(kind)) === "1"; } catch { return false; } }
function writeMoreOpen(kind: string, open: boolean) { try { localStorage.setItem(MORE_KEY(kind), open ? "1" : "0"); } catch { /* per-viewer convenience only */ } }

export type ItemEditorHandle = { dirty: boolean; key: string };
export function ItemEditor(props: {
  db: GreenCoreDB; workspaceId: string; actor: string; record: LocalItem; isNew: boolean; language: Language;
  items: readonly LocalItem[]; deleting: boolean; restoreDraft?: FormDraft | null;
  onClose: () => void; onDelete: () => void; onSaved: (record: LocalItem, wasNew: boolean) => void;
  onDirtyChange: (dirty: boolean) => void; onDraftsChanged: () => void;
  linkChoices: (record: LocalItem) => readonly Item[]; dependencyLabel: (record: LocalItem, id: string) => string;
  showOnMap?: (item: LocalItem) => void; mapActions?: ReactNode; geometryControls?: ReactNode;
  /** Position readback; may offer a nearby address as the location label (WP-D2). */
  locationReadback?: (useAsLabel: ((label: string) => void) | undefined) => ReactNode; allowLocationLabel?: boolean;
  /** Owner decision 3 Dec 2026: search and "Velg på kartet" in the editor move a point, saved with Save. */
  online?: boolean; onPickOnMap?: (done: (point: [number, number] | null) => void) => void;
  panelRef?: React.Ref<HTMLElement>; hidden?: boolean;
  /** A group's map: the personal reference stays on the personal map; priority, deadline, dependencies and link are the group's own (GC-ADR-005 A20). */
  shared?: boolean;
  /** View only (a viewer on a group's map): nothing can be changed or saved. */
  readOnly?: boolean;
}) {
  const { db, workspaceId, record, isNew, language } = props;
  const key = draftKey(workspaceId, record.id);
  const stored = useMemo(() => storedFields(record), [record]);
  const initial = useMemo(() => toValues({ ...stored, title: record.title, note: record.note, workStatus: record.workStatus, sourceType: record.sourceType, verification: record.verification }), [stored, record]);
  const [values, setValues] = useState<Values>(() => props.restoreDraft ? toValues({ ...stored, ...props.restoreDraft.fields } as never) : initial);
  const [status, setStatus] = useState<"idle" | "saving" | "failed" | "stale" | "gone" | "invalid">("idle");
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [recoverable, setRecoverable] = useState<FormDraft | null>(null);
  const [moreOpen, setMoreOpen] = useState(() => readMoreOpen(record.kind));
  const ids = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const saving = useRef(false);
  const { fields: current, errors: parseErrors } = useMemo(() => toFields(values, record.kind), [values, record.kind]);
  const changed = useMemo(() => changedFields(stored, current), [current, stored]);
  const [movedTo, setMovedTo] = useState<[number, number] | null>(null);
  const beforeMove = useRef("");
  const [picking, setPicking] = useState(false);
  const pickButton = useRef<HTMLButtonElement>(null);
  const wasPicking = useRef(false);
  // Back from the map: focus returns to "Velg på kartet" once the editor is shown again.
  useEffect(() => { if (wasPicking.current && !picking && !props.hidden) pickButton.current?.focus(); wasPicking.current = picking; }, [picking, props.hidden]);
  const dirty = Object.keys(changed).length > 0 || movedTo !== null;
  const canLabel = !!props.allowLocationLabel && !!record.geometry;
  const canMove = canLabel && record.geometry?.type === "Point";

  useEffect(() => { props.onDirtyChange(dirty); }, [dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => props.onDirtyChange(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  // An older unsaved draft for this record is offered, never applied on its own.
  useEffect(() => {
    if (props.restoreDraft || isNew) return;
    let active = true;
    void db.drafts.get(key).then(draft => { if (active && draft && (draft.pointMove || Object.keys(changedFields(stored, draft.fields)).length)) setRecoverable(draft); }).catch(() => {});
    return () => { active = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Journal (not commit) after 500 ms idle, and at once when the page is hidden.
  // While an older draft awaits a decision, do not overwrite it.
  const wroteDraft = useRef(false);
  const committed = useRef(false);
  const journal = useCallback(async () => {
    // Never journal during or after a Save: a late write would resurrect the draft Save removed.
    if (recoverable || saving.current || committed.current) return;
    if (!dirty && !wroteDraft.current) return; // never touch a draft this form did not write
    const fields = movedTo ? changedFields(stored, { ...current, locationLabel: beforeMove.current.trim() || null }) : changed;
    const base: Record<string, unknown> = {};
    for (const field of Object.keys(fields)) base[field] = (stored as Record<string, unknown>)[field] ?? null;
    try {
      await journalDraft(db, { key, workspaceId, recordId: record.id, isNew, kind: record.kind, baseUpdatedAt: isNew ? null : record.updatedAt, base, fields: dirty ? fields : {},
        ...(movedTo && record.geometry?.type === "Point" ? { pointMove: {
          position: movedTo, label: values.locationLabel,
          from: { position: record.geometry.coordinates, label: stored.locationLabel ?? null },
        } } : {}) });
      wroteDraft.current = dirty;
      props.onDraftsChanged();
    } catch { /* journalling is best effort; Save still works */ }
  }, [changed, current, dirty, recoverable, key, isNew, record, stored, movedTo, values.locationLabel]); // eslint-disable-line react-hooks/exhaustive-deps
  const journalNow = useRef(journal); journalNow.current = journal;
  useEffect(() => { const timer = window.setTimeout(() => void journalNow.current(), 500); return () => window.clearTimeout(timer); }, [values]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") void journalNow.current(); };
    const pagehide = () => void journalNow.current();
    document.addEventListener("visibilitychange", hide); addEventListener("pagehide", pagehide);
    return () => { document.removeEventListener("visibilitychange", hide); removeEventListener("pagehide", pagehide); };
  }, []);
  // The browser's own prompt while there are unsaved changes (rule 5).
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => { titleRef.current?.focus(); }, []);

  const set = <K extends keyof Values>(field: K, value: Values[K]) => {
    setValues(old => ({ ...old, [field]: value }));
    setErrors(old => { const next = { ...old }; delete next[field]; return next; });
    if (status !== "saving") setStatus("idle");
  };
  const proposePoint = (point: [number, number], label: string) => {
    if (!movedTo) beforeMove.current = values.locationLabel;
    setMovedTo(point);
    set("locationLabel", label);
  };
  const save = async () => {
    if (saving.current || props.deleting) return;
    if (Object.keys(parseErrors).length) {
      setErrors(parseErrors); setStatus("invalid");
      announce(t.formFieldsNeedAttention(Object.keys(parseErrors).length), true);
      document.getElementById(`${ids}-${Object.keys(parseErrors)[0]}`)?.focus();
      if (!moreOpen) { setMoreOpen(true); writeMoreOpen(record.kind, true); }
      return;
    }
    if (!isNew && !dirty) { props.onSaved(record, false); return; }
    saving.current = true; setStatus("saving");
    const base: Record<string, unknown> = {};
    for (const field of Object.keys(changed)) base[field] = (stored as Record<string, unknown>)[field] ?? null;
    const patch: Partial<ItemFields> = { ...(changed as Partial<ItemFields>) };
    if (movedTo) {
      patch.geometry = { type: "Point", coordinates: movedTo };
      base.geometry = record.geometry;
      // Even an unchanged label belongs to this move. A concurrent rename must
      // conflict, and a second entrance to the same address must keep its name.
      patch.locationLabel = current.locationLabel ?? null;
      base.locationLabel = stored.locationLabel ?? null;
    }
    try {
      const saved = await commitItemForm(db, { workspaceId, actor: props.actor, recordId: record.id, isNew, kind: record.kind, style: record.style,
        changed: patch, base: base as Partial<ItemFields>, draftKey: key });
      props.onDirtyChange(false);
      props.onDraftsChanged();
      announce(isNew ? t.formAdded(saved.title || t.untitled(saved.kind)) : t.formSaved);
      committed.current = true;
      props.onSaved(saved, isNew);
    } catch (error) {
      const reason = error instanceof FormCommitError ? error.reason : "failed";
      setStatus(reason === "stale" ? "stale" : reason === "gone" ? "gone" : "failed");
      announce(reason === "stale" ? t.formStale : reason === "gone" ? t.formGone : t.formNotSaved, true);
    } finally { saving.current = false; }
  };
  const restore = () => {
    if (!recoverable) return;
    const restored = toValues({ ...stored, ...recoverable.fields } as never);
    const move = recoverable.pointMove;
    setMovedTo(null);
    if (move) {
      // A style-only update is independent of the position and its address.
      const unchanged = move.from ? record.geometry?.type === "Point" &&
        JSON.stringify(record.geometry.coordinates) === JSON.stringify(move.from.position) &&
        (stored.locationLabel ?? null) === move.from.label : record.updatedAt === recoverable.baseUpdatedAt;
      if (!canMove || !unchanged || typeof move.label !== "string" || move.label.length > 200 ||
          !Array.isArray(move.position) || move.position.length !== 2 || !pointReadback({ type:"Point", coordinates:move.position })) {
        setStatus("stale");
        return;
      }
      beforeMove.current = restored.locationLabel;
      setMovedTo(move.position);
      restored.locationLabel = move.label;
    }
    setValues(restored); setRecoverable(null);
  };
  const discardRecoverable = async () => {
    if (!recoverable) return;
    try { await discardDraft(db, recoverable.key); props.onDraftsChanged(); } finally { setRecoverable(null); }
  };

  const fieldId = (name: keyof Values) => `${ids}-${name}`;
  const describedBy = (name: keyof Values) => errors[name] ? `${fieldId(name)}-e` : undefined;
  const fieldError = (name: keyof Values) => errors[name] ? <p id={`${fieldId(name)}-e`} className="gc-field-error">{errors[name]}</p> : null;
  const isTask = record.kind === "task";
  const personal = !props.shared;
  const Body = props.readOnly ? "fieldset" : "div";
  const locale = language === "en" ? "en-GB" : "nb-NO";
  const linked = values.relatedItemId ? props.items.find(item => item.id === values.relatedItemId && !item.deleted) ?? null : null;
  const summary = [
    personal && values.referenceName.trim() && `${t.nameOrReferenceShort}: ${values.referenceName.trim()}`,
    isTask && values.priority && `${t.priority}: ${t.priorities[values.priority]}`,
    isTask && values.dueAt && `${t.deadline}: ${values.dueAt.replace("T", " ")}`,
    isTask && values.prerequisiteTaskIds.length && t.prerequisiteCount(values.prerequisiteTaskIds.length),
    isTask && linked && `${t.relatedObject}: ${linked.title || t.untitled(linked.kind)}`,
    values.verification !== "unverified" && catalogLabel(t.verifications, values.verification),
    values.observedAt && t.observedAtLocal,
    values.validUntil && t.validUntilLocal,
  ].filter(Boolean).join(" · ");
  const statusText = status === "saving" ? t.saving : status === "failed" ? t.formNotSaved : status === "stale" ? t.formStale : status === "gone" ? t.formGone : status === "invalid" ? t.formFieldsNeedAttention(Object.keys(errors).length) : dirty ? t.unsavedChanges : "";

  return <section ref={props.panelRef} tabIndex={-1} className="sheet item-editor" hidden={props.hidden} role="region" aria-label={t.selected} data-editor-mode={isNew ? "create" : "edit"}>
    <div className="sheet-head">
      <span className="sheet-kind">{isNew ? t.newItem(t.kindName(record.kind)) : t.kindName(record.kind)}</span>
      {!isNew && !props.readOnly && <Button className="danger" isDisabled={props.deleting || status === "saving"} onPress={props.onDelete}>{t.delete}</Button>}
      {!props.readOnly && <ActionButton icon="save" label={t.save} className="primary" isDisabled={props.deleting} aria-busy={status === "saving" || undefined} onPress={() => void save()}/>}
      <CloseButton onPress={props.onClose} isDisabled={status === "saving"}/>
    </div>
    <p className="form-status" data-form-status={status === "idle" ? (dirty ? "dirty" : "clean") : status} aria-hidden={!statusText}>
      {statusText}{(status === "failed") && <> <Button className="quiet" onPress={() => void save()}>{t.retry}</Button></>}
    </p>
    <Body className="sheet-body gc-stack" disabled={props.readOnly || undefined} style={{ "--stack-gap": "var(--space-3)", ...(props.readOnly ? { border: 0, margin: 0, minInlineSize: 0 } : {}) } as React.CSSProperties}>
      {recoverable && <div className="draft-banner" role="group" aria-label={t.unsavedChanges}>
        <p>{recoverable.tabId !== tabId() ? t.draftFromOtherTab(new Date(recoverable.savedAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })) : t.draftFrom(new Date(recoverable.savedAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }))}</p>
        <div className="gc-cluster"><Button onPress={restore}>{t.draftRestore}</Button><Button onPress={() => void discardRecoverable()}>{t.draftDiscard}</Button></div>
      </div>}
      <div className="gc-field editor-line">
        <label htmlFor={fieldId("title")}>{t.title}</label>
        <input ref={titleRef} id={fieldId("title")} type="text" value={values.title} placeholder={t.untitled(record.kind)} onChange={e => set("title", e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void save(); } }}/>
      </div>
      <div className="gc-field editor-line">
        <label htmlFor={fieldId("note")}>{t.note}</label>
        <textarea id={fieldId("note")} rows={values.note || !canMove ? 2 : 1} value={values.note} onChange={e => set("note", e.target.value)}/>
      </div>
      {isTask && <RadioGroup className="gc-field segmented" orientation="horizontal" value={values.workStatus === "none" ? "open" : values.workStatus}
        onChange={value => set("workStatus", value as ItemFields["workStatus"])}>
        <Label>{t.workStatus}</Label>
        <div className="segmented-options">
          {/* Started is kept and shown only for tasks stored as started (D-04). */}
          {(["open", ...(stored.workStatus === "in_progress" ? ["in_progress"] as const : []), "done", "cancelled"] as const).map(s =>
            <Radio key={s} value={s}>{t.workStatuses[s]}</Radio>)}
        </div>
      </RadioGroup>}
      {canLabel && <div className="gc-field editor-line place-line">
        <label htmlFor={fieldId("locationLabel")}>{t.locationLabel}</label>
        <input id={fieldId("locationLabel")} type="text" maxLength={200} autoComplete="off" value={values.locationLabel} onChange={e => set("locationLabel", e.target.value)}/>
        {canMove && <>
        <LocationSearch online={props.online ?? true} disabled={status === "saving" || picking} pick
          onSelect={result => proposePoint([result.lon, result.lat], [result.title, result.detail].filter(Boolean).join(", ").slice(0, 200))}
          onCoordinate={point => proposePoint([point[0], point[1]], "")}/>
        {props.onPickOnMap && <ActionButton icon="pick" label={t.pickOnMap} ref={pickButton} isDisabled={status === "saving" || picking} onPress={() => { setPicking(true); props.onPickOnMap!(point => {
          setPicking(false);
          if (point) proposePoint(point, "");
        }); }}/>}
        </>}
      </div>}
      {movedTo && <p role="status" className="location-moved">{t.newPositionPending(pointReadback({ type: "Point", coordinates: movedTo }) ?? "")}
          {" "}<Button className="link-button" onPress={() => { setMovedTo(null); set("locationLabel", beforeMove.current); }}>{t.undoMove}</Button></p>}
      {record.geometry && <div className="gc-cluster geometry-actions">
        {props.showOnMap && <ActionButton icon="show" label={t.showOnMap} onPress={() => props.showOnMap!(record)}/>}
        {!movedTo && props.locationReadback?.(canLabel ? label => set("locationLabel", label.slice(0, 200)) : undefined)}
        {props.mapActions}
      </div>}
      {props.geometryControls}
      {personal && record.copiedFrom && <div className="meta-line copied-from"><HelpHint label={t.copiedFrom} text={t.copiedFromHint}><span>{t.copiedFromLine(record.copiedFrom)}</span></HelpHint></div>}
      <div className="editor-end">
      {!isNew && <p className="meta-line">{t.lastChanged} <time dateTime={record.updatedAt}>{new Date(record.updatedAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}</time>{(personal || record.updatedBy === props.actor) && <> {t.byMe}</>}</p>}
      <details className="more-details" open={moreOpen} onToggle={e => { const open = (e.currentTarget as HTMLDetailsElement).open; setMoreOpen(open); writeMoreOpen(record.kind, open); }}>
        <summary><span className="more-details-label">{t.moreDetails}</span>{summary && <span className="more-details-summary">{summary}</span>}</summary>
        <div className="gc-stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
          {personal && <div className="gc-field">
            <label htmlFor={fieldId("referenceName")}>{t.nameOrReference}</label>
            <input id={fieldId("referenceName")} type="text" maxLength={120} value={values.referenceName} onChange={e => set("referenceName", e.target.value)}/>
          </div>}
          {personal && (record.copiedFrom || values.copiedFrom) && <div className="gc-field">
            <div className="gc-field-label"><label htmlFor={fieldId("copiedFrom")}>{t.copiedFrom}</label><HelpHint label={t.copiedFrom} text={t.copiedFromHint}/></div>
            <input id={fieldId("copiedFrom")} type="text" maxLength={200} value={values.copiedFrom} onChange={e => set("copiedFrom", e.target.value)}/>
          </div>}
          {isTask && <>
            <div className="gc-field">
              <label htmlFor={fieldId("priority")}>{t.priority}</label>
              <select id={fieldId("priority")} value={values.priority} onChange={e => set("priority", e.target.value as Values["priority"])}>
                <option value="">{t.notRecorded}</option>
                {(["low", "normal", "high"] as const).map(value => <option key={value} value={value}>{t.priorities[value]}</option>)}
              </select>
            </div>
            <div className="gc-field">
              <div className="gc-field-label"><label htmlFor={fieldId("dueAt")}>{t.deadlineLocal}</label><HelpHint label={t.deadline} text={t.deadlineDisclosure}/></div>
              <input id={fieldId("dueAt")} type="datetime-local" step={60} value={values.dueAt} aria-invalid={errors.dueAt ? true : undefined} aria-describedby={describedBy("dueAt")} onChange={e => set("dueAt", e.target.value)}/>
              {fieldError("dueAt")}
            </div>
            <div className="gc-field">
              <label htmlFor={fieldId("prerequisiteTaskIds")}>{t.addPrerequisite}</label>
              <select id={fieldId("prerequisiteTaskIds")} value="" disabled={values.prerequisiteTaskIds.length >= 20}
                onChange={e => { if (e.target.value) set("prerequisiteTaskIds", [...values.prerequisiteTaskIds, e.target.value]); }}>
                <option value="">{t.chooseTask}</option>
                {props.items.filter(task => task.kind === "task" && !task.deleted && task.id !== record.id && !values.prerequisiteTaskIds.includes(task.id))
                  .map(task => <option key={task.id} value={task.id}>{task.title || t.untitled("task")}</option>)}
              </select>
              {values.prerequisiteTaskIds.map(id => <div className="gc-cluster" key={id}><span>{props.dependencyLabel(record, id)}</span>
                <Button onPress={() => set("prerequisiteTaskIds", values.prerequisiteTaskIds.filter(x => x !== id))}>{t.removePrerequisite}</Button></div>)}
            </div>
            <div className="gc-field">
              <label htmlFor={fieldId("relatedItemId")}>{t.relatedObject}</label>
              <select id={fieldId("relatedItemId")} value={values.relatedItemId} onChange={e => set("relatedItemId", e.target.value)}>
                <option value="">{t.noRelatedObject}</option>
                {values.relatedItemId && !linked && <option value={values.relatedItemId}>{t.linkUnavailable}</option>}
                {props.linkChoices(record).map(item => <option key={item.id} value={item.id}>{item.title || t.untitled(item.kind)} · {t.kindName(item.kind)}</option>)}
              </select>
              {values.relatedItemId && !linked && <p>{t.linkUnavailable}</p>}
              {linked?.geometry && props.showOnMap && <Button onPress={() => props.showOnMap!(linked)}>{t.showRelatedObject}</Button>}
            </div>
          </>}
          <div className="gc-field">
            <label htmlFor={fieldId("sourceType")}>{t.sourceType}</label>
            <select id={fieldId("sourceType")} value={values.sourceType} onChange={e => { const value = e.target.value as ItemFields["sourceType"]; if (value !== "external_feed") set("sourceType", value); }}>
              {(["own_observation", "reported_by_other", "inferred", "plan", "external_feed"] as const).map(value =>
                <option key={value} value={value} disabled={value === "external_feed"}>{t.sources[value]}</option>)}
            </select>
          </div>
          <div className="gc-field">
            <label htmlFor={fieldId("verification")}>{t.verification}</label>
            <select id={fieldId("verification")} value={values.verification} onChange={e => set("verification", e.target.value as ItemFields["verification"])}>
              {(["unverified", "confirmed", "disputed", "retracted"] as const).map(value => <option key={value} value={value}>{t.verifications[value]}</option>)}
            </select>
          </div>
          <div className="gc-field">
            <div className="gc-field-label"><label htmlFor={fieldId("observedAt")}>{t.observedAtLocal}</label><HelpHint label={t.provenance} text={t.timeEditingDisclosure}/></div>
            <input id={fieldId("observedAt")} type="datetime-local" step={60} value={values.observedAt} aria-invalid={errors.observedAt ? true : undefined} aria-describedby={describedBy("observedAt")} onChange={e => set("observedAt", e.target.value)}/>
            {fieldError("observedAt")}
          </div>
          <div className="gc-field">
            <div className="gc-field-label"><label htmlFor={fieldId("validUntil")}>{t.validUntilLocal}</label><HelpHint label={t.validUntil} text={t.validityDisclosure}/></div>
            <input id={fieldId("validUntil")} type="datetime-local" step={60} value={values.validUntil} aria-invalid={errors.validUntil ? true : undefined} aria-describedby={describedBy("validUntil")} onChange={e => set("validUntil", e.target.value)}/>
            {fieldError("validUntil")}
          </div>
          {!isNew && <p className="meta-line">{t.createdAt}: <time dateTime={record.createdAt}>{new Date(record.createdAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}</time></p>}
        </div>
      </details>
      </div>
    </Body>
  </section>;
}
