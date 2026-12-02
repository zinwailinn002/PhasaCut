import {VideoSegment} from '../types/editor';

export const SAMPLE_DURATION = 12.0;

export interface SamplePhraseVisual {
  start: number;
  end: number;
  speakerLine: string;
  contextLabel: string;
  accentColor: string;
}

export const SAMPLE_PHRASE_VISUALS: SamplePhraseVisual[] = [
  {
    start: 0,
    end: 3.6,
    speakerLine: 'Greeting politely',
    contextLabel: 'Phrase 01 · Everyday Greeting',
    accentColor: '#0D9488',
  },
  {
    start: 3.6,
    end: 7.8,
    speakerLine: 'Asking the price',
    contextLabel: 'Phrase 02 · Market Shopping',
    accentColor: '#D97706',
  },
  {
    start: 7.8,
    end: 12.0,
    speakerLine: 'Saying thank you',
    contextLabel: 'Phrase 03 · Polite Closing',
    accentColor: '#4F46E5',
  },
];

export function createSampleSegments(): VideoSegment[] {
  return [
    {
      id: 'sample_seg_1',
      label: 'Phrase 1 · Greeting',
      startTime: 0,
      endTime: 3.6,
      speed: 1.0,
      repeatCount: 1,
      repeatSpeed: null,
      subtitleMode: 'show',
      thaiText: 'สวัสดีครับ สบายดีไหมครับ',
      romanText: 'စ-ဝပ်-ဒီ ခရပ် · စ-ဘိုင်-ဒီ မိုင် ခရပ်',
      meaningText: 'မင်္ဂလာပါ ခင်ဗျာ · နေကောင်းပါသလား',
      wordPairs: [
        {roman: 'စ-ဝပ်-ဒီ ခရပ်', meaning: 'မင်္ဂလာပါ ခင်ဗျာ'},
        {roman: 'စ-ဘိုင်-ဒီ', meaning: 'နေကောင်း'},
        {roman: 'မိုင် ခရပ်', meaning: 'ပါသလား ခင်ဗျာ'},
      ],
    },
    {
      id: 'sample_seg_2',
      label: 'Phrase 2 · Slow & Repeat',
      startTime: 3.6,
      endTime: 7.8,
      speed: 1.0,
      repeatCount: 2,
      repeatSpeed: 0.7,
      subtitleMode: 'show',
      thaiText: 'อันนี้ราคาเท่าไหร่ครับ',
      romanText: 'အန်-နီး ရာ-ခါ ထောက်-ရိုင် ခရပ်',
      meaningText: 'ဒါက ဈေးဘယ်လောက်လဲ ခင်ဗျာ',
      wordPairs: [
        {roman: 'အန်-နီး', meaning: 'ဒါက'},
        {roman: 'ရာ-ခါ', meaning: 'ဈေး'},
        {roman: 'ထောက်-ရိုင် ခရပ်', meaning: 'ဘယ်လောက်လဲ ခင်ဗျာ'},
      ],
    },
    {
      id: 'sample_seg_3',
      label: 'Phrase 3 · Listen First',
      startTime: 7.8,
      endTime: 12.0,
      speed: 1.0,
      repeatCount: 2,
      repeatSpeed: null,
      subtitleMode: 'hide-then-show',
      thaiText: 'ขอบคุณมากครับ แล้วเจอกันใหม่',
      romanText: 'ခေါ့ပ်-ခွန်း မားက် ခရပ် · လဲအို ကျား-ကန် မိုင်',
      meaningText: 'ကျေးဇူးအများကြီးတင်ပါတယ် · နောက်မှထပ်တွေ့မယ်',
      wordPairs: [
        {roman: 'ခေါ့ပ်-ခွန်း မားက် ခရပ်', meaning: 'ကျေးဇူးအများကြီးပါ'},
        {roman: 'လဲအို', meaning: 'ပြီးတော့ / နောက်မှ'},
        {roman: 'ကျား-ကန် မိုင်', meaning: 'ထပ်တွေ့မယ်'},
      ],
    },
  ];
}

export function drawSampleVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sourceTime: number
): void {
  const phrase =
    SAMPLE_PHRASE_VISUALS.find((p) => sourceTime >= p.start && sourceTime < p.end) ||
    SAMPLE_PHRASE_VISUALS[SAMPLE_PHRASE_VISUALS.length - 1];

  const localProgress = Math.max(
    0,
    Math.min(1, (sourceTime - phrase.start) / Math.max(0.1, phrase.end - phrase.start))
  );

  // Clean studio gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(1, '#1E293B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric studio framing lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = Math.max(1, width * 0.0015);
  const pad = Math.min(width, height) * 0.06;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  // Animated acoustic voice bars representing Thai speech cadence
  const minDim = Math.min(width, height);
  const isPortrait = height > width;
  const centerX = width / 2;
  const centerY = height * (isPortrait ? 0.39 : 0.43);
  const barCount = isPortrait ? 18 : 24;
  const barWidth = Math.max(4, minDim * 0.015);
  const barGap = barWidth * 0.75;
  const totalBarsWidth = barCount * barWidth + (barCount - 1) * barGap;
  const startX = centerX - totalBarsWidth / 2;

  for (let i = 0; i < barCount; i++) {
    const wave =
      Math.abs(Math.sin(sourceTime * 6.5 + i * 0.45)) * 0.65 +
      Math.abs(Math.cos(sourceTime * 3.1 - i * 0.28)) * 0.35;
    const envelope = Math.sin(localProgress * Math.PI);
    const maxBarH = minDim * 0.24;
    const barH = Math.max(minDim * 0.03, maxBarH * wave * (0.35 + 0.65 * envelope));
    const x = startX + i * (barWidth + barGap);
    const y = centerY - barH / 2;

    ctx.fillStyle = phrase.accentColor;
    ctx.globalAlpha = 0.35 + 0.65 * wave;
    ctx.beginPath();
    ctx.roundRect(x, y, barWidth, barH, barWidth / 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Clean studio context label
  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.font = `600 ${Math.round(minDim * 0.036)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(phrase.contextLabel, centerX, height * (isPortrait ? 0.23 : 0.22));

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(minDim * 0.056)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(phrase.speakerLine, centerX, height * (isPortrait ? 0.54 : 0.63));
}
