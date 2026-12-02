import {ActiveTab} from '../types/editor';
import {UIStrings} from '../i18n/translations';

interface HeaderProps {
  strings: UIStrings;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onLoadSample: () => void;
  onOpenExport: () => void;
  canExport: boolean;
}

export function Header({
  strings,
  activeTab,
  onSelectTab,
  onLoadSample,
  onOpenExport,
  canExport,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('editor')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
        >
          PhasaCut
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onSelectTab('editor')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeTab === 'editor'
                ? 'border-teal-600 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {strings.navEditor}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('styling')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeTab === 'styling'
                ? 'border-teal-600 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {strings.navStyling}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('guide')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeTab === 'guide'
                ? 'border-teal-600 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {strings.navGuide}
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            className="py-1 whitespace-nowrap shrink-0 text-slate-600 hover:text-teal-700 border-b-2 border-transparent transition-colors"
          >
            {strings.navSample}
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenExport}
            disabled={!canExport}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-teal-700 text-white hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            {strings.exportVideo}
          </button>
        </div>
      </div>
    </header>
  );
}
