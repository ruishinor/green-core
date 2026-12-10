// Minimal map check: shows one zone image and places notes at their in-game positions.
// Positions are percentages of the image, so markers stay correct at any size, zoom or scroll.
import { notesFromHandyNotes, notesFromGreenCoreVW, readDocument, toPercent } from "../vw-core/vw-core.mjs";

const $ = (id) => document.getElementById(id);
const stage = $("stage"), img = $("map-img"), list = $("list"), status = $("status");
let notes = [], imageUrl = null;

function say(text) { status.textContent = text; }

async function readNotes(file) {
  const text = await file.text();
  if (file.name.endsWith(".json")) return { ...readDocument(text), from: "interchange file" };
  const hn = notesFromHandyNotes(text);
  if (hn.found) return { notes: hn.notes, rejected: hn.skipped, from: "HandyNotes" };
  const own = notesFromGreenCoreVW(text);
  if (own.found) return { notes: own.notes, rejected: own.skipped, from: "GreenCoreVW" };
  throw new Error("No HandyNotes or GreenCoreVW notes found in this file");
}

function render() {
  const map = Number($("map").value);
  stage.querySelectorAll(".pin").forEach(p => p.remove());
  list.replaceChildren();
  const here = notes.filter(n => n.uiMapId === map);
  for (const n of here) {
    const li = document.createElement("li");
    const where = n.x === null ? "no exact spot" : `${(n.x * 100).toFixed(1)}, ${(n.y * 100).toFixed(1)}`;
    li.textContent = `${n.title || "(no title)"} — ${where}`;
    list.append(li);
    if (n.x === null) continue;
    const pin = document.createElement("button");
    pin.type = "button"; pin.className = "pin"; pin.dataset.id = n.id;
    pin.setAttribute("aria-label", `${n.title || "Note"} at ${where}`);
    pin.title = n.text ? `${n.title}\n${n.text}` : n.title;
    Object.assign(pin.style, toPercent(n.x, n.y));
    stage.append(pin);
  }
  const other = notes.length - here.length;
  say(`${here.length} note(s) on map ${map}` + (other ? `, ${other} on other maps` : "") +
    (img.naturalWidth ? `. Image ${img.naturalWidth} × ${img.naturalHeight} px.` : "."));
}

$("image").addEventListener("change", (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = URL.createObjectURL(file); img.src = imageUrl;
});
img.addEventListener("load", () => { stage.style.setProperty("--w", `${img.naturalWidth}px`); render(); });
$("notes").addEventListener("change", async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  try {
    const r = await readNotes(file); notes = r.notes; render();
    if (r.rejected.length) say(status.textContent + ` ${r.rejected.length} entr(y/ies) could not be read: ` + r.rejected.map(x => x.reason).join("; "));
  } catch (err) { notes = []; render(); say(`Could not read the notes file: ${err.message}`); }
});
$("map").addEventListener("input", render);
$("zoom").addEventListener("input", (e) => { stage.style.transform = `scale(${e.target.value})`; });

// Test hook: load fixtures by URL (?image=…&notes=…&map=…&w=…), used by check-viewer.mjs.
const q = new URLSearchParams(location.search);
if (q.get("map")) $("map").value = q.get("map");
if (q.get("w")) stage.style.setProperty("--w", `${Number(q.get("w"))}px`);
if (q.get("notes")) {
  const res = await fetch(q.get("notes")); const name = q.get("notes");
  notes = (await readNotes(new File([await res.text()], name.split("/").pop()))).notes;
}
if (q.get("image")) { img.src = q.get("image"); img.addEventListener("load", () => { if (q.get("w")) stage.style.setProperty("--w", `${Number(q.get("w"))}px`); render(); }, { once: true }); }
render();
