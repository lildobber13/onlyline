import { useState } from 'react';
import type { Segment } from '@/lib/pipeline';
import { buildSvg, download, renderExportCanvas, type Align, type StyleParams } from '@/lib/render';
import { PRESETS } from '@/lib/presets';
import { Button, Modal, Segmented, Switch } from './ui/Primitives';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  segments: Segment[];
  style: StyleParams;
  onToast: (msg: string) => void;
}

export function ExportModal({ open, onClose, segments, style, onToast }: ExportModalProps) {
  const [presetId, setPresetId] = useState('square');
  const [align, setAlign] = useState<Align>('center');
  const [transparent, setTransparent] = useState(false);
  const [margin, setMargin] = useState(true);

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];

  const downloadPng = () => {
    const cv = renderExportCanvas(segments, style, {
      width: preset.w, height: preset.h, align, transparent, margin,
    });
    cv.toBlob((b) => {
      if (!b) return;
      download(b, `onlyline-${preset.id}-${preset.w}x${preset.h}.png`);
      onToast('PNG downloaded');
    }, 'image/png');
  };

  const downloadSvg = () => {
    const blob = new Blob([buildSvg(segments, style, transparent)], { type: 'image/svg+xml' });
    download(blob, 'onlyline.svg');
    onToast('SVG downloaded');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export"
      subtitle="Pick a size. The drawing is re-rendered at full resolution, not upscaled."
      footer={
        <>
          <Button variant="primary" onClick={downloadPng}>Download PNG</Button>
          <Button variant="secondary" onClick={downloadSvg}>Download SVG</Button>
          <div className="flex-1" />
          <span className="text-[12.5px] text-ink-3 tabular-nums">{preset.w} &times; {preset.h} px</span>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-[9px] max-md:grid-cols-1">
        {PRESETS.map((p) => {
          const ar = p.w / p.h;
          const tw = ar >= 1 ? 26 : 26 * ar;
          const th = ar >= 1 ? 26 / ar : 26;
          return (
            <button
              key={p.id}
              onClick={() => setPresetId(p.id)}
              className={`flex items-center gap-[11px] px-3 py-[11px] border rounded text-left transition-all duration-150 ease-smooth ${
                p.id === presetId
                  ? 'border-accent bg-accent-soft ring-1 ring-accent'
                  : 'border-line hover:border-accent hover:bg-accent-soft'
              }`}
            >
              <span className="shrink-0 w-[38px] h-[38px] grid place-items-center bg-surface-2 rounded-[7px]">
                <span className="block bg-ink-3 rounded-[1.5px]"
                  style={{ width: `${tw}px`, height: `${Math.max(3, th)}px` }} />
              </span>
              <span>
                <span className="block text-[13.5px] font-medium tracking-[-.01em]">{p.name}</span>
                <span className="block text-[11.5px] text-ink-3 tabular-nums mt-px">
                  {p.w} &times; {p.h}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="h-px bg-line my-[22px]" />

      <div className="mb-[15px]">
        <div className="text-[13.5px] text-ink mb-[7px]">Position in frame</div>
        <Segmented<Align>
          value={align}
          onChange={setAlign}
          options={[
            { value: 'left', label: 'Left' },
            { value: 'center', label: 'Center' },
            { value: 'right', label: 'Right' },
          ]}
        />
        <div className="text-[11.5px] text-ink-3 mt-2">Only affects wide banner sizes.</div>
      </div>

      <Switch label="Transparent background" checked={transparent} onChange={setTransparent} />
      <Switch label="Generous margin" checked={margin} onChange={setMargin} />
    </Modal>
  );
}
