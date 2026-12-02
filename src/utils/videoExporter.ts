import {AspectRatioPreset, PlaybackPass, SubtitleSettings} from '../types/editor';
import {drawSampleVideoFrame} from './sampleLesson';
import {createPitchPreservedSlowBuffer} from './slowAudio';
import {getActiveWordPairIndex, resolveDisplayWordPairs} from './timeline';

export interface ExportProgress {
  passIndex: number;
  totalPasses: number;
  segmentLabel: string;
  percent: number;
}

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
}

function getTargetDimensions(
  aspectRatio: AspectRatioPreset,
  sourceWidth: number,
  sourceHeight: number
): {width: number; height: number} {
  switch (aspectRatio) {
    case '16:9':
      return {width: 1280, height: 720};
    case '9:16':
      return {width: 720, height: 1280};
    case '1:1':
      return {width: 1080, height: 1080};
    case 'original':
    default: {
      const w = sourceWidth > 0 ? sourceWidth : 1280;
      const h = sourceHeight > 0 ? sourceHeight : 720;
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      return {
        width: Math.max(320, Math.round((w * scale) / 2) * 2),
        height: Math.max(240, Math.round((h * scale) / 2) * 2),
      };
    }
  }
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text.trim()) return [];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function drawSubtitleOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pass: PlaybackPass,
  settings: SubtitleSettings,
  currentSourceTime = pass.sourceStart
): void {
  const minDim = Math.min(width, height);
  const isPortrait = height > width;

  if (settings.showTeachingCue) {
    const cues: string[] = [];
    if (pass.speed < 0.99) cues.push(`${pass.speed.toFixed(2).replace(/\.?0+$/, '')}x Slow`);
    if (pass.totalPasses > 1) cues.push(`Repeat ${pass.passIndex + 1}/${pass.totalPasses}`);
    if (!pass.showSubtitles) cues.push('Listening Only');

    if (cues.length > 0) {
      const cueText = cues.join(' · ');
      const fontSize = Math.max(13, Math.round(minDim * (isPortrait ? 0.028 : 0.025)));
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      const metrics = ctx.measureText(cueText);
      const padX = fontSize * 0.8;
      const padY = fontSize * 0.45;
      const boxW = metrics.width + padX * 2;
      const boxH = fontSize + padY * 2;
      const x = minDim * 0.04;
      const y = isPortrait ? height * 0.105 : minDim * 0.04;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 8);
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(cueText, x + padX, y + boxH / 2);
    }
  }

  if (!pass.showSubtitles) return;

  const sizeMultiplier =
    (settings.fontSize === 'sm' ? 0.85 : settings.fontSize === 'lg' ? 1.2 : 1.0) *
    (isPortrait ? 0.92 : 1.0);

  const thaiFontSize = Math.round(minDim * 0.052 * sizeMultiplier);
  const romanFontSize = Math.round(minDim * 0.029 * sizeMultiplier);
  const meaningFontSize = Math.round(minDim * 0.032 * sizeMultiplier);
  const maxTextWidth = isPortrait ? width * 0.88 : width * 0.84;

  const wordPairs =
    settings.showRoman && settings.showMeaning ? resolveDisplayWordPairs(pass) : [];

  if (wordPairs.length >= 2) {
    const activePairIdx = getActiveWordPairIndex(
      wordPairs,
      currentSourceTime,
      pass.sourceStart,
      pass.sourceEnd
    );
    const isFlashcard = settings.visualStyle === 'flashcard';

    const thaiLines: string[] = [];
    const thaiFont = `700 ${thaiFontSize}px "Noto Sans Thai", "Plus Jakarta Sans", sans-serif`;
    if (settings.showThai && pass.thaiText.trim()) {
      ctx.font = thaiFont;
      thaiLines.push(...wrapLines(ctx, pass.thaiText.trim(), maxTextWidth));
    }

    const pairRomanSize = Math.round(
      minDim * (settings.showThai ? 0.03 : 0.036) * sizeMultiplier
    );
    const pairMeaningSize = Math.round(minDim * 0.025 * sizeMultiplier);
    const pairRomanFont = `700 ${pairRomanSize}px "Noto Sans Myanmar", "Plus Jakarta Sans", sans-serif`;
    const pairMeaningFont = `600 ${pairMeaningSize}px "Noto Sans Myanmar", "Plus Jakarta Sans", sans-serif`;

    const pairPadX = Math.max(10, Math.round(minDim * 0.018));
    const pairPadY = Math.max(6, Math.round(minDim * 0.011));
    const pairGap = Math.max(8, Math.round(minDim * 0.014));
    const rowGap = Math.max(8, Math.round(minDim * 0.012));
    const blockH = Math.round(pairRomanSize * 1.38 + pairMeaningSize * 1.38 + pairPadY * 2 + 2);

    const measuredBlocks = wordPairs.map((pair, idx) => {
      ctx.font = pairRomanFont;
      const rw = ctx.measureText(pair.roman).width;
      ctx.font = pairMeaningFont;
      const mw = ctx.measureText(pair.meaning).width;
      const w = Math.min(maxTextWidth, Math.max(rw, mw) + pairPadX * 2);
      return {idx, pair, w};
    });

    const rows: Array<{items: typeof measuredBlocks; rowWidth: number}> = [];
    let currentRow: typeof measuredBlocks = [];
    let currentRowWidth = 0;

    for (const block of measuredBlocks) {
      const nextWidth = currentRow.length === 0 ? block.w : currentRowWidth + pairGap + block.w;
      if (nextWidth <= maxTextWidth || currentRow.length === 0) {
        currentRow.push(block);
        currentRowWidth = nextWidth;
      } else {
        rows.push({items: currentRow, rowWidth: currentRowWidth});
        currentRow = [block];
        currentRowWidth = block.w;
      }
    }
    if (currentRow.length > 0) {
      rows.push({items: currentRow, rowWidth: currentRowWidth});
    }

    const fullMeaningLines: string[] = [];
    const fullMeaningFont = `500 ${meaningFontSize}px "Noto Sans Myanmar", "Plus Jakarta Sans", sans-serif`;
    if (pass.meaningText.trim()) {
      ctx.font = fullMeaningFont;
      fullMeaningLines.push(...wrapLines(ctx, pass.meaningText.trim(), maxTextWidth));
    }

    const padX = minDim * 0.032;
    const padY = minDim * 0.022;
    const thaiBlockH = thaiLines.length > 0 ? thaiLines.length * (thaiFontSize * 1.3) + rowGap : 0;
    const gridH = rows.length * blockH + Math.max(0, rows.length - 1) * rowGap;
    const dividerGap = fullMeaningLines.length > 0 ? Math.max(10, Math.round(minDim * 0.018)) : 0;
    const fullMeaningH = fullMeaningLines.length * (meaningFontSize * 1.45);

    let maxContentW = Math.max(...rows.map((r) => r.rowWidth));
    ctx.font = thaiFont;
    for (const l of thaiLines) maxContentW = Math.max(maxContentW, ctx.measureText(l).width);
    ctx.font = fullMeaningFont;
    for (const l of fullMeaningLines) maxContentW = Math.max(maxContentW, ctx.measureText(l).width);

    const boxW = Math.min(width * 0.94, maxContentW + padX * 2);
    const boxH = thaiBlockH + gridH + dividerGap + fullMeaningH + padY * 2;
    const boxX = (width - boxW) / 2;

    let boxY = height - boxH - height * (isPortrait ? 0.12 : 0.05);
    if (settings.position === 'center-low') {
      boxY = height - boxH - height * (isPortrait ? 0.19 : 0.15);
    } else if (settings.position === 'top') {
      boxY = height * (isPortrait ? 0.12 : 0.06);
    }

    if (settings.visualStyle === 'dark-box') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 12);
      ctx.fill();
    } else if (settings.visualStyle === 'flashcard') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    let cursorY = boxY + padY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    if (thaiLines.length > 0) {
      ctx.font = thaiFont;
      for (const line of thaiLines) {
        if (settings.visualStyle === 'outline') {
          ctx.lineWidth = Math.max(4, minDim * 0.008);
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
          ctx.lineJoin = 'round';
          ctx.strokeText(line, width / 2, cursorY);
        }
        ctx.fillStyle = isFlashcard ? '#0F172A' : '#FFFFFF';
        ctx.fillText(line, width / 2, cursorY);
        cursorY += thaiFontSize * 1.3;
      }
      cursorY += rowGap;
    }

    for (const row of rows) {
      let bx = (width - row.rowWidth) / 2;
      for (const item of row.items) {
        const isActive = item.idx === activePairIdx;
        ctx.fillStyle = isActive
          ? isFlashcard
            ? '#0F766E'
            : 'rgba(20, 184, 166, 0.34)'
          : isFlashcard
            ? '#F1F5F9'
            : 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.roundRect(bx, cursorY, item.w, blockH, 8);
        ctx.fill();

        ctx.strokeStyle = isActive
          ? isFlashcard
            ? '#115E59'
            : '#5EEAD4'
          : isFlashcard
            ? '#CBD5E1'
            : 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = isActive ? 2.5 : 1.5;
        ctx.stroke();

        const cx = bx + item.w / 2;
        ctx.font = pairRomanFont;
        ctx.fillStyle = isActive ? '#FFFFFF' : isFlashcard ? '#1E293B' : '#F1F5F9';
        ctx.fillText(item.pair.roman, cx, cursorY + pairPadY);

        ctx.font = pairMeaningFont;
        ctx.fillStyle = isActive
          ? '#FDE68A'
          : isFlashcard
            ? '#64748B'
            : 'rgba(253, 230, 138, 0.78)';
        ctx.fillText(item.pair.meaning, cx, cursorY + pairPadY + pairRomanSize * 1.38 + 2);

        bx += item.w + pairGap;
      }
      cursorY += blockH + rowGap;
    }

    if (fullMeaningLines.length > 0) {
      cursorY -= rowGap;
      const lineY = cursorY + dividerGap * 0.45;
      ctx.strokeStyle = isFlashcard ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(boxX + padX, lineY);
      ctx.lineTo(boxX + boxW - padX, lineY);
      ctx.stroke();

      cursorY += dividerGap;
      ctx.font = fullMeaningFont;
      for (const line of fullMeaningLines) {
        if (settings.visualStyle === 'outline') {
          ctx.lineWidth = Math.max(3.5, minDim * 0.007);
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
          ctx.lineJoin = 'round';
          ctx.strokeText(line, width / 2, cursorY);
        }
        ctx.fillStyle = isFlashcard ? '#B45309' : '#FDE68A';
        ctx.fillText(line, width / 2, cursorY);
        cursorY += meaningFontSize * 1.45;
      }
    }

    return;
  }

  const preparedLines: Array<{
    text: string;
    font: string;
    color: string;
    lineHeight: number;
  }> = [];

  if (settings.showThai && pass.thaiText.trim()) {
    const font = `700 ${thaiFontSize}px "Noto Sans Thai", "Plus Jakarta Sans", sans-serif`;
    ctx.font = font;
    for (const line of wrapLines(ctx, pass.thaiText.trim(), maxTextWidth)) {
      preparedLines.push({
        text: line,
        font,
        color: '#FFFFFF',
        lineHeight: thaiFontSize * 1.32,
      });
    }
  }

  if (settings.showRoman && pass.romanText.trim()) {
    const isPrimary = !settings.showThai;
    const fontSize = isPrimary ? thaiFontSize : romanFontSize;
    const font = `${isPrimary ? '700' : '500'} ${fontSize}px "Noto Sans Myanmar", "Plus Jakarta Sans", sans-serif`;
    ctx.font = font;
    for (const line of wrapLines(ctx, pass.romanText.trim(), maxTextWidth)) {
      preparedLines.push({
        text: line,
        font,
        color: isPrimary ? '#FFFFFF' : '#99F6E4',
        lineHeight: fontSize * 1.45,
      });
    }
  }

  if (settings.showMeaning && pass.meaningText.trim()) {
    const font = `500 ${meaningFontSize}px "Noto Sans Myanmar", "Plus Jakarta Sans", sans-serif`;
    ctx.font = font;
    for (const line of wrapLines(ctx, pass.meaningText.trim(), maxTextWidth)) {
      preparedLines.push({
        text: line,
        font,
        color: '#FDE68A',
        lineHeight: meaningFontSize * 1.48,
      });
    }
  }

  if (preparedLines.length === 0) return;

  const totalTextHeight = preparedLines.reduce((acc, item) => acc + item.lineHeight, 0);
  const padX = minDim * 0.035;
  const padY = minDim * 0.022;
  let maxLineW = 0;
  for (const item of preparedLines) {
    ctx.font = item.font;
    maxLineW = Math.max(maxLineW, ctx.measureText(item.text).width);
  }

  const boxW = Math.min(width * 0.92, maxLineW + padX * 2);
  const boxH = totalTextHeight + padY * 2;
  const boxX = (width - boxW) / 2;

  let boxY = height - boxH - height * (isPortrait ? 0.12 : 0.06);
  if (settings.position === 'center-low') {
    boxY = height - boxH - height * (isPortrait ? 0.19 : 0.16);
  } else if (settings.position === 'top') {
    boxY = height * (isPortrait ? 0.12 : 0.07);
  }

  if (settings.visualStyle === 'dark-box') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 12);
    ctx.fill();
  } else if (settings.visualStyle === 'flashcard') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  let cursorY = boxY + padY;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (const item of preparedLines) {
    ctx.font = item.font;
    if (settings.visualStyle === 'flashcard') {
      ctx.fillStyle = item.color === '#99F6E4' ? '#0F766E' : item.color === '#FDE68A' ? '#B45309' : '#0F172A';
      ctx.fillText(item.text, width / 2, cursorY + (item.lineHeight - parseInt(item.font, 10)) * 0.15);
    } else if (settings.visualStyle === 'outline') {
      ctx.lineWidth = Math.max(4, minDim * 0.008);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.lineJoin = 'round';
      ctx.strokeText(item.text, width / 2, cursorY);
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, width / 2, cursorY);
    } else {
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, width / 2, cursorY);
    }
    cursorY += item.lineHeight;
  }
}

function pickRecorderMimeType(): {mimeType: string; extension: 'mp4' | 'webm'} {
  const candidates: Array<{mime: string; ext: 'mp4' | 'webm'}> = [
    {mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4'},
    {mime: 'video/webm;codecs=vp9,opus', ext: 'webm'},
    {mime: 'video/webm;codecs=vp8,opus', ext: 'webm'},
    {mime: 'video/webm', ext: 'webm'},
  ];

  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) {
      return {mimeType: c.mime, extension: c.ext};
    }
  }
  return {mimeType: '', extension: 'webm'};
}

export async function exportLessonVideo(params: {
  videoUrl: string | null;
  isSampleMode: boolean;
  sourceWidth: number;
  sourceHeight: number;
  passes: PlaybackPass[];
  subtitleSettings: SubtitleSettings;
  onProgress: (progress: ExportProgress) => void;
  signal: AbortSignal;
}): Promise<ExportResult> {
  const {videoUrl, isSampleMode, sourceWidth, sourceHeight, passes, subtitleSettings, onProgress, signal} =
    params;

  if (passes.length === 0) {
    throw new Error('No segments to export.');
  }

  const {width, height} = getTargetDimensions(
    subtitleSettings.aspectRatio,
    sourceWidth,
    sourceHeight
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const canvasStream = canvas.captureStream(30);
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const audioDest = audioCtx.createMediaStreamDestination();

  let exportVideo: HTMLVideoElement | null = null;
  let sourceGainNode: GainNode | null = null;
  let decodedExportAudio: AudioBuffer | null = null;

  if (!isSampleMode && videoUrl) {
    exportVideo = document.createElement('video');
    exportVideo.src = videoUrl;
    exportVideo.crossOrigin = 'anonymous';
    exportVideo.playsInline = true;
    exportVideo.preservesPitch = true;

    await new Promise<void>((resolve, reject) => {
      if (!exportVideo) return reject(new Error('Missing video'));
      exportVideo.onloadedmetadata = () => resolve();
      exportVideo.onerror = () => reject(new Error('Unable to load video for export.'));
    });

    const sourceNode = audioCtx.createMediaElementSource(exportVideo);
    sourceGainNode = audioCtx.createGain();
    sourceNode.connect(sourceGainNode);
    sourceGainNode.connect(audioDest);

    if (passes.some((p) => p.speed < 0.5)) {
      try {
        const bufResp = await fetch(videoUrl);
        const arrBuf = await bufResp.arrayBuffer();
        decodedExportAudio = await audioCtx.decodeAudioData(arrBuf);
      } catch {
        decodedExportAudio = null;
      }
    }
  }

  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const {mimeType, extension} = pickRecorderMimeType();
  const recorder = mimeType
    ? new MediaRecorder(combinedStream, {mimeType, videoBitsPerSecond: 4_000_000})
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const recorderStopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, {type: mimeType || 'video/webm'}));
    };
    recorder.onerror = () => reject(new Error('Recording error during export.'));
  });

  const totalEdited = passes[passes.length - 1].editedEnd;
  recorder.start(250);

  const drawVideoFitted = (video: HTMLVideoElement) => {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);

    const vw = video.videoWidth || width;
    const vh = video.videoHeight || height;
    const scale = Math.min(width / vw, height / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;
    ctx.drawImage(video, dx, dy, dw, dh);
  };

  const playSampleChime = (freq: number) => {
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, audioCtx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(audioDest);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.26);
    } catch {
      // Ignore audio chime failure
    }
  };

  try {
    for (let i = 0; i < passes.length; i++) {
      if (signal.aborted) throw new Error('Export cancelled');
      const pass = passes[i];

      if (exportVideo) {
        exportVideo.pause();
        exportVideo.playbackRate = pass.speed;
        exportVideo.preservesPitch = true;

        await new Promise<void>((resolve) => {
          if (!exportVideo) return resolve();
          const onSeeked = () => {
            exportVideo?.removeEventListener('seeked', onSeeked);
            resolve();
          };
          exportVideo.addEventListener('seeked', onSeeked);
          exportVideo.currentTime = pass.sourceStart;
        });

        if (signal.aborted) throw new Error('Export cancelled');

        let activeSlowNode: AudioBufferSourceNode | null = null;
        if (pass.speed < 0.5 && decodedExportAudio && sourceGainNode) {
          sourceGainNode.gain.value = 0;
          const slowBuf = createPitchPreservedSlowBuffer(
            audioCtx,
            decodedExportAudio,
            pass.sourceStart,
            pass.sourceEnd,
            pass.speed
          );
          activeSlowNode = audioCtx.createBufferSource();
          activeSlowNode.buffer = slowBuf;
          activeSlowNode.connect(audioDest);
          activeSlowNode.start();
        } else if (sourceGainNode) {
          sourceGainNode.gain.value = 1;
        }

        await exportVideo.play();

        try {
          await new Promise<void>((resolve) => {
            let rafId = 0;
            const tick = () => {
              if (signal.aborted || !exportVideo) {
                cancelAnimationFrame(rafId);
                resolve();
                return;
              }
              drawVideoFitted(exportVideo);
              drawSubtitleOverlayOnCanvas(
                ctx,
                width,
                height,
                pass,
                subtitleSettings,
                exportVideo.currentTime
              );

              const elapsedInPass = Math.max(
                0,
                (exportVideo.currentTime - pass.sourceStart) / pass.speed
              );
              const globalElapsed = Math.min(totalEdited, pass.editedStart + elapsedInPass);
              onProgress({
                passIndex: i,
                totalPasses: passes.length,
                segmentLabel: pass.segmentLabel,
                percent: Math.min(99, Math.round((globalElapsed / Math.max(0.1, totalEdited)) * 100)),
              });

              if (exportVideo.currentTime >= pass.sourceEnd || exportVideo.ended) {
                exportVideo.pause();
                cancelAnimationFrame(rafId);
                resolve();
                return;
              }
              rafId = requestAnimationFrame(tick);
            };
            rafId = requestAnimationFrame(tick);
          });
        } finally {
          if (activeSlowNode) {
            try {
              activeSlowNode.stop();
              activeSlowNode.disconnect();
            } catch {
              // Ignore already stopped
            }
          }
        }
      } else {
        // Synthetic Sample Mode export
        playSampleChime(440 + pass.segmentIndex * 90);
        const startPerf = performance.now();
        await new Promise<void>((resolve) => {
          let rafId = 0;
          const tick = () => {
            if (signal.aborted) {
              cancelAnimationFrame(rafId);
              resolve();
              return;
            }
            const wallElapsed = (performance.now() - startPerf) / 1000;
            const currentSourceTime = Math.min(
              pass.sourceEnd,
              pass.sourceStart + wallElapsed * pass.speed
            );
            drawSampleVideoFrame(ctx, width, height, currentSourceTime);
            drawSubtitleOverlayOnCanvas(
              ctx,
              width,
              height,
              pass,
              subtitleSettings,
              currentSourceTime
            );

            const globalElapsed = Math.min(totalEdited, pass.editedStart + wallElapsed);
            onProgress({
              passIndex: i,
              totalPasses: passes.length,
              segmentLabel: pass.segmentLabel,
              percent: Math.min(99, Math.round((globalElapsed / Math.max(0.1, totalEdited)) * 100)),
            });

            if (wallElapsed >= pass.editedDuration) {
              cancelAnimationFrame(rafId);
              resolve();
              return;
            }
            rafId = requestAnimationFrame(tick);
          };
          rafId = requestAnimationFrame(tick);
        });
      }
    }
  } finally {
    if (exportVideo) {
      exportVideo.pause();
      exportVideo.src = '';
    }
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    await audioCtx.close().catch(() => {});
  }

  const blob = await recorderStopped;
  onProgress({
    passIndex: passes.length - 1,
    totalPasses: passes.length,
    segmentLabel: passes[passes.length - 1].segmentLabel,
    percent: 100,
  });

  return {blob, mimeType: blob.type || mimeType || 'video/webm', extension};
}
