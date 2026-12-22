import {
  AlertTriangle,
  Clock,
  Flame,
  HeartHandshake,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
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

function ThemeTooltip({ active, payload, label, suffix = '%' }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-xl text-xs">
      <div className="font-bold text-slate-900 dark:text-white mb-1">{row?.label || label}</div>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name}:
          </span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {entry.value !== null && entry.value !== undefined ? `${entry.value}${suffix}` : '—'}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function SatisfactionOvertimeTab({ analytics }) {
  if (!analytics) return null;

  const otYes = analytics.by_overtime.find((r) => r.group === 'Yes') || {
    employees: 0,
    left: 0,
    stayed: 0,
    attrition_rate_pct: 0,
    avg_income: 0,
    avg_satisfaction: 0,
    avg_tenure: 0,
  };
  const otNo = analytics.by_overtime.find((r) => r.group === 'No') || {
    employees: 0,
    left: 0,
    stayed: 0,
    attrition_rate_pct: 0,
    avg_income: 0,
    avg_satisfaction: 0,
    avg_tenure: 0,
  };

  const otRatio =
    otNo.attrition_rate_pct > 0
      ? (otYes.attrition_rate_pct / otNo.attrition_rate_pct).toFixed(1)
      : otYes.attrition_rate_pct > 0
      ? 'High'
      : '1.0';

  const lowSatRows = analytics.by_job_satisfaction.filter((r) => Number(r.group) <= 2);
  const lowSatTotal = lowSatRows.reduce((acc, r) => acc + r.employees, 0);
  const lowSatLeft = lowSatRows.reduce((acc, r) => acc + r.left, 0);
  const lowSatRate = lowSatTotal > 0 ? ((lowSatLeft / lowSatTotal) * 100).toFixed(1) : '0.0';

  const highSatRows = analytics.by_job_satisfaction.filter((r) => Number(r.group) >= 3);
  const highSatTotal = highSatRows.reduce((acc, r) => acc + r.employees, 0);
  const highSatLeft = highSatRows.reduce((acc, r) => acc + r.left, 0);
  const highSatRate = highSatTotal > 0 ? ((highSatLeft / highSatTotal) * 100).toFixed(1) : '0.0';

  const otPieData = [
    { name: 'Overtime: Yes', value: otYes.employees, color: '#8b5cf6' },
    { name: 'Overtime: No', value: otNo.employees, color: '#3b82f6' },
  ];

  const satOtMatrix = analytics.satisfaction_overtime_matrix || [];

  const rateBadgeClass = (rate) => {
    if (rate >= 25) return 'bg-rose-500/15 text-rose-600 dark:text-rose-400';
    if (rate >= 12) return 'bg-amber-500/15 text-amber-600 dark:text-amber-400';
    return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Employee Satisfaction &amp; Overtime Analysis
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Examine how overtime workload and job satisfaction scores jointly coincide with employee turnover
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="kpi-card">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Overtime = Yes Rate
              </p>
              <p className="text-3xl font-extrabold text-rose-500 mt-1.5">{otYes.attrition_rate_pct}%</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {otYes.left} left of {otYes.employees} employees
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500">
              <Flame className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Overtime = No Rate
              </p>
              <p className="text-3xl font-extrabold text-emerald-500 mt-1.5">{otNo.attrition_rate_pct}%</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {otNo.left} left of {otNo.employees} employees
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-500">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Low Satisfaction (1–2)
              </p>
              <p className="text-3xl font-extrabold text-violet-500 mt-1.5">{lowSatRate}%</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lowSatLeft} left of {lowSatTotal} staff
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-violet-500/10 text-violet-500">
              <HeartHandshake className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Overtime Risk Multiplier
              </p>
              <p className="text-3xl font-extrabold text-blue-600 dark:text-blue-400 mt-1.5">
                {otRatio === 'High' ? 'High' : `${otRatio}x`}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                vs High Sat (3–4): {highSatRate}%
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-500">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Satisfaction × Overtime Attrition Rate (%)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Attrition rate comparing overtime vs standard-hour employees inside each satisfaction tier
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={satOtMatrix} margin={{ top: 8, right: 16, left: -10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis unit="%" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip content={<ThemeTooltip suffix="%" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="overtime_yes_rate" name="Overtime = Yes" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="overtime_no_rate" name="Overtime = No" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 glass-card rounded-2xl p-5 flex flex-col">
          <div className="mb-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Overtime Share</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribution of total workforce by overtime status
            </p>
          </div>
          <div className="h-56 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={otPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {otPieData.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip content={<ThemeTooltip suffix=" emp" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-2.5">
              <div className="text-slate-500">OT Yes Avg Tenure</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {otYes.avg_tenure ?? '—'} yrs
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-2.5">
              <div className="text-slate-500">OT No Avg Tenure</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {otNo.avg_tenure ?? '—'} yrs
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Headcount Stack by Satisfaction + Overtime Cohort Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Stayed vs Left by Job Satisfaction
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Absolute headcount breakdown across satisfaction levels 1 (Low) through 4 (High)
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.by_job_satisfaction} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip content={<ThemeTooltip suffix=" employees" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="stayed" name="Stayed" stackId="a" fill="#6366f1" radius={[0, 0, 0, 0]} />
                <Bar dataKey="left" name="Left" stackId="a" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-500" />
              <span>Overtime Cohort Snapshot</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Side-by-side average metrics for overtime vs non-overtime staff
            </p>
          </div>

          <div className="space-y-3">
            {[
              { title: 'Overtime = Yes', data: otYes, accent: 'border-violet-500/30 bg-violet-500/5' },
              { title: 'Overtime = No', data: otNo, accent: 'border-blue-500/30 bg-blue-500/5' },
            ].map((item) => (
              <div key={item.title} className={`rounded-2xl border p-4 ${item.accent}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${rateBadgeClass(item.data.attrition_rate_pct)}`}>
                    {item.data.attrition_rate_pct}% attrition
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Avg Income</div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      ${Number(item.data.avg_income || 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Avg Satisfaction</div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {item.data.avg_satisfaction ?? '—'} / 4
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Headcount</div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {item.data.employees} ({item.data.left} left)
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            <span>
              Associations highlight priority areas for pulse surveys and workload balancing; correlation does not prove causation.
            </span>
          </div>
        </div>
      </div>

      {/* Detailed Matrix Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Satisfaction × Overtime Attrition Matrix
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/90 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Satisfaction Tier</th>
                <th className="px-4 py-3 font-semibold">Total Employees</th>
                <th className="px-4 py-3 font-semibold">Overall Attrition</th>
                <th className="px-4 py-3 font-semibold">OT Yes (Left / Total)</th>
                <th className="px-4 py-3 font-semibold">OT Yes Rate</th>
                <th className="px-4 py-3 font-semibold">OT No (Left / Total)</th>
                <th className="px-4 py-3 font-semibold">OT No Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {satOtMatrix.map((row) => (
                <tr key={row.level} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">{row.label}</td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{row.employees}</td>
                  <td className="px-4 py-3.5">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${rateBadgeClass(row.overall_rate)}`}>
                      {row.overall_rate}%
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                    {row.overtime_yes_left} / {row.overtime_yes_total}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${rateBadgeClass(row.overtime_yes_rate)}`}>
                      {row.overtime_yes_rate}%
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                    {row.overtime_no_left} / {row.overtime_no_total}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${rateBadgeClass(row.overtime_no_rate)}`}>
                      {row.overtime_no_rate}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
