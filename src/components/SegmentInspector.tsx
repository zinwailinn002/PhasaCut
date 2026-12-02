import {
  ArrowDown,
  ArrowUp,
  Captions,
  Copy,
  Languages,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Wand2,
} from 'lucide-react';
import {useState} from 'react';
import {
  SubtitleMode,
  TeachingPresetKey,
  VideoSegment,
} from '../types/editor';
import {UIStrings} from '../i18n/translations';
import {formatTime} from '../utils/timeline';

interface SegmentInspectorProps {
  strings: UIStrings;
  segments: VideoSegment[];
  selectedSegmentId: string | null;
  sourceTime: number;
  sourceDuration: number;
  hasMedia: boolean;
  canTranscribeAudio: boolean;
  isTranscribing: boolean;
  isAiEditing: boolean;
  isTranslatingClip: boolean;
  canUndoAiEdit: boolean;
  transcribeError: string | null;
  providerStatus?: {
    activeProvider: 'openrouter' | 'gemini' | 'none';
    openRouterModel: string | null;
  } | null;
  onSelectSegment: (id: string) => void;
  onPlaySegment: (id: string) => void;
  onAddSegment: () => void;
  onAutoSubtitleVideo: () => void;
  onAiEdit: (mode: 'word-breakdown' | 'custom', instruction?: string) => void;
  onUndoAiEdit: () => void;
  onTranscribeClip: (id: string) => void;
  onTranslateThai: (id: string) => void;
  onDuplicateSegment: (id: string) => void;
  onDeleteSegment: (id: string) => void;
  onMoveSegment: (id: string, direction: 'up' | 'down') => void;
  onUpdateSegment: (id: string, patch: Partial<VideoSegment>) => void;
  onApplyPreset: (id: string, preset: TeachingPresetKey) => void;
}

const SPEED_OPTIONS = [0.3, 0.6, 0.7, 1.0, 1.25];
const REPEAT_OPTIONS: Array<1 | 2 | 3> = [1, 2, 3];

export function SegmentInspector({
  strings,
  segments,
  selectedSegmentId,
  sourceTime,
  sourceDuration,
  hasMedia,
  canTranscribeAudio,
  isTranscribing,
  isAiEditing,
  isTranslatingClip,
  canUndoAiEdit,
  transcribeError,
  providerStatus,
  onSelectSegment,
  onPlaySegment,
  onAddSegment,
  onAutoSubtitleVideo,
  onAiEdit,
  onUndoAiEdit,
  onTranscribeClip,
  onTranslateThai,
  onDuplicateSegment,
  onDeleteSegment,
  onMoveSegment,
  onUpdateSegment,
  onApplyPreset,
}: SegmentInspectorProps) {
  const [aiInstruction, setAiInstruction] = useState('');
  const selected = segments.find((s) => s.id === selectedSegmentId) || null;
  const isBusy = isTranscribing || isAiEditing;

  const describeSegmentSummary = (seg: VideoSegment) => {
    const parts: string[] = [
      `${formatTime(seg.startTime)}–${formatTime(seg.endTime)}`,
      seg.repeatSpeed !== null && seg.repeatCount > 1
        ? `${seg.speed}x→${seg.repeatSpeed}x`
        : `${seg.speed}x`,
    ];
    if (seg.repeatCount > 1) parts.push(`${seg.repeatCount}×`);
    if (seg.subtitleMode === 'hide') parts.push(strings.listeningCue);
    else if (seg.subtitleMode === 'hide-then-show') parts.push('Listen→Sub');
    else if (seg.subtitleMode === 'show-then-hide') parts.push('Sub→Listen');
    if (seg.label && !/^Clip \d+$/i.test(seg.label) && !/^Phrase \d+$/i.test(seg.label)) {
      parts.push(seg.label);
    }
    return parts.join(' · ');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* AI Smart Lesson Editor */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">{strings.aiEditTitle}</h2>
            {providerStatus && (
              <p className="text-[11px] text-slate-500 font-myanmar truncate mt-0.5">
                {providerStatus.activeProvider === 'openrouter'
                  ? `${strings.providerOpenRouter} · ${providerStatus.openRouterModel || 'google/gemini-3-flash-preview'}`
                  : providerStatus.activeProvider === 'gemini'
                    ? `${strings.providerGemini} · gemini-2.5-flash`
                    : strings.providerMissing}
              </p>
            )}
          </div>
          {canUndoAiEdit && (
            <button
              type="button"
              onClick={onUndoAiEdit}
              disabled={isBusy}
              className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{strings.undoAiEdit}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onAiEdit('word-breakdown')}
          disabled={!hasMedia || isBusy}
          className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          {isAiEditing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Wand2 className="w-3.5 h-3.5" />
          )}
          <span>{strings.aiEditWordBreakdown}</span>
        </button>

        <div className="flex gap-2">
          <input
            type="text"
            value={aiInstruction}
            onChange={(e) => setAiInstruction(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && aiInstruction.trim() && hasMedia && !isBusy) {
                onAiEdit('custom', aiInstruction);
              }
            }}
            placeholder={strings.aiEditPlaceholder}
            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-200 focus:border-teal-600 focus:outline-none text-xs font-myanmar text-slate-900"
          />
          <button
            type="button"
            onClick={() => onAiEdit('custom', aiInstruction)}
            disabled={!hasMedia || isBusy || !aiInstruction.trim()}
            className="px-3 py-1.5 rounded-lg border border-teal-600 text-teal-700 hover:bg-teal-50 disabled:border-slate-200 disabled:text-slate-400 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            {strings.aiEditRun}
          </button>
        </div>

        {isAiEditing && (
          <p className="text-xs text-teal-800 flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{strings.aiEditing}</span>
          </p>
        )}
      </section>

      {/* Segment Sequence List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 whitespace-nowrap">
            {strings.segmentsTitle}
          </h2>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAutoSubtitleVideo}
              disabled={!hasMedia || isBusy}
              className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              {isTranscribing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Captions className="w-3.5 h-3.5" />
              )}
              <span>{strings.autoSubtitleVideo}</span>
            </button>
            <button
              type="button"
              onClick={onAddSegment}
              disabled={!hasMedia || isBusy}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{strings.addClip}</span>
            </button>
          </div>
        </div>

        {isTranscribing && (
          <div className="px-4 py-2.5 bg-teal-50 border-b border-teal-100 text-xs text-teal-900 flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 shrink-0" />
            <span>{strings.transcribingVideo}</span>
          </div>
        )}

        {transcribeError && (
          <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-100 text-xs text-rose-700">
            {transcribeError}
          </div>
        )}

        {segments.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">{strings.noSegments}</div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto">
            {segments.map((seg, idx) => {
              const isSelected = seg.id === selectedSegmentId;
              return (
                <div
                  key={seg.id}
                  onClick={() => onSelectSegment(seg.id)}
                  className={`px-4 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 font-myanmar truncate">
                        {seg.romanText.trim() || seg.meaningText.trim() || seg.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono tabular-nums truncate mt-0.5 pl-6">
                      {describeSegmentSummary(seg)}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onPlaySegment(seg.id)}
                      title={strings.playClip}
                      className="w-8 h-8 rounded-md hover:bg-teal-100 text-teal-700 flex items-center justify-center"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveSegment(seg.id, 'up')}
                      disabled={idx === 0}
                      title={strings.moveUp}
                      className="w-8 h-8 rounded-md hover:bg-slate-200/70 disabled:opacity-30 text-slate-600 flex items-center justify-center"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveSegment(seg.id, 'down')}
                      disabled={idx === segments.length - 1}
                      title={strings.moveDown}
                      className="w-8 h-8 rounded-md hover:bg-slate-200/70 disabled:opacity-30 text-slate-600 flex items-center justify-center"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateSegment(seg.id)}
                      title={strings.duplicate}
                      className="w-8 h-8 rounded-md hover:bg-slate-200/70 text-slate-600 flex items-center justify-center"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSegment(seg.id)}
                      disabled={segments.length <= 1}
                      title={strings.deleteClip}
                      className="w-8 h-8 rounded-md hover:bg-rose-50 disabled:opacity-30 text-slate-500 hover:text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Segment Editor */}
      {selected && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-5">
          {/* 1-Click Teaching Presets */}
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">{strings.quickPresets}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(
                [
                  {key: 'normal', label: strings.presetNormal},
                  {key: 'slow', label: strings.presetSlow},
                  {key: 'repeat2x', label: strings.presetRepeat2x},
                  {key: 'slow-repeat', label: strings.presetSlowRepeat},
                  {key: 'listening-only', label: strings.presetListeningOnly},
                  {key: 'listen-then-reveal', label: strings.presetListenReveal},
                ] as Array<{key: TeachingPresetKey; label: string}>
              ).map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => onApplyPreset(selected.id, preset.key)}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 text-xs font-medium text-slate-700 text-center transition-colors truncate"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Speed & Repeat Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {strings.playbackSpeed}
              </label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {SPEED_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => onUpdateSegment(selected.id, {speed: sp})}
                    className={`flex-1 py-1.5 rounded-md text-xs font-mono tabular-nums font-medium transition-colors whitespace-nowrap ${
                      Math.abs(selected.speed - sp) < 0.01
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {strings.repeatCount}
              </label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {REPEAT_OPTIONS.map((rep) => (
                  <button
                    key={rep}
                    type="button"
                    onClick={() =>
                      onUpdateSegment(selected.id, {
                        repeatCount: rep,
                        repeatSpeed: rep === 1 ? null : selected.repeatSpeed,
                      })
                    }
                    className={`flex-1 py-1.5 rounded-md text-xs font-mono tabular-nums font-medium transition-colors whitespace-nowrap ${
                      selected.repeatCount === rep
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rep}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          {selected.repeatCount > 1 && (
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={selected.repeatSpeed !== null}
                onChange={(e) =>
                  onUpdateSegment(selected.id, {
                    repeatSpeed: e.target.checked ? 0.7 : null,
                  })
                }
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>{strings.slowOnRepeat}</span>
            </label>
          )}

          {/* Subtitle Visibility Mode */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              {strings.subtitleRule}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  {mode: 'show', label: strings.subShow},
                  {mode: 'hide', label: strings.subHide},
                  {mode: 'hide-then-show', label: strings.subHideThenShow},
                  {mode: 'show-then-hide', label: strings.subShowThenHide},
                ] as Array<{mode: SubtitleMode; label: string}>
              ).map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => onUpdateSegment(selected.id, {subtitleMode: opt.mode})}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors truncate ${
                    selected.subtitleMode === opt.mode
                      ? 'bg-teal-50 border-teal-600 text-teal-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Subtitle Text Inputs */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="block text-xs font-semibold text-slate-600">
                {strings.romanLabel} & {strings.meaningLabel}
              </span>
              <div className="flex items-center gap-1.5">
                {canTranscribeAudio && (
                  <button
                    type="button"
                    onClick={() => onTranscribeClip(selected.id)}
                    disabled={isTranslatingClip || isTranscribing}
                    className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-[11px] font-semibold text-slate-700 flex items-center gap-1 whitespace-nowrap"
                  >
                    <Captions className="w-3 h-3 text-teal-700" />
                    <span>{strings.transcribeClip}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onTranslateThai(selected.id)}
                  disabled={!selected.thaiText.trim() || isTranslatingClip || isTranscribing}
                  className="px-2.5 py-1 rounded-md border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 disabled:opacity-40 text-[11px] font-semibold text-teal-800 flex items-center gap-1 whitespace-nowrap"
                >
                  {isTranslatingClip ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Languages className="w-3 h-3" />
                  )}
                  <span>{isTranslatingClip ? strings.translating : strings.translateThai}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {strings.romanLabel}
                </label>
                <input
                  type="text"
                  value={selected.romanText}
                  onChange={(e) => onUpdateSegment(selected.id, {romanText: e.target.value})}
                  placeholder={strings.romanPlaceholder}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-teal-600 focus:outline-none text-sm font-myanmar font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {strings.meaningLabel}
                </label>
                <input
                  type="text"
                  value={selected.meaningText}
                  onChange={(e) => onUpdateSegment(selected.id, {meaningText: e.target.value})}
                  placeholder={strings.meaningPlaceholder}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-teal-600 focus:outline-none text-sm font-myanmar text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {strings.thaiScriptLabel}
                </label>
                <input
                  type="text"
                  value={selected.thaiText}
                  onChange={(e) => onUpdateSegment(selected.id, {thaiText: e.target.value})}
                  placeholder={strings.thaiScriptPlaceholder}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:border-teal-600 focus:outline-none text-xs font-thai text-slate-700"
                />
              </div>
            </div>
          </div>

          {/* Trim Range */}
          <div className="pt-1 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 mb-2">{strings.trimRange}</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-slate-600">{strings.startLabel}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSegment(selected.id, {
                        startTime: Math.min(selected.endTime - 0.3, Math.max(0, sourceTime)),
                      })
                    }
                    className="text-[11px] font-medium text-teal-700 hover:underline whitespace-nowrap"
                  >
                    {strings.useCurrent}
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSegment(selected.id, {
                        startTime: Number(Math.max(0, selected.startTime - 0.1).toFixed(2)),
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-mono text-[11px] text-slate-600 shrink-0"
                    title="-0.1s"
                  >
                    -0.1
                  </button>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    max={Math.max(0, selected.endTime - 0.2)}
                    value={Number(selected.startTime.toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (!Number.isNaN(val)) {
                        onUpdateSegment(selected.id, {
                          startTime: Math.max(0, Math.min(selected.endTime - 0.2, val)),
                        });
                      }
                    }}
                    className="w-full min-w-0 px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs tabular-nums text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSegment(selected.id, {
                        startTime: Number(
                          Math.min(selected.endTime - 0.2, selected.startTime + 0.1).toFixed(2)
                        ),
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-mono text-[11px] text-slate-600 shrink-0"
                    title="+0.1s"
                  >
                    +0.1
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-slate-600">{strings.endLabel}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSegment(selected.id, {
                        endTime: Math.max(
                          selected.startTime + 0.3,
                          Math.min(sourceDuration || 999, sourceTime)
                        ),
                      })
                    }
                    className="text-[11px] font-medium text-teal-700 hover:underline whitespace-nowrap"
                  >
                    {strings.useCurrent}
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSegment(selected.id, {
                        endTime: Number(
                          Math.max(selected.startTime + 0.2, selected.endTime - 0.1).toFixed(2)
                        ),
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-mono text-[11px] text-slate-600 shrink-0"
                    title="-0.1s"
                  >
                    -0.1
                  </button>
                  <input
                    type="number"
                    step="0.05"
                    min={selected.startTime + 0.2}
                    max={sourceDuration || 9999}
                    value={Number(selected.endTime.toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (!Number.isNaN(val)) {
                        onUpdateSegment(selected.id, {
                          endTime: Math.min(
                            sourceDuration || 9999,
                            Math.max(selected.startTime + 0.2, val)
                          ),
                        });
                      }
                    }}
                    className="w-full min-w-0 px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs tabular-nums text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSegment(selected.id, {
                        endTime: Number(
                          Math.min(sourceDuration || 9999, selected.endTime + 0.1).toFixed(2)
                        ),
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-mono text-[11px] text-slate-600 shrink-0"
                    title="+0.1s"
                  >
                    +0.1
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
