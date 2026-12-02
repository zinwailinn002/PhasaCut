import {Download, FileText, X} from 'lucide-react';
import {PlaybackPass, SubtitleSettings} from '../types/editor';
import {UIStrings} from '../i18n/translations';
import {ExportProgress, ExportResult} from '../utils/videoExporter';
import {formatTime} from '../utils/timeline';

interface ExportModalProps {
  strings: UIStrings;
  isOpen: boolean;
  isExporting: boolean;
  progress: ExportProgress | null;
  result: ExportResult | null;
  error: string | null;
  passes: PlaybackPass[];
  editedDuration: number;
  subtitleSettings: SubtitleSettings;
  onStartExport: () => void;
  onCancelExport: () => void;
  onDownloadResult: () => void;
  onDownloadSrt: () => void;
  onClose: () => void;
}

export function ExportModal({
  strings,
  isOpen,
  isExporting,
  progress,
  result,
  error,
  passes,
  editedDuration,
  subtitleSettings,
  onStartExport,
  onCancelExport,
  onDownloadResult,
  onDownloadSrt,
  onClose,
}: ExportModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{strings.exportTitle}</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{strings.exportSubtitle}</p>
          </div>
          {!isExporting && (
            <button
              type="button"
              onClick={onClose}
              aria-label={strings.close}
              className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 flex items-center justify-between font-mono tabular-nums">
          <span>
            {passes.length} pass{passes.length === 1 ? '' : 'es'} · {subtitleSettings.aspectRatio}
          </span>
          <span className="font-semibold text-slate-900">{formatTime(editedDuration)}</span>
        </div>

        {isExporting && progress && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span className="truncate">
                {progress.segmentLabel} ({progress.passIndex + 1}/{progress.totalPasses})
              </span>
              <span className="font-mono tabular-nums">{progress.percent}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{width: `${progress.percent}%`}}
                className="h-full bg-teal-600 transition-all duration-150"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        {result && !isExporting && (
          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 font-medium">
            {strings.exportDone} ({(result.blob.size / (1024 * 1024)).toFixed(2)} MB · .
            {result.extension})
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1">
          {!isExporting && !result && (
            <button
              type="button"
              onClick={onStartExport}
              className="w-full py-2.5 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{strings.startExport}</span>
            </button>
          )}

          {result && !isExporting && (
            <button
              type="button"
              onClick={onDownloadResult}
              className="w-full py-2.5 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{strings.downloadAgain}</span>
            </button>
          )}

          {!isExporting && (
            <button
              type="button"
              onClick={onDownloadSrt}
              className="w-full py-2 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{strings.downloadSrt}</span>
            </button>
          )}

          {isExporting ? (
            <button
              type="button"
              onClick={onCancelExport}
              className="w-full py-2 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            >
              {strings.cancel}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 px-4 rounded-lg text-slate-500 hover:text-slate-800 text-xs font-medium transition-colors"
            >
              {strings.close}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
