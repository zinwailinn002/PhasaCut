export interface TimeRangeItem {
  startTime: number;
  endTime: number;
}

function computeSmoothedRms(audioBuffer: AudioBuffer): {
  rms: Float32Array;
  silenceThreshold: number;
  frameDurationSec: number;
} {
  const sr = audioBuffer.sampleRate;
  const frameDurationSec = 0.01; // 10ms per frame
  const hop = Math.max(1, Math.round(sr * frameDurationSec));
  const data = audioBuffer.getChannelData(0);
  const frameCount = Math.max(1, Math.floor(data.length / hop));
  const rawRms = new Float32Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const start = f * hop;
    const end = Math.min(data.length, start + hop);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const s = data[i];
      sumSq += s * s;
    }
    rawRms[f] = Math.sqrt(sumSq / Math.max(1, end - start));
  }

  // Smooth with 30ms window (3 frames)
  const rms = new Float32Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    const prev = rawRms[Math.max(0, f - 1)];
    const curr = rawRms[f];
    const next = rawRms[Math.min(frameCount - 1, f + 1)];
    rms[f] = (prev + curr + next) / 3;
  }

  const sorted = Array.from(rms).sort((a, b) => a - b);
  const noiseFloor = Math.max(0.0015, sorted[Math.floor(sorted.length * 0.15)] || 0.002);
  const speechHigh = Math.max(noiseFloor * 3, sorted[Math.floor(sorted.length * 0.88)] || 0.05);
  const silenceThreshold = Math.min(
    speechHigh * 0.45,
    Math.max(noiseFloor * 2.4, noiseFloor + (speechHigh - noiseFloor) * 0.11)
  );

  return {rms, silenceThreshold, frameDurationSec};
}

function findLastSilenceValleyBefore(
  rms: Float32Array,
  threshold: number,
  fromFrame: number,
  toFrame: number
): number | null {
  const minRun = 3; // >= 30ms quiet gap
  let runEnd = -1;
  let runLen = 0;

  for (let f = Math.min(rms.length - 1, toFrame); f >= Math.max(0, fromFrame); f--) {
    if (rms[f] <= threshold) {
      if (runEnd === -1) runEnd = f;
      runLen++;
    } else {
      if (runLen >= minRun) {
        // f + 1 is the start of that silence valley (right after previous speech ended)
        return f + 1;
      }
      runEnd = -1;
      runLen = 0;
    }
  }
  if (runLen >= minRun) {
    return Math.max(0, fromFrame);
  }
  return null;
}

function findFirstSilenceValleyAfter(
  rms: Float32Array,
  threshold: number,
  fromFrame: number,
  toFrame: number
): number | null {
  const minRun = 3;
  let runStart = -1;
  let runLen = 0;

  for (let f = Math.max(0, fromFrame); f <= Math.min(rms.length - 1, toFrame); f++) {
    if (rms[f] <= threshold) {
      if (runStart === -1) runStart = f;
      runLen++;
      if (runLen >= minRun) {
        return runStart;
      }
    } else {
      runStart = -1;
      runLen = 0;
    }
  }
  return null;
}

function findSpeechOnsetNear(
  rms: Float32Array,
  threshold: number,
  minFrame: number,
  targetFrame: number,
  maxFrame: number
): number {
  const clampedMin = Math.max(0, minFrame);
  const clampedMax = Math.min(rms.length - 1, maxFrame);

  // If targetFrame is already inside quiet space, scan forward for speech onset
  // If targetFrame is already inside active speech, scan backward first to find where this phrase began
  if (rms[Math.min(rms.length - 1, Math.max(0, targetFrame))] > threshold) {
    for (let f = Math.min(clampedMax, targetFrame); f >= clampedMin; f--) {
      if (rms[f] <= threshold) {
        // Found silence just before onset at f+1; verify it's a real gap (>=2 frames)
        if (f === clampedMin || rms[Math.max(0, f - 1)] <= threshold) {
          return Math.max(clampedMin, f - 2); // 20-40ms pre-roll
        }
      }
    }
    return Math.max(clampedMin, targetFrame - 3);
  }

  // Target is in silence: walk forward to find where active speech (>=3 frames) starts
  let activeRun = 0;
  for (let f = Math.max(clampedMin, targetFrame - 20); f <= clampedMax; f++) {
    if (rms[f] > threshold) {
      activeRun++;
      if (activeRun >= 3) {
        const onsetFrame = f - 2;
        return Math.max(clampedMin, onsetFrame - 4); // 40ms clean breath lead-in
      }
    } else {
      activeRun = 0;
    }
  }

  return Math.max(clampedMin, Math.min(clampedMax, targetFrame));
}

export function snapSegmentsToSilence<T extends TimeRangeItem>(
  audioBuffer: AudioBuffer | null,
  items: T[]
): T[] {
  if (!audioBuffer || items.length === 0) return items;

  const {rms, silenceThreshold, frameDurationSec} = computeSmoothedRms(audioBuffer);
  const totalSec = audioBuffer.duration;
  const maxFrame = rms.length - 1;

  // Group items that share virtually identical source windows (e.g. 1x / 0.6x / 0.3x passes)
  interface Group {
    origStart: number;
    origEnd: number;
    snappedStart: number;
    snappedEnd: number;
    indices: number[];
  }

  const groups: Group[] = [];
  items.forEach((item, idx) => {
    const existing = groups.find(
      (g) =>
        Math.abs(g.origStart - item.startTime) < 0.06 &&
        Math.abs(g.origEnd - item.endTime) < 0.06
    );
    if (existing) {
      existing.indices.push(idx);
    } else {
      groups.push({
        origStart: item.startTime,
        origEnd: item.endTime,
        snappedStart: item.startTime,
        snappedEnd: item.endTime,
        indices: [idx],
      });
    }
  });

  // Process groups in chronological order
  const orderedGroups = [...groups].sort((a, b) => a.origStart - b.origStart);
  let prevEndFrame = 0;

  for (let gi = 0; gi < orderedGroups.length; gi++) {
    const g = orderedGroups[gi];
    const nextGroup = orderedGroups[gi + 1];

    const rawStartFrame = Math.max(prevEndFrame, Math.round(g.origStart / frameDurationSec));
    const rawEndFrame = Math.min(maxFrame, Math.round(g.origEnd / frameDurationSec));

    // 1. Snap start cleanly just before speech onset (after previous phrase's end)
    const snappedStartFrame = findSpeechOnsetNear(
      rms,
      silenceThreshold,
      prevEndFrame,
      rawStartFrame,
      Math.min(maxFrame, rawStartFrame + 55)
    );

    // 2. Snap end cleanly to silence BEFORE any next speaker onset
    const maxEndSearchFrame = nextGroup
      ? Math.min(maxFrame, Math.round((nextGroup.origStart + 0.25) / frameDurationSec))
      : Math.min(maxFrame, rawEndFrame + 35);

    let snappedEndFrame = rawEndFrame;

    if (rms[Math.min(maxFrame, rawEndFrame)] > silenceThreshold) {
      // Currently inside active sound! Check backward first to catch speaker-turn overshoot
      const backSilence = findLastSilenceValleyBefore(
        rms,
        silenceThreshold,
        Math.max(snappedStartFrame + 30, rawEndFrame - 75),
        rawEndFrame - 3
      );
      if (backSilence !== null) {
        snappedEndFrame = Math.min(maxFrame, backSilence + 3);
      } else {
        // Otherwise speaker is finishing their last syllable; look slightly forward for silence
        const fwdSilence = findFirstSilenceValleyAfter(
          rms,
          silenceThreshold,
          rawEndFrame,
          maxEndSearchFrame
        );
        if (fwdSilence !== null) {
          snappedEndFrame = Math.min(maxFrame, fwdSilence + 3);
        }
      }
    } else {
      // Already in quiet gap: pull end backward to just after the last active speech frame
      let lastSpeech = rawEndFrame;
      for (let f = rawEndFrame; f >= Math.max(snappedStartFrame + 25, rawEndFrame - 60); f--) {
        if (rms[f] > silenceThreshold) {
          lastSpeech = f;
          break;
        }
      }
      snappedEndFrame = Math.min(rawEndFrame, Math.max(snappedStartFrame + 30, lastSpeech + 4));
    }

    // Ensure non-zero minimum phrase length
    if (snappedEndFrame < snappedStartFrame + 35) {
      snappedEndFrame = Math.min(maxFrame, snappedStartFrame + 35);
    }

    g.snappedStart = Number(Math.max(0, snappedStartFrame * frameDurationSec).toFixed(2));
    g.snappedEnd = Number(Math.min(totalSec, snappedEndFrame * frameDurationSec).toFixed(2));
    prevEndFrame = Math.min(maxFrame, snappedEndFrame + 2);
  }

  const result = [...items];
  for (const g of groups) {
    for (const idx of g.indices) {
      result[idx] = {
        ...result[idx],
        startTime: g.snappedStart,
        endTime: Math.max(Number((g.snappedStart + 0.35).toFixed(2)), g.snappedEnd),
      };
    }
  }
  return result;
}

export function detectSpeechRegions(
  audioBuffer: AudioBuffer | null
): Array<{startTime: number; endTime: number}> {
  if (!audioBuffer) return [];

  const {rms, silenceThreshold, frameDurationSec} = computeSmoothedRms(audioBuffer);
  const frameCount = rms.length;
  const maxGapFrames = 26; // Merge internal syllable gaps < 260ms; split real pauses >= 260ms
  const minSpeechFrames = 28; // Ignore tiny clicks < 280ms

  // Build binary speech mask and bridge short gaps (< 260ms)
  const mask = new Uint8Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    mask[f] = rms[f] > silenceThreshold ? 1 : 0;
  }

  let f = 0;
  while (f < frameCount) {
    if (mask[f] === 0) {
      const gapStart = f;
      while (f < frameCount && mask[f] === 0) f++;
      const gapLen = f - gapStart;
      if (gapStart > 0 && f < frameCount && gapLen < maxGapFrames) {
        for (let g = gapStart; g < f; g++) mask[g] = 1;
      }
    } else {
      f++;
    }
  }

  const regions: Array<{startTime: number; endTime: number}> = [];
  let idx = 0;
  while (idx < frameCount) {
    if (mask[idx] === 1) {
      const rStart = idx;
      while (idx < frameCount && mask[idx] === 1) idx++;
      const rEnd = idx - 1;
      if (rEnd - rStart + 1 >= minSpeechFrames) {
        const paddedStart = Math.max(0, rStart - 4); // 40ms lead-in
        const paddedEnd = Math.min(frameCount - 1, rEnd + 5); // 50ms tail
        const startSec = Number((paddedStart * frameDurationSec).toFixed(2));
        const endSec = Number(
          Math.min(audioBuffer.duration, paddedEnd * frameDurationSec).toFixed(2)
        );
        if (endSec - startSec >= 0.35) {
          regions.push({startTime: startSec, endTime: endSec});
        }
      }
    } else {
      idx++;
    }
  }

  return regions;
}

