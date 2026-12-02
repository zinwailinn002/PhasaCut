import {UIStrings} from '../i18n/translations';

interface QuickGuideViewProps {
  strings: UIStrings;
  onStartEditing: () => void;
  onLoadSample: () => void;
}

export function QuickGuideView({
  strings,
  onStartEditing,
  onLoadSample,
}: QuickGuideViewProps) {
  return (
    <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 text-balance">{strings.guideTitle}</h1>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{strings.guideIntro}</p>
      </div>

      <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
        {strings.guideSteps.map((step, i) => (
          <div key={i} className="py-4 space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">{step.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onStartEditing}
          className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          {strings.navEditor}
        </button>
        <button
          type="button"
          onClick={onLoadSample}
          className="px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap"
        >
          {strings.trySample}
        </button>
      </div>
    </div>
  );
}
