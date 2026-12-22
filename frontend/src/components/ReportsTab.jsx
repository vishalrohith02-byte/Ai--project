import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Printer,
} from 'lucide-react';
import { api } from '../api/client';

export default function ReportsTab({ dataset, analytics, latestReport, onNavigate }) {
  const [history, setHistory] = useState([]);
  const [downloading, setDownloading] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!dataset?.id) return;
    api
      .listAiReports(dataset.id)
      .then((res) => setHistory(res.reports || []))
      .catch(() => setHistory([]));
  }, [dataset?.id, latestReport?.id]);

  const handleDownload = async (type) => {
    if (!dataset?.id) return;
    setError('');
    setDownloading(type);
    try {
      if (type === 'pdf') {
        await api.downloadFile(`/api/reports/${dataset.id}/pdf`, `HR_Attrition_Report_${dataset.id}.pdf`);
      } else if (type === 'csv') {
        await api.downloadFile(`/api/reports/${dataset.id}/csv`, `HR_Attrition_Summary_${dataset.id}.csv`);
      } else if (type === 'employees') {
        await api.downloadFile(`/api/reports/${dataset.id}/employees-csv`, `HR_Employees_Risk_${dataset.id}.csv`);
      } else if (type === 'txt') {
        await api.downloadFile(`/api/reports/${dataset.id}/txt`, `HR_Briefing_${dataset.id}.txt`);
      }
    } catch (err) {
      setError(err.message || 'Download failed.');
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Reports &amp; Executive Exports
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Download board-ready PDF reports, aggregated summary CSVs, and scored employee exports for{' '}
          <span className="font-semibold text-slate-700 dark:text-slate-200">{dataset?.name}</span>
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-500">
          {error}
        </div>
      )}

      {/* Export Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="kpi-card flex flex-col justify-between gap-4">
          <div>
            <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500 w-fit">
              <Printer className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-3">Executive PDF Report</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Formatted multi-section report with KPIs, department table, and Groq AI briefing + actions.
            </p>
          </div>
          <button
            onClick={() => handleDownload('pdf')}
            disabled={downloading === 'pdf'}
            className="btn-primary w-full"
          >
            <Download className="w-4 h-4" />
            <span>{downloading === 'pdf' ? 'Building PDF...' : 'Download PDF'}</span>
          </button>
        </div>

        <div className="kpi-card flex flex-col justify-between gap-4">
          <div>
            <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-500 w-fit">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-3">Analytics Summary CSV</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Department, overtime, satisfaction, tenure, income bands, and AI recommendations in CSV.
            </p>
          </div>
          <button
            onClick={() => handleDownload('csv')}
            disabled={downloading === 'csv'}
            className="btn-secondary w-full"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            <span>{downloading === 'csv' ? 'Exporting...' : 'Download Summary CSV'}</span>
          </button>
        </div>

        <div className="kpi-card flex flex-col justify-between gap-4">
          <div>
            <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-500 w-fit">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-3">Scored Employees CSV</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Full cleaned workforce table including computed logistic regression attrition risk scores.
            </p>
          </div>
          <button
            onClick={() => handleDownload('employees')}
            disabled={downloading === 'employees'}
            className="btn-secondary w-full"
          >
            <Download className="w-4 h-4 text-indigo-500" />
            <span>{downloading === 'employees' ? 'Exporting...' : 'Download Employees CSV'}</span>
          </button>
        </div>

        <div className="kpi-card flex flex-col justify-between gap-4">
          <div>
            <div className="p-3 rounded-2xl bg-violet-500/10 text-violet-500 w-fit">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-3">AI Briefing (.txt)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Lightweight plain-text executive briefing and retention action checklist from Groq.
            </p>
          </div>
          {latestReport ? (
            <button
              onClick={() => handleDownload('txt')}
              disabled={downloading === 'txt'}
              className="btn-secondary w-full"
            >
              <Download className="w-4 h-4 text-violet-500" />
              <span>{downloading === 'txt' ? 'Exporting...' : 'Download Briefing TXT'}</span>
            </button>
          ) : (
            <button
              onClick={() => onNavigate?.('ai')}
              className="btn-secondary w-full"
            >
              <FileText className="w-4 h-4 text-violet-500" />
              <span>Generate AI Briefing First</span>
            </button>
          )}
        </div>
      </div>

      {/* Saved Report History */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <History className="w-5 h-5 text-indigo-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Saved AI Report History ({history.length})
          </h3>
        </div>
        {history.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
            No AI reports saved for this dataset yet. Generate one in the Groq AI Insights tab.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {history.map((rep) => (
              <div key={rep.id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                      {rep.model_used}
                    </span>
                    <span className="text-xs text-slate-500">Prompt {rep.prompt_version}</span>
                    {rep.verified && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">{rep.created_at}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {rep.briefing}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Preview Summary */}
      {analytics && (
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
            Included Statistical Scope
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-slate-500">Headcount</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{analytics.overall.employees}</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-slate-500">Attrition Rate</div>
              <div className="text-base font-bold text-rose-500">{analytics.overall.attrition_rate_pct}%</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-slate-500">Departments</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{analytics.by_department.length}</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-slate-500">AI Reports Saved</div>
              <div className="text-base font-bold text-indigo-500">{history.length}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
