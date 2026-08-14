import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Modal } from './ui/Primitives';

interface CameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string) => void;
}

export function CameraModal({ open, onClose, onCapture }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    if (!open) { stop(); return; }
    let cancelled = false;
    setError(null);

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch((err: Error) => {
        setError(`Camera unavailable: ${err.message || err.name}. You can upload a photo instead.`);
      });

    return () => { cancelled = true; stop(); };
  }, [open, stop]);

  const shoot = useCallback(() => {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    const size = Math.min(v.videoWidth, v.videoHeight);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    g.translate(size, 0);
    g.scale(-1, 1); // un-mirror, so the capture matches reality not the preview
    g.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, size, size);
    stop();
    onCapture(c.toDataURL('image/png'));
  }, [onCapture, stop]);

  const startTimer = useCallback(() => {
    let n = 3;
    setCount(n);
    const tick = () => {
      n -= 1;
      if (n > 0) { setCount(n); window.setTimeout(tick, 900); }
      else { setCount(null); shoot(); }
    };
    window.setTimeout(tick, 900);
  }, [shoot]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Take a photo"
      subtitle="Face the light, fill the oval, keep the background simple."
      width="max-w-[460px]"
      footer={
        <>
          <Button variant="primary" onClick={shoot}>Capture</Button>
          <Button variant="ghost" onClick={startTimer}>3 second timer</Button>
        </>
      }
    >
      <div className="relative w-full aspect-square rounded-lg overflow-hidden bg-[#111]">
        <video ref={videoRef} playsInline muted autoPlay className="w-full h-full object-cover -scale-x-100" />
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <div className="w-[62%] h-[78%] border-2 border-dashed border-white/55 rounded-[50%]" />
        </div>
        {count !== null && (
          <div className="absolute inset-0 grid place-items-center text-[76px] font-bold text-white drop-shadow-[0_2px_20px_rgba(0,0,0,.5)]">
            {count}
          </div>
        )}
      </div>
      {error && <div className="text-[11.5px] mt-3 text-[#b4453a] leading-snug">{error}</div>}
    </Modal>
  );
}
