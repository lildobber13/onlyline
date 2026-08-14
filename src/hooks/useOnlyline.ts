import { useCallback, useEffect, useRef, useState } from 'react';
import { trace, type LineParams, type TraceResult } from '@/lib/pipeline';
import type { StyleParams } from '@/lib/render';

export const DEFAULT_LINE: LineParams = { detail: 55, simplify: 30, cleanup: 35 };
export const DEFAULT_STYLE: StyleParams = {
  weight: 24,
  ink: '#37352F',
  bg: '#F7F6F3',
  travel: 'thin',
};

export function useOnlyline() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [result, setResult] = useState<TraceResult | null>(null);
  const [line, setLine] = useState<LineParams>(DEFAULT_LINE);
  const [style, setStyle] = useState<StyleParams>(DEFAULT_STYLE);
  const [speed, setSpeed] = useState(50);
  const [showPen, setShowPen] = useState(true);
  const [showGhost, setShowGhost] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Bumped whenever the drawing should animate from scratch. */
  const [playToken, setPlayToken] = useState(0);
  const firstTrace = useRef(true);

  // Re-trace whenever the source or the line params change. The pipeline runs
  // in ~220ms on a typical photo, so a short debounce keeps slider drags
  // responsive without the work piling up.
  useEffect(() => {
    if (!image) { setResult(null); return; }
    const id = window.setTimeout(() => {
      try {
        const r = trace(image, line);
        if (!r.segments.length) {
          setError('No usable edges found. Try a photo with more contrast, or raise Detail.');
        } else {
          setError(null);
        }
        setResult(r);
        if (firstTrace.current) {
          firstTrace.current = false;
          setPlayToken((t) => t + 1);
        }
      } catch {
        setError('Something went wrong reading that image.');
      }
    }, 120);
    return () => window.clearTimeout(id);
  }, [image, line]);

  const loadFromSource = useCallback((src: string) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      firstTrace.current = true;
      setImage(img);
    };
    img.onerror = () => setError('That image could not be read.');
    img.src = src;
  }, []);

  const loadFile = useCallback((file: File | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    const r = new FileReader();
    r.onload = (e) => loadFromSource(String(e.target?.result));
    r.readAsDataURL(file);
  }, [loadFromSource]);

  const reset = useCallback(() => {
    setImage(null);
    setResult(null);
    setError(null);
  }, []);

  const replay = useCallback(() => setPlayToken((t) => t + 1), []);

  return {
    image, result, error,
    line, setLine,
    style, setStyle,
    speed, setSpeed,
    showPen, setShowPen,
    showGhost, setShowGhost,
    playToken, replay,
    loadFile, loadFromSource, reset,
  };
}
