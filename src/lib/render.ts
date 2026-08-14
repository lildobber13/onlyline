import { WORK, type Segment } from './pipeline';

export type TravelStyle = 'full' | 'thin' | 'faint';
export type Align = 'left' | 'center' | 'right';

export interface StyleParams {
  weight: number; // slider units, 6..90
  ink: string;
  bg: string; // hex or 'transparent'
  travel: TravelStyle;
}

export interface Bounds { x0: number; y0: number; x1: number; y1: number }
export interface Transform { s: number; ox: number; oy: number }

export const travelAlpha = (t: TravelStyle) => ({ full: 1, thin: 1, faint: 0.28 }[t]);
export const travelWidthScale = (t: TravelStyle) => ({ full: 1, thin: 0.34, faint: 0.6 }[t]);

/**
 * Bounding box of the finished drawing. Faces rarely fill the frame they were
 * shot in, so we measure the ink and reframe around it rather than exporting
 * whatever dead space the original photo happened to include.
 */
export function contentBounds(segments: Segment[]): Bounds {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of segments) {
    if (s.x0 < x0) x0 = s.x0;
    if (s.x1 < x0) x0 = s.x1;
    if (s.y0 < y0) y0 = s.y0;
    if (s.y1 < y0) y0 = s.y1;
    if (s.x0 > x1) x1 = s.x0;
    if (s.x1 > x1) x1 = s.x1;
    if (s.y0 > y1) y1 = s.y0;
    if (s.y1 > y1) y1 = s.y1;
  }
  if (!Number.isFinite(x0)) return { x0: 0, y0: 0, x1: WORK, y1: WORK };
  return { x0, y0, x1, y1 };
}

/** Map content bounds into a W x H frame. */
export function fitTransform(
  b: Bounds, W: number, H: number, padFrac: number, align: Align = 'center',
): Transform {
  const short = Math.min(W, H);
  const m = short * padFrac;
  const bw = Math.max(1, b.x1 - b.x0);
  const bh = Math.max(1, b.y1 - b.y0);
  const s = Math.min((W - m * 2) / bw, (H - m * 2) / bh);
  const dw = bw * s;
  const dh = bh * s;
  const free = W - dw;

  let ox: number;
  if (align === 'left') ox = Math.min(free, m + free * 0.05);
  else if (align === 'right') ox = Math.max(0, free - m - free * 0.05);
  else ox = free / 2;

  return { s, ox: ox - b.x0 * s, oy: (H - dh) / 2 - b.y0 * s };
}

/** The scale a 560px stage would use. Every export matches its stroke to this. */
export function baseScale(bounds: Bounds) {
  return fitTransform(bounds, 560, 560, 0.06).s;
}

export function scaledWeight(style: StyleParams, tf: Transform, base: number) {
  return (style.weight / 10) * (tf.s / (base || 1));
}

/**
 * Draw segments [from, to) under transform tf. Consecutive segments of the
 * same kind are batched into one stroke call so the ink stays seamless
 * instead of showing a seam at every joint.
 */
export function paintSegments(
  ctx: CanvasRenderingContext2D,
  segs: Segment[],
  from: number,
  to: number,
  partialLen: number | null,
  tf: Transform,
  weight: number,
  style: StyleParams,
) {
  const tw = weight * travelWidthScale(style.travel);
  const ta = travelAlpha(style.travel);
  const X = (x: number) => x * tf.s + tf.ox;
  const Y = (y: number) => y * tf.s + tf.oy;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = style.ink;

  let mode: 'ink' | 'travel' | null = null;
  const begin = (m: 'ink' | 'travel') => {
    if (mode !== null) ctx.stroke();
    ctx.beginPath();
    ctx.lineWidth = m === 'ink' ? weight : tw;
    ctx.globalAlpha = m === 'ink' ? 1 : ta;
    mode = m;
  };

  for (let i = from; i < to; i++) {
    const s = segs[i];
    const m = s.travel ? 'travel' : 'ink';
    if (m !== mode) begin(m);
    ctx.moveTo(X(s.x0), Y(s.y0));
    ctx.lineTo(X(s.x1), Y(s.y1));
  }

  if (partialLen != null && to < segs.length) {
    const s = segs[to];
    const m = s.travel ? 'travel' : 'ink';
    if (m !== mode) begin(m);
    const t = s.len ? Math.max(0, Math.min(1, partialLen / s.len)) : 0;
    ctx.moveTo(X(s.x0), Y(s.y0));
    ctx.lineTo(X(s.x0 + (s.x1 - s.x0) * t), Y(s.y0 + (s.y1 - s.y0) * t));
  }

  if (mode !== null) ctx.stroke();
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

export interface ExportOptions {
  width: number;
  height: number;
  align: Align;
  transparent: boolean;
  margin: boolean;
}

export function renderExportCanvas(segments: Segment[], style: StyleParams, opt: ExportOptions) {
  const cv = document.createElement('canvas');
  cv.width = opt.width;
  cv.height = opt.height;
  const ctx = cv.getContext('2d')!;

  if (!opt.transparent && style.bg !== 'transparent') {
    ctx.fillStyle = style.bg;
    ctx.fillRect(0, 0, opt.width, opt.height);
  }

  const bounds = contentBounds(segments);
  const tf = fitTransform(bounds, opt.width, opt.height, opt.margin ? 0.11 : 0.035, opt.align);
  paintSegments(ctx, segments, 0, segments.length, null, tf, scaledWeight(style, tf, baseScale(bounds)), style);
  return cv;
}

export function buildSvg(segments: Segment[], style: StyleParams, transparent = false) {
  const bounds = contentBounds(segments);
  const tf = fitTransform(bounds, 1000, 1000, 0.06);
  const weight = scaledWeight(style, tf, baseScale(bounds));
  const tw = weight * travelWidthScale(style.travel);
  const ta = travelAlpha(style.travel);
  const X = (x: number) => (x * tf.s + tf.ox).toFixed(1);
  const Y = (y: number) => (y * tf.s + tf.oy).toFixed(1);

  // one <path> for the ink run and one for the travel moves, so the
  // continuous geometry stays intact but reads cleanly in a vector editor
  let inkD = '';
  let travelD = '';
  let lastInk: string | null = null;
  let lastTravel: string | null = null;

  for (const s of segments) {
    const x0 = X(s.x0), y0 = Y(s.y0), x1 = X(s.x1), y1 = Y(s.y1);
    if (s.travel) {
      if (lastTravel !== `${x0},${y0}`) travelD += `M${x0} ${y0}`;
      travelD += `L${x1} ${y1}`;
      lastTravel = `${x1},${y1}`;
    } else {
      if (lastInk !== `${x0},${y0}`) inkD += `M${x0} ${y0}`;
      inkD += `L${x1} ${y1}`;
      lastInk = `${x1},${y1}`;
    }
  }

  const bg = transparent || style.bg === 'transparent'
    ? ''
    : `<rect width="1000" height="1000" fill="${style.bg}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
${bg}
<g fill="none" stroke="${style.ink}" stroke-linecap="round" stroke-linejoin="round">
  <path d="${travelD}" stroke-width="${tw.toFixed(2)}" opacity="${ta}"/>
  <path d="${inkD}" stroke-width="${weight.toFixed(2)}"/>
</g>
</svg>`;
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
