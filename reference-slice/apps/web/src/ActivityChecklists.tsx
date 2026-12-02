import { useRef, useState } from "react";
import { Button } from "react-aria-components";
import { templateIds, type TemplateId, type ChecklistResult } from "./activity-checklists.ts";
import { t } from "./i18n.ts";

export function ActivityChecklists({ disabled, onApply }: { disabled: boolean; onApply: (id: TemplateId) => Promise<ChecklistResult> }) {
  const [choice, setChoice] = useState<TemplateId | "">("");
  const [result, setResult] = useState<ChecklistResult | "failed" | null>(null);
  const lock = useRef(false);
  const template = choice ? t.activityTemplates[choice] : null;
  const apply = async () => {
    if (!choice || disabled || lock.current) return;
    lock.current = true; setResult(null);
    try { setResult(await onApply(choice)); }
    catch { setResult("failed"); }
    finally { lock.current = false; }
  };
  return <details>
    <summary>{t.activityChecklists}</summary>
    <p>{t.checklistDisclosure}</p>
    <label>{t.chooseChecklist}<select value={choice} disabled={disabled} onChange={e => {
      const next = e.target.value as TemplateId | "";
      if (next === "" || templateIds.includes(next)) { setChoice(next); setResult(null); }
    }}>
      <option value="">{t.chooseChecklistPlaceholder}</option>
      {templateIds.map(id => <option key={id} value={id}>{t.activityTemplates[id].name}</option>)}
    </select></label>
    {template && <>
      <ul>{template.titles.map(title => <li key={title}>{title}</li>)}</ul>
      <p>{t.checklistDuplicate}</p>
      <Button isDisabled={disabled} onPress={() => void apply()}>{t.checklistApply}</Button>
    </>}
    {result && <p role={result === "failed" ? "alert" : "status"}>{result === "failed" ? t.checklistFailed : t.checklistResult(result.created, result.skipped)}</p>}
  </details>;
}
