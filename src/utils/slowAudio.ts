const stretchedBufferCache = new Map<string, AudioBuffer>();

function buildHannWindow(length: number): Float32Array {
  const win = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / length));
  }
  return win;
}

export function createPitchPreservedSlowBuffer(
  audioCtx: BaseAudioContext,
  sourceBuffer: AudioBuffer,
  startTime: number,
  endTime: number,
  speed: number,
  cacheKey?: string
): AudioBuffer {
  if (cacheKey && stretchedBufferCache.has(cacheKey)) {
    return stretchedBufferCache.get(cacheKey)!;
  }

  const sr = sourceBuffer.sampleRate;
  const safeStartSample = Math.max(0, Math.floor(startTime * sr));
  const safeEndSample = Math.min(
    sourceBuffer.length,
    Math.max(safeStartSample + 256, Math.ceil(endTime * sr))
  );
  const inLen = safeEndSample - safeStartSample;
  const safeSpeed = Math.max(0.2, Math.min(1.0, speed));
  const numChannels = Math.max(1, Math.min(2, sourceBuffer.numberOfChannels));

  // Periodic Hann window multiple of 4 (~46ms) for 75% overlap constant gain
  const rawWin = Math.round(sr * 0.046);
  const winLen = Math.max(256, rawWin - (rawWin % 4));
  const hopOut = winLen / 4;
  const searchRadius = Math.round(sr * 0.008);
  const win = buildHannWindow(winLen);

  const outLen = Math.max(winLen, Math.ceil(inLen / safeSpeed) + winLen);
  const outBuffer = audioCtx.createBuffer(numChannels, outLen, sr);

  const inChannels: Float32Array[] = [];
  const outChannels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    inChannels.push(sourceBuffer.getChannelData(c).subarray(safeStartSample, safeEndSample));
    outChannels.push(outBuffer.getChannelData(c));
  }

  const refIn = inChannels[0];
  const maxInStart = Math.max(0, inLen - winLen);
  const cmpLen = Math.min(hopOut * 2, winLen);

  let outPos = 0;
  let frameIdx = 0;
  let prevBestIn = 0;

  while (outPos + winLen <= outLen) {
    const idealIn = Math.min(maxInStart, Math.round(outPos * safeSpeed));
    let bestIn = idealIn;

    if (frameIdx > 0 && maxInStart > 0) {
      const refNaturalStart = Math.min(maxInStart, prevBestIn + hopOut);
      const minCand = Math.max(0, idealIn - searchRadius);
      const maxCand = Math.min(maxInStart, idealIn + searchRadius);
      let bestScore = -Infinity;

      for (let cand = minCand; cand <= maxCand; cand += 2) {
        let dot = 0;
        let energyRef = 1e-8;
        let energyCand = 1e-8;
        for (let k = 0; k < cmpLen; k += 2) {
          const rv = refIn[refNaturalStart + k];
          const iv = refIn[cand + k];
          dot += rv * iv;
          energyRef += rv * rv;
          energyCand += iv * iv;
        }
        const score = dot / Math.sqrt(energyRef * energyCand);
        if (score > bestScore) {
          bestScore = score;
          bestIn = cand;
        }
      }
    }

    for (let c = 0; c < numChannels; c++) {
      const src = inChannels[c];
      const dst = outChannels[c];
      const copyLen = Math.min(winLen, src.length - bestIn);
      for (let i = 0; i < copyLen; i++) {
        // 0.5 compensates for 4x overlap of Hann window (sum = 2.0)
        dst[outPos + i] += src[bestIn + i] * win[i] * 0.5;
      }
    }

    prevBestIn = bestIn;
    outPos += hopOut;
    frameIdx++;
    if (idealIn >= maxInStart && outPos >= Math.ceil(inLen / safeSpeed)) {
      break;
    }
  }

  const fadeInSamples = Math.min(Math.round(sr * 0.015), Math.floor(outLen / 4));
  const fadeOutSamples = Math.min(Math.round(sr * 0.025), Math.floor(outLen / 4));
  const activeEnd = Math.min(outLen, outPos + winLen);
  for (let c = 0; c < numChannels; c++) {
    const dst = outChannels[c];
    for (let i = 0; i < fadeInSamples; i++) {
      dst[i] *= i / Math.max(1, fadeInSamples);
    }
    for (let i = 0; i < fadeOutSamples; i++) {
      const idx = activeEnd - 1 - i;
      if (idx >= 0) {
        dst[idx] *= i / Math.max(1, fadeOutSamples);
      }
    }
  }

  if (cacheKey) {
    if (stretchedBufferCache.size > 40) {
      const oldestKey = stretchedBufferCache.keys().next().value;
      if (oldestKey) stretchedBufferCache.delete(oldestKey);
    }
    stretchedBufferCache.set(cacheKey, outBuffer);
  }

  return outBuffer;
}

export function clearSlowBufferCache(): void {
  stretchedBufferCache.clear();
}
