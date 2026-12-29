import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Quiet mode of the focus page: after a few idle seconds everything but the clock fades out.
 * Lives outside React context so the app shell does not re-render on every timer tick.
 */
const IDLE_MS = 4000;

let quiet = false;
let enabled = false;
let blockers = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function setQuiet(next: boolean) {
  if (quiet === next) return;
  quiet = next;
  listeners.forEach((listener) => listener());
}

/** Something happened on screen: show everything and start counting again. */
export function wakeFocusQuiet() {
  if (timer) clearTimeout(timer);
  timer = enabled && blockers === 0 ? setTimeout(() => setQuiet(true), IDLE_MS) : null;
  setQuiet(false);
}

function onPointerDown(event: PointerEvent) {
  // A tap ends with a click aimed at whatever is visible by then. Wake up after it,
  // so the first tap brings the controls back without pressing one of them.
  if (quiet && event.pointerType !== 'mouse') return;
  wakeFocusQuiet();
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerType === 'mouse') wakeFocusQuiet();
}

function onPointerEnd(event: PointerEvent) {
  if (event.pointerType !== 'mouse') setTimeout(wakeFocusQuiet, 60);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const isQuiet = () => quiet;

export function useFocusQuiet(): boolean {
  return useSyncExternalStore(subscribe, isQuiet, isQuiet);
}

/** Allows quiet mode while `active` is true. */
export function useFocusQuietMode(active: boolean) {
  useEffect(() => {
    if (!active) return;
    enabled = true;
    wakeFocusQuiet();
    const web = Platform.OS === 'web';
    if (web) {
      window.addEventListener('pointerdown', onPointerDown, true);
      window.addEventListener('pointermove', onPointerMove, true);
      window.addEventListener('pointerup', onPointerEnd, true);
      window.addEventListener('pointercancel', onPointerEnd, true);
      window.addEventListener('keydown', wakeFocusQuiet, true);
    }
    return () => {
      enabled = false;
      wakeFocusQuiet();
      if (web) {
        window.removeEventListener('pointerdown', onPointerDown, true);
        window.removeEventListener('pointermove', onPointerMove, true);
        window.removeEventListener('pointerup', onPointerEnd, true);
        window.removeEventListener('pointercancel', onPointerEnd, true);
        window.removeEventListener('keydown', wakeFocusQuiet, true);
      }
    };
  }, [active]);
}

/** Keeps the screen as it is while a menu or a sheet is open. */
export function useFocusQuietBlock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    blockers += 1;
    wakeFocusQuiet();
    return () => {
      blockers -= 1;
      wakeFocusQuiet();
    };
  }, [open]);
}
