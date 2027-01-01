// Personal templates (handbook Part 5, J-5, WP-C4, owner decision O-4).
// One dialog with three steps: the template list, the apply preview, and the editor.
import { ActionButton } from "./ui/ActionButton.tsx";
import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import type { GreenCoreDB, LocalItem } from "./local-db.ts";
import { PreparednessDB, readPreparedness, type PreparednessRecord } from "./preparedness.ts";
import { listTemplates, saveTemplate, deleteTemplate, previewTemplate, applyTemplate, exportTemplateFile, importTemplateFile,
  templateDraft, entriesFromItems, TEMPLATE_MEDIA_TYPE, type PersonalTemplate, type PreviewRow, type DraftEntry, type TemplateDraft } from "./personal-templates.ts";
import { templateTasks, type TemplateId } from "./activity-templates.ts";
import { KindIcon } from "./KindIcon.tsx";
import { announce } from "./ui/announce.tsx";
import { t } from "./i18n.ts";
import { CloseButton, EditButton, useBackdropClose } from "./ui/CloseButton.tsx";

type Step = { kind: "list" } | { kind: "apply"; template: PersonalTemplate; rows: PreviewRow[] } | { kind: "edit"; draft: TemplateDraft; sources: Record<string, LocalItem["geometry"]> };
type Props = { db: GreenCoreDB; items: readonly LocalItem[]; start: "list" | "create"; onClose: () => void; onApplied: (added: LocalItem[]) => Promise<void>;
  // Built-in suggestions keep their reserved task identities (household places rely on them).
  onApplySuggestion: (id: TemplateId, indices: number[]) => Promise<{ added: LocalItem[]; skipped: number }> };

const SUGGESTION = "suggestion:";
const lockIcon = <svg className="template-lock" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>;

export function TemplatesDialog({ db, items, start, onClose, onApplied, onApplySuggestion }: Props) {
  const dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), lock = useRef(false);
  const [prep] = useState(() => new PreparednessDB("personal"));
  const [templates, setTemplates] = useState<PersonalTemplate[]>([]);
  const [records, setRecords] = useState<PreparednessRecord[]>([]);
  const [step, setStepRaw] = useState<Step>({ kind: "list" });
  const [ticked, setTicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [failed, setFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string>();
  const [pick, setPick] = useState<string[]>([]);
  const [includeLocation, setIncludeLocation] = useState<string[]>([]);
  const setStep = (next: Step) => { setStepRaw(next); setMessage(""); setFailed(false); setConfirmDelete(undefined); requestAnimationFrame(() => heading.current?.focus()); };

  useEffect(() => { dialog.current?.showModal(); if (start === "create") newTemplate(true); }, []);
  useEffect(() => {
    const a = liveQuery(() => listTemplates(db)).subscribe({ next: setTemplates, error: () => { setFailed(true); setMessage(t.templateSaveFailed); } });
    const b = liveQuery(() => readPreparedness(prep)).subscribe({ next: setRecords });
    return () => { a.unsubscribe(); b.unsubscribe(); prep.close(); };
  }, [db, prep]);

  async function run(work: () => Promise<string | void>, failure: string = t.templateSaveFailed) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setFailed(false); setMessage("");
    try { const done = await work(); if (done) { setMessage(done); announce(done); } }
    catch { setFailed(true); setMessage(failure); }
    finally { lock.current = false; setBusy(false); }
  }
  const eligible = records.filter(r => r.templateEligible);
  const places = eligible.filter((r): r is Extract<PreparednessRecord, { kind: "place" }> => r.kind === "place");
  const contacts = eligible.filter((r): r is Extract<PreparednessRecord, { kind: "contact" }> => r.kind === "contact");
  const candidates = items.filter(i => !i.deleted && i.kind !== "resource");

  function newTemplate(fromItems = false) {
    setPick(fromItems ? candidates.filter(i => i.kind === "task").map(i => i.id) : []);
    setIncludeLocation([]);
    setStep({ kind: "edit", draft: { name: "", entries: [] }, sources: {} });
  }
  async function openApply(template: PersonalTemplate) {
    const rows = await previewTemplate(db, prep, template);
    setTicked(rows.filter(r => !r.duplicate).map(r => r.entry.entryId));
    setStep({ kind: "apply", template, rows });
  }
  async function openEdit(template: PersonalTemplate) {
    setPick([]); setIncludeLocation([]);
    setStep({ kind: "edit", draft: await templateDraft(prep, template), sources: Object.fromEntries(template.entries.filter(e => e.geometry).map(e => [e.entryId, e.geometry!])) });
  }
  function download(template: PersonalTemplate) {
    const { text, omitted } = exportTemplateFile(template);
    const url = URL.createObjectURL(new Blob([text], { type: TEMPLATE_MEDIA_TYPE }));
    const a = document.createElement("a");
    a.href = url; a.download = `${template.name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "mal"}.green-core-template.json`;
    document.body.append(a);
    try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
    if (omitted) { setMessage(t.templateOmitted(omitted)); announce(t.templateOmitted(omitted)); }
  }
  // A suggestion is used as it is, or edited: saving the edited copy makes it one of "Mine maler",
  // and the suggestion with the same name is then hidden (owner feedback, 4 Dec 2026).
  const suggestionEntries = (id: TemplateId): DraftEntry[] => templateTasks(id).map(title => ({ entryId: crypto.randomUUID(), kind: "task", title, note: "" }));
  function applySuggestion(id: TemplateId) {
    const now = new Date().toISOString();
    void openApply({ id: `${SUGGESTION}${id}`, name: t.activityTemplates[id].title, version: 1, entries: suggestionEntries(id), createdAt: now, updatedAt: now, origin: "user" } as PersonalTemplate);
  }
  function editSuggestion(id: TemplateId) {
    setPick([]); setIncludeLocation([]);
    setStep({ kind: "edit", draft: { name: t.activityTemplates[id].title, entries: suggestionEntries(id) }, sources: {} });
  }
  const mine = new Set(templates.map(tpl => tpl.name.trim().toLocaleLowerCase()));
  const suggestions = (Object.keys(t.activityTemplates) as TemplateId[]).filter(id => !mine.has(t.activityTemplates[id].title.trim().toLocaleLowerCase()));

  const close = () => { if (!lock.current) onClose(); };
  const backdrop = useBackdropClose(close, () => step.kind === "list");
  const title = step.kind === "list" ? t.templatesTitle : step.kind === "apply" ? t.templateApplyTitle(step.template.name) : step.draft.id ? t.templateEdit : t.newTemplate;

  return <dialog ref={dialog} className="archive-dialog templates-dialog" aria-labelledby="templates-title" {...backdrop} onCancel={e => { e.preventDefault(); if (step.kind !== "list" && !busy) setStep({ kind: "list" }); else close(); }}>
    <div className="dialog-head"><h2 id="templates-title" ref={heading} tabIndex={-1}>{title}</h2><CloseButton onPress={close} isDisabled={busy}/></div>

    {step.kind === "list" && <>
      <section className="gc-section"><div className="section-head"><h3>{t.savedTemplates}</h3></div>
      {templates.length === 0 ? <p>{t.noTemplates}</p> : <ul className="template-list">{templates.map(tpl => <li key={tpl.id} data-template={tpl.name}>
        <strong>{tpl.name}</strong> <span className="row-kind">{t.templateEntryCount(tpl.entries.length)}</span>
        <div className="row-buttons">
          <button className="primary" disabled={busy} onClick={() => void openApply(tpl)}>{t.applyTemplate}</button>
          <EditButton isDisabled={busy} onPress={() => void openEdit(tpl)}/>
          <button disabled={busy} onClick={() => download(tpl)}>{t.templateDownload}</button>
          <button disabled={busy} onClick={() => setConfirmDelete(tpl.id)}>{t.delete}</button>
        </div>
        {confirmDelete === tpl.id && <div className="row-buttons" role="group" aria-label={t.templateConfirmDelete(tpl.name)}>
          <p>{t.templateConfirmDelete(tpl.name)}</p>
          <button className="danger" disabled={busy} onClick={() => void run(async () => { await deleteTemplate(db, prep, tpl.id); setConfirmDelete(undefined); return t.templateDeleted(tpl.name); })}>{t.templateDelete}</button>
          <button disabled={busy} onClick={() => setConfirmDelete(undefined)}>{t.cancel}</button>
        </div>}
      </li>)}</ul>}
      <div className="row-buttons template-actions">
        <button disabled={busy} onClick={() => newTemplate(true)}>{t.newTemplate}</button>
      <label className="file-button" data-disabled={busy || undefined}>{t.templateImport}<input type="file" className="visually-hidden-input" accept=".json,application/json" disabled={busy} onChange={e => {
        const file = e.currentTarget.files?.[0], input = e.currentTarget;
        if (!file) return;
        void run(async () => {
          try { const row = await importTemplateFile(db, await file.text(), t.templateImportedLabel); return t.templateImported(row.name); }
          finally { input.value = ""; }
        }, t.templateImportFailed);
      }}/></label>
      </div>
      </section>
      {suggestions.length > 0 && <section className="gc-section"><div className="section-head"><h3>{t.templateSuggestions}</h3></div>
      <ul className="template-list">{suggestions.map(id => <li key={id} data-suggestion={t.activityTemplates[id].title}>
        <strong>{t.activityTemplates[id].title}</strong> <span className="row-kind">{t.templateEntryCount(templateTasks(id).length)}</span>
        <div className="row-buttons"><button className="primary" disabled={busy} onClick={() => applySuggestion(id)}>{t.applyTemplate}</button>
          <EditButton isDisabled={busy} onPress={() => editSuggestion(id)}/></div>
      </li>)}</ul></section>}
    </>}

    {step.kind === "apply" && <>
      <fieldset disabled={busy}><legend>{t.templateEntries}</legend>
        {step.rows.map(row => <div key={row.entry.entryId} className="template-preview-row" data-duplicate={row.duplicate || undefined}>
          <label><input type="checkbox" checked={ticked.includes(row.entry.entryId)} onChange={e => {
            const on = e.currentTarget.checked; setTicked(xs => on ? [...xs, row.entry.entryId] : xs.filter(x => x !== row.entry.entryId));
          }}/><KindIcon kind={row.entry.kind}/>{row.entry.title || t.untitled(row.entry.kind)}</label>
          {row.duplicate && <span className="row-kind">{t.templateAlreadyInPlan}</span>}
          {row.entry.geometry && <span className="row-kind">{t.templateMapIncluded}</span>}
          {(row.place || row.contacts.length > 0) && <span className="row-kind template-private">{lockIcon}{t.templateOnlyDevice}: {[
            ...(row.place ? [row.place.available ? row.place.label : t.templateUnavailable] : []),
            ...row.contacts.map(c => c.available ? c.label : t.templateUnavailable)].join(", ")}</span>}
        </div>)}
      </fieldset>
      <div className="row-buttons">
        <button className="primary" disabled={busy || !ticked.length} onClick={() => void run(async () => {
          if (step.template.id.startsWith(SUGGESTION)) {
            const id = step.template.id.slice(SUGGESTION.length) as TemplateId;
            const indices = step.template.entries.flatMap((e, i) => ticked.includes(e.entryId) ? [i] : []);
            const { added, skipped } = await onApplySuggestion(id, indices);
            announce(t.templateResult(added.length, skipped)); onClose(); return;
          }
          const { added, unavailable } = await applyTemplate(db, prep, step.template, ticked);
          await onApplied(added);
          const done = t.templateApplied(added.length, unavailable);
          announce(done); onClose();
        })}>{t.templateAddN(ticked.length)}</button>
        <button disabled={busy} onClick={() => setStep({ kind: "list" })}>{t.cancel}</button>
      </div>
    </>}

    {step.kind === "edit" && <TemplateEditor key={step.draft.id ?? "new"} step={step} busy={busy} candidates={candidates} places={places} contacts={contacts}
      pick={pick} setPick={setPick} includeLocation={includeLocation} setIncludeLocation={setIncludeLocation}
      onCancel={() => setStep({ kind: "list" })}
      onSave={draft => run(async () => {
        if (!draft.name.trim()) { setFailed(true); setMessage(t.templateNeedsName); return; }
        if (!draft.entries.length) { setFailed(true); setMessage(t.templateNeedsEntry); return; }
        const saved = await saveTemplate(db, prep, draft);
        setStep({ kind: "list" });
        return t.templateSaved(saved.name);
      })}/>}

    <p role={failed ? "alert" : "status"}>{message}</p>
  </dialog>;
}

function TemplateEditor({ step, busy, candidates, places, contacts, pick, setPick, includeLocation, setIncludeLocation, onCancel, onSave }: {
  step: Extract<Step, { kind: "edit" }>; busy: boolean; candidates: readonly LocalItem[];
  places: readonly Extract<PreparednessRecord, { kind: "place" }>[]; contacts: readonly Extract<PreparednessRecord, { kind: "contact" }>[];
  pick: string[]; setPick: (f: (xs: string[]) => string[]) => void; includeLocation: string[]; setIncludeLocation: (f: (xs: string[]) => string[]) => void;
  onCancel: () => void; onSave: (draft: TemplateDraft) => Promise<void>;
}) {
  const [name, setName] = useState(step.draft.name);
  const [entries, setEntries] = useState<DraftEntry[]>(step.draft.entries);
  // Geometry each entry could carry: from its item, or what the template had when editing began.
  const [sources, setSources] = useState<Record<string, LocalItem["geometry"]>>(step.sources);
  const update = (id: string, patch: Partial<DraftEntry>) => setEntries(xs => xs.map(e => e.entryId === id ? { ...e, ...patch } : e));
  const move = (i: number, by: number) => setEntries(xs => { const next = [...xs]; const [row] = next.splice(i, 1); next.splice(i + by, 0, row!); return next; });
  function addPicked() {
    const chosen = candidates.filter(i => pick.includes(i.id));
    const made = entriesFromItems(chosen, new Set(includeLocation));
    setSources(s => ({ ...s, ...Object.fromEntries(made.map((e, i) => [e.entryId, chosen[i]!.geometry])) }));
    setEntries(xs => [...xs, ...made]);
    setPick(() => []); setIncludeLocation(() => []);
  }
  return <form className="template-editor" onSubmit={e => { e.preventDefault(); void onSave({ ...step.draft, name, entries }); }}>
    <label>{t.templateName}<input value={name} maxLength={80} required disabled={busy} onChange={e => setName(e.currentTarget.value)}/></label>
    <fieldset disabled={busy}><legend>{t.templateEntries}</legend>
      {entries.length === 0 && <p>{t.templateNeedsEntry}</p>}
      <ol className="template-entries">{entries.map((entry, i) => {
        const map = entry.kind === "point" || entry.kind === "line" || entry.kind === "area", source = sources[entry.entryId];
        const label = entry.title || t.untitled(entry.kind);
        return <li key={entry.entryId} className="template-entry">
          <div className="template-entry-head"><KindIcon kind={entry.kind}/><span className="row-kind">{t.kindName(entry.kind)}</span></div>
          <label>{t.title}<input value={entry.title} maxLength={200} onChange={e => update(entry.entryId, { title: e.currentTarget.value })}/></label>
          <label>{t.note}<textarea value={entry.note} rows={2} onChange={e => update(entry.entryId, { note: e.currentTarget.value })}/></label>
          {map ? <p className="row-kind">{t.templateMapIncluded}</p> : source && <label className="template-check"><input type="checkbox" checked={!!entry.geometry}
            onChange={e => update(entry.entryId, e.currentTarget.checked ? { geometry: source } : { geometry: undefined, style: undefined })}/>{t.templateIncludeLocation}</label>}
          {entry.kind === "task" && <>
            <label>{t.templatePlace} <span className="row-kind">({t.templateOnlyDevice})</span><select value={entry.placeId ?? ""} onChange={e => update(entry.entryId, { placeId: e.currentTarget.value || undefined })}>
              <option value="">{t.templateNoPlace}</option>
              {places.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
              {entry.placeId && !places.some(p => p.id === entry.placeId) && <option value={entry.placeId}>{t.templateUnavailable}</option>}
            </select></label>
            <fieldset className="template-contacts"><legend>{t.templateWhoToContact} <span className="row-kind">({t.templateOnlyDevice})</span></legend>
              {contacts.length === 0 && !(entry.contactIds?.length) && <p className="row-kind">{t.templateNoEligible}</p>}
              {contacts.map(c => <label key={c.id} className="template-check"><input type="checkbox" checked={!!entry.contactIds?.includes(c.id)} onChange={e => {
                const on = e.currentTarget.checked, ids = entry.contactIds ?? [];
                update(entry.entryId, { contactIds: on ? [...ids, c.id] : ids.filter(x => x !== c.id) });
              }}/>{c.label}{c.method ? ` · ${c.method}` : ""}</label>)}
              {(entry.contactIds ?? []).filter(id => !contacts.some(c => c.id === id)).map(id => <label key={id} className="template-check"><input type="checkbox" checked onChange={() =>
                update(entry.entryId, { contactIds: (entry.contactIds ?? []).filter(x => x !== id) })}/>{t.templateUnavailable}</label>)}
            </fieldset>
          </>}
          <div className="row-buttons">
            {i > 0 && <button type="button" onClick={() => move(i, -1)} aria-label={`${t.moveUp}: ${label}`}>{t.moveUp}</button>}
            {i < entries.length - 1 && <button type="button" onClick={() => move(i, 1)} aria-label={`${t.moveDown}: ${label}`}>{t.moveDown}</button>}
            <button type="button" onClick={() => setEntries(xs => xs.filter(x => x.entryId !== entry.entryId))}>{t.templateRemoveEntry(label)}</button>
          </div>
        </li>;
      })}</ol>
      <button type="button" onClick={() => setEntries(xs => [...xs, { entryId: crypto.randomUUID(), kind: "task", title: "", note: "" }])}>{t.templateAddTask}</button>
    </fieldset>
    {candidates.length > 0 && <details className="template-pick" open={!step.draft.id && entries.length === 0}>
      <summary>{t.templateAddFromItems}</summary>
      <fieldset disabled={busy}><legend className="visually-hidden">{t.templateAddFromItems}</legend>
        {candidates.map(item => <div key={item.id} className="template-pick-row">
          <label className="template-check"><input type="checkbox" checked={pick.includes(item.id)} onChange={e => {
            const on = e.currentTarget.checked; setPick(xs => on ? [...xs, item.id] : xs.filter(x => x !== item.id));
          }}/><KindIcon kind={item.kind}/>{item.title || t.untitled(item.kind)}</label>
          {item.geometry && (item.kind === "task" || item.kind === "note") && pick.includes(item.id) &&
            <label className="template-check template-sub"><input type="checkbox" checked={includeLocation.includes(item.id)} onChange={e => {
              const on = e.currentTarget.checked; setIncludeLocation(xs => on ? [...xs, item.id] : xs.filter(x => x !== item.id));
            }}/>{t.templateIncludeLocation}</label>}
        </div>)}
        <button type="button" disabled={!pick.length} onClick={addPicked}>{t.templateAddSelected}</button>
      </fieldset>
    </details>}
    <div className="row-buttons">
      <ActionButton icon="save" label={t.save} type="submit" className="primary" isDisabled={busy}/>
      <button type="button" disabled={busy} onClick={onCancel}>{t.cancel}</button>
    </div>
  </form>;
}
