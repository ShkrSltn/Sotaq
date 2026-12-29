import { type RefObject, useEffect } from 'react';

type Field = { focus: () => void; isFocused: () => boolean };

/**
 * Focuses a field in a dialog or a popover.
 * `autoFocus` is lost there on web: the dialog takes the focus when it opens,
 * and a field can't be focused while the opening animation keeps it hidden.
 */
export function useAutoFocus(ref: RefObject<Field | null>, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    let frames = 0;
    let request = requestAnimationFrame(function attempt() {
      ref.current?.focus();
      frames += 1;
      if (frames < 30 && !ref.current?.isFocused()) request = requestAnimationFrame(attempt);
    });
    return () => cancelAnimationFrame(request);
  }, [ref, enabled]);
}
