// "Who to contact" and place on a task made from a template (O-4). Read from the
// device-only preparedness store; nothing here is part of the item.
import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { PreparednessDB } from "./preparedness.ts";
import { taskPrivateLinks, type PrivateRef } from "./personal-templates.ts";
import { CopyContent } from "./CopyContent.tsx";
import { t } from "./i18n.ts";

export function TaskPrivateLinks({ taskId }: { taskId: string }) {
  const [links, setLinks] = useState<{ place?: PrivateRef; contacts: PrivateRef[] } | null>(null);
  useEffect(() => {
    const prep = new PreparednessDB("personal");
    const sub = liveQuery(() => taskPrivateLinks(prep, taskId)).subscribe({ next: setLinks, error: () => setLinks(null) });
    return () => { sub.unsubscribe(); prep.close(); };
  }, [taskId]);
  if (!links || (!links.place && !links.contacts.length)) return null;
  return <div className="task-private-links" data-task-private-links>
    {links.place && <p><strong>{t.taskPlace}:</strong> {links.place.available ? links.place.label : t.templateUnavailable} <span className="row-kind">({t.templateOnlyDevice})</span></p>}
    {links.contacts.length > 0 && <>
      <p><strong>{t.whoToContact}</strong> <span className="row-kind">({t.templateOnlyDevice})</span></p>
      <ul>{links.contacts.map(c => <li key={c.recordId} className="copy-row">{c.available
        ? <><span>{c.label}{c.method ? ` · ${c.method}` : ""}</span>{c.method && <CopyContent value={c.method} label={t.contactMethod}/>}</>
        : <span>{t.templateUnavailable}</span>}</li>)}</ul>
    </>}
  </div>;
}
