import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { api } from '../api/client';

export default function DataExplorerTab({
  datasets,
  selectedDatasetId,
  analytics,
  onSelectDataset,
  onDatasetsChanged,
}) {
  const fileInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [customName, setCustomName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadNotes, setUploadNotes] = useState([]);
  const [uploadSuccess, setUploadSuccess] = useState('');

  // Table state
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [otFilter, setOtFilter] = useState('all');
  const [attrFilter, setAttrFilter] = useState('all');
  const [sortBy, setSortBy] = useState('id');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [rowsData, setRowsData] = useState({ total: 0, items: [], page: 1, page_size: 20 });
  const [loadingRows, setLoadingRows] = useState(false);

  const departments = (analytics?.by_department || []).map((d) => d.group);

  const fetchEmployees = async () => {
    if (!selectedDatasetId) return;
    setLoadingRows(true);
    try {
      const res = await api.getEmployees(selectedDatasetId, {
        search,
        department: deptFilter,
        overtime: otFilter,
        attrition: attrFilter,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: 20,
      });
      setRowsData(res);
    } catch {
      // handled gracefully
    } finally {
      setLoadingRows(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [selectedDatasetId, search, deptFilter, otFilter, attrFilter]);

  useEffect(() => {
    fetchEmployees();
  }, [selectedDatasetId, search, deptFilter, otFilter, attrFilter, sortBy, sortDir, page]);

  const handleFile = async (file) => {
    if (!file) return;
    setUploadError('');
    setUploadSuccess('');
    setUploadNotes([]);
    setUploading(true);
    try {
      const res = await api.uploadDataset(file, customName);
      setCustomName('');
      setUploadNotes(res.notes || []);
      setUploadSuccess(`Uploaded "${res.dataset.name}" (${res.dataset.row_count} valid employees).`);
      await onDatasetsChanged(res.dataset.id);
    } catch (err) {
      setUploadError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLoadSample = async () => {
    setUploadError('');
    setUploadSuccess('');
    setUploadNotes([]);
    setUploading(true);
    try {
      const res = await api.loadSampleDataset();
      setUploadSuccess(`Loaded sample dataset (${res.dataset.row_count} employees).`);
      await onDatasetsChanged(res.dataset.id);
    } catch (err) {
      setUploadError(err.message || 'Failed to load sample dataset.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (datasets.length <= 1) {
      setUploadError('Keep at least one dataset in your workspace.');
      return;
    }
    try {
      await api.deleteDataset(id);
      const remaining = datasets.filter((d) => d.id !== id);
      await onDatasetsChanged(remaining[0]?.id || null);
    } catch (err) {
      setUploadError(err.message || 'Could not delete dataset.');
    }
  };

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const totalPages = Math.max(1, Math.ceil((rowsData.total || 0) / (rowsData.page_size || 20)));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Dataset Upload &amp; Employee Explorer
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Upload CSV or Excel employee files, inspect cleaning notes, and search real records in SQLite
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => api.downloadFile('/api/datasets/template', 'employee_attrition_template.csv')}
            className="btn-secondary text-xs"
          >
            <Download className="w-4 h-4 text-blue-500" />
            <span>Download CSV Template</span>
          </button>
          <button onClick={handleLoadSample} disabled={uploading} className="btn-secondary text-xs">
            <Sparkles className="w-4 h-4 text-violet-500" />
            <span>Load Sample (210 rows)</span>
          </button>
        </div>
      </div>

      {/* Upload + Saved Datasets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-indigo-500" />
              <span>Upload CSV / Excel Dataset</span>
            </h3>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Supports .csv, .xlsx, .xls
            </span>
          </div>

          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Optional dataset label (e.g. Q4 Engineering & Sales)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition ${
              dragActive
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500/60 bg-slate-50/50 dark:bg-slate-950/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <FileSpreadsheet className="w-10 h-10 mx-auto text-indigo-500 mb-2" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {uploading ? 'Validating & scoring dataset...' : 'Drop your CSV or Excel file here, or click to browse'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              Required columns:{' '}
              <code className="text-indigo-500">
                emp_id, department, years_at_company, monthly_income, overtime, job_satisfaction, attrition
              </code>
            </p>
          </div>

          {uploadError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadSuccess && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadSuccess}</span>
            </div>
          )}

          {uploadNotes.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300 space-y-1">
              {uploadNotes.map((n, i) => (
                <div key={i}>• {n}</div>
              ))}
            </div>
          )}
        </div>

        {/* Saved Datasets List */}
        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
            <Database className="w-5 h-5 text-violet-500" />
            <span>Saved Datasets ({datasets.length})</span>
          </h3>
          <div className="space-y-2.5 overflow-y-auto max-h-72 pr-1">
            {datasets.map((ds) => {
              const active = ds.id === selectedDatasetId;
              return (
                <div
                  key={ds.id}
                  onClick={() => onSelectDataset(ds.id)}
                  className={`cursor-pointer rounded-xl border p-3.5 flex items-center justify-between gap-3 transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{ds.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {ds.row_count} rows · {ds.department_count} depts · {ds.attrition_rate_pct}% attrition
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{ds.created_at}</div>
                  </div>
                  {datasets.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(ds.id);
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition shrink-0"
                      title="Delete dataset"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Employee Data Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search emp_id or department..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={otFilter}
              onChange={(e) => setOtFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="all">Overtime: All</option>
              <option value="Yes">Overtime: Yes</option>
              <option value="No">Overtime: No</option>
            </select>

            <select
              value={attrFilter}
              onChange={(e) => setAttrFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="all">Attrition: All</option>
              <option value="Yes">Attrition: Left (Yes)</option>
              <option value="No">Attrition: Stayed (No)</option>
            </select>

            {(search || deptFilter !== 'all' || otFilter !== 'all' || attrFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDeptFilter('all');
                  setOtFilter('all');
                  setAttrFilter('all');
                }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/90 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                {[
                  ['emp_id', 'Emp ID'],
                  ['department', 'Department'],
                  ['years_at_company', 'Tenure (Yrs)'],
                  ['monthly_income', 'Monthly Income'],
                  ['overtime', 'Overtime'],
                  ['job_satisfaction', 'Satisfaction'],
                  ['attrition', 'Attrition'],
                  ['risk_score', 'ML Risk Score'],
                ].map(([key, label]) => (
                  <th
                    key={key}
                    onClick={() => toggleSort(key)}
                    className="px-4 py-3.5 font-semibold cursor-pointer hover:text-indigo-500 select-none"
                  >
                    {label} {sortBy === key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loadingRows ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                    Loading employee records...
                  </td>
                </tr>
              ) : rowsData.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                    No matching employee rows found.
                  </td>
                </tr>
              ) : (
                rowsData.items.map((r) => (
                  <tr key={r.id || r.emp_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {r.emp_id}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{r.department}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{r.years_at_company}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      ${Number(r.monthly_income).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          r.overtime === 'Yes'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {r.overtime}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{r.job_satisfaction} / 4</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          r.attrition === 'Yes'
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {r.attrition}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              r.risk_score >= 60
                                ? 'bg-rose-500'
                                : r.risk_score >= 35
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(4, r.risk_score))}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {r.risk_score}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {rowsData.items.length} of {rowsData.total} employees
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary !py-1.5 !px-3 text-xs"
            >
              Prev
            </button>
            <span>
              Page {page} / {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary !py-1.5 !px-3 text-xs"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
