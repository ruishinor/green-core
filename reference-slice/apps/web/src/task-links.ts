import type { Item } from "@gc/domain";
// A relationship does not create geometry or grant access. Only resolve against
// the currently supplied, same-workspace live records.
export function linkTarget(task: Item, items: Item[]): Item | undefined {
  if (task.kind !== "task" || !task.relatedItemId || task.deleted) return undefined;
  return items.find(i => i.id === task.relatedItemId && i.id !== task.id && i.workspaceId === task.workspaceId &&
    !i.deleted && i.kind !== "task" && i.geometry !== null);
}
export function linkChoices(task: Item, items: Item[]): Item[] {
  return items.filter(i => i.id !== task.id && i.workspaceId === task.workspaceId && !i.deleted && i.kind !== "task" && i.geometry !== null);
}
