import React, {useEffect, useRef} from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Scissors,
  Upload,
  Volume2,
  VolumeX,
  ArrowRightToLine,
  ArrowLeftToLine,
} from 'lucide-react';
import {
  PlaybackPass,
  PreviewMode,
  SubtitleSettings,
  VideoSegment,
} from '../types/editor';
import {UIStrings} from '../i18n/translations';
import {formatTime, getActiveWordPairIndex, resolveDisplayWordPairs} from '../utils/timeline';
import {drawSampleVideoFrame, SAMPLE_DURATION} from '../utils/sampleLesson';

interface VideoStageProps {
  strings: UIStrings;
  videoUrl: string | null;
  isSampleMode: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isPlaying: boolean;
  isMuted: boolean;
  previewMode: PreviewMode;
  sourceTime: number;
  sourceDuration: number;
  editedTime: number;
  editedDuration: number;
  activePass: PlaybackPass | null;
  passes: PlaybackPass[];
  segments: VideoSegment[];
  selectedSegmentId: string | null;
  waveformPeaks: number[];
  subtitleSettings: SubtitleSettings;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onStepTime: (delta: number) => void;
  onSeekSource: (time: number) => void;
  onSeekEdited: (time: number) => void;
  onSplitAtPlayhead: () => void;
  onSetSegmentIn: () => void;
  onSetSegmentOut: () => void;
  onSelectSegment: (id: string) => void;
  onUploadFile: (file: File) => void;
  onLoadSample: () => void;
  onVideoMetadata: (duration: number, width: number, height: number) => void;
}

export function VideoStage({
  strings,
  videoUrl,
  isSampleMode,
  videoRef,
  isPlaying,
  isMuted,
  previewMode,
  sourceTime,
  sourceDuration,
  editedTime,
  editedDuration,
  activePass,
  passes,
  segments,
  selectedSegmentId,
  waveformPeaks,
  subtitleSettings,
  onTogglePlay,
  onToggleMute,
  onStepTime,
  onSeekSource,
  onSeekEdited,
  onSplitAtPlayhead,
  onSetSegmentIn,
  onSetSegmentOut,
  onSelectSegment,
  onUploadFile,
  onLoadSample,
  onVideoMetadata,
}: VideoStageProps) {
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const hasMedia = Boolean(videoUrl) || isSampleMode;

  const sampleDims =
    subtitleSettings.aspectRatio === '9:16'
      ? {width: 720, height: 1280}
      : subtitleSettings.aspectRatio === '1:1'
        ? {width: 1080, height: 1080}
        : {width: 1280, height: 720};

  useEffect(() => {
    if (!isSampleMode || !sampleCanvasRef.current) return;
    const canvas = sampleCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawSampleVideoFrame(ctx, canvas.width, canvas.height, sourceTime);
  }, [isSampleMode, sourceTime, subtitleSettings.aspectRatio]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('video/')) {
      onUploadFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = '';
    }
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current || !hasMedia) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (previewMode === 'edited' && editedDuration > 0) {
      onSeekEdited(ratio * editedDuration);
    } else if (sourceDuration > 0) {
      onSeekSource(ratio * sourceDuration);
    }
  };

  const isPortraitFrame = subtitleSettings.aspectRatio === '9:16';

  const aspectClass =
    isPortraitFrame
      ? 'aspect-[9/16] h-[520px] sm:h-[560px] w-auto max-w-full mx-auto'
      : subtitleSettings.aspectRatio === '1:1'
        ? 'aspect-square h-[420px] sm:h-[460px] w-auto max-w-full mx-auto'
        : 'aspect-video w-full';

  // Determine current subtitle content to preview on stage
  const selectedSegment = segments.find((s) => s.id === selectedSegmentId) || null;
  const displayPass =
    previewMode === 'edited'
      ? activePass
      : selectedSegment &&
          sourceTime >= selectedSegment.startTime &&
          sourceTime <= selectedSegment.endTime
        ? {
            passId: 'preview-source',
            segmentId: selectedSegment.id,
            segmentIndex: 0,
            segmentLabel: selectedSegment.label,
            passIndex: 0,
            totalPasses: selectedSegment.repeatCount,
            sourceStart: selectedSegment.startTime,
            sourceEnd: selectedSegment.endTime,
            speed: selectedSegment.speed,
            showSubtitles: selectedSegment.subtitleMode !== 'hide',
            thaiText: selectedSegment.thaiText,
            romanText: selectedSegment.romanText,
            meaningText: selectedSegment.meaningText,
            wordPairs: selectedSegment.wordPairs,
            editedStart: 0,
            editedEnd: 0,
            editedDuration: 0,
          }
        : null;

  const sizeClasses = isPortraitFrame
    ? subtitleSettings.fontSize === 'sm'
      ? {thai: 'text-sm', roman: 'text-xs', meaning: 'text-[11px]'}
      : subtitleSettings.fontSize === 'lg'
        ? {thai: 'text-base sm:text-lg', roman: 'text-sm', meaning: 'text-xs sm:text-sm'}
        : {thai: 'text-sm sm:text-base', roman: 'text-xs sm:text-[13px]', meaning: 'text-xs'}
    : subtitleSettings.fontSize === 'sm'
      ? {thai: 'text-base sm:text-lg', roman: 'text-xs', meaning: 'text-xs sm:text-sm'}
      : subtitleSettings.fontSize === 'lg'
        ? {thai: 'text-xl sm:text-2xl', roman: 'text-sm sm:text-base', meaning: 'text-base sm:text-lg'}
        : {thai: 'text-lg sm:text-xl', roman: 'text-xs sm:text-sm', meaning: 'text-sm sm:text-base'};

  const positionClass =
    subtitleSettings.position === 'top'
      ? isPortraitFrame
        ? 'top-[12%] bottom-auto'
        : 'top-4 bottom-auto'
      : subtitleSettings.position === 'center-low'
        ? isPortraitFrame
          ? 'bottom-[19%]'
          : 'bottom-12'
        : isPortraitFrame
          ? 'bottom-[12%]'
          : 'bottom-4';

  const boxStyleClass =
    subtitleSettings.visualStyle === 'flashcard'
      ? `bg-white/95 text-slate-900 border border-slate-200 shadow-lg rounded-xl ${
          isPortraitFrame ? 'px-2.5 py-2' : 'px-4 py-2.5'
        }`
      : subtitleSettings.visualStyle === 'outline'
        ? 'px-2.5 py-1 [text-shadow:_0_2px_6px_rgba(0,0,0,0.95),_0_0_2px_rgba(0,0,0,1)]'
        : `bg-slate-950/80 backdrop-blur-sm text-white rounded-xl ${
            isPortraitFrame ? 'px-2.5 py-2' : 'px-4 py-2.5'
          }`;

  const activeDisplayDuration = previewMode === 'edited' ? editedDuration : sourceDuration;
  const activeDisplayTime = previewMode === 'edited' ? editedTime : sourceTime;
  const playheadPercent =
    activeDisplayDuration > 0
      ? Math.max(0, Math.min(100, (activeDisplayTime / activeDisplayDuration) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Video Cinema Monitor */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden relative flex items-center justify-center min-h-[320px] sm:min-h-[410px]"
      >
        {!hasMedia ? (
          <div className="p-8 text-center max-w-md flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-teal-400">
              <Upload className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-white text-balance">
                {strings.dropHeadline}
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">{strings.dropSubtext}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {strings.uploadVideo}
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {strings.trySample}
              </button>
            </div>
            <p className="text-xs text-slate-500">{strings.supportedFormats}</p>
          </div>
        ) : (
          <div className={`relative bg-slate-950 overflow-hidden ${aspectClass}`}>
            {isSampleMode ? (
              <canvas
                ref={sampleCanvasRef}
                width={sampleDims.width}
                height={sampleDims.height}
                onClick={onTogglePlay}
                className="w-full h-full object-contain cursor-pointer"
              />
            ) : (
              <video
                ref={videoRef}
                src={videoUrl || undefined}
                muted={isMuted}
                playsInline
                onClick={onTogglePlay}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  onVideoMetadata(
                    v.duration || SAMPLE_DURATION,
                    v.videoWidth || 1280,
                    v.videoHeight || 720
                  );
                }}
                className="w-full h-full object-contain cursor-pointer"
              />
            )}

            {/* Subtle Teaching Cue Overlay */}
            {displayPass && subtitleSettings.showTeachingCue && (
              (() => {
                const cues: string[] = [];
                if (displayPass.speed < 0.99) {
                  cues.push(
                    `${displayPass.speed.toFixed(2).replace(/\.?0+$/, '')}x ${strings.slowCue}`
                  );
                }
                if (displayPass.totalPasses > 1) {
                  cues.push(
                    `${strings.repeatCue} ${displayPass.passIndex + 1}/${displayPass.totalPasses}`
                  );
                }
                if (!displayPass.showSubtitles) {
                  cues.push(strings.listeningCue);
                }
                if (cues.length === 0) return null;
                return (
                  <div
                    className={`absolute left-3 pointer-events-none bg-slate-950/80 text-slate-100 text-xs font-medium px-2.5 py-1 rounded-md border border-white/10 ${
                      isPortraitFrame ? 'top-[10%]' : 'top-3'
                    }`}
                  >
                    {cues.join(' · ')}
                  </div>
                );
              })()
            )}

            {/* Live Subtitle Overlay */}
            {displayPass &&
              displayPass.showSubtitles &&
              ((subtitleSettings.showThai && displayPass.thaiText.trim()) ||
                (subtitleSettings.showRoman && displayPass.romanText.trim()) ||
                (subtitleSettings.showMeaning && displayPass.meaningText.trim())) && (() => {
                const wordPairs =
                  subtitleSettings.showRoman && subtitleSettings.showMeaning
                    ? resolveDisplayWordPairs(displayPass)
                    : [];
                const activePairIdx =
                  wordPairs.length >= 2
                    ? getActiveWordPairIndex(
                        wordPairs,
                        sourceTime,
                        displayPass.sourceStart,
                        displayPass.sourceEnd
                      )
                    : -1;
                const isFlashcard = subtitleSettings.visualStyle === 'flashcard';

                return (
                  <div
                    className={`absolute flex justify-center pointer-events-none ${
                      isPortraitFrame ? 'inset-x-2.5' : 'inset-x-4'
                    } ${positionClass}`}
                  >
                    <div
                      className={`${isPortraitFrame ? 'max-w-[97%]' : 'max-w-[94%]'} text-center ${boxStyleClass}`}
                    >
                      {subtitleSettings.showThai && displayPass.thaiText.trim() && (
                        <p
                          className={`font-thai font-bold leading-snug ${sizeClasses.thai} ${
                            isFlashcard ? 'text-slate-900' : 'text-white'
                          }`}
                        >
                          {displayPass.thaiText}
                        </p>
                      )}

                      {wordPairs.length >= 2 ? (
                        <div className={subtitleSettings.showThai ? 'mt-2' : ''}>
                          <div className="flex flex-wrap items-stretch justify-center gap-1.5 sm:gap-2">
                            {wordPairs.map((pair, idx) => {
                              const isActive = idx === activePairIdx;
                              return (
                                <div
                                  key={`${idx}-${pair.roman}`}
                                  className={`${
                                    isPortraitFrame ? 'px-2 py-1' : 'px-2.5 py-1.5'
                                  } rounded-lg border transition-colors text-center flex flex-col justify-center ${
                                    isActive
                                      ? isFlashcard
                                        ? 'bg-teal-700 border-teal-800 text-white shadow-sm'
                                        : 'bg-teal-500/30 border-teal-300 text-white shadow-sm'
                                      : isFlashcard
                                        ? 'bg-slate-100 border-slate-200 text-slate-600'
                                        : 'bg-slate-900/65 border-white/15 text-slate-300'
                                  }`}
                                >
                                  <span
                                    className={`font-myanmar font-bold leading-snug ${sizeClasses.roman} ${
                                      isActive
                                        ? 'text-white'
                                        : isFlashcard
                                          ? 'text-slate-800'
                                          : 'text-slate-100'
                                    }`}
                                  >
                                    {pair.roman}
                                  </span>
                                  <span
                                    className={`font-myanmar font-medium leading-snug mt-0.5 ${
                                      subtitleSettings.fontSize === 'lg'
                                        ? 'text-xs sm:text-sm'
                                        : 'text-[11px] sm:text-xs'
                                    } ${
                                      isActive
                                        ? isFlashcard
                                          ? 'text-amber-200 font-semibold'
                                          : 'text-amber-200 font-semibold'
                                        : isFlashcard
                                          ? 'text-slate-500'
                                          : 'text-amber-200/75'
                                    }`}
                                  >
                                    {pair.meaning}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {displayPass.meaningText.trim() && (
                            <p
                              className={`font-myanmar font-medium mt-2 pt-1.5 border-t leading-relaxed ${sizeClasses.meaning} ${
                                isFlashcard
                                  ? 'border-slate-200 text-amber-800'
                                  : 'border-white/15 text-amber-200'
                              }`}
                            >
                              {displayPass.meaningText}
                            </p>
                          )}
                        </div>
                      ) : (
                        <>
                          {subtitleSettings.showRoman && displayPass.romanText.trim() && (
                            <p
                              className={`font-myanmar leading-relaxed ${
                                subtitleSettings.showThai
                                  ? `font-medium mt-0.5 ${sizeClasses.roman} ${
                                      isFlashcard ? 'text-teal-700' : 'text-teal-200'
                                    }`
                                  : `font-bold ${sizeClasses.thai} ${
                                      isFlashcard ? 'text-slate-900' : 'text-white'
                                    }`
                              }`}
                            >
                              {displayPass.romanText}
                            </p>
                          )}
                          {subtitleSettings.showMeaning && displayPass.meaningText.trim() && (
                            <p
                              className={`font-myanmar font-medium mt-1 leading-relaxed ${sizeClasses.meaning} ${
                                isFlashcard ? 'text-amber-700' : 'text-amber-200'
                              }`}
                            >
                              {displayPass.meaningText}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}
          </div>
        )}
      </div>

      {/* Transport & Quick Cut Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!hasMedia}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center transition-colors shrink-0"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => onStepTime(-0.5)}
            disabled={!hasMedia}
            title="-0.5s"
            className="h-10 px-2.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 flex items-center gap-1 text-xs font-mono tabular-nums whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>0.5s</span>
          </button>

          <button
            type="button"
            onClick={() => onStepTime(0.5)}
            disabled={!hasMedia}
            title="+0.5s"
            className="h-10 px-2.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 flex items-center gap-1 text-xs font-mono tabular-nums whitespace-nowrap shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>0.5s</span>
          </button>

          <div className="pl-2 font-mono text-xs sm:text-sm text-slate-700 tabular-nums whitespace-nowrap">
            <span className="font-semibold text-slate-900">
              {formatTime(activeDisplayTime)}
            </span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="text-slate-500">{formatTime(activeDisplayDuration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {previewMode === 'source' && (
            <>
              <button
                type="button"
                onClick={onSetSegmentIn}
                disabled={!hasMedia || !selectedSegmentId}
                className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-xs font-medium text-slate-700 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowRightToLine className="w-3.5 h-3.5 text-slate-500" />
                <span>{strings.setIn}</span>
              </button>
              <button
                type="button"
                onClick={onSetSegmentOut}
                disabled={!hasMedia || !selectedSegmentId}
                className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-xs font-medium text-slate-700 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowLeftToLine className="w-3.5 h-3.5 text-slate-500" />
                <span>{strings.setOut}</span>
              </button>
              <button
                type="button"
                onClick={onSplitAtPlayhead}
                disabled={!hasMedia}
                className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>{strings.splitHere}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            disabled={!hasMedia}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-600 flex items-center justify-center shrink-0"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Audio Waveform & Timeline Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
          <span>
            {previewMode === 'edited' ? strings.previewEdited : strings.previewSource}
          </span>
          <span className="font-mono tabular-nums">
            {previewMode === 'edited'
              ? `${passes.length} pass${passes.length === 1 ? '' : 'es'} · ${formatTime(editedDuration)}`
              : `${segments.length} clip${segments.length === 1 ? '' : 's'} · ${formatTime(sourceDuration)}`}
          </span>
        </div>

        <div
          ref={timelineRef}
          onClick={handleTimelineClick}
          className="relative h-20 bg-slate-50 rounded-lg border border-slate-200 overflow-hidden cursor-pointer select-none"
        >
          {/* Waveform Bars in Source Mode */}
          {previewMode === 'source' && (
            <div className="absolute inset-0 flex items-center justify-between px-1 gap-px pointer-events-none">
              {waveformPeaks.map((amp, idx) => (
                <div
                  key={idx}
                  style={{height: `${Math.round(amp * 76)}%`}}
                  className="flex-1 bg-slate-300/80 rounded-full"
                />
              ))}
            </div>
          )}

          {/* Segments Track (Source Mode) */}
          {previewMode === 'source' &&
            sourceDuration > 0 &&
            segments.map((seg, i) => {
              const leftPct = (seg.startTime / sourceDuration) * 100;
              const widthPct = Math.max(1, ((seg.endTime - seg.startTime) / sourceDuration) * 100);
              const isSelected = seg.id === selectedSegmentId;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSegment(seg.id);
                    onSeekSource(seg.startTime);
                  }}
                  style={{left: `${leftPct}%`, width: `${widthPct}%`}}
                  className={`absolute top-1.5 bottom-1.5 rounded-md border text-left px-2 overflow-hidden transition-colors ${
                    isSelected
                      ? 'bg-teal-500/20 border-teal-600 text-teal-950 z-10'
                      : 'bg-white/75 border-slate-300 hover:border-slate-400 text-slate-700'
                  }`}
                >
                  <span className="block text-[11px] font-semibold truncate font-myanmar">
                    {i + 1}. {seg.romanText || seg.meaningText || seg.label}
                  </span>
                </button>
              );
            })}

          {/* Expanded Passes Track (Edited Lesson Mode) */}
          {previewMode === 'edited' &&
            editedDuration > 0 &&
            passes.map((pass) => {
              const leftPct = (pass.editedStart / editedDuration) * 100;
              const widthPct = Math.max(1, (pass.editedDuration / editedDuration) * 100);
              const isSelected = pass.segmentId === selectedSegmentId;
              const isActive = activePass?.passId === pass.passId;
              return (
                <button
                  key={pass.passId}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSegment(pass.segmentId);
                    onSeekEdited(pass.editedStart + 0.01);
                  }}
                  style={{left: `${leftPct}%`, width: `${widthPct}%`}}
                  className={`absolute top-2 bottom-2 rounded-md border px-2 text-left overflow-hidden transition-colors flex flex-col justify-center ${
                    isActive
                      ? 'bg-teal-600/20 border-teal-700 text-slate-900 z-10'
                      : isSelected
                        ? 'bg-teal-500/10 border-teal-500 text-slate-800'
                        : 'bg-white border-slate-300 hover:border-slate-400 text-slate-700'
                  }`}
                >
                  <span className="block text-[11px] font-semibold truncate font-myanmar">
                    {pass.segmentIndex + 1}
                    {pass.totalPasses > 1 ? `·${pass.passIndex + 1}` : ''}{' '}
                    {pass.romanText || pass.meaningText || pass.segmentLabel}
                  </span>
                  <span className="block text-[10px] text-slate-500 truncate tabular-nums">
                    {pass.speed}x · {pass.showSubtitles ? 'Sub' : 'Listen'}
                  </span>
                </button>
              );
            })}

          {/* Playhead Indicator */}
          {hasMedia && (
            <div
              style={{left: `${playheadPercent}%`}}
              className="absolute top-0 bottom-0 w-0.5 bg-rose-600 z-20 pointer-events-none"
            >
              <div className="w-2.5 h-2.5 bg-rose-600 rounded-full -translate-x-1 -translate-y-0.5" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
