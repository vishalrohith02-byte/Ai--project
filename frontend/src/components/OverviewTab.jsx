import {
  AlertTriangle,
  Clock,
  DollarSign,
  Download,
  HeartHandshake,
  TrendingDown,
  UserMinus,
  Users,
  Sparkles,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const DEPT_COLORS = ['#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];

function CustomTooltip({ active, payload, label, suffix = '%' }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-xl text-xs">
      <div className="font-bold text-slate-900 dark:text-white mb-1">{item.label || label}</div>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
          <span>{entry.name}:</span>
          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
            {entry.value}
            {suffix}
          </span>
        </div>
      ))}
      {item.employees !== undefined && (
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 border-t border-slate-100 dark:border-slate-800 pt-1">
          {item.left} left of {item.employees} employees
          {item.low_sample ? ' (low sample < 5)' : ''}
        </div>
      )}
    </div>
  );
}

export default function OverviewTab({ dataset, analytics, onNavigate, onQuickDownloadPdf }) {
  if (!analytics) return null;
  const o = analytics.overall;

  const retentionPie = [
    { name: 'Retained Employees', value: o.stayed, color: '#3b82f6' },
    { name: 'Employees Left', value: o.left, color: '#f43f5e' },
  ];

  const reliableDepts = analytics.by_department.filter((d) => !d.low_sample);
  const highestDept = reliableDepts[0] || analytics.by_department[0];
  const otYes = analytics.by_overtime.find((r) => r.group === 'Yes');
  const otNo = analytics.by_overtime.find((r) => r.group === 'No');
  const worstSat = [...analytics.by_job_satisfaction].sort(
    (a, b) => b.attrition_rate_pct - a.attrition_rate_pct
  )[0];

  const kpis = [
    {
      label: 'Total Employees',
      value: o.employees.toLocaleString(),
      sub: `${dataset?.department_count || analytics.by_department.length} departments`,
      icon: Users,
      accent: 'text-indigo-500 bg-indigo-500/10',
    },
    {
      label: 'Employees Left',
      value: o.left.toLocaleString(),
      sub: `${o.stayed.toLocaleString()} retained`,
      icon: UserMinus,
      accent: 'text-rose-500 bg-rose-500/10',
    },
    {
      label: 'Overall Attrition Rate',
      value: `${o.attrition_rate_pct}%`,
      sub: `${o.high_risk_count} scored high risk (>=60%)`,
      icon: TrendingDown,
      accent: 'text-amber-500 bg-amber-500/10',
    },
    {
      label: 'Avg Monthly Income',
      value: `$${o.avg_monthly_income.toLocaleString()}`,
      sub: `Median $${o.median_monthly_income.toLocaleString()}`,
      icon: DollarSign,
      accent: 'text-emerald-500 bg-emerald-500/10',
    },
    {
      label: 'Avg Tenure',
      value: `${o.avg_years_at_company} yrs`,
      sub: `Overtime share: ${o.overtime_pct}%`,
      icon: Clock,
      accent: 'text-cyan-500 bg-cyan-500/10',
    },
    {
      label: 'Avg Job Satisfaction',
      value: `${o.avg_job_satisfaction} / 4`,
      sub: 'Scale 1 (Low) - 4 (High)',
      icon: HeartHandshake,
      accent: 'text-violet-500 bg-violet-500/10',
    },
  ];

  const hasLowSample = analytics.by_department.some((d) => d.low_sample);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Workforce Attrition Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time statistical metrics computed from <span className="font-semibold text-slate-700 dark:text-slate-200">{dataset?.filename}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={() => onNavigate('reports')} className="btn-secondary">
            <Download className="w-4 h-4 text-blue-500" />
            <span>Reports</span>
          </button>
          <button onClick={() => onNavigate('ai')} className="btn-primary">
            <Sparkles className="w-4 h-4" />
            <span>AI Recommendations</span>
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="kpi-card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                    {kpi.value}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{kpi.sub}</p>
                </div>
                <div className={`p-3 rounded-2xl ${kpi.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {hasLowSample && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <div>
            <span className="font-semibold">Low-sample alert:</span> One or more departments have fewer than 5 employees (
            {analytics.by_department.filter((d) => d.low_sample).map((d) => `${d.group}: ${d.employees}`).join(', ')}).
            Their percentage rates are volatile and flagged as unreliable.
          </div>
        </div>
      )}

      {/* Key Drivers Quick Highlight Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => onNavigate('departments')}
          className="text-left glass-card rounded-2xl p-4 border-l-4 border-l-blue-500 hover:border-blue-400/60 transition"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Highest Attrition Dept
          </div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
            {highestDept?.group || '—'} · {highestDept?.attrition_rate_pct ?? 0}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {highestDept?.left ?? 0} departed out of {highestDept?.employees ?? 0} employees
          </div>
        </button>

        <button
          onClick={() => onNavigate('satisfaction')}
          className="text-left glass-card rounded-2xl p-4 border-l-4 border-l-violet-500 hover:border-violet-400/60 transition"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
            Overtime Attrition Gap
          </div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
            {otYes?.attrition_rate_pct ?? 0}% vs {otNo?.attrition_rate_pct ?? 0}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Overtime Yes ({otYes?.left ?? 0}/{otYes?.employees ?? 0}) vs No ({otNo?.left ?? 0}/{otNo?.employees ?? 0})
          </div>
        </button>

        <button
          onClick={() => onNavigate('satisfaction')}
          className="text-left glass-card rounded-2xl p-4 border-l-4 border-l-indigo-500 hover:border-indigo-400/60 transition"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Peak Risk Satisfaction Tier
          </div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
            {worstSat?.label || `Level ${worstSat?.group}`} · {worstSat?.attrition_rate_pct ?? 0}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {worstSat?.left ?? 0} departed out of {worstSat?.employees ?? 0} employees
          </div>
        </button>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Attrition Rate by Department (%)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Sorted highest to lowest across active teams (amber = low sample)</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.by_department} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis unit="%" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="attrition_rate_pct" name="Attrition Rate" radius={[8, 8, 0, 0]}>
                  {analytics.by_department.map((entry, idx) => (
                    <Cell
                      key={entry.group}
                      fill={entry.low_sample ? '#f59e0b' : DEPT_COLORS[idx % DEPT_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col">
          <div className="mb-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Workforce Retention Split</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Active retained employees vs total departures</p>
          </div>
          <div className="h-64 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={retentionPie}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={4}
                >
                  {retentionPie.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip suffix=" emp" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 1b: Overtime & Job Satisfaction */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Overtime Impact on Attrition</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Employees working overtime vs standard hours</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.by_overtime} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="group" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis unit="%" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="attrition_rate_pct" name="Attrition Rate" radius={[10, 10, 0, 0]} barSize={64}>
                  {analytics.by_overtime.map((entry) => (
                    <Cell key={entry.group} fill={entry.group === 'Yes' ? '#f43f5e' : '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Attrition by Job Satisfaction (1-4)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Lower satisfaction bands typically coincide with higher turnover</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.by_job_satisfaction} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="satGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis unit="%" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="attrition_rate_pct"
                  name="Attrition Rate"
                  stroke="#8b5cf6"
                  strokeWidth={2.5}
                  fill="url(#satGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Tenure + Income */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Attrition by Tenure Band</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Years at company segmented across retention cohorts</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.by_tenure} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis unit="%" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="attrition_rate_pct" name="Attrition Rate" fill="#3b82f6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Attrition by Salary Quartile</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Dynamic monthly income bands computed from this dataset</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.by_income} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis unit="%" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="attrition_rate_pct" name="Attrition Rate" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ML Feature Drivers */}
      {analytics.feature_drivers?.length > 0 && (
        <div className="glass-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Statistical Attrition Drivers (Logistic Regression Weights)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Standardized model coefficients fitted on this dataset (positive increases predicted attrition risk, negative reduces risk)
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {analytics.feature_drivers.map((drv) => {
              const up = drv.coefficient > 0;
              return (
                <div
                  key={drv.feature}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5"
                >
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">{drv.feature}</div>
                  <div className="flex items-center justify-between mt-2">
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        up
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {up ? 'Higher Risk' : 'Protective'}
                    </span>
                    <span className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                      {drv.coefficient > 0 ? `+${drv.coefficient}` : drv.coefficient}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
