import { ChevronDown, Download, KeyRound, Menu, Moon, Sun, UploadCloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Header({
  datasets,
  selectedDatasetId,
  onSelectDataset,
  onOpenMobileMenu,
  onOpenSettings,
  onGoToUpload,
  onQuickDownloadPdf,
}) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative">
            <select
              value={selectedDatasetId || ''}
              onChange={(e) => onSelectDataset(Number(e.target.value))}
              aria-label="Select active employee dataset"
              className="appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-3.5 pr-9 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none max-w-[230px] sm:max-w-xs truncate"
            >
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.name} ({ds.row_count} rows · {ds.attrition_rate_pct}%)
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onGoToUpload}
            className="btn-secondary !py-2 !px-3 text-xs hidden sm:inline-flex"
          >
            <UploadCloud className="w-4 h-4 text-blue-500" />
            <span>Upload CSV</span>
          </button>

          {selectedDatasetId && (
            <button
              onClick={onQuickDownloadPdf}
              className="btn-secondary !py-2 !px-3 text-xs hidden md:inline-flex"
              title="Download Executive PDF Report"
            >
              <Download className="w-4 h-4 text-violet-500" />
              <span>Export PDF</span>
            </button>
          )}

          <button
            onClick={onOpenSettings}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              user?.has_groq_api_key
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15'
            }`}
            title="Configure Groq API key and model"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">
              {user?.has_groq_api_key ? 'Groq Connected' : 'Set Groq Key'}
            </span>
          </button>

          <button
            onClick={toggleTheme}
            aria-label="Toggle dark/light theme"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
          </button>
        </div>
      </div>
    </header>
  );
}
