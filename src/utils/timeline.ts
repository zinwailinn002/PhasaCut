import {PlaybackPass, SubtitleMode, TeachingPresetKey, VideoSegment, WordPair} from '../types/editor';

export function formatTime(seconds: number, includeTenths = true): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return includeTenths ? '00:00.0' : '00:00';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return includeTenths ? `${mm}:${ss}.${tenths}` : `${mm}:${ss}`;
}

export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe % 1) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function resolveShowSubtitles(mode: SubtitleMode, passIndex: number): boolean {
  switch (mode) {
    case 'show':
      return true;
    case 'hide':
      return false;
    case 'hide-then-show':
      return passIndex > 0;
    case 'show-then-hide':
      return passIndex === 0;
  }
}

export function expandSegmentsToPasses(segments: VideoSegment[]): PlaybackPass[] {
  const passes: PlaybackPass[] = [];
  let cursor = 0;

  segments.forEach((seg, segIdx) => {
    const rawDuration = Math.max(0.2, seg.endTime - seg.startTime);
    for (let p = 0; p < seg.repeatCount; p++) {
      const speed = p > 0 && seg.repeatSpeed !== null ? seg.repeatSpeed : seg.speed;
      const safeSpeed = Math.max(0.25, Math.min(2.0, speed));
      const editedDuration = rawDuration / safeSpeed;
      const showSubtitles = resolveShowSubtitles(seg.subtitleMode, p);

      passes.push({
        passId: `${seg.id}-p${p}`,
        segmentId: seg.id,
        segmentIndex: segIdx,
        segmentLabel: seg.label,
        passIndex: p,
        totalPasses: seg.repeatCount,
        sourceStart: seg.startTime,
        sourceEnd: seg.endTime,
        speed: safeSpeed,
        showSubtitles,
        thaiText: seg.thaiText,
        romanText: seg.romanText,
        meaningText: seg.meaningText,
        wordPairs: seg.wordPairs,
        editedStart: cursor,
        editedEnd: cursor + editedDuration,
        editedDuration,
      });

      cursor += editedDuration;
    }
  });

  return passes;
}

export function getTotalEditedDuration(passes: PlaybackPass[]): number {
  if (passes.length === 0) return 0;
  return passes[passes.length - 1].editedEnd;
}

export function generateSrtContent(
  passes: PlaybackPass[],
  options: {showThai: boolean; showRoman: boolean; showMeaning: boolean}
): string {
  const blocks: string[] = [];
  let counter = 1;

  for (const pass of passes) {
    if (!pass.showSubtitles) continue;
    const lines: string[] = [];
    if (options.showThai && pass.thaiText.trim()) lines.push(pass.thaiText.trim());
    if (options.showRoman && pass.romanText.trim()) lines.push(pass.romanText.trim());
    if (options.showMeaning && pass.meaningText.trim()) lines.push(pass.meaningText.trim());
    if (lines.length === 0) continue;

    blocks.push(
      `${counter}\n${formatSrtTime(pass.editedStart)} --> ${formatSrtTime(pass.editedEnd)}\n${lines.join('\n')}`
    );
    counter++;
  }

  return blocks.join('\n\n');
}

export function applyPresetToSegment(
  segment: VideoSegment,
  preset: TeachingPresetKey
): VideoSegment {
  switch (preset) {
    case 'normal':
      return {
        ...segment,
        speed: 1.0,
        repeatCount: 1,
        repeatSpeed: null,
        subtitleMode: 'show',
      };
    case 'slow':
      return {
        ...segment,
        speed: 0.7,
        repeatCount: 1,
        repeatSpeed: null,
        subtitleMode: 'show',
      };
    case 'repeat2x':
      return {
        ...segment,
        speed: 1.0,
        repeatCount: 2,
        repeatSpeed: null,
        subtitleMode: 'show',
      };
    case 'slow-repeat':
      return {
        ...segment,
        speed: 1.0,
        repeatCount: 2,
        repeatSpeed: 0.7,
        subtitleMode: 'show',
      };
    case 'listening-only':
      return {
        ...segment,
        speed: 1.0,
        repeatCount: 1,
        repeatSpeed: null,
        subtitleMode: 'hide',
      };
    case 'listen-then-reveal':
      return {
        ...segment,
        speed: 1.0,
        repeatCount: 2,
        repeatSpeed: null,
        subtitleMode: 'hide-then-show',
      };
  }
}

export function createSegmentId(): string {
  return `seg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export async function extractAudioPeaks(file: Blob, barCount = 120): Promise<number[]> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return Array(barCount).fill(0.35);

    const ctx = new AudioCtx();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const step = Math.max(1, Math.floor(channelData.length / barCount));
    const peaks: number[] = [];

    for (let i = 0; i < barCount; i++) {
      const start = i * step;
      const end = Math.min(channelData.length, start + step);
      let maxAmp = 0;
      const stride = Math.max(1, Math.floor((end - start) / 40));
      for (let j = start; j < end; j += stride) {
        const amp = Math.abs(channelData[j]);
        if (amp > maxAmp) maxAmp = amp;
      }
      peaks.push(Math.max(0.08, Math.min(1, maxAmp)));
    }

    await ctx.close();
    return peaks;
  } catch {
    return Array.from({length: barCount}, (_, i) =>
      0.2 + 0.55 * Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.13))
    );
  }
}

export function resolveDisplayWordPairs(pass: {
  romanText: string;
  meaningText: string;
  wordPairs?: WordPair[];
}): WordPair[] {
  if (Array.isArray(pass.wordPairs) && pass.wordPairs.length > 0) {
    const valid = pass.wordPairs
      .map((p) => ({
        roman: String(p?.roman || '').trim(),
        meaning: String(p?.meaning || '').trim(),
      }))
      .filter((p) => p.roman || p.meaning);
    if (valid.length >= 2) {
      return valid;
    }
  }

  const romanParts = pass.romanText
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);
  const meaningParts = pass.meaningText
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);

  if (romanParts.length >= 2 && romanParts.length === meaningParts.length) {
    return romanParts.map((roman, idx) => ({
      roman,
      meaning: meaningParts[idx],
    }));
  }

  return [];
}

export function getActiveWordPairIndex(
  pairs: WordPair[],
  currentSourceTime: number,
  sourceStart: number,
  sourceEnd: number
): number {
  if (pairs.length === 0) return -1;
  if (pairs.length === 1) return 0;

  const duration = Math.max(0.1, sourceEnd - sourceStart);
  const progress = Math.max(
    0,
    Math.min(0.9999, (currentSourceTime - sourceStart) / duration)
  );

  const weights = pairs.map((p) =>
    Math.max(3, p.roman.replace(/[-\s·]/g, '').length)
  );
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  let cum = 0;
  for (let i = 0; i < pairs.length; i++) {
    const share = weights[i] / totalWeight;
    if (progress < cum + share || i === pairs.length - 1) {
      return i;
    }
    cum += share;
  }
  return 0;
}
