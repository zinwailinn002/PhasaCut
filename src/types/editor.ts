export type UILanguage = 'my' | 'en';

export type SubtitleMode =
  | 'show'
  | 'hide'
  | 'hide-then-show'
  | 'show-then-hide';

export type AspectRatioPreset = 'original' | '16:9' | '9:16' | '1:1';

export type SubtitlePosition = 'bottom' | 'center-low' | 'top';

export type SubtitleVisualStyle = 'dark-box' | 'outline' | 'flashcard';

export type SubtitleSize = 'sm' | 'md' | 'lg';

export interface WordPair {
  roman: string;
  meaning: string;
}

export interface VideoSegment {
  id: string;
  label: string;
  startTime: number;
  endTime: number;
  speed: number;
  repeatCount: 1 | 2 | 3;
  repeatSpeed: number | null;
  subtitleMode: SubtitleMode;
  thaiText: string;
  romanText: string;
  meaningText: string;
  wordPairs?: WordPair[];
}

export interface PlaybackPass {
  passId: string;
  segmentId: string;
  segmentIndex: number;
  segmentLabel: string;
  passIndex: number;
  totalPasses: number;
  sourceStart: number;
  sourceEnd: number;
  speed: number;
  showSubtitles: boolean;
  thaiText: string;
  romanText: string;
  meaningText: string;
  wordPairs?: WordPair[];
  editedStart: number;
  editedEnd: number;
  editedDuration: number;
}

export interface SubtitleSettings {
  aspectRatio: AspectRatioPreset;
  position: SubtitlePosition;
  visualStyle: SubtitleVisualStyle;
  fontSize: SubtitleSize;
  showThai: boolean;
  showRoman: boolean;
  showMeaning: boolean;
  showTeachingCue: boolean;
}

export type TeachingPresetKey =
  | 'normal'
  | 'slow'
  | 'repeat2x'
  | 'slow-repeat'
  | 'listening-only'
  | 'listen-then-reveal';

export type ActiveTab = 'editor' | 'styling' | 'guide';

export type PreviewMode = 'edited' | 'source';
