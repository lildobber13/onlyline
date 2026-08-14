/**
 * Onlyline: photo to one continuous line.
 *
 * The whole pipeline runs on the client. Nothing here touches the network,
 * which is the reason the app can promise that a photo never leaves the
 * device. Stages, in order:
 *
 *   luminance -> auto contrast -> gaussian blur -> sobel ->
 *   non-max suppression -> hysteresis threshold -> contour tracing ->
 *   endpoint stitching -> Douglas-Peucker -> Chaikin ->
 *   greedy tour -> 2-opt -> a single polyline
 *
 * A "path" is a flat number[] of [x0,y0,x1,y1,...] because flat arrays are
 * meaningfully faster to walk than arrays of {x,y} objects at the sizes
 * involved (tens of thousands of points per photo).
 */

/** Internal processing resolution. Everything upstream works in this space. */
export const WORK = 760;

export interface Segment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  len: number;
  /** True when this segment bridges two contours rather than tracing one. */
  travel: boolean;
}

export interface LineParams {
  detail: number;   // 0..100
  simplify: number; // 0..100
  cleanup: number;  // 0..100
}

export interface TraceResult {
  segments: Segment[];
  contours: number;
  totalLength: number;
  workCanvas: HTMLCanvasElement;
  elapsedMs: number;
}

/* ------------------------------------------------------------------ */
/* 1. Image preparation                                                */
/* ------------------------------------------------------------------ */

export function toWorkCanvas(src: CanvasImageSource & { width: number; height: number }) {
  const c = document.createElement('canvas');
  c.width = c.height = WORK;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, WORK, WORK);

  // Cover-fit into the square, biased toward the top because faces sit above
  // center in most photos. The 1.5% overscan pushes drawImage's antialiased
  // seam past the frame: left in place it reads as a hard 1px border and the
  // tracer draws a rectangle around the entire portrait.
  const sw = src.width;
  const sh = src.height;
  const scale = Math.max(WORK / sw, WORK / sh) * 1.015;
  const dw = sw * scale;
  const dh = sh * scale;
  g.drawImage(src, (WORK - dw) / 2, (WORK - dh) * 0.42, dw, dh);
  return c;
}

function luminance(img: ImageData): Float32Array {
  const d = img.data;
  const n = d.length / 4;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
  }
  return out;
}

/** Stretch contrast on 2nd/98th percentiles so flat photos still trace well. */
function autoContrast(src: Float32Array): Float32Array {
  const hist = new Uint32Array(256);
  for (let i = 0; i < src.length; i++) hist[Math.max(0, Math.min(255, src[i] | 0))]++;

  const total = src.length;
  let lo = 0;
  let hi = 255;
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc > total * 0.02) { lo = v; break; }
  }
  acc = 0;
  for (let v = 255; v >= 0; v--) {
    acc += hist[v];
    if (acc > total * 0.02) { hi = v; break; }
  }
  if (hi - lo < 12) return src;

  const k = 255 / (hi - lo);
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) {
    out[i] = Math.max(0, Math.min(255, (src[i] - lo) * k));
  }
  return out;
}

function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  if (sigma <= 0.05) return src;

  const r = Math.max(1, Math.ceil(sigma * 2.5));
  const k = new Float32Array(r * 2 + 1);
  let sum = 0;
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    k[i + r] = v;
    sum += v;
  }
  for (let i = 0; i < k.length; i++) k[i] /= sum;

  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) {
        s += src[y * w + Math.min(w - 1, Math.max(0, x + i))] * k[i + r];
      }
      tmp[y * w + x] = s;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) {
        s += tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x] * k[i + r];
      }
      out[y * w + x] = s;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 2. Edges (Canny)                                                    */
/* ------------------------------------------------------------------ */

function sobel(src: Float32Array, w: number, h: number) {
  const mag = new Float32Array(w * h);
  const dir = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const a = src[i - w - 1], b = src[i - w], c = src[i - w + 1];
      const d = src[i - 1], f = src[i + 1];
      const g = src[i + w - 1], hh = src[i + w], k = src[i + w + 1];
      const gx = (c + 2 * f + k) - (a + 2 * d + g);
      const gy = (g + 2 * hh + k) - (a + 2 * b + c);
      mag[i] = Math.hypot(gx, gy);
      dir[i] = Math.atan2(gy, gx);
    }
  }
  return { mag, dir };
}

function nonMaxSuppress(mag: Float32Array, dir: Float32Array, w: number, h: number) {
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const m = mag[i];
      if (m === 0) continue;

      let ang = (dir[i] * 180) / Math.PI;
      if (ang < 0) ang += 180;

      let a: number;
      let b: number;
      if (ang < 22.5 || ang >= 157.5) { a = mag[i - 1]; b = mag[i + 1]; }
      else if (ang < 67.5) { a = mag[i - w + 1]; b = mag[i + w - 1]; }
      else if (ang < 112.5) { a = mag[i - w]; b = mag[i + w]; }
      else { a = mag[i - w - 1]; b = mag[i + w + 1]; }

      if (m >= a && m >= b) out[i] = m;
    }
  }
  return out;
}

function quantile(arr: Float32Array, q: number): number {
  const vals: number[] = [];
  for (let i = 0; i < arr.length; i++) if (arr[i] > 0) vals.push(arr[i]);
  if (!vals.length) return 0;
  vals.sort((a, b) => a - b);
  return vals[Math.min(vals.length - 1, Math.floor(vals.length * q))];
}

function hysteresis(nms: Float32Array, w: number, h: number, hi: number, lo: number) {
  const out = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let i = 0; i < nms.length; i++) {
    if (nms[i] >= hi) { out[i] = 1; stack.push(i); }
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) continue;
        const j = ny * w + nx;
        if (!out[j] && nms[j] >= lo) { out[j] = 1; stack.push(j); }
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 3. Contour tracing                                                  */
/* ------------------------------------------------------------------ */

const NB: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

function neighborCount(bin: Uint8Array, w: number, h: number, x: number, y: number) {
  let n = 0;
  for (const [dx, dy] of NB) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    if (bin[ny * w + nx]) n++;
  }
  return n;
}

function walk(bin: Uint8Array, used: Uint8Array, w: number, h: number, sx: number, sy: number) {
  const pts: number[] = [];
  let x = sx;
  let y = sy;
  let px = 0;
  let py = 0;
  let first = true;

  for (;;) {
    used[y * w + x] = 1;
    pts.push(x, y);

    // prefer the neighbour closest to the current heading, so the trace runs
    // straight through a junction instead of turning at every branch
    let best = -1;
    let bestScore = -Infinity;
    for (let k = 0; k < 8; k++) {
      const [dx, dy] = NB[k];
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (!bin[j] || used[j]) continue;
      const straight = first ? 0 : (dx * px + dy * py) / Math.hypot(dx, dy);
      const score = straight * 2 + (Math.abs(dx) + Math.abs(dy) === 1 ? 0.35 : 0);
      if (score > bestScore) { bestScore = score; best = k; }
    }
    if (best < 0) break;

    const [dx, dy] = NB[best];
    const len = Math.hypot(dx, dy);
    px = dx / len;
    py = dy / len;
    x += dx;
    y += dy;
    first = false;
  }
  return pts;
}

function traceContours(bin: Uint8Array, w: number, h: number, minPts: number) {
  const used = new Uint8Array(w * h);
  const paths: number[][] = [];

  const collect = (predicate: (x: number, y: number) => boolean) => {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (!bin[i] || used[i]) continue;
        if (!predicate(x, y)) continue;
        const pts = walk(bin, used, w, h, x, y);
        if (pts.length / 2 >= minPts) paths.push(pts);
      }
    }
  };

  collect((x, y) => neighborCount(bin, w, h, x, y) === 1); // open ends first
  collect(() => true);                                     // then loops
  return paths;
}

function reversePath(p: number[]): number[] {
  const n = p.length / 2;
  const out = new Array<number>(p.length);
  for (let i = 0; i < n; i++) {
    out[i * 2] = p[(n - 1 - i) * 2];
    out[i * 2 + 1] = p[(n - 1 - i) * 2 + 1];
  }
  return out;
}

/**
 * Canny leaves hairline gaps where an edge dips below threshold, which
 * shatters a jawline into five fragments and forces the pen to jump back and
 * forth collecting them. Welding endpoints that sit within a few pixels of
 * each other rebuilds those contours before we plan any route.
 */
function stitchPaths(paths: number[][], radius: number): number[][] {
  const items = paths.map((p) => ({ pts: p, alive: true }));
  const r2 = radius * radius;
  const cell = Math.max(2, radius);
  const ends = (p: number[]) => [[p[0], p[1]], [p[p.length - 2], p[p.length - 1]]] as const;

  for (let pass = 0; pass < 6; pass++) {
    const grid = new Map<string, { i: number; which: number; x: number; y: number }[]>();
    items.forEach((it, i) => {
      if (!it.alive) return;
      ends(it.pts).forEach(([x, y], which) => {
        const key = `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
        const list = grid.get(key);
        if (list) list.push({ i, which, x, y });
        else grid.set(key, [{ i, which, x, y }]);
      });
    });

    let merged = 0;
    for (let i = 0; i < items.length; i++) {
      const A = items[i];
      if (!A.alive) continue;

      for (let aw = 0; aw < 2; aw++) {
        const [ax, ay] = ends(A.pts)[aw];
        const gx = Math.floor(ax / cell);
        const gy = Math.floor(ay / cell);
        let best: { i: number; which: number } | null = null;
        let bestD = r2;

        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const list = grid.get(`${gx + dx},${gy + dy}`);
            if (!list) continue;
            for (const c of list) {
              if (c.i === i || !items[c.i].alive) continue;
              const d = (c.x - ax) ** 2 + (c.y - ay) ** 2;
              if (d < bestD) { bestD = d; best = c; }
            }
          }
        }
        if (!best) continue;

        const B = items[best.i];
        // orient both so A's touching end is last and B's touching end is first
        const aPts = aw === 0 ? reversePath(A.pts) : A.pts;
        const bPts = best.which === 0 ? B.pts : reversePath(B.pts);
        A.pts = aPts.concat(bPts.slice(2));
        B.alive = false;
        merged++;
      }
    }
    if (!merged) break;
  }
  return items.filter((it) => it.alive).map((it) => it.pts);
}

/* ------------------------------------------------------------------ */
/* 4. Simplify and smooth                                              */
/* ------------------------------------------------------------------ */

function rdp(pts: number[], eps: number): number[] {
  const n = pts.length / 2;
  if (n < 3) return pts;

  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  const eps2 = eps * eps;

  while (stack.length) {
    const [a, b] = stack.pop()!;
    if (b - a < 2) continue;

    const ax = pts[a * 2], ay = pts[a * 2 + 1];
    const bx = pts[b * 2], by = pts[b * 2 + 1];
    const dx = bx - ax, dy = by - ay;
    const dd = dx * dx + dy * dy;

    let far = -1;
    let farDist = 0;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i * 2], py = pts[i * 2 + 1];
      let t = dd ? ((px - ax) * dx + (py - ay) * dy) / dd : 0;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + t * dx, cy = ay + t * dy;
      const d2 = (px - cx) ** 2 + (py - cy) ** 2;
      if (d2 > farDist) { farDist = d2; far = i; }
    }
    if (farDist > eps2 && far > 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }

  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out;
}

/** Chaikin corner cutting turns polygon corners into gentle curves. */
function chaikin(pts: number[], iterations: number): number[] {
  let cur = pts;
  for (let it = 0; it < iterations; it++) {
    const n = cur.length / 2;
    if (n < 3) return cur;
    const out: number[] = [cur[0], cur[1]];
    for (let i = 0; i < n - 1; i++) {
      const x0 = cur[i * 2], y0 = cur[i * 2 + 1];
      const x1 = cur[i * 2 + 2], y1 = cur[i * 2 + 3];
      out.push(x0 + 0.25 * (x1 - x0), y0 + 0.25 * (y1 - y0));
      out.push(x0 + 0.75 * (x1 - x0), y0 + 0.75 * (y1 - y0));
    }
    out.push(cur[(n - 1) * 2], cur[(n - 1) * 2 + 1]);
    cur = out;
  }
  return cur;
}

function pathLength(pts: number[]): number {
  let L = 0;
  for (let i = 0; i < pts.length / 2 - 1; i++) {
    L += Math.hypot(pts[i * 2 + 2] - pts[i * 2], pts[i * 2 + 3] - pts[i * 2 + 1]);
  }
  return L;
}

/* ------------------------------------------------------------------ */
/* 5. One continuous tour                                              */
/* ------------------------------------------------------------------ */

/**
 * Greedy nearest-endpoint ordering, then 2-opt. Greedy alone paints itself
 * into corners: it grabs the closest stroke every time and then has to fly
 * across the face to collect what it skipped. 2-opt un-crosses those hops by
 * reversing runs of strokes and typically halves total travel.
 */
function buildTour(paths: number[][]): number[][] {
  if (!paths.length) return [];
  const items = paths.map((p) => ({ pts: p, used: false }));

  // open on the longest stroke so the drawing starts with the most
  // recognisable feature rather than a stray speck
  let startIdx = 0;
  let bestLen = -1;
  items.forEach((it, i) => {
    const L = pathLength(it.pts);
    if (L > bestLen) { bestLen = L; startIdx = i; }
  });

  const order: number[][] = [];
  const first = items[startIdx];
  first.used = true;
  order.push(first.pts);
  let cx = first.pts[first.pts.length - 2];
  let cy = first.pts[first.pts.length - 1];
  let remaining = items.length - 1;

  while (remaining > 0) {
    let best: typeof items[number] | null = null;
    let bestD = Infinity;
    let bestRev = false;

    for (const it of items) {
      if (it.used) continue;
      const p = it.pts;
      const d0 = (p[0] - cx) ** 2 + (p[1] - cy) ** 2;
      const d1 = (p[p.length - 2] - cx) ** 2 + (p[p.length - 1] - cy) ** 2;
      if (d0 < bestD) { bestD = d0; best = it; bestRev = false; }
      if (d1 < bestD) { bestD = d1; best = it; bestRev = true; }
    }
    if (!best) break;

    best.used = true;
    remaining--;
    const p = bestRev ? reversePath(best.pts) : best.pts;
    order.push(p);
    cx = p[p.length - 2];
    cy = p[p.length - 1];
  }

  return improveTour(order);
}

function improveTour(order: number[][]): number[][] {
  const n = order.length;
  if (n < 4) return order;

  const tour = order.map((p) => ({ p, rev: false }));
  type Node = typeof tour[number];
  const S = (t: Node) => (t.rev ? [t.p[t.p.length - 2], t.p[t.p.length - 1]] : [t.p[0], t.p[1]]);
  const E = (t: Node) => (t.rev ? [t.p[0], t.p[1]] : [t.p[t.p.length - 2], t.p[t.p.length - 1]]);
  const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  for (let pass = 0; pass < 8; pass++) {
    let gained = 0;
    for (let i = 0; i < n - 2; i++) {
      const A = E(tour[i]);
      for (let j = i + 1; j < n; j++) {
        const tail = j + 1 < n ? S(tour[j + 1]) : null;
        const before = d(A, S(tour[i + 1])) + (tail ? d(E(tour[j]), tail) : 0);
        // reversing [i+1..j] flips each stroke, so i's new neighbour is the
        // old end of j and the new tail is the old start of i+1
        const after = d(A, E(tour[j])) + (tail ? d(S(tour[i + 1]), tail) : 0);
        if (after < before - 0.5) {
          const slice = tour.slice(i + 1, j + 1).reverse();
          slice.forEach((t) => { t.rev = !t.rev; });
          tour.splice(i + 1, slice.length, ...slice);
          gained += before - after;
        }
      }
    }
    if (gained < 2) break;
  }

  return tour.map((t) => (t.rev ? reversePath(t.p) : t.p));
}

/**
 * Flatten the tour into segments. Travel moves are drawn as a shallow arc
 * rather than a ruler-straight line, so they read like a hand swinging across
 * rather than a machine snapping to the next point.
 */
function toSegments(order: number[][]): Segment[] {
  const segs: Segment[] = [];
  let prevX: number | null = null;
  let prevY = 0;

  const pushTravel = (x0: number, y0: number, x1: number, y1: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 4) {
      segs.push({ x0, y0, x1, y1, len: L, travel: true });
      return;
    }
    const steps = Math.min(20, Math.max(4, Math.round(L / 9)));
    const nx = -(y1 - y0) / L;
    const ny = (x1 - x0) / L;
    const bow = Math.min(30, L * 0.14);
    const cx = (x0 + x1) / 2 + nx * bow;
    const cy = (y0 + y1) / 2 + ny * bow;
    let px = x0;
    let py = y0;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const mt = 1 - t;
      const qx = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
      const qy = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
      segs.push({ x0: px, y0: py, x1: qx, y1: qy, len: Math.hypot(qx - px, qy - py), travel: true });
      px = qx;
      py = qy;
    }
  };

  for (const p of order) {
    const n = p.length / 2;
    if (prevX !== null) pushTravel(prevX, prevY, p[0], p[1]);
    for (let i = 0; i < n - 1; i++) {
      const x0 = p[i * 2], y0 = p[i * 2 + 1];
      const x1 = p[i * 2 + 2], y1 = p[i * 2 + 3];
      segs.push({ x0, y0, x1, y1, len: Math.hypot(x1 - x0, y1 - y0), travel: false });
    }
    prevX = p[(n - 1) * 2];
    prevY = p[(n - 1) * 2 + 1];
  }
  return segs;
}

/* ------------------------------------------------------------------ */
/* 6. Entry point                                                      */
/* ------------------------------------------------------------------ */

const MAX_PATHS = 300;

export function trace(
  src: CanvasImageSource & { width: number; height: number },
  params: LineParams,
): TraceResult {
  const t0 = performance.now();

  const work = toWorkCanvas(src);
  const g = work.getContext('2d', { willReadFrequently: true })!;
  const id = g.getImageData(0, 0, WORK, WORK);

  let lum = autoContrast(luminance(id));
  const sigma = 2.6 - (params.detail / 100) * 1.5; // more detail, less pre-blur
  lum = blur(lum, WORK, WORK, sigma);

  const { mag, dir } = sobel(lum, WORK, WORK);
  const nms = nonMaxSuppress(mag, dir, WORK, WORK);

  // Photos have backgrounds. Fading gradient strength toward the corners stops
  // door frames and bookshelves from outcompeting the jawline. The hard rim
  // exists because crops, letterboxing and resampling seams all live in the
  // outermost pixels and none of them are part of the face.
  const fcx = WORK / 2;
  const fcy = WORK * 0.46;
  const fr = WORK * 0.5;
  const RIM = 5;
  for (let y = 0; y < WORK; y++) {
    for (let x = 0; x < WORK; x++) {
      if (x < RIM || y < RIM || x >= WORK - RIM || y >= WORK - RIM) {
        nms[y * WORK + x] = 0;
        continue;
      }
      const dr = Math.hypot(x - fcx, y - fcy) / fr;
      if (dr > 0.88) nms[y * WORK + x] *= Math.max(0.2, 1 - (dr - 0.88) * 1.9);
    }
  }

  // The percentile keeps the threshold adaptive across bright, flat and
  // high-contrast photos. The absolute floor is what stops a nearly blank
  // background from setting the bar so low that 8-bit banding in a smooth wall
  // counts as an edge: real facial boundaries clear a magnitude of 8 by a wide
  // margin, quantisation steps never do.
  const q = 0.965 - (params.detail / 100) * 0.15;
  const hi = Math.max(quantile(nms, q), 8);
  const bin = hysteresis(nms, WORK, WORK, hi, hi * 0.45);

  const minPts = Math.round(5 + (params.cleanup / 100) * 45);
  let paths = traceContours(bin, WORK, WORK, Math.max(3, minPts * 0.35));

  // A smooth background gradient has no real edge in it, but hysteresis will
  // still grow a long faint iso-contour through it and hand us a ghost
  // outline. Judge each contour by the gradient strength along its length.
  const strengthFloor = hi * 0.62;
  paths = paths.filter((pts) => {
    let sum = 0;
    const n = pts.length / 2;
    for (let i = 0; i < n; i++) sum += nms[(pts[i * 2 + 1] | 0) * WORK + (pts[i * 2] | 0)];
    return sum / n >= strengthFloor;
  });

  paths = stitchPaths(paths, 7).filter((pts) => pts.length / 2 >= minPts * 0.6);

  const eps = 0.4 + (params.simplify / 100) * 3.2;
  const smoothIters = params.simplify > 55 ? 3 : 2;
  paths = paths
    .map((pts) => chaikin(rdp(pts, eps), smoothIters))
    .filter((pts) => pts.length >= 6 && pathLength(pts) > minPts * 0.5);

  // keep the drawing legible: cap stroke count, favouring long strokes near
  // the face over whatever merely happens to be longest
  if (paths.length > MAX_PATHS) {
    paths = paths
      .map((pts) => {
        let mx = 0;
        let my = 0;
        const n = pts.length / 2;
        for (let i = 0; i < n; i++) { mx += pts[i * 2]; my += pts[i * 2 + 1]; }
        mx /= n;
        my /= n;
        const dr = Math.hypot(mx - fcx, my - fcy) / fr;
        return { pts, score: pathLength(pts) * (1.6 - Math.min(1.2, dr)) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_PATHS)
      .map((o) => o.pts);
  }

  const order = buildTour(paths);
  const segments = toSegments(order);

  return {
    segments,
    contours: order.length,
    totalLength: segments.reduce((s, x) => s + x.len, 0),
    workCanvas: work,
    elapsedMs: Math.round(performance.now() - t0),
  };
}
