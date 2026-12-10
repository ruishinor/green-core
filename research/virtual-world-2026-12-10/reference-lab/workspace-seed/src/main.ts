// Minimal workspace page: one zone map with pins, a list, import from HandyNotes, backup.
// Plain DOM on purpose: few moving parts. All data stays in this browser (IndexedDB "gc-vw-forever-v1").
import { toPercent, hnnewCommand } from "vw-core";
import { VwDB } from "./db.ts";
import { addRecord, editRecord, removeRecord, undoRemove, recordsOnMap } from "./records.ts";
import { importHandyNotes } from "./import-handynotes.ts";
import { makeBackup, restoreBackup } from "./backup.ts";

const db = new VwDB();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $("stage"), img = $<HTMLImageElement>("map-img"), list = $("list"), status = $("status");
const mapInput = $<HTMLInputElement>("map"), placeBtn = $<HTMLButtonElement>("place"), undoBtn = $<HTMLButtonElement>("undo");
let placing = false, lastDeleted: string | null = null, imageUrl: string | null = null;
const say = (t: string) => { status.textContent = t; };
const map = () => Number(mapInput.value);
const where = (x: number | null, y: number | null) => x === null || y === null ? "no exact spot" : `${(x * 100).toFixed(1)}, ${(y * 100).toFixed(1)}`;

async function showImage() {
  const stored = await db.vwImages.get(map());
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = stored ? URL.createObjectURL(stored.blob) : null;
  img.hidden = !stored; if (imageUrl) img.src = imageUrl; else img.removeAttribute("src");
  stage.style.setProperty("--w", stored ? `${stored.width}px` : "0px");
}

async function render() {
  stage.querySelectorAll(".pin").forEach(p => p.remove());
  list.replaceChildren();
  for (const { item, placement: p } of await recordsOnMap(db, map())) {
    const label = item.title || "(no title)";
    if (p.x !== null && p.y !== null) {
      const pin = document.createElement("button");
      pin.type = "button"; pin.className = "pin" + (item.kind === "task" ? " task" : ""); pin.dataset.id = item.id;
      pin.setAttribute("aria-label", `${label}, ${where(p.x, p.y)}`);
      Object.assign(pin.style, toPercent(p.x, p.y));
      pin.addEventListener("click", (e) => { e.stopPropagation(); (document.getElementById(`row-${item.id}`)?.querySelector("input") as HTMLInputElement | null)?.focus(); });
      stage.append(pin);
    }
    const li = document.createElement("li"); li.id = `row-${item.id}`;
    const title = document.createElement("input");
    title.value = item.title; title.maxLength = 200; title.setAttribute("aria-label", "Title");
    title.readOnly = p.origin === "handynotes";
    title.addEventListener("change", async () => { await editRecord(db, item.id, { title: title.value }); await render(); });
    li.append(title, ` ${item.kind === "task" ? "task" : "note"} · ${where(p.x, p.y)}${p.origin === "handynotes" ? " · from the game" : ""}${p.missingSince ? " · no longer in the game file" : ""} `);
    if (item.kind === "task") {
      const done = document.createElement("input"); done.type = "checkbox"; done.checked = item.workStatus === "done"; done.setAttribute("aria-label", "Done");
      done.addEventListener("change", async () => { await editRecord(db, item.id, { workStatus: done.checked ? "done" : "open" }); });
      li.append(done);
    }
    const cmd = p.x !== null && p.y !== null ? hnnewCommand(p.x, p.y) : null;
    if (cmd) {
      const copy = document.createElement("button"); copy.type = "button"; copy.textContent = "Copy /hnnew";
      copy.addEventListener("click", async () => { await navigator.clipboard?.writeText(cmd); say(`Copied "${cmd}". Paste it in the game while you are in this zone.`); });
      li.append(copy);
    }
    const del = document.createElement("button"); del.type = "button"; del.textContent = "Delete";
    del.addEventListener("click", async () => { await removeRecord(db, item.id); lastDeleted = item.id; undoBtn.hidden = false; say(`Deleted "${label}".`); await render(); });
    li.append(del);
    list.append(li);
  }
}

placeBtn.addEventListener("click", () => { placing = !placing; placeBtn.setAttribute("aria-pressed", String(placing)); say(placing ? "Click the map to add a note there." : ""); });
stage.addEventListener("click", async (e) => {
  if (!placing || img.hidden) return;
  const r = img.getBoundingClientRect();
  const x = Math.round(((e.clientX - r.left) / r.width) * 10000) / 10000, y = Math.round(((e.clientY - r.top) / r.height) * 10000) / 10000;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  await addRecord(db, "note", "", { uiMapId: map(), x, y });
  await render(); say(`Note added at ${where(x, y)}.`);
});
$("add-task").addEventListener("click", async () => { await addRecord(db, "task", "", { uiMapId: map(), x: null, y: null }); await render(); });
undoBtn.addEventListener("click", async () => { if (lastDeleted && await undoRemove(db, lastDeleted)) say("Restored."); lastDeleted = null; undoBtn.hidden = true; await render(); });
mapInput.addEventListener("change", async () => { await showImage(); await render(); });
$<HTMLInputElement>("image").addEventListener("change", async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
  const bmp = await createImageBitmap(file);
  await db.vwImages.put({ uiMapId: map(), blob: file, width: bmp.width, height: bmp.height, source: "wow.export", addedAt: new Date().toISOString() });
  say(`Map ${map()} image saved: ${bmp.width} × ${bmp.height} px.`); $<HTMLInputElement>("restore").addEventListener("change", async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
  if (await db.items.count() || await db.vwPlacements.count()) { say("Restore only works into an empty workspace. Back up, then use \"Delete all workspace data\" first."); return; }
  try { await restoreBackup(db, await file.text()); say("Backup restored. Choose the map images again."); }
  catch (err) { say(`Nothing was restored: ${(err as Error).message}`); }
  await showImage(); await render();
});
$("wipe").addEventListener("click", async () => {
  if (!confirm("Delete all notes, tasks and map images in this workspace? This cannot be undone. Notes in the game are not affected.")) return;
  db.close(); await db.delete(); location.reload();
});
await showImage(); await render();
});
$<HTMLInputElement>("handynotes").addEventListener("change", async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
  try {
    const r = await importHandyNotes(db, await file.text());
    say(`${r.read} notes read: ${r.added} new, ${r.changed} changed, ${r.missing} no longer in the game file` + (r.unreadable ? `, ${r.unreadable} could not be read.` : "."));
  } catch (err) { say(`Could not read the file: ${(err as Error).message}`); }
  await render();
});
$("backup").addEventListener("click", async () => {
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([await makeBackup(db)], { type: "application/json" }));
    a.download = `forever-workspace-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  } catch (err) { say(`Backup failed: ${(err as Error).message}`); }
});
$<HTMLInputElement>("restore").addEventListener("change", async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
  if (await db.items.count() || await db.vwPlacements.count()) { say("Restore only works into an empty workspace. Back up, then use \"Delete all workspace data\" first."); return; }
  try { await restoreBackup(db, await file.text()); say("Backup restored. Choose the map images again."); }
  catch (err) { say(`Nothing was restored: ${(err as Error).message}`); }
  await showImage(); await render();
});
$("wipe").addEventListener("click", async () => {
  if (!confirm("Delete all notes, tasks and map images in this workspace? This cannot be undone. Notes in the game are not affected.")) return;
  db.close(); await db.delete(); location.reload();
});
await showImage(); await render();
