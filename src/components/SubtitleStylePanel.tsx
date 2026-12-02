import {
  AspectRatioPreset,
  SubtitlePosition,
  SubtitleSettings,
  SubtitleSize,
  SubtitleVisualStyle,
} from '../types/editor';
import {UIStrings} from '../i18n/translations';

interface SubtitleStylePanelProps {
  strings: UIStrings;
  settings: SubtitleSettings;
  onChange: (patch: Partial<SubtitleSettings>) => void;
  onBackToEditor: () => void;
}

export function SubtitleStylePanel({
  strings,
  settings,
  onChange,
  onBackToEditor,
}: SubtitleStylePanelProps) {
  const aspectOptions: Array<{value: AspectRatioPreset; label: string}> = [
    {value: 'original', label: 'Original'},
    {value: '16:9', label: '16:9 YouTube'},
    {value: '9:16', label: '9:16 TikTok / Reels'},
    {value: '1:1', label: '1:1 Square'},
  ];

  const posOptions: Array<{value: SubtitlePosition; label: string}> = [
    {value: 'bottom', label: strings.posBottom},
    {value: 'center-low', label: strings.posCenterLow},
    {value: 'top', label: strings.posTop},
  ];

  const styleOptions: Array<{value: SubtitleVisualStyle; label: string}> = [
    {value: 'dark-box', label: 'Dark Backdrop'},
    {value: 'outline', label: 'Clean Outline'},
    {value: 'flashcard', label: 'White Flashcard'},
  ];

  const sizeOptions: Array<{value: SubtitleSize; label: string}> = [
    {value: 'sm', label: 'Small'},
    {value: 'md', label: 'Medium'},
    {value: 'lg', label: 'Large'},
  ];

  const isPortrait = settings.aspectRatio === '9:16';

  return (
    <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">{strings.stylingTitle}</h1>
            <p className="text-sm text-slate-500 mt-1">{strings.stylingSubtitle}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onChange({
                  aspectRatio: '9:16',
                  position: 'center-low',
                  fontSize: 'md',
                })
              }
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                settings.aspectRatio === '9:16' && settings.position === 'center-low'
                  ? 'bg-teal-700 border-teal-700 text-white'
                  : 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
              }`}
            >
              {strings.tiktokPresetBtn}
            </button>
            <button
              type="button"
              onClick={onBackToEditor}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 whitespace-nowrap"
            >
              {strings.navEditor}
            </button>
          </div>
        </div>

        {isPortrait && (
          <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2 font-myanmar leading-relaxed">
            {strings.tiktokSafeHint}
          </p>
        )}

        {/* Aspect Ratio */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-2">
            {strings.aspectRatioLabel}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {aspectOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({aspectRatio: opt.value})}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  settings.aspectRatio === opt.value
                    ? 'bg-teal-50 border-teal-600 text-teal-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Subtitle Position */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-2">
            {strings.positionLabel}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {posOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({position: opt.value})}
                className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors truncate ${
                  settings.position === opt.value
                    ? 'bg-teal-50 border-teal-600 text-teal-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Style */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-2">
            {strings.styleLabel}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {styleOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({visualStyle: opt.value})}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  settings.visualStyle === opt.value
                    ? 'bg-teal-50 border-teal-600 text-teal-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Text Size */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-2">
            {strings.sizeLabel}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {sizeOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({fontSize: opt.value})}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  settings.fontSize === opt.value
                    ? 'bg-teal-50 border-teal-600 text-teal-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Visible Lines */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-600">{strings.visibleLinesLabel}</p>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showRoman}
                onChange={(e) => onChange({showRoman: e.target.checked})}
                className="w-4 h-4 rounded border-slate-300 text-teal-700"
              />
              <span>{strings.romanLabel}</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showMeaning}
                onChange={(e) => onChange({showMeaning: e.target.checked})}
                className="w-4 h-4 rounded border-slate-300 text-teal-700"
              />
              <span>{strings.meaningLabel}</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showThai}
                onChange={(e) => onChange({showThai: e.target.checked})}
                className="w-4 h-4 rounded border-slate-300 text-teal-700"
              />
              <span>{strings.thaiScriptLabel}</span>
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={settings.showTeachingCue}
              onChange={(e) => onChange({showTeachingCue: e.target.checked})}
              className="w-4 h-4 rounded border-slate-300 text-teal-700"
            />
            <span>{strings.showCueLabel}</span>
          </label>
        </div>
      </div>

      {/* Live Preview Card */}
      <div className="lg:col-span-5 bg-slate-950 rounded-xl border border-slate-800 p-4 flex flex-col items-center justify-center min-h-[420px]">
        <div
          className={`relative bg-gradient-to-br from-slate-800 to-slate-900 rounded-lg overflow-hidden w-full flex items-center justify-center ${
            isPortrait
              ? 'aspect-[9/16] max-w-[270px]'
              : settings.aspectRatio === '1:1'
                ? 'aspect-square max-w-[320px]'
                : 'aspect-video'
          }`}
        >
          {/* Subtle TikTok UI safe-zone indicators when 9:16 is selected */}
          {isPortrait && (
            <>
              <div className="absolute top-0 inset-x-0 h-[10%] border-b border-dashed border-white/15 bg-slate-950/35 pointer-events-none flex items-center justify-center">
                <span className="text-[9px] text-slate-400">TikTok Top Bar</span>
              </div>
              <div className="absolute bottom-0 inset-x-0 h-[16%] border-t border-dashed border-white/15 bg-slate-950/45 pointer-events-none flex items-center justify-center">
                <span className="text-[9px] text-slate-400">TikTok Caption & Audio Area</span>
              </div>
            </>
          )}

          {settings.showTeachingCue && (
            <div
              className={`absolute left-3 bg-slate-950/80 text-slate-100 text-[11px] font-medium px-2 py-0.5 rounded border border-white/10 ${
                isPortrait ? 'top-[11%]' : 'top-3'
              }`}
            >
              0.3x Slow · စာပြ
            </div>
          )}

          <div
            className={`absolute inset-x-2.5 flex justify-center ${
              settings.position === 'top'
                ? isPortrait
                  ? 'top-[13%]'
                  : 'top-3'
                : settings.position === 'center-low'
                  ? isPortrait
                    ? 'bottom-[19%]'
                    : 'bottom-10'
                  : isPortrait
                    ? 'bottom-[12%]'
                    : 'bottom-3'
            }`}
          >
            <div
              className={`text-center max-w-full ${
                settings.visualStyle === 'flashcard'
                  ? 'bg-white/95 text-slate-900 rounded-lg px-2.5 py-2'
                  : settings.visualStyle === 'outline'
                    ? '[text-shadow:_0_2px_4px_rgba(0,0,0,0.95)]'
                    : 'bg-slate-950/85 text-white rounded-lg px-2.5 py-2'
              }`}
            >
              {settings.showThai && (
                <p
                  className={`font-thai font-bold mb-1 ${
                    settings.fontSize === 'sm'
                      ? 'text-xs'
                      : settings.fontSize === 'lg'
                        ? 'text-base'
                        : 'text-sm'
                  }`}
                >
                  มะม่วงกิโลละเท่าไหร่
                </p>
              )}

              {settings.showRoman && settings.showMeaning ? (
                <div>
                  <div className="flex flex-wrap items-stretch justify-center gap-1">
                    <div
                      className={`px-2 py-1 rounded-md border text-center ${
                        settings.visualStyle === 'flashcard'
                          ? 'bg-teal-700 border-teal-800 text-white'
                          : 'bg-teal-500/30 border-teal-300 text-white'
                      }`}
                    >
                      <div className="font-myanmar text-[11px] font-bold">မ-မွန့်</div>
                      <div className="font-myanmar text-[10px] text-amber-200 font-semibold">
                        သရက်သီး
                      </div>
                    </div>
                    <div
                      className={`px-2 py-1 rounded-md border text-center ${
                        settings.visualStyle === 'flashcard'
                          ? 'bg-slate-100 border-slate-200 text-slate-700'
                          : 'bg-slate-900/65 border-white/15 text-slate-200'
                      }`}
                    >
                      <div className="font-myanmar text-[11px] font-bold">ထောက်-ရိုင်</div>
                      <div
                        className={`font-myanmar text-[10px] ${
                          settings.visualStyle === 'flashcard'
                            ? 'text-slate-500'
                            : 'text-amber-200/75'
                        }`}
                      >
                        ဘယ်လောက်လဲ
                      </div>
                    </div>
                  </div>
                  <p
                    className={`font-myanmar text-[11px] font-medium mt-1.5 pt-1 border-t ${
                      settings.visualStyle === 'flashcard'
                        ? 'border-slate-200 text-amber-800'
                        : 'border-white/15 text-amber-200'
                    }`}
                  >
                    သရက်သီး တစ်ကီလို ဘယ်လောက်လဲ
                  </p>
                </div>
              ) : (
                <>
                  {settings.showRoman && (
                    <p
                      className={`font-myanmar mt-0.5 font-bold ${
                        settings.visualStyle === 'flashcard' ? 'text-slate-900' : 'text-white'
                      } ${settings.fontSize === 'lg' ? 'text-sm' : 'text-xs'}`}
                    >
                      မ-မွန့် ကီ-လို-လ ထောက်-ရိုင်
                    </p>
                  )}
                  {settings.showMeaning && (
                    <p
                      className={`font-myanmar text-xs mt-1 ${
                        settings.visualStyle === 'flashcard' ? 'text-amber-700' : 'text-amber-200'
                      }`}
                    >
                      သရက်သီး တစ်ကီလို ဘယ်လောက်လဲ
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
