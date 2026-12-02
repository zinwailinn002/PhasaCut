import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Upload} from 'lucide-react';
import {Header} from './components/Header';
import {VideoStage} from './components/VideoStage';
import {SegmentInspector} from './components/SegmentInspector';
import {SubtitleStylePanel} from './components/SubtitleStylePanel';
import {QuickGuideView} from './components/QuickGuideView';
import {ExportModal} from './components/ExportModal';
import {
  ActiveTab,
  PreviewMode,
  SubtitleSettings,
  TeachingPresetKey,
  UILanguage,
  VideoSegment,
  WordPair,
} from './types/editor';
import {TRANSLATIONS} from './i18n/translations';
import {
  applyPresetToSegment,
  createSegmentId,
  expandSegmentsToPasses,
  extractAudioPeaks,
  formatTime,
  generateSrtContent,
  getTotalEditedDuration,
} from './utils/timeline';
import {createSampleSegments, SAMPLE_DURATION} from './utils/sampleLesson';
import {exportLessonVideo, ExportProgress, ExportResult} from './utils/videoExporter';
import {extractAudioClipBase64} from './utils/audioExtract';
import {clearSlowBufferCache, createPitchPreservedSlowBuffer} from './utils/slowAudio';
import {detectSpeechRegions, snapSegmentsToSilence} from './utils/audioSnap';
import {PlaybackPass} from './types/editor';

const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  aspectRatio: '9:16',
  position: 'center-low',
  visualStyle: 'dark-box',
  fontSize: 'md',
  showThai: false,
  showRoman: true,
  showMeaning: true,
  showTeachingCue: true,
};

async function parseApiJson<T>(response: Response): Promise<T> {
  const raw = await response.text();
  try {
    const parsed = JSON.parse(raw);
    if (!response.ok) {
      throw new Error(
        (parsed && typeof parsed.error === 'string' && parsed.error) ||
          `Server error (${response.status})`
      );
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(
        response.status === 413
          ? 'Video audio is too large. Please try a shorter video or split into clips.'
          : `Server returned an unexpected response (${response.status}). Please retry in a moment.`
      );
    }
    throw err;
  }
}

export default function App() {
  const [uiLang, setUiLang] = useState<UILanguage>('my');
  const [activeTab, setActiveTab] = useState<ActiveTab>('editor');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('edited');

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [videoFileName, setVideoFileName] = useState<string>('');
  const [isSampleMode, setIsSampleMode] = useState<boolean>(false);
  const [sourceDuration, setSourceDuration] = useState<number>(0);
  const [sourceDimensions, setSourceDimensions] = useState<{width: number; height: number}>({
    width: 1280,
    height: 720,
  });
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>(() => Array(120).fill(0.25));

  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [isAiEditing, setIsAiEditing] = useState<boolean>(false);
  const [isTranslatingClip, setIsTranslatingClip] = useState<boolean>(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const [previousSegments, setPreviousSegments] = useState<VideoSegment[] | null>(null);
  const [providerStatus, setProviderStatus] = useState<{
    activeProvider: 'openrouter' | 'gemini' | 'none';
    openRouterModel: string | null;
  } | null>(null);

  const [segments, setSegments] = useState<VideoSegment[]>([]);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [subtitleSettings, setSubtitleSettings] = useState<SubtitleSettings>(
    DEFAULT_SUBTITLE_SETTINGS
  );

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [sourceTime, setSourceTime] = useState<number>(0);
  const [editedTime, setEditedTime] = useState<number>(0);
  const [activePassIndex, setActivePassIndex] = useState<number>(0);

  // Export state
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const lastSampleSpokenPassRef = useRef<string | null>(null);
  const decodedAudioRef = useRef<AudioBuffer | null>(null);
  const decodingPromiseRef = useRef<Promise<AudioBuffer | null> | null>(null);
  const previewAudioCtxRef = useRef<AudioContext | null>(null);
  const activeSlowSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeSlowGainRef = useRef<GainNode | null>(null);

  const strings = TRANSLATIONS[uiLang];
  const passes = useMemo(() => expandSegmentsToPasses(segments), [segments]);
  const editedDuration = useMemo(() => getTotalEditedDuration(passes), [passes]);
  const activePass = passes[activePassIndex] || passes[0] || null;
  const hasMedia = Boolean(videoUrl) || isSampleMode;

  // Cleanup object URL and preview AudioContext on unmount or replace
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      try {
        activeSlowSourceRef.current?.stop();
      } catch {
        // Ignore already stopped
      }
      previewAudioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/provider-status')
      .then((res) =>
        parseApiJson<{
          activeProvider: 'openrouter' | 'gemini' | 'none';
          openRouterModel: string | null;
        }>(res)
      )
      .then((data) => {
        if (active && data) {
          setProviderStatus(data);
        }
      })
      .catch(() => {
        // Ignore silent status check errors
      });
    return () => {
      active = false;
    };
  }, []);

  const stopSlowAudio = useCallback(() => {
    if (activeSlowSourceRef.current) {
      try {
        activeSlowSourceRef.current.stop();
        activeSlowSourceRef.current.disconnect();
      } catch {
        // Ignore already stopped
      }
      activeSlowSourceRef.current = null;
    }
    if (activeSlowGainRef.current) {
      try {
        activeSlowGainRef.current.disconnect();
      } catch {
        // Ignore
      }
      activeSlowGainRef.current = null;
    }
  }, []);

  const startSlowPassAudio = useCallback(
    (pass: PlaybackPass, fromSourceTime: number) => {
      stopSlowAudio();
      if (isSampleMode || pass.speed >= 0.5 || !decodedAudioRef.current) return;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;

      if (!previewAudioCtxRef.current || previewAudioCtxRef.current.state === 'closed') {
        previewAudioCtxRef.current = new AudioCtx();
      }
      const ctx = previewAudioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const slowBuf = createPitchPreservedSlowBuffer(
        ctx,
        decodedAudioRef.current,
        pass.sourceStart,
        pass.sourceEnd,
        pass.speed,
        `${pass.segmentId}-${pass.speed}-${pass.sourceStart}-${pass.sourceEnd}`
      );

      const source = ctx.createBufferSource();
      source.buffer = slowBuf;
      const gain = ctx.createGain();
      gain.gain.value = isMuted ? 0 : 1;
      source.connect(gain);
      gain.connect(ctx.destination);

      const offsetSec = Math.max(
        0,
        Math.min(slowBuf.duration - 0.02, (fromSourceTime - pass.sourceStart) / pass.speed)
      );
      source.start(0, offsetSec);
      activeSlowSourceRef.current = source;
      activeSlowGainRef.current = gain;
    },
    [isMuted, isSampleMode, stopSlowAudio]
  );

  useEffect(() => {
    if (activeSlowGainRef.current) {
      activeSlowGainRef.current.gain.value = isMuted ? 0 : 1;
    }
  }, [isMuted]);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    stopSlowAudio();
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    lastSampleSpokenPassRef.current = null;
  }, [stopSlowAudio]);

  const speakSamplePhrase = useCallback(
    (text: string, rate: number) => {
      if (isMuted || !text.trim()) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'th-TH';
        utter.rate = Math.max(0.3, Math.min(1.3, rate));
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech synthesis errors on unsupported browsers
      }
    },
    [isMuted]
  );

  const handleUploadFile = useCallback(
    async (file: File) => {
      stopPlayback();
      clearSlowBufferCache();
      decodedAudioRef.current = null;
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      const nextUrl = URL.createObjectURL(file);
      setIsSampleMode(false);
      setUploadedFile(file);
      setVideoUrl(nextUrl);
      setVideoFileName(file.name);
      setSourceTime(0);
      setEditedTime(0);
      setActivePassIndex(0);
      setPreviewMode('source');
      setActiveTab('editor');
      setTranscribeError(null);
      setPreviousSegments(null);
      setSegments([]);
      setSelectedSegmentId(null);

      // Decode audio buffer in background so <0.5x slow passes preserve pitch & silence-snapping works
      const decodePromise = (async (): Promise<AudioBuffer | null> => {
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
          if (!AudioCtx) return null;
          const tempCtx = new AudioCtx();
          try {
            const buf = await file.arrayBuffer();
            const decoded = await tempCtx.decodeAudioData(buf);
            decodedAudioRef.current = decoded;
            return decoded;
          } finally {
            await tempCtx.close().catch(() => {});
          }
        } catch {
          decodedAudioRef.current = null;
          return null;
        }
      })();
      decodingPromiseRef.current = decodePromise;

      const peaks = await extractAudioPeaks(file, 120);
      setWaveformPeaks(peaks);
    },
    [stopPlayback, videoUrl]
  );

  const handleVideoMetadata = useCallback(
    (duration: number, width: number, height: number) => {
      setSourceDuration(duration);
      setSourceDimensions({width, height});

      setSegments((prev) => {
        if (prev.length > 0 && !isSampleMode) return prev;
        const initial: VideoSegment = {
          id: createSegmentId(),
          label: 'Clip 01',
          startTime: 0,
          endTime: Math.max(0.5, Number(duration.toFixed(1))),
          speed: 1.0,
          repeatCount: 1,
          repeatSpeed: null,
          subtitleMode: 'show',
          thaiText: '',
          romanText: '',
          meaningText: '',
        };
        setSelectedSegmentId(initial.id);
        return [initial];
      });
    },
    [isSampleMode]
  );

  const handleLoadSample = useCallback(() => {
    stopPlayback();
    clearSlowBufferCache();
    decodedAudioRef.current = null;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(null);
    setUploadedFile(null);
    setIsSampleMode(true);
    setTranscribeError(null);
    setPreviousSegments(null);
    setVideoFileName('thai_lesson_sample.mp4');
    setSourceDuration(SAMPLE_DURATION);
    setSourceDimensions({width: 1280, height: 720});
    const sampleSegs = createSampleSegments();
    setSegments(sampleSegs);
    setSelectedSegmentId(sampleSegs[0].id);
    setSourceTime(0);
    setEditedTime(0);
    setActivePassIndex(0);
    setPreviewMode('edited');
    setActiveTab('editor');
    setWaveformPeaks(
      Array.from({length: 120}, (_, i) =>
        Math.max(0.12, Math.min(0.95, 0.25 + 0.65 * Math.abs(Math.sin(i * 0.35) * Math.cos(i * 0.17))))
      )
    );
  }, [stopPlayback, videoUrl]);

  const jumpToPass = useCallback(
    (passIdx: number, shouldPlay: boolean) => {
      const targetPass = passes[passIdx];
      if (!targetPass) return;

      setActivePassIndex(passIdx);
      setSourceTime(targetPass.sourceStart);
      setEditedTime(targetPass.editedStart);
      setSelectedSegmentId(targetPass.segmentId);

      if (!isSampleMode && videoRef.current) {
        const v = videoRef.current;
        v.currentTime = targetPass.sourceStart;
        v.playbackRate = targetPass.speed;
        v.preservesPitch = true;
        if (shouldPlay) {
          stopSlowAudio();
          v.play()
            .then(() => {
              if (targetPass.speed < 0.5 && decodedAudioRef.current) {
                startSlowPassAudio(targetPass, v.currentTime || targetPass.sourceStart);
              }
            })
            .catch(() => {});
        } else {
          stopSlowAudio();
        }
      }

      if (isSampleMode && shouldPlay) {
        speakSamplePhrase(targetPass.thaiText, targetPass.speed);
        lastSampleSpokenPassRef.current = targetPass.passId;
      }
    },
    [isSampleMode, passes, speakSamplePhrase, startSlowPassAudio, stopSlowAudio]
  );

  const handleTogglePlay = useCallback(() => {
    if (!hasMedia) return;

    if (isPlaying) {
      stopPlayback();
      return;
    }

    if (previewMode === 'edited') {
      if (passes.length === 0) return;
      const startIdx =
        editedTime >= editedDuration - 0.08 ? 0 : Math.min(activePassIndex, passes.length - 1);
      const pass = passes[startIdx];
      const clampedSource = Math.max(
        pass.sourceStart,
        Math.min(pass.sourceEnd - 0.05, sourceTime)
      );

      setActivePassIndex(startIdx);
      setSourceTime(clampedSource);

      if (!isSampleMode && videoRef.current) {
        const v = videoRef.current;
        v.currentTime = clampedSource;
        v.playbackRate = pass.speed;
        v.preservesPitch = true;
        stopSlowAudio();
        v.play()
          .then(() => {
            if (pass.speed < 0.5 && decodedAudioRef.current) {
              startSlowPassAudio(pass, v.currentTime || clampedSource);
            }
          })
          .catch(() => {});
      } else if (isSampleMode) {
        speakSamplePhrase(pass.thaiText, pass.speed);
        lastSampleSpokenPassRef.current = pass.passId;
      }
      setIsPlaying(true);
    } else {
      stopSlowAudio();
      if (!isSampleMode && videoRef.current) {
        const v = videoRef.current;
        if (v.currentTime >= sourceDuration - 0.05) v.currentTime = 0;
        v.playbackRate = 1.0;
        v.play().catch(() => {});
      } else if (isSampleMode && sourceTime >= sourceDuration - 0.05) {
        setSourceTime(0);
      }
      setIsPlaying(true);
    }
  }, [
    activePassIndex,
    editedDuration,
    editedTime,
    hasMedia,
    isPlaying,
    isSampleMode,
    passes,
    previewMode,
    sourceDuration,
    sourceTime,
    speakSamplePhrase,
    startSlowPassAudio,
    stopPlayback,
    stopSlowAudio,
  ]);

  // Core playback ticker for both Real Video & Sample Canvas mode
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastPerf = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastPerf) / 1000);
      lastPerf = now;

      if (previewMode === 'edited') {
        const pass = passes[activePassIndex];
        if (!pass) {
          stopPlayback();
          return;
        }

        if (!isSampleMode && videoRef.current) {
          const v = videoRef.current;
          const current = v.currentTime;
          setSourceTime(current);
          const localElapsed = Math.max(0, (current - pass.sourceStart) / pass.speed);
          setEditedTime(Math.min(pass.editedEnd, pass.editedStart + localElapsed));

          if (current >= pass.sourceEnd - 0.03 || v.ended) {
            const nextIdx = activePassIndex + 1;
            if (nextIdx < passes.length) {
              jumpToPass(nextIdx, true);
            } else {
              stopPlayback();
              setEditedTime(editedDuration);
              return;
            }
          }
        } else if (isSampleMode) {
          setSourceTime((prev) => {
            const nextSource = prev + dt * pass.speed;
            const localElapsed = Math.max(0, (nextSource - pass.sourceStart) / pass.speed);
            setEditedTime(Math.min(pass.editedEnd, pass.editedStart + localElapsed));

            if (nextSource >= pass.sourceEnd) {
              const nextIdx = activePassIndex + 1;
              if (nextIdx < passes.length) {
                queueMicrotask(() => jumpToPass(nextIdx, true));
              } else {
                queueMicrotask(() => {
                  stopPlayback();
                  setEditedTime(editedDuration);
                });
              }
              return pass.sourceEnd;
            }
            return nextSource;
          });
        }
      } else {
        // Source mode
        if (!isSampleMode && videoRef.current) {
          const v = videoRef.current;
          setSourceTime(v.currentTime);
          if (v.ended || v.currentTime >= sourceDuration - 0.02) {
            stopPlayback();
            return;
          }
        } else if (isSampleMode) {
          setSourceTime((prev) => {
            const next = prev + dt;
            if (next >= sourceDuration) {
              queueMicrotask(() => stopPlayback());
              return sourceDuration;
            }
            return next;
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    activePassIndex,
    editedDuration,
    isPlaying,
    isSampleMode,
    jumpToPass,
    passes,
    previewMode,
    sourceDuration,
    stopPlayback,
  ]);

  const handleSeekSource = useCallback(
    (time: number) => {
      const clamped = Math.max(0, Math.min(sourceDuration || 0, time));
      setSourceTime(clamped);
      if (!isSampleMode && videoRef.current) {
        videoRef.current.currentTime = clamped;
      }
    },
    [isSampleMode, sourceDuration]
  );

  const handleSeekEdited = useCallback(
    (targetEditedTime: number) => {
      if (passes.length === 0) return;
      const clamped = Math.max(0, Math.min(editedDuration, targetEditedTime));
      const idx = Math.max(
        0,
        passes.findIndex((p) => clamped >= p.editedStart && clamped <= p.editedEnd)
      );
      const pass = passes[idx] || passes[0];
      const offsetInPass = Math.max(0, clamped - pass.editedStart);
      const targetSource = Math.min(
        pass.sourceEnd,
        pass.sourceStart + offsetInPass * pass.speed
      );

      setActivePassIndex(idx);
      setEditedTime(clamped);
      setSourceTime(targetSource);
      setSelectedSegmentId(pass.segmentId);

      if (!isSampleMode && videoRef.current) {
        const v = videoRef.current;
        v.currentTime = targetSource;
        v.playbackRate = pass.speed;
        v.preservesPitch = true;
        if (isPlaying) {
          if (pass.speed < 0.5 && decodedAudioRef.current) {
            startSlowPassAudio(pass, targetSource);
          } else {
            stopSlowAudio();
          }
        }
      }
    },
    [editedDuration, isPlaying, isSampleMode, passes, startSlowPassAudio, stopSlowAudio]
  );

  const handleStepTime = useCallback(
    (delta: number) => {
      if (previewMode === 'edited') {
        handleSeekEdited(editedTime + delta);
      } else {
        handleSeekSource(sourceTime + delta);
      }
    },
    [editedTime, handleSeekEdited, handleSeekSource, previewMode, sourceTime]
  );

  const handleSplitAtPlayhead = useCallback(() => {
    if (!hasMedia) return;
    const t = Number(sourceTime.toFixed(1));
    const idx = segments.findIndex((s) => t > s.startTime + 0.3 && t < s.endTime - 0.3);
    if (idx === -1) return;

    const target = segments[idx];
    const firstPart: VideoSegment = {
      ...target,
      endTime: t,
      wordPairs: undefined,
    };
    const secondPart: VideoSegment = {
      ...target,
      id: createSegmentId(),
      label: `Clip ${String(segments.length + 1).padStart(2, '0')}`,
      startTime: t,
      thaiText: '',
      romanText: '',
      meaningText: '',
      wordPairs: undefined,
    };

    const next = [...segments];
    next.splice(idx, 1, firstPart, secondPart);
    setSegments(next);
    setSelectedSegmentId(secondPart.id);
  }, [hasMedia, segments, sourceTime]);

  const handleSetSegmentIn = useCallback(() => {
    if (!selectedSegmentId) return;
    setSegments((prev) =>
      prev.map((s) =>
        s.id === selectedSegmentId
          ? {...s, startTime: Math.min(s.endTime - 0.3, Math.max(0, Number(sourceTime.toFixed(1))))}
          : s
      )
    );
  }, [selectedSegmentId, sourceTime]);

  const handleSetSegmentOut = useCallback(() => {
    if (!selectedSegmentId) return;
    setSegments((prev) =>
      prev.map((s) =>
        s.id === selectedSegmentId
          ? {
              ...s,
              endTime: Math.max(
                s.startTime + 0.3,
                Math.min(sourceDuration || 999, Number(sourceTime.toFixed(1)))
              ),
            }
          : s
      )
    );
  }, [selectedSegmentId, sourceDuration, sourceTime]);

  const handleAddSegment = useCallback(() => {
    const start = Math.max(0, Math.min(Math.max(0, sourceDuration - 1), sourceTime));
    const end = Math.min(sourceDuration || start + 2, start + 2.5);
    const created: VideoSegment = {
      id: createSegmentId(),
      label: `Clip ${String(segments.length + 1).padStart(2, '0')}`,
      startTime: Number(start.toFixed(1)),
      endTime: Number(Math.max(start + 0.5, end).toFixed(1)),
      speed: 1.0,
      repeatCount: 1,
      repeatSpeed: null,
      subtitleMode: 'show',
      thaiText: '',
      romanText: '',
      meaningText: '',
    };
    setSegments((prev) => [...prev, created]);
    setSelectedSegmentId(created.id);
  }, [segments.length, sourceDuration, sourceTime]);

  const handleDuplicateSegment = useCallback((id: string) => {
    setSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      const orig = prev[idx];
      const copy: VideoSegment = {
        ...orig,
        id: createSegmentId(),
        label: `${orig.label} (Copy)`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      setSelectedSegmentId(copy.id);
      return next;
    });
  }, []);

  const handleDeleteSegment = useCallback(
    (id: string) => {
      if (segments.length <= 1) return;
      setSegments((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (selectedSegmentId === id && next[0]) {
          setSelectedSegmentId(next[0].id);
        }
        return next;
      });
    },
    [segments.length, selectedSegmentId]
  );

  const handleMoveSegment = useCallback((id: string, direction: 'up' | 'down') => {
    setSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      return next;
    });
  }, []);

  const handleUpdateSegment = useCallback((id: string, patch: Partial<VideoSegment>) => {
    setSegments((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const shouldClearPairs =
          ('romanText' in patch || 'meaningText' in patch) && !('wordPairs' in patch);
        return {
          ...s,
          ...patch,
          ...(shouldClearPairs ? {wordPairs: undefined} : {}),
        };
      })
    );
  }, []);

  const handleApplyPreset = useCallback((id: string, preset: TeachingPresetKey) => {
    setSegments((prev) =>
      prev.map((s) => (s.id === id ? applyPresetToSegment(s, preset) : s))
    );
  }, []);

  const handleAutoSubtitleVideo = useCallback(async () => {
    if (!uploadedFile || isSampleMode) {
      setTranscribeError(strings.uploadForVoiceHint);
      return;
    }

    stopPlayback();
    setTranscribeError(null);
    setIsTranscribing(true);
    try {
      const {audioBase64, mimeType, duration} = await extractAudioClipBase64(uploadedFile);
      const audioBufPre =
        decodedAudioRef.current ||
        (decodingPromiseRef.current ? await decodingPromiseRef.current : null);
      const speechRegions = detectSpeechRegions(audioBufPre);

      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          audioBase64,
          mimeType,
          duration,
          mode: 'full',
          speechRegions,
        }),
      });
      const data = await parseApiJson<{
        segments?: Array<{
          startTime: number;
          endTime: number;
          thaiText: string;
          romanText: string;
          meaningText: string;
          wordPairs?: WordPair[];
        }>;
      }>(response);

      const items = Array.isArray(data.segments) ? data.segments : [];
      if (items.length === 0) {
        setTranscribeError(strings.noSpeechDetected);
        return;
      }

      const rawGenerated: VideoSegment[] = items.map(
        (
          item: {
            startTime: number;
            endTime: number;
            thaiText: string;
            romanText: string;
            meaningText: string;
            wordPairs?: WordPair[];
          },
          idx: number
        ) => ({
          id: createSegmentId(),
          label: `Phrase ${String(idx + 1).padStart(2, '0')}`,
          startTime: item.startTime,
          endTime: item.endTime,
          speed: 1.0,
          repeatCount: 1,
          repeatSpeed: null,
          subtitleMode: 'show',
          thaiText: item.thaiText,
          romanText: item.romanText,
          meaningText: item.meaningText,
          wordPairs: Array.isArray(item.wordPairs) ? item.wordPairs : undefined,
        })
      );

      const audioBuf =
        decodedAudioRef.current ||
        (decodingPromiseRef.current ? await decodingPromiseRef.current : null);
      const generatedSegments = snapSegmentsToSilence(audioBuf, rawGenerated);

      setSegments(generatedSegments);
      setSelectedSegmentId(generatedSegments[0].id);
      setPreviewMode('edited');
      setActivePassIndex(0);
      setEditedTime(0);
      setSourceTime(generatedSegments[0].startTime);
    } catch (err) {
      setTranscribeError((err as Error).message || 'Transcription failed.');
    } finally {
      setIsTranscribing(false);
    }
  }, [
    isSampleMode,
    stopPlayback,
    strings.noSpeechDetected,
    strings.uploadForVoiceHint,
    uploadedFile,
  ]);

  const handleTranscribeClip = useCallback(
    async (segmentId: string) => {
      if (!uploadedFile || isSampleMode) {
        setTranscribeError(strings.uploadForVoiceHint);
        return;
      }
      const target = segments.find((s) => s.id === segmentId);
      if (!target) return;

      setTranscribeError(null);
      setIsTranslatingClip(true);
      try {
        const {audioBase64, mimeType, duration} = await extractAudioClipBase64(
          uploadedFile,
          target.startTime,
          target.endTime
        );
        const response = await fetch('/api/transcribe', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            audioBase64,
            mimeType,
            duration,
            mode: 'clip',
          }),
        });
        const data = await parseApiJson<{
          segments?: Array<{
            thaiText?: string;
            romanText?: string;
            meaningText?: string;
            wordPairs?: WordPair[];
          }>;
        }>(response);

        const first = Array.isArray(data.segments) ? data.segments[0] : null;
        if (!first) {
          setTranscribeError(strings.noSpeechDetected);
          return;
        }

        setSegments((prev) =>
          prev.map((s) =>
            s.id === segmentId
              ? {
                  ...s,
                  thaiText: first.thaiText || s.thaiText,
                  romanText: first.romanText || s.romanText,
                  meaningText: first.meaningText || s.meaningText,
                  wordPairs: Array.isArray(first.wordPairs) ? first.wordPairs : s.wordPairs,
                }
              : s
          )
        );
      } catch (err) {
        setTranscribeError((err as Error).message || 'Clip transcription failed.');
      } finally {
        setIsTranslatingClip(false);
      }
    },
    [isSampleMode, segments, strings.noSpeechDetected, strings.uploadForVoiceHint, uploadedFile]
  );

  const handleTranslateThai = useCallback(
    async (segmentId: string) => {
      const target = segments.find((s) => s.id === segmentId);
      if (!target || !target.thaiText.trim()) return;

      setTranscribeError(null);
      setIsTranslatingClip(true);
      try {
        const response = await fetch('/api/translate-thai', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({thaiText: target.thaiText.trim()}),
        });
        const data = await parseApiJson<{
          romanText?: string;
          meaningText?: string;
          wordPairs?: WordPair[];
        }>(response);

        setSegments((prev) =>
          prev.map((s) =>
            s.id === segmentId
              ? {
                  ...s,
                  romanText: data.romanText || s.romanText,
                  meaningText: data.meaningText || s.meaningText,
                  wordPairs: Array.isArray(data.wordPairs) ? data.wordPairs : undefined,
                }
              : s
          )
        );
      } catch (err) {
        setTranscribeError((err as Error).message || 'Translation failed.');
      } finally {
        setIsTranslatingClip(false);
      }
    },
    [segments]
  );

  const handleAiEdit = useCallback(
    async (mode: 'word-breakdown' | 'custom', instruction?: string) => {
      if (!hasMedia) return;
      stopPlayback();
      setTranscribeError(null);
      setIsAiEditing(true);
      try {
        let audioPayload: {audioBase64?: string; mimeType?: string; duration?: number} = {};
        const hasTranscribedText = segments.some(
          (s) => s.thaiText.trim() || s.romanText.trim()
        );
        if (
          uploadedFile &&
          !isSampleMode &&
          (mode === 'word-breakdown' || !hasTranscribedText || sourceDuration <= 240)
        ) {
          try {
            audioPayload = await extractAudioClipBase64(uploadedFile);
          } catch (audioErr) {
            if (!hasTranscribedText) throw audioErr;
          }
        }

        const audioBufPre =
          !isSampleMode
            ? decodedAudioRef.current ||
              (decodingPromiseRef.current ? await decodingPromiseRef.current : null)
            : null;
        const speechRegions = detectSpeechRegions(audioBufPre);

        const response = await fetch('/api/ai-edit', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            ...audioPayload,
            duration: audioPayload.duration || sourceDuration || SAMPLE_DURATION,
            segments,
            presetMode: mode,
            instruction: instruction || '',
            speechRegions,
          }),
        });
        const data = await parseApiJson<{
          segments?: Array<Omit<VideoSegment, 'id'>>;
        }>(response);

        const items = Array.isArray(data.segments) ? data.segments : [];
        if (items.length === 0) {
          setTranscribeError(strings.noSpeechDetected);
          return;
        }

        setPreviousSegments(segments);
        const rawNextSegments: VideoSegment[] = items.map(
          (item: Omit<VideoSegment, 'id'>, idx: number) => ({
            id: createSegmentId(),
            label: item.label || `Clip ${String(idx + 1).padStart(2, '0')}`,
            startTime: item.startTime,
            endTime: item.endTime,
            speed: item.speed,
            repeatCount: item.repeatCount,
            repeatSpeed: item.repeatSpeed ?? null,
            subtitleMode: item.subtitleMode,
            thaiText: item.thaiText || '',
            romanText: item.romanText || '',
            meaningText: item.meaningText || '',
            wordPairs: Array.isArray(item.wordPairs) ? item.wordPairs : undefined,
          })
        );

        const audioBuf =
          !isSampleMode
            ? decodedAudioRef.current ||
              (decodingPromiseRef.current ? await decodingPromiseRef.current : null)
            : null;
        const nextSegments = snapSegmentsToSilence(audioBuf, rawNextSegments);

        setSegments(nextSegments);
        setSelectedSegmentId(nextSegments[0].id);
        setPreviewMode('edited');
        setActivePassIndex(0);
        setEditedTime(0);
        setSourceTime(nextSegments[0].startTime);
      } catch (err) {
        setTranscribeError((err as Error).message || 'AI edit failed.');
      } finally {
        setIsAiEditing(false);
      }
    },
    [
      hasMedia,
      isSampleMode,
      segments,
      sourceDuration,
      stopPlayback,
      strings.noSpeechDetected,
      uploadedFile,
    ]
  );

  const handleUndoAiEdit = useCallback(() => {
    if (!previousSegments || previousSegments.length === 0) return;
    stopPlayback();
    setSegments(previousSegments);
    setSelectedSegmentId(previousSegments[0].id);
    setPreviousSegments(null);
    setActivePassIndex(0);
    setEditedTime(0);
  }, [previousSegments, stopPlayback]);

  const handlePlaySegment = useCallback(
    (id: string) => {
      const passIdx = passes.findIndex((p) => p.segmentId === id);
      if (passIdx === -1) return;
      setPreviewMode('edited');
      jumpToPass(passIdx, true);
      setIsPlaying(true);
    },
    [jumpToPass, passes]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (activeTab !== 'editor' || isExportOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 's' && previewMode === 'source') {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key.toLowerCase() === 'i' && previewMode === 'source') {
        e.preventDefault();
        handleSetSegmentIn();
      } else if (e.key.toLowerCase() === 'o' && previewMode === 'source') {
        e.preventDefault();
        handleSetSegmentOut();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    handleSetSegmentIn,
    handleSetSegmentOut,
    handleSplitAtPlayhead,
    handleTogglePlay,
    isExportOpen,
    previewMode,
  ]);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleStartExport = async () => {
    stopPlayback();
    setExportError(null);
    setExportResult(null);
    setIsExporting(true);
    setExportProgress({
      passIndex: 0,
      totalPasses: passes.length,
      segmentLabel: passes[0]?.segmentLabel || 'Lesson',
      percent: 0,
    });

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const res = await exportLessonVideo({
        videoUrl,
        isSampleMode,
        sourceWidth: sourceDimensions.width,
        sourceHeight: sourceDimensions.height,
        passes,
        subtitleSettings,
        onProgress: setExportProgress,
        signal: controller.signal,
      });
      setExportResult(res);
      const baseName = (videoFileName || 'thai_lesson').replace(/\.[^.]+$/, '');
      triggerDownload(res.blob, `${baseName}_edited.${res.extension}`);
    } catch (err) {
      if ((err as Error).message !== 'Export cancelled') {
        setExportError((err as Error).message || 'Export failed.');
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadSrt = () => {
    const srt = generateSrtContent(passes, {
      showThai: subtitleSettings.showThai,
      showRoman: subtitleSettings.showRoman,
      showMeaning: subtitleSettings.showMeaning,
    });
    const blob = new Blob([srt || ''], {type: 'text/plain;charset=utf-8'});
    const baseName = (videoFileName || 'thai_lesson').replace(/\.[^.]+$/, '');
    triggerDownload(blob, `${baseName}_subtitles.srt`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        strings={strings}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLoadSample={handleLoadSample}
        onOpenExport={() => {
          stopPlayback();
          setExportResult(null);
          setExportError(null);
          setIsExportOpen(true);
        }}
        canExport={hasMedia && passes.length > 0}
      />

      <input
        ref={uploadInputRef}
        type="file"
        accept="video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleUploadFile(f);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      {/* Workspace Toolbar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-teal-700" />
              <span>{hasMedia ? strings.replaceVideo : strings.uploadVideo}</span>
            </button>

            {hasMedia && (
              <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0 truncate">
                <span className="font-medium text-slate-800 truncate max-w-[200px]">
                  {videoFileName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums whitespace-nowrap">
                  {strings.sourceDuration} {formatTime(sourceDuration)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-teal-700 font-semibold whitespace-nowrap">
                  {strings.editedDuration} {formatTime(editedDuration)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {hasMedia && activeTab === 'editor' && (
              <>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      {value: '9:16', label: '9:16 TikTok'},
                      {value: '16:9', label: '16:9'},
                      {value: '1:1', label: '1:1'},
                      {value: 'original', label: 'Original'},
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setSubtitleSettings((prev) => ({
                          ...prev,
                          aspectRatio: opt.value,
                          position:
                            opt.value === '9:16' && prev.position === 'bottom'
                              ? 'center-low'
                              : prev.position,
                        }))
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        subtitleSettings.aspectRatio === opt.value
                          ? 'bg-white text-teal-800 font-semibold shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      stopPlayback();
                      setPreviewMode('source');
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      previewMode === 'source'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {strings.previewSource}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopPlayback();
                      setPreviewMode('edited');
                      setActivePassIndex(0);
                      setEditedTime(0);
                      if (passes[0]) setSourceTime(passes[0].sourceStart);
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      previewMode === 'edited'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {strings.previewEdited}
                  </button>
                </div>
              </>
            )}

            {/* Language Switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setUiLang('my')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  uiLang === 'my'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                မြန်မာ
              </button>
              <button
                type="button"
                onClick={() => setUiLang('en')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  uiLang === 'en'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Workspace Viewport */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-6">
        {activeTab === 'editor' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <VideoStage
                strings={strings}
                videoUrl={videoUrl}
                isSampleMode={isSampleMode}
                videoRef={videoRef}
                isPlaying={isPlaying}
                isMuted={
                  isMuted ||
                  (isPlaying &&
                    previewMode === 'edited' &&
                    Boolean(activePass && activePass.speed < 0.5 && decodedAudioRef.current))
                }
                previewMode={previewMode}
                sourceTime={sourceTime}
                sourceDuration={sourceDuration}
                editedTime={editedTime}
                editedDuration={editedDuration}
                activePass={activePass}
                passes={passes}
                segments={segments}
                selectedSegmentId={selectedSegmentId}
                waveformPeaks={waveformPeaks}
                subtitleSettings={subtitleSettings}
                onTogglePlay={handleTogglePlay}
                onToggleMute={() => setIsMuted((m) => !m)}
                onStepTime={handleStepTime}
                onSeekSource={handleSeekSource}
                onSeekEdited={handleSeekEdited}
                onSplitAtPlayhead={handleSplitAtPlayhead}
                onSetSegmentIn={handleSetSegmentIn}
                onSetSegmentOut={handleSetSegmentOut}
                onSelectSegment={setSelectedSegmentId}
                onUploadFile={handleUploadFile}
                onLoadSample={handleLoadSample}
                onVideoMetadata={handleVideoMetadata}
              />
            </div>

            <div className="lg:col-span-5">
              <SegmentInspector
                strings={strings}
                segments={segments}
                selectedSegmentId={selectedSegmentId}
                sourceTime={sourceTime}
                sourceDuration={sourceDuration}
                hasMedia={hasMedia}
                canTranscribeAudio={Boolean(uploadedFile) && !isSampleMode}
                isTranscribing={isTranscribing}
                isAiEditing={isAiEditing}
                isTranslatingClip={isTranslatingClip}
                canUndoAiEdit={Boolean(previousSegments)}
                transcribeError={transcribeError}
                providerStatus={providerStatus}
                onSelectSegment={(id) => {
                  setSelectedSegmentId(id);
                  if (previewMode === 'source') {
                    const seg = segments.find((s) => s.id === id);
                    if (seg) handleSeekSource(seg.startTime);
                  } else {
                    const passIdx = passes.findIndex((p) => p.segmentId === id);
                    if (passIdx !== -1) jumpToPass(passIdx, false);
                  }
                }}
                onPlaySegment={handlePlaySegment}
                onAddSegment={handleAddSegment}
                onAutoSubtitleVideo={handleAutoSubtitleVideo}
                onAiEdit={handleAiEdit}
                onUndoAiEdit={handleUndoAiEdit}
                onTranscribeClip={handleTranscribeClip}
                onTranslateThai={handleTranslateThai}
                onDuplicateSegment={handleDuplicateSegment}
                onDeleteSegment={handleDeleteSegment}
                onMoveSegment={handleMoveSegment}
                onUpdateSegment={handleUpdateSegment}
                onApplyPreset={handleApplyPreset}
              />
            </div>
          </div>
        )}

        {activeTab === 'styling' && (
          <SubtitleStylePanel
            strings={strings}
            settings={subtitleSettings}
            onChange={(patch) =>
              setSubtitleSettings((prev) => ({
                ...prev,
                ...patch,
                position:
                  patch.position ??
                  (patch.aspectRatio === '9:16' && prev.position === 'bottom'
                    ? 'center-low'
                    : prev.position),
              }))
            }
            onBackToEditor={() => setActiveTab('editor')}
          />
        )}

        {activeTab === 'guide' && (
          <QuickGuideView
            strings={strings}
            onStartEditing={() => setActiveTab('editor')}
            onLoadSample={handleLoadSample}
          />
        )}
      </main>

      <ExportModal
        strings={strings}
        isOpen={isExportOpen}
        isExporting={isExporting}
        progress={exportProgress}
        result={exportResult}
        error={exportError}
        passes={passes}
        editedDuration={editedDuration}
        subtitleSettings={subtitleSettings}
        onStartExport={handleStartExport}
        onCancelExport={() => {
          exportAbortRef.current?.abort();
          setIsExporting(false);
        }}
        onDownloadResult={() => {
          if (exportResult) {
            const baseName = (videoFileName || 'thai_lesson').replace(/\.[^.]+$/, '');
            triggerDownload(exportResult.blob, `${baseName}_edited.${exportResult.extension}`);
          }
        }}
        onDownloadSrt={handleDownloadSrt}
        onClose={() => setIsExportOpen(false)}
      />
    </div>
  );
}
