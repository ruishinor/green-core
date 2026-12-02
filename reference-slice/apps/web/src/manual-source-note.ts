import { ItemFields, newItemFields } from "@gc/domain";
export interface ManualSource { label: string; href: string; author?: string }
/** Caller selects a reviewed directory entry. This is an authored summary,
 * not a provider record or a verified observation. */
export function manualSourceNote(source: ManualSource, title: string, summary: string, disclosure: string): ItemFields {
  const url = new URL(source.href);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      !source.label.trim() || !title.trim() || !summary.trim() || summary.length > 4000 || !disclosure.trim())
    throw new Error("invalid manual source note");
  return ItemFields.parse({ ...newItemFields("note", null), title: title.trim(),
    note: source.author ? `${source.author}. (${disclosure}). ${source.label}.\n${url.href}\n\n${summary.trim()}` : `${source.label}\n${url.href}\n${disclosure}\n\n${summary.trim()}`,
    sourceType: "reported_by_other", verification: "unverified" });
}
