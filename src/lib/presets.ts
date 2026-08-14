export interface ExportPreset {
  id: string;
  name: string;
  w: number;
  h: number;
}

export const PRESETS: ExportPreset[] = [
  { id: 'square', name: 'Square', w: 1080, h: 1080 },
  { id: 'li-avatar', name: 'LinkedIn profile', w: 800, h: 800 },
  { id: 'li-banner', name: 'LinkedIn banner', w: 1584, h: 396 },
  { id: 'fb-avatar', name: 'Facebook profile', w: 960, h: 960 },
  { id: 'fb-cover', name: 'Facebook cover', w: 1640, h: 624 },
  { id: 'x-header', name: 'X header', w: 1500, h: 500 },
  { id: 'story', name: 'Story / Reel', w: 1080, h: 1920 },
  { id: 'print', name: 'Print quality', w: 2400, h: 2400 },
];

export const INKS = ['#37352F', '#0D919C', '#1F1F1F', '#2E5AAC', '#A8553A', '#5B4A8A'];
export const BGS = ['#F7F6F3', '#FFFFFF', '#EFEDE7', '#E8F6F7', '#F4EFE9', 'transparent'];
