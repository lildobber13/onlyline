import { createFileRoute } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';
import { useOnlyline } from '@/hooks/useOnlyline';
import { Dropzone } from '@/components/Dropzone';
import { Stage } from '@/components/Stage';
import { ControlPanel } from '@/components/ControlPanel';
import { CameraModal } from '@/components/CameraModal';
import { ExportModal } from '@/components/ExportModal';
import { Button } from '@/components/ui/Primitives';

export const Route = createFileRoute('/')({ component: Index });

function Index() {
  const ol = useOnlyline();
  const [camOpen, setCamOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  /** 0 renders the finished drawing instantly; anything else animates. */
  const [playMode, setPlayMode] = useState<number>(1);
  /** Everything below is canvas work, so it only runs after hydration. */
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setExpOpen(false); setCamOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hasDrawing = !!ol.result?.segments.length;

  return (
    <>
      <h1 className="sr-only">Onlyline — photo to continuous line art generator</h1>
      <header className="sticky top-0 z-[60] flex items-center gap-3 px-5 h-14 bg-white/[.82] backdrop-blur-xl backdrop-saturate-[180%] border-b border-line">
        <div className="flex items-center gap-[9px] font-semibold tracking-[-.02em] text-[15.5px]">
          <span className="w-6 h-6 rounded-[7px] bg-ink grid place-items-center shrink-0 shadow-[0_1px_2px_rgba(15,15,15,.18)]">
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
              <path d="M1.6 8.9C1.6 4.6 4 1.7 6.6 1.7c2.1 0 3.1 1.5 2.4 2.9-.8 1.6-3 1.1-3 -.4 0-1.6 2-2.6 4.4-1.2"
                stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          Onlyline
          <small className="font-normal text-ink-3 text-[13px] tracking-normal pl-[9px] ml-0.5 border-l border-line max-md:hidden">
            one continuous line
          </small>
        </div>

        <div className="flex-1" />

        <Button variant="ghost" onClick={() => { ol.reset(); setProgress(0); }}>New photo</Button>
        <Button variant="primary" disabled={!hasDrawing} onClick={() => setExpOpen(true)}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <path d="M8 2v8m0 0L5 7m3 3 3-3M2.5 11v1.5A1.5 1.5 0 0 0 4 14h8a1.5 1.5 0 0 0 1.5-1.5V11"
              stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Export
        </Button>
      </header>

      {mounted && (
        <>
          <div className={`grid min-h-[calc(100vh-56px)] ${ol.result ? 'grid-cols-[1fr_340px] max-lg:grid-cols-1' : 'grid-cols-1'}`}>
            <main className="px-7 pt-7 pb-10 flex flex-col items-center min-w-0 max-lg:px-4 max-lg:pt-[18px] max-lg:pb-2">
              {!ol.result ? (
                <Dropzone onFile={ol.loadFile} onSample={ol.loadFromSource} onCamera={() => setCamOpen(true)} />
              ) : (
                <div className="w-full max-w-[660px] flex flex-col items-center">
                  <Stage
                    result={ol.result}
                    style={ol.style}
                    speed={ol.speed}
                    showPen={ol.showPen}
                    showGhost={ol.showGhost}
                    playToken={playMode === 0 ? 0 : ol.playToken}
                    onProgress={setProgress}
                  />

                  <div className="w-full h-0.5 bg-surface-3 rounded-sm overflow-hidden mt-[14px]">
                    <span className="block h-full bg-accent rounded-sm transition-[width] duration-75 ease-linear"
                      style={{ width: `${progress}%` }} />
                  </div>

                  <div className="flex items-center gap-2 mt-4 w-full flex-wrap">
                    <Button variant="secondary" onClick={() => { setPlayMode(1); ol.replay(); }}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <path d="M13.5 8a5.5 5.5 0 1 1-1.7-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        <path d="M13.3 1.5v3h-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Replay
                    </Button>
                    <Button variant="ghost" onClick={() => setPlayMode(0)}>Skip to end</Button>
                    <div className="flex-1" />
                    <span className="text-[12.5px] text-ink-3 tabular-nums">
                      {ol.result.contours} contours joined into 1 stroke &middot;{' '}
                      {Math.round(ol.result.totalLength).toLocaleString()} px &middot; {ol.result.elapsedMs} ms
                    </span>
                  </div>

                  {ol.error && <div className="text-[12.5px] text-[#b4453a] mt-3 self-start">{ol.error}</div>}
                </div>
              )}
            </main>

            {ol.result && (
              <ControlPanel
                line={ol.line}
                setLine={(l) => { setPlayMode(0); ol.setLine(l); }}
                style={ol.style}
                setStyle={(s) => { setPlayMode(0); ol.setStyle(s); }}
                speed={ol.speed}
                setSpeed={ol.setSpeed}
                showPen={ol.showPen}
                setShowPen={ol.setShowPen}
                showGhost={ol.showGhost}
                setShowGhost={ol.setShowGhost}
                onExport={() => setExpOpen(true)}
              />
            )}
          </div>

          <CameraModal open={camOpen} onClose={() => setCamOpen(false)}
            onCapture={(url) => { setCamOpen(false); setPlayMode(1); ol.loadFromSource(url); }} />

          <ExportModal open={expOpen} onClose={() => setExpOpen(false)}
            segments={ol.result?.segments ?? []} style={ol.style} onToast={showToast} />
        </>
      )}

      <div className={`fixed left-1/2 bottom-6 z-[200] -translate-x-1/2 bg-ink text-white px-[15px] py-[9px] rounded-lg text-[13.5px] shadow-lg transition-all duration-200 ease-smooth ${
        toast ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
      }`}>
        {toast}
      </div>
    </>
  );
}
