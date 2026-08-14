import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'md' | 'lg';
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-white shadow-[0_1px_2px_rgba(13,145,156,.28),inset_0_1px_0_rgba(255,255,255,.16)] hover:bg-accent-600 active:bg-accent-700',
  secondary: 'bg-bg border border-line-strong text-ink shadow-sm hover:bg-surface',
  ghost: 'text-ink-2 hover:bg-surface-2 hover:text-ink',
};

export function Button({ variant = 'secondary', size = 'md', className = '', ...rest }: ButtonProps) {
  const sizing = size === 'lg' ? 'h-[42px] px-5 text-[15px] rounded-lg' : 'h-[34px] px-[13px] text-sm rounded-sm';
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-[7px] font-medium tracking-[-.01em] whitespace-nowrap select-none border border-transparent transition-all duration-150 ease-smooth active:translate-y-[.5px] disabled:opacity-40 disabled:pointer-events-none ${VARIANTS[variant]} ${sizing} ${className}`}
    />
  );
}

interface SliderProps {
  label: string;
  value: number;
  display?: string;
  min?: number;
  max?: number;
  hint?: string;
  onChange: (v: number) => void;
}

export function Slider({ label, value, display, min = 0, max = 100, hint, onChange }: SliderProps) {
  return (
    <div className="mb-[15px]">
      <div className="flex items-baseline justify-between mb-[7px]">
        <span className="text-[13.5px] text-ink">{label}</span>
        <span className="text-xs text-ink-3 tabular-nums">{display ?? value}</span>
      </div>
      <input
        type="range"
        className="ol-range w-full"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <div className="text-[11.5px] text-ink-3 mt-[5px] leading-snug">{hint}</div>}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}

export function Segmented<T extends string>({ value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="flex gap-[2px] p-[2px] bg-surface-2 rounded-[7px]">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 h-7 rounded-[5px] text-[12.5px] transition-all duration-150 ease-smooth ${
            value === o.value
              ? 'bg-bg text-ink font-medium shadow-sm'
              : 'text-ink-2 hover:text-ink font-normal'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div className="flex items-center justify-between py-2">
      <button className="text-[13.5px] text-ink text-left" onClick={() => onChange(!checked)}>
        {label}
      </button>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative w-[34px] h-5 rounded-full shrink-0 transition-colors duration-200 ease-smooth ${
          checked ? 'bg-accent' : 'bg-surface-3'
        }`}
      >
        <span
          className={`absolute top-[2px] left-[2px] w-4 h-4 rounded-full bg-white shadow-[0_1px_3px_rgba(15,15,15,.2)] transition-transform duration-200 ease-smooth ${
            checked ? 'translate-x-[14px]' : ''
          }`}
        />
      </button>
    </div>
  );
}

export function Swatches({ colors, value, onChange }: { colors: string[]; value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex gap-[7px] flex-wrap">
      {colors.map((c) => (
        <button
          key={c}
          aria-label={c}
          title={c === 'transparent' ? 'Transparent' : c}
          onClick={() => onChange(c)}
          style={c === 'transparent' ? undefined : { background: c }}
          className={`w-[26px] h-[26px] rounded-[7px] border border-line-strong transition-transform duration-150 ease-smooth hover:scale-110 ${
            c === 'transparent' ? 'ol-checker' : ''
          } ${value === c ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''}`}
        />
      ))}
    </div>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}

export function Modal({ open, onClose, title, subtitle, children, footer, width = 'max-w-[560px]' }: ModalProps) {
  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={`fixed inset-0 z-[100] grid place-items-center p-5 bg-[rgba(15,15,15,.32)] backdrop-blur-[3px] transition-opacity duration-200 ease-smooth ${
        open ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div
        className={`w-full ${width} max-h-[86vh] overflow-y-auto bg-bg rounded-lg shadow-lg transition-transform duration-200 ease-smooth ${
          open ? '' : 'translate-y-2 scale-[.99]'
        }`}
      >
        <div className="flex items-start justify-between gap-4 px-[22px] pt-5">
          <div>
            <h2 className="text-[18px] font-semibold tracking-[-.02em]">{title}</h2>
            {subtitle && <p className="text-[13.5px] text-ink-2 mt-[3px]">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-md grid place-items-center text-ink-3 shrink-0 hover:bg-surface-2 hover:text-ink"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="px-[22px] py-5">{children}</div>
        {footer && (
          <div className="px-[22px] py-[14px] border-t border-line bg-surface rounded-b-lg flex items-center gap-[9px]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-[13px]">
      <span className="text-[11px] font-semibold tracking-[.07em] uppercase text-ink-3">{children}</span>
      {action}
    </div>
  );
}
