import type { LineParams } from '@/lib/pipeline';
import type { StyleParams, TravelStyle } from '@/lib/render';
import { BGS, INKS } from '@/lib/presets';
import { DEFAULT_LINE } from '@/hooks/useOnlyline';
import { Button, SectionTitle, Segmented, Slider, Swatches, Switch } from './ui/Primitives';

interface ControlPanelProps {
  line: LineParams;
  setLine: (l: LineParams) => void;
  style: StyleParams;
  setStyle: (s: StyleParams) => void;
  speed: number;
  setSpeed: (n: number) => void;
  showPen: boolean;
  setShowPen: (b: boolean) => void;
  showGhost: boolean;
  setShowGhost: (b: boolean) => void;
  onExport: () => void;
}

const speedLabel = (v: number) =>
  v < 25 ? 'Patient' : v < 45 ? 'Unhurried' : v < 65 ? 'Natural' : v < 85 ? 'Brisk' : 'Instant';

export function ControlPanel(p: ControlPanelProps) {
  const { line, setLine, style, setStyle } = p;

  return (
    <aside className="border-l border-line bg-bg px-[22px] pt-[22px] pb-[60px] overflow-y-auto max-h-[calc(100vh-56px)] sticky top-14 max-lg:border-l-0 max-lg:border-t max-lg:static max-lg:max-h-none max-lg:px-[18px] max-lg:pb-20">
      <div className="mb-[26px]">
        <SectionTitle
          action={
            <button
              onClick={() => { setLine(DEFAULT_LINE); setStyle({ ...style, weight: 24 }); }}
              className="text-xs text-ink-3 px-1.5 py-0.5 rounded hover:bg-surface-2 hover:text-ink-2"
            >
              Reset
            </button>
          }
        >
          The line
        </SectionTitle>

        <Slider label="Detail" value={line.detail} hint="How much of the face the pen picks up."
          onChange={(v) => setLine({ ...line, detail: v })} />
        <Slider label="Simplify" value={line.simplify} hint="Higher values keep the stroke loose and confident."
          onChange={(v) => setLine({ ...line, simplify: v })} />
        <Slider label="Cleanup" value={line.cleanup} hint="Drops stray specks and background noise."
          onChange={(v) => setLine({ ...line, cleanup: v })} />
        <Slider label="Stroke weight" value={style.weight} min={6} max={90}
          display={(style.weight / 10).toFixed(1)}
          onChange={(v) => setStyle({ ...style, weight: v })} />
      </div>

      <div className="h-px bg-line my-[22px]" />

      <div className="mb-[26px]">
        <SectionTitle>Travel strokes</SectionTitle>
        <Segmented<TravelStyle>
          value={style.travel}
          onChange={(v) => setStyle({ ...style, travel: v })}
          options={[
            { value: 'full', label: 'Equal' },
            { value: 'thin', label: 'Tapered' },
            { value: 'faint', label: 'Faint' },
          ]}
        />
        <div className="text-[11.5px] text-ink-3 mt-2 leading-snug">
          A single line has to travel between features. Tapered keeps those moves quiet without
          breaking the stroke.
        </div>
      </div>

      <div className="h-px bg-line my-[22px]" />

      <div className="mb-[26px]">
        <SectionTitle>Style</SectionTitle>
        <div className="mb-[15px]">
          <div className="text-[13.5px] text-ink mb-[7px]">Ink</div>
          <Swatches colors={INKS} value={style.ink} onChange={(c) => setStyle({ ...style, ink: c })} />
        </div>
        <div className="mb-[15px]">
          <div className="text-[13.5px] text-ink mb-[7px]">Background</div>
          <Swatches colors={BGS} value={style.bg} onChange={(c) => setStyle({ ...style, bg: c })} />
        </div>
        <Switch label="Show photo underneath" checked={p.showGhost} onChange={p.setShowGhost} />
      </div>

      <div className="h-px bg-line my-[22px]" />

      <div className="mb-[26px]">
        <SectionTitle>Animation</SectionTitle>
        <Slider label="Drawing speed" value={p.speed} display={speedLabel(p.speed)} onChange={p.setSpeed} />
        <Switch label="Show the pen tip" checked={p.showPen} onChange={p.setShowPen} />
      </div>

      <div className="h-px bg-line my-[22px]" />

      <Button variant="primary" size="lg" className="w-full" onClick={p.onExport}>
        Export image
      </Button>
      <div className="text-[11.5px] text-ink-3 text-center mt-[9px] leading-snug">
        PNG, SVG, and sized for LinkedIn, Facebook, Instagram, and X.
      </div>
    </aside>
  );
}
