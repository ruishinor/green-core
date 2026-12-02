/** Screen-space displacement; a small tap never moves a vertex. */
export type ScreenPair = [number, number];
export const DRAG_THRESHOLD = 4;
export function dragPosition(origin: ScreenPair, start: ScreenPair, current: ScreenPair, scale: ScreenPair): ScreenPair {
  return [origin[0] + (current[0] - start[0]) * scale[0], origin[1] + (current[1] - start[1]) * scale[1]];
}
export function crossedDragThreshold(start: ScreenPair, current: ScreenPair): boolean {
  return Math.hypot(current[0] - start[0], current[1] - start[1]) >= DRAG_THRESHOLD;
}
export function insideCanvas(point: ScreenPair, bounds: {left: number; right: number; top: number; bottom: number}): boolean {
  return point[0] >= bounds.left && point[0] <= bounds.right && point[1] >= bounds.top && point[1] <= bounds.bottom;
}
