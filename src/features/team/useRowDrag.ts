import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, PanResponder, Platform, type GestureResponderHandlers, type HostInstance } from 'react-native';

import { haptic, layout, motion, useScreenScroll } from '@/design';

/** A row's top and height, in the screen's scrolled content, so scrolling doesn't move it. */
interface Span {
  top: number;
  height: number;
}

export interface RowDrag {
  /** The row being dragged, if any. */
  dragging: string | null;
  /** The row under the dragged one. */
  over: string | null;
  /** Spread on a drag handle. */
  handlers: (key: string) => GestureResponderHandlers;
  /** Attach to each row, to find the one under the pointer. */
  rowRef: (key: string) => (view: HostInstance | null) => void;
  /** Attach to the view that holds the rows and the floating copy of the dragged one. */
  containerRef: (view: HostInstance | null) => void;
  /** Where the floating copy sits in the container, and how far it has moved. */
  ghost: { top: number; shift: Animated.Value } | null;
}

/**
 * Press a row's handle and drag it onto another row. The screen scrolls when
 * the row nears its top or bottom edge. Dropping calls `onDrop` with both rows.
 */
export function useRowDrag(onDrop: (dragged: string, target: string) => void, enabled = true): RowDrag {
  const scroll = useScreenScroll();
  const rows = useRef(new Map<string, HostInstance>());
  const container = useRef<HostInstance | null>(null);
  const spans = useRef(new Map<string, Span>());
  const responders = useRef(new Map<string, GestureResponderHandlers>());
  const shift = useRef(new Animated.Value(0)).current;
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [ghostTop, setGhostTop] = useState<number | null>(null);
  // The drag as it runs, read by handlers made once per row.
  const live = useRef({
    key: null as string | null,
    over: null as string | null,
    pointer: 0,
    dy: 0,
    startOffset: 0,
    frame: 0,
  });
  const latest = useRef({ onDrop, enabled, scroll });
  latest.current = { onDrop, enabled, scroll };

  const offset = () => latest.current.scroll?.offset() ?? 0;

  const hit = (pointer: number): string | null => {
    const y = pointer + offset();
    for (const [key, span] of spans.current) if (y >= span.top && y < span.top + span.height) return key;
    return null;
  };

  const step = useCallback(() => {
    const s = live.current;
    if (!s.key) return;
    const { height } = Dimensions.get('window');
    const sc = latest.current.scroll;
    if (sc && s.pointer < layout.dragEdge) sc.scrollBy(-motion.dragScrollStep);
    else if (sc && s.pointer > height - layout.dragEdge) sc.scrollBy(motion.dragScrollStep);
    shift.setValue(s.dy + offset() - s.startOffset);
    const target = hit(s.pointer);
    if (target !== s.over) {
      s.over = target;
      setOver(target);
      if (target && target !== s.key) haptic('select');
    }
    s.frame = requestAnimationFrame(step);
  }, [shift]);

  const setSelectable = (on: boolean) => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.body.style.userSelect = on ? '' : 'none';
  };

  const start = (key: string, pointer: number) => {
    const s = live.current;
    s.key = key;
    s.over = key;
    s.pointer = pointer;
    s.dy = 0;
    s.startOffset = offset();
    shift.setValue(0);
    spans.current.clear();
    const at = s.startOffset;
    for (const [k, view] of rows.current) view.measureInWindow((_x, y, _w, h) => spans.current.set(k, { top: y + at, height: h }));
    // Measured last, so every row is measured by the time this answers.
    container.current?.measureInWindow((_x, y) => {
      const span = spans.current.get(key);
      if (span && live.current.key === key) setGhostTop(span.top - (y + at));
    });
    setDragging(key);
    setOver(key);
    setSelectable(false);
    haptic('tap');
    s.frame = requestAnimationFrame(step);
  };

  const finish = (drop: boolean) => {
    const s = live.current;
    cancelAnimationFrame(s.frame);
    const { key, over: target } = s;
    s.key = null;
    s.over = null;
    setDragging(null);
    setOver(null);
    setGhostTop(null);
    setSelectable(true);
    if (drop && key && target && target !== key) latest.current.onDrop(key, target);
  };

  useEffect(
    () => () => {
      cancelAnimationFrame(live.current.frame);
      setSelectable(true);
    },
    [],
  );

  const handlers = (key: string) => {
    let h = responders.current.get(key);
    if (!h) {
      h = PanResponder.create({
        onStartShouldSetPanResponder: () => latest.current.enabled,
        onMoveShouldSetPanResponder: () => latest.current.enabled,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (_e, g) => start(key, g.y0),
        onPanResponderMove: (_e, g) => {
          live.current.pointer = g.moveY;
          live.current.dy = g.dy;
        },
        onPanResponderRelease: () => finish(true),
        onPanResponderTerminate: () => finish(false),
      }).panHandlers;
      responders.current.set(key, h);
    }
    return h;
  };

  const rowRef = (key: string) => (view: HostInstance | null) => {
    if (view) rows.current.set(key, view);
    else rows.current.delete(key);
  };

  return {
    dragging,
    over,
    handlers,
    rowRef,
    containerRef: (view) => {
      container.current = view;
    },
    ghost: dragging && ghostTop !== null ? { top: ghostTop, shift } : null,
  };
}
