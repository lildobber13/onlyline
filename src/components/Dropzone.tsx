import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/Primitives';
import sample1 from '@/assets/sample-1.jpg';
import sample2 from '@/assets/sample-2.jpg';
import sample3 from '@/assets/sample-3.jpg';
import sample4 from '@/assets/sample-4.jpg';

const SAMPLES: { src: string; label: string }[] = [
  { src: sample1, label: 'Portrait of a woman with curly dark hair' },
  { src: sample2, label: 'Portrait of an older man with glasses' },
  { src: sample3, label: 'Portrait of a young man with short hair' },
  { src: sample4, label: 'Portrait of a woman with long blonde hair' },
];

interface DropzoneProps {
  onFile: (f: File | null | undefined) => void;
  onSample: (dataUrl: string) => void;
  onCamera: () => void;
}

export function Dropzone({ onFile, onSample, onCamera }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);


  // paste-from-clipboard, which is how most people move a headshot around
  useEffect(() => {
    const handler = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const it of items) {
        if (it.type.startsWith('image/')) { onFile(it.getAsFile()); break; }
      }
    };
    window.addEventListener('paste', handler);
    return () => window.removeEventListener('paste', handler);
  }, [onFile]);

  return (
    <section className="max-w-[560px] w-full text-center pt-6 mx-auto">
      <h2 className="text-[38px] leading-[1.14] font-bold tracking-[-.035em] mb-3 max-md:text-[30px]">
        Turn a photo into <span className="text-accent-700">one continuous line</span>.
      </h2>
      <p className="text-ink-2 text-base max-w-[440px] mx-auto mb-[26px]">
        Upload a headshot and watch it get drawn, start to finish, without the pen ever lifting.
      </p>

      <div
        onDragEnter={(e) => { e.preventDefault(); setDrag(true); }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDrag(false); }}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}
        className={`w-full border-[1.5px] border-dashed rounded-xl px-7 pt-11 pb-9 transition-all duration-200 ease-smooth ${
          drag ? 'border-accent bg-accent-soft scale-[1.008]' : 'border-line-strong bg-surface'
        }`}
      >
        <div className="w-[52px] h-[52px] mx-auto mb-4 rounded-[14px] bg-bg border border-line grid place-items-center shadow-sm text-ink-2">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"
              stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="font-semibold text-base tracking-[-.015em] mb-[5px]">Drop a photo here</div>
        <div className="text-ink-3 text-[13.5px] mb-[22px]">or paste from your clipboard</div>

        <div className="flex gap-[9px] justify-center flex-wrap">
          <Button variant="primary" size="lg" onClick={() => inputRef.current?.click()}>
            Choose a photo
          </Button>
          <Button variant="secondary" size="lg" onClick={onCamera}>
            <svg width="15" height="15" viewBox="0 0 20 20" fill="none">
              <path d="M2.5 6.5A1.5 1.5 0 0 1 4 5h1.6l.9-1.4A1 1 0 0 1 7.3 3h5.4a1 1 0 0 1 .8.6L14.4 5H16a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 16 16H4a1.5 1.5 0 0 1-1.5-1.5v-8Z"
                stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              <circle cx="10" cy="10.2" r="2.9" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            Use camera
          </Button>
        </div>

        <div className="mt-[22px] pt-[18px] border-t border-line text-ink-3 text-[12.5px] flex items-center justify-center gap-[7px]">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" className="shrink-0 text-accent-700">
            <path d="M8 1.8 3 3.9v3.6c0 3 2.1 5.7 5 6.6 2.9-.9 5-3.6 5-6.6V3.9L8 1.8Z"
              stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="m6 8 1.5 1.5L10.5 6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Your photo never leaves this device. All processing happens in the browser.
        </div>
      </div>

      <div className="mt-[26px]">
        <div className="text-xs text-ink-3 mb-[11px]">No photo handy? Try a sample</div>
        <div className="flex gap-2.5 justify-center flex-wrap">
          {samples.map((cv, i) => (
            <button
              key={i}
              title={`Sample portrait ${i + 1}`}
              onClick={() => onSample(cv.toDataURL('image/png'))}
              className="w-[62px] h-[62px] rounded-[14px] overflow-hidden border border-line bg-surface transition-all duration-150 ease-smooth hover:-translate-y-0.5 hover:border-accent hover:shadow-sm"
            >
              <img src={cv.toDataURL('image/png')} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </section>
  );
}
