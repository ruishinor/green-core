import { Marker, type Map as MlMap } from "maplibre-gl";
import { crossedDragThreshold, dragPosition, insideCanvas, type ScreenPair } from "./geometry-drag.ts";

type Pair = [number, number];
type Edit = {
  points: Pair[]; active: number; enabled: boolean;
  select: (index: number) => void;
  move: (index: number, point: Pair) => void;
  dragging: (value: boolean) => void;
};
type Handle = { marker: Marker; element: HTMLDivElement };
type Gesture = { id: number; index: number; element: HTMLDivElement; start: ScreenPair; origin: ScreenPair; moved: boolean };

/**
 * Pointer capture is confined to explicit vertex targets. Blank-map gestures
 * remain MapLibre's responsibility. The transient outline and handle never
 * write to the workspace or create history until a valid release.
 */
export class GeometryPointerHandles {
  private edit: Edit | null = null;
  private handles: Handle[] = [];
  private gesture: Gesture | null = null;
  private frame = 0;
  private pending: Pair | null = null;
  private suppressClick = false;
  constructor(private readonly map: MlMap, private readonly preview: (points: Pair[], active: number) => void) {
    window.addEventListener("pointerdown", this.newPointer, true);
  }
  // A compatibility click following a captured/cancelled gesture cannot
  // become a second tap-to-place. A fresh pointerdown clears the guard.
  blocksMapClick() { return this.suppressClick || this.gesture !== null; }

  update(edit: Edit) {
    const previous = this.edit;
    if (this.gesture && (!edit.enabled || previous?.points !== edit.points)) this.finish(false);
    this.edit = edit;
    while (this.handles.length > edit.points.length) this.handles.pop()!.marker.remove();
    for (let index = 0; index < edit.points.length; index++) {
      let handle = this.handles[index];
      if (!handle) {
        const element = document.createElement("div");
        element.className = "gc-vertex-handle";
        element.setAttribute("aria-hidden", "true");
        element.dataset.vertex = String(index);
        const dot = document.createElement("span");
        element.append(dot);
        // MapLibre listens to mouse/touch events as well as native pointer
        // events. Stop those only on a handle; do not disable map-wide pan.
        for (const name of ["mousedown", "mouseup", "mousemove", "touchstart", "touchmove", "touchend", "touchcancel", "click", "dblclick", "contextmenu"])
          element.addEventListener(name, e => e.stopPropagation());
        element.addEventListener("pointerdown", e => this.start(e, index, element));
        element.addEventListener("pointermove", this.move);
        element.addEventListener("pointerup", this.up);
        element.addEventListener("pointercancel", this.cancelPointer);
        element.addEventListener("lostpointercapture", this.cancelPointer);
        handle = { element, marker: new Marker({ element, anchor: "center" }).setLngLat(edit.points[index]).addTo(this.map) };
        this.handles.push(handle);
      }
      handle.element.dataset.active = String(index === (this.gesture?.index ?? edit.active));
      handle.element.dataset.enabled = String(edit.enabled);
      if (this.gesture?.index !== index) handle.marker.setLngLat(edit.points[index]);
    }
    if (!this.gesture) this.preview(edit.points, edit.active);
  }

  private start(e: PointerEvent, index: number, element: HTMLDivElement) {
    const edit = this.edit;
    if (!edit?.enabled || this.gesture || !e.isPrimary || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    this.map.stop();
    const origin = this.map.project(this.handles[index].marker.getLngLat());
    try { element.setPointerCapture(e.pointerId); } catch { return; }
    this.gesture = { id: e.pointerId, index, element, start: [e.clientX, e.clientY], origin: [origin.x, origin.y], moved: false };
    this.suppressClick = true;
    window.addEventListener("blur", this.cancel);
    window.addEventListener("keydown", this.escape, true);
    document.addEventListener("visibilitychange", this.hidden);
    this.map.on("movestart", this.cancel);
    element.dataset.dragging = "true";
    edit.dragging(true);
  }

  private move = (e: PointerEvent) => {
    const g = this.gesture;
    if (!g || e.pointerId !== g.id) return;
    e.preventDefault(); e.stopPropagation();
    if (!g.moved && !crossedDragThreshold(g.start, [e.clientX, e.clientY])) return;
    g.moved = true;
    this.pending = this.position(e, g);
    if (!this.frame) this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const gesture = this.gesture, point = this.pending, edit = this.edit;
      if (!gesture || !point || !edit) return;
      const next = edit.points.slice();
      next[gesture.index] = point;
      this.handles[gesture.index].marker.setLngLat(point);
      this.preview(next, gesture.index);
    });
  };
  private position(e: PointerEvent, g: Gesture): Pair {
    const canvas = this.map.getCanvas(), rect = canvas.getBoundingClientRect();
    const p = dragPosition(g.origin, g.start, [e.clientX, e.clientY], [canvas.clientWidth / Math.max(1, rect.width), canvas.clientHeight / Math.max(1, rect.height)]);
    const coord = this.map.unproject(p).wrap();
    return [coord.lng, coord.lat];
  }
  private up = (e: PointerEvent) => {
    const g = this.gesture;
    if (!g || e.pointerId !== g.id) return;
    e.preventDefault(); e.stopPropagation();
    const rect = this.map.getCanvas().getBoundingClientRect();
    const target = document.elementFromPoint(e.clientX, e.clientY);
    // Releasing over a covered panel or outside the map cancels the gesture.
    if (!insideCanvas([e.clientX, e.clientY], rect) || !target || !this.map.getCanvasContainer().contains(target)) {
      this.finish(false); return;
    }
    const moved = g.moved || crossedDragThreshold(g.start, [e.clientX, e.clientY]);
    this.finish(true, moved ? this.position(e, g) : undefined);
  };
  private cancelPointer = (e: PointerEvent) => { if (e.pointerId === this.gesture?.id) this.finish(false); };
  private newPointer = (e: PointerEvent) => {
    if (this.gesture) { if (e.pointerId !== this.gesture.id) this.finish(false); }
    else this.suppressClick = false;
  };
  private cancel = () => this.finish(false);
  private hidden = () => { if (document.hidden) this.finish(false); };
  private escape = (e: KeyboardEvent) => {
    if (e.key === "Escape" && this.gesture) { e.preventDefault(); e.stopPropagation(); this.finish(false); }
  };

  private finish(accepted: boolean, point?: Pair) {
    const g = this.gesture, edit = this.edit;
    if (!g) return;
    this.gesture = null; this.pending = null;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    window.removeEventListener("blur", this.cancel);
    window.removeEventListener("keydown", this.escape, true);
    document.removeEventListener("visibilitychange", this.hidden);
    this.map.off("movestart", this.cancel);
    delete g.element.dataset.dragging;
    // Capture may already have been implicitly released by the browser.
    try { if (g.element.hasPointerCapture(g.id)) g.element.releasePointerCapture(g.id); } catch { /* already released */ }
    if (!edit) return;
    this.handles[g.index]?.marker.setLngLat(edit.points[g.index]);
    this.preview(edit.points, edit.active);
    edit.dragging(false);
    if (accepted) {
      if (point) edit.move(g.index, point);
      else edit.select(g.index);
    }
  }

  clear() {
    this.finish(false);
    window.removeEventListener("pointerdown", this.newPointer, true);
    this.edit = null;
    for (const handle of this.handles) handle.marker.remove();
    this.handles = [];
  }
}
