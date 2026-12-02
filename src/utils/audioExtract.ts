function encodeMonoWav16Bit(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], {type: 'audio/wav'});
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function extractAudioClipBase64(
  file: Blob,
  startTime = 0,
  endTime?: number
): Promise<{audioBase64: string; mimeType: string; duration: number}> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('AudioContext is not supported in this browser.');
  }

  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    const safeStart = Math.max(0, Math.min(decoded.duration - 0.1, startTime));
    const safeEnd =
      endTime !== undefined
        ? Math.max(safeStart + 0.2, Math.min(decoded.duration, endTime))
        : decoded.duration;
    const clipDuration = safeEnd - safeStart;

    const targetRate = clipDuration > 60 ? 8000 : 12000;
    const frameCount = Math.max(1, Math.ceil(clipDuration * targetRate));
    const offline = new OfflineAudioContext(1, frameCount, targetRate);

    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0, safeStart, clipDuration);

    const rendered = await offline.startRendering();
    const monoSamples = rendered.getChannelData(0);
    const wavBlob = encodeMonoWav16Bit(monoSamples, targetRate);
    if (wavBlob.size > 16 * 1024 * 1024) {
      throw new Error(
        'Audio is too long to process all at once. Please split into smaller clips and use Transcribe Clip.'
      );
    }
    const audioBase64 = await blobToBase64(wavBlob);

    return {
      audioBase64,
      mimeType: 'audio/wav',
      duration: clipDuration,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
