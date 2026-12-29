import { useRef, useState } from 'react';

import type { ParsedCover } from '@/components/look/look';

import type { EditorLabels } from './labels';

/** Cover above the title. A photo taller than the strip can be dragged to show another part of it. */
export function CoverView({
  cover,
  labels,
  onChange,
  onMove,
}: {
  cover: ParsedCover;
  labels: EditorLabels;
  onChange: (button: HTMLElement) => void;
  onMove: (y: number) => void;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const grab = useRef<{ from: number; y: number } | null>(null);
  const [draft, setDraft] = useState<number | null>(null);
  const [broken, setBroken] = useState(false);
  const moving = draft !== null;

  /** How much of the picture is hidden above and below the strip, in pixels. */
  const hiddenHeight = () => {
    const image = imageRef.current;
    if (!image?.naturalWidth) return 0;
    return image.naturalHeight * (image.clientWidth / image.naturalWidth) - image.clientHeight;
  };

  return (
    <div
      className="nb-cover"
      data-photo={cover.image ? '' : undefined}
      data-moving={moving ? '' : undefined}
      style={{ background: cover.background }}
      onPointerDown={(event) => {
        if (!moving || (event.target as HTMLElement).closest('button')) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        grab.current = { from: event.clientY, y: draft };
      }}
      onPointerMove={(event) => {
        const hidden = hiddenHeight();
        if (!grab.current || hidden <= 1) return;
        const y = grab.current.y - ((event.clientY - grab.current.from) / hidden) * 100;
        setDraft(Math.max(0, Math.min(100, y)));
      }}
      onPointerUp={() => (grab.current = null)}
      onPointerCancel={() => (grab.current = null)}>
      {cover.image && !broken ? (
        <img
          ref={imageRef}
          src={cover.image}
          alt=""
          draggable={false}
          style={{ objectPosition: `50% ${draft ?? cover.y}%` }}
          onError={() => setBroken(true)}
        />
      ) : null}
      {moving ? <div className="nb-cover-hint">{labels.moveCoverHint}</div> : null}
      <div className="nb-cover-tools">
        {moving ? (
          <>
            <button
              type="button"
              onClick={() => {
                onMove(draft);
                setDraft(null);
              }}>
              {labels.save}
            </button>
            <button type="button" onClick={() => setDraft(null)}>
              {labels.cancel}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={(event) => onChange(event.currentTarget)}>
              {labels.changeCover}
            </button>
            {cover.image && !broken ? (
              <button type="button" onClick={() => setDraft(cover.y)}>
                {labels.moveCover}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
