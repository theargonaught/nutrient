import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Long-press drag for a grid of tiles (Meals screen). Hold ~0.4s to pick a
// tile up; moving before that is treated as a normal scroll. While dragging,
// the drop target is whatever tile is under the finger:
//   - the middle of a tile   → "combine" (make/extend a folder), if allowed
//   - toward its left/right  → reorder before/after it
//   - empty space in the grid → move to the end
//   - outside `containerRef` → "outside" (e.g. drag a meal out of a folder)

export type DropTarget =
  | { type: 'combine'; id: string }
  | { type: 'before' | 'after'; id: string }
  | { type: 'end' }
  | { type: 'outside' }
  | null;

export interface DragState {
  id: string;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

interface Options {
  onDrop: (sourceId: string, target: DropTarget) => void;
  /** Whether `sourceId` may be dropped onto the middle of `targetId`. */
  canCombine?: (sourceId: string, targetId: string) => boolean;
  /** Region that counts as "inside"; dropping beyond it yields { type: 'outside' }. */
  containerRef?: React.RefObject<HTMLElement | null>;
  holdMs?: number;
}

const MOVE_TOLERANCE = 8;
const EDGE = 64;

function findTarget(
  x: number,
  y: number,
  sourceId: string,
  container: HTMLElement | null | undefined,
  canCombine: Options['canCombine'],
): DropTarget {
  const el = document.elementFromPoint(x, y) as HTMLElement | null;
  const tile = el?.closest<HTMLElement>('[data-tile-id]');
  if (tile && (!container || container.contains(tile))) {
    const id = tile.dataset.tileId!;
    if (id === sourceId) return null;
    const r = tile.getBoundingClientRect();
    const rx = (x - r.left) / r.width;
    const ry = (y - r.top) / r.height;
    if (rx > 0.25 && rx < 0.75 && ry > 0.15 && ry < 0.85 && canCombine?.(sourceId, id)) {
      return { type: 'combine', id };
    }
    return { type: rx < 0.5 ? 'before' : 'after', id };
  }
  if (container) {
    const r = container.getBoundingClientRect();
    const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    return inside ? { type: 'end' } : { type: 'outside' };
  }
  return { type: 'end' };
}

export function useTileDrag({ onDrop, canCombine, containerRef, holdMs = 400 }: Options) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [target, setTarget] = useState<DropTarget>(null);

  const dragRef = useRef<DragState | null>(null);
  const targetRef = useRef<DropTarget>(null);
  const pending = useRef<{ x: number; y: number; timer: number } | null>(null);
  const justDropped = useRef(false);
  const opts = useRef({ onDrop, canCombine, containerRef });
  useLayoutEffect(() => {
    opts.current = { onDrop, canCombine, containerRef };
  });

  // Window listeners live for the component's lifetime and do nothing unless
  // a press is pending or a drag is active.
  useEffect(() => {
    const reset = () => {
      if (pending.current) window.clearTimeout(pending.current.timer);
      pending.current = null;
      dragRef.current = null;
      targetRef.current = null;
      setDrag(null);
      setTarget(null);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) {
        const p = pending.current;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_TOLERANCE) reset(); // a scroll, not a hold
        return;
      }
      const next = { ...dragRef.current, x: e.clientX, y: e.clientY };
      dragRef.current = next;
      setDrag(next);
      const { containerRef: c, canCombine: cc } = opts.current;
      const t = findTarget(e.clientX, e.clientY, next.id, c?.current, cc);
      targetRef.current = t;
      setTarget(t);
      if (e.clientY < EDGE) window.scrollBy(0, -12);
      else if (e.clientY > window.innerHeight - EDGE) window.scrollBy(0, 12);
    };
    const onUp = () => {
      const d = dragRef.current;
      const t = targetRef.current;
      reset();
      if (d) {
        justDropped.current = true;
        window.setTimeout(() => (justDropped.current = false), 0);
        opts.current.onDrop(d.id, t);
      }
    };
    // Block page scrolling only while a tile is actually being dragged.
    const onTouchMove = (e: TouchEvent) => {
      if (dragRef.current) e.preventDefault();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', reset);
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      reset();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', reset);
      document.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  const bindTile = (id: string) => ({
    'data-tile-id': id,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || dragRef.current) return;
      const el = e.currentTarget;
      const x = e.clientX;
      const y = e.clientY;
      if (pending.current) window.clearTimeout(pending.current.timer);
      const timer = window.setTimeout(() => {
        const r = el.getBoundingClientRect();
        const d: DragState = { id, x, y, offsetX: x - r.left, offsetY: y - r.top, width: r.width, height: r.height };
        dragRef.current = d;
        setDrag(d);
        navigator.vibrate?.(25);
      }, holdMs);
      pending.current = { x, y, timer };
    },
    // Stop the long-press context menu / iOS callout from stealing the gesture.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    style: { WebkitTouchCallout: 'none', userSelect: 'none', WebkitUserSelect: 'none' } as React.CSSProperties,
  });

  /** True for the click event that immediately follows a drop, so it doesn't also "open" the tile. */
  const wasDrag = () => justDropped.current;

  return { drag, target, bindTile, wasDrag };
}
