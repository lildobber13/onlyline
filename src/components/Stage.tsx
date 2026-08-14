import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WORK, type TraceResult } from '@/lib/pipeline';
import {
  baseScale, contentBounds, fitTransform, paintSegments, scaledWeight, type StyleParams,
} from '@/lib/render';

interface StageProps {
  result: TraceResult;
  style: StyleParams;
  speed: number;
  showPen: boolean;
  showGhost: boolean;
  /** Changing this replays the draw from the first stroke. */
  playToken: number;
  onProgress?: (pct: number) => void;
  onDone?: () => void;
}

function sizeCanvas(cv: HTMLCanvasElement, cssSize: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(cssSize * dpr);
  cv.height = Math.round(cssSize * dpr);
  const ctx = cv.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function Stage({
  result, style, speed, showPen, showGhost, playToken, onProgress, onDone,
}: StageProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const penRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const [size, setSize] = useState(560);
  const [drawing, setDrawing] = useState(false);

  // track the rendered box so the canvases stay crisp through resizes
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(el.getBoundingClientRect().width || 560));
    ro.observe(el);
    setSize(el.getBoundingClientRect().width || 560);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const ink = inkRef.current;
    const pen = penRef.current;
    const ghost = ghostRef.current;
    if (!ink || !pen || !ghost || !size) return;

    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }

    const inkCtx = sizeCanvas(ink, size);
    const penCtx = sizeCanvas(pen, size);
    const segs = result.segments;

    const bounds = contentBounds(segs);
    const tf = fitTransform(bounds, size, size, 0.06);
    const base = baseScale(bounds);
    const weight = scaledWeight(style, tf, base);

    inkCtx.clearRect(0, 0, size, size);
    if (style.bg !== 'transparent') {
      inkCtx.fillStyle = style.bg;
      inkCtx.fillRect(0, 0, size, size);
    }
    penCtx.clearRect(0, 0, size, size);

    // the reference photo, aligned to the frame the ink was fitted into
    const gCtx = sizeCanvas(ghost, size);
    gCtx.clearRect(0, 0, size, size);
    gCtx.drawImage(result.workCanvas, tf.ox, tf.oy, WORK * tf.s, WORK * tf.s);

    if (!segs.length) return;

    // playToken === 0 means "show the finished drawing, do not animate"
    if (playToken === 0) {
      paintSegments(inkCtx, segs, 0, segs.length, null, tf, weight, style);
      onProgress?.(100);
      return;
    }

    // total draw time runs from 12s (patient) to 1.6s (instant)
    const duration = 12000 - (speed / 100) * 10400;
    const pxPerMs = result.totalLength / duration;

    let idx = 0;
    let carry = 0;
    let drawn = 0;
    let last = performance.now();
    setDrawing(true);

    const step = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;

      // ease in: the opening moments are slower, like setting the nib down
      const progress = drawn / result.totalLength;
      const ease = progress < 0.06 ? 0.45 + progress * 9 : 1;
      let budget = dt * pxPerMs * ease;

      const startIdx = idx;
      while (budget > 0 && idx < segs.length) {
        const remain = segs[idx].len - carry;
        if (budget >= remain) {
          budget -= remain;
          drawn += remain;
          carry = 0;
          idx++;
        } else {
          carry += budget;
          drawn += budget;
          budget = 0;
        }
      }

      paintSegments(inkCtx, segs, startIdx, idx, carry > 0 ? carry : null, tf, weight, style);

      penCtx.clearRect(0, 0, size, size);
      if (showPen && idx < segs.length) {
        const s = segs[idx];
        const t = s.len ? Math.max(0, Math.min(1, carry / s.len)) : 0;
        const px = (s.x0 + (s.x1 - s.x0) * t) * tf.s + tf.ox;
        const py = (s.y0 + (s.y1 - s.y0) * t) * tf.s + tf.oy;
        penCtx.fillStyle =
          getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#16c7d4';
        penCtx.beginPath();
        penCtx.arc(px, py, Math.max(2.4, weight * 1.5), 0, Math.PI * 2);
        penCtx.fill();
        penCtx.globalAlpha = 0.16;
        penCtx.beginPath();
        penCtx.arc(px, py, Math.max(9, weight * 5), 0, Math.PI * 2);
        penCtx.fill();
        penCtx.globalAlpha = 1;
      }

      onProgress?.((drawn / result.totalLength) * 100);

      if (idx < segs.length) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        penCtx.clearRect(0, 0, size, size);
        onProgress?.(100);
        setDrawing(false);
        onDone?.();
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    };
    // onProgress/onDone are intentionally excluded: they are notification
    // sinks, and including them would restart the animation on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, style, speed, showPen, size, playToken]);

  return (
    <div
      ref={wrapRef}
      className="relative w-full aspect-square rounded-xl border border-line overflow-hidden shadow"
      style={{ background: style.bg === 'transparent' ? 'var(--surface)' : style.bg }}
    >
      <canvas
        ref={ghostRef}
        className="absolute inset-0 w-full h-full mix-blend-multiply transition-opacity duration-300 ease-smooth"
        style={{ opacity: showGhost ? 0.16 : 0 }}
      />
      <canvas ref={inkRef} className="absolute inset-0 w-full h-full" />
      <canvas ref={penRef} className="absolute inset-0 w-full h-full" />

      <div
        className={`absolute left-[14px] top-[14px] z-[3] flex items-center gap-1.5 h-[26px] px-2.5 rounded-full bg-white/90 border border-line text-[11.5px] font-medium text-ink-2 backdrop-blur-md transition-all duration-250 ease-smooth pointer-events-none ${
          drawing ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-accent ol-pulse" />
        Drawing
      </div>
    </div>
  );
}
