export interface SubtitleSegment {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
}

export interface VideoStyleConfig {
  fontSize: number;
  fontFamily: string;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  yPosition: number; // Percentage from top (0-100)
  xPosition: number; // 0 = left, 50 = center, 100 = right (Text Alignment)
  bold: boolean;
  shadow: boolean;
}

export enum AppStep {
  UPLOAD = 'UPLOAD',
  PROCESSING = 'PROCESSING',
  EDITOR = 'EDITOR',
  EXPORTING = 'EXPORTING',
}

export const SUPPORTED_LANGUAGES = [
  { code: 'original', name: 'Original Language (Default)' },
  { code: 'ar', name: 'Arabic (العربية)' },
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'French (Français)' },
  { code: 'es', name: 'Spanish (Español)' },
  { code: 'de', name: 'German (Deutsch)' },
  { code: 'it', name: 'Italian (Italiano)' },
  { code: 'pt', name: 'Portuguese (Português)' },
  { code: 'zh', name: 'Chinese (中文)' },
  { code: 'ja', name: 'Japanese (日本語)' },
  { code: 'ru', name: 'Russian (Русский)' },
];

export const FONT_OPTIONS = [
  { id: 'sans', name: 'Inter (Sans Serif)' },
  { id: 'serif', name: 'Serif' },
  { id: 'mono', name: 'Monospace' },
  { id: 'arabic', name: 'Noto Sans Arabic' },
];
