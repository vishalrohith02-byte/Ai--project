import { AlertTriangle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function DeptTooltip({ active, payload, label, prefix = '', suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-xl text-xs">
      <div className="font-bold text-slate-900 dark:text-white mb-1">{label}</div>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name}:
          </span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {entry.value !== null && entry.value !== undefined
              ? `${prefix}${typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}${suffix}`
              : '—'}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function DepartmentTab({ analytics }) {
  if (!analytics) return null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Department &amp; Compensation Analytics
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Compare headcount retention, overtime concentration, salary quartiles, and ML risk scores across departments
        </p>
      </div>

      {/* Charts Row 1: Headcount Stayed vs Left + OT Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Department Headcount: Stayed vs Left</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Volume of retained employees versus departures in each department
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.by_department} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip content={<DeptTooltip suffix=" emp" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="stayed" name="Stayed" stackId="a" fill="#3b82f6" />
                <Bar dataKey="left" name="Left" stackId="a" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Overtime vs Non-Overtime by Department</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Attrition rate (%) comparing overtime vs standard hours inside each team
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.dept_overtime_matrix} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis unit="%" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip content={<DeptTooltip suffix="%" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="overtime_yes_rate" name="Overtime = Yes" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="overtime_no_rate" name="Overtime = No" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Avg Monthly Income: Stayed vs Left</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Average compensation comparison within each department
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.income_comparison} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip content={<DeptTooltip prefix="$" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="avg_income_stayed" name="Stayed" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="avg_income_left" name="Left" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Attrition by Monthly Income Quartile</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Turnover rate across dynamic dataset salary brackets
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.by_income} margin={{ top: 8, right: 12, left: -10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis unit="%" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip content={<DeptTooltip suffix="%" />} />
                <Bar dataKey="attrition_rate_pct" name="Attrition Rate" fill="#6366f1" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Department Metrics Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Department Metrics Matrix</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/90 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Department</th>
                <th className="px-4 py-3.5 font-semibold">Headcount</th>
                <th className="px-4 py-3.5 font-semibold">Left</th>
                <th className="px-4 py-3.5 font-semibold">Attrition %</th>
                <th className="px-4 py-3.5 font-semibold">Overtime %</th>
                <th className="px-4 py-3.5 font-semibold">Avg Income</th>
                <th className="px-4 py-3.5 font-semibold">Avg Tenure</th>
                <th className="px-4 py-3.5 font-semibold">Avg Risk Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {analytics.by_department.map((row) => (
                <tr key={row.group} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{row.group}</span>
                    {row.low_sample && (
                      <span
                        title="Fewer than 5 employees"
                        className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Low sample
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{row.employees}</td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{row.left}</td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        row.attrition_rate_pct >= 25
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : row.attrition_rate_pct >= 12
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {row.attrition_rate_pct}%
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{row.overtime_pct}%</td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">${row.avg_income.toLocaleString()}</td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{row.avg_tenure} yrs</td>
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {row.avg_risk_score}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Department x Overtime Cross-Tab */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Department x Overtime Attrition Cross-Tab</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Compare attrition rates within each department for overtime vs non-overtime staff</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/90 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Overtime = Yes (Left / Total)</th>
                <th className="px-4 py-3 font-semibold">OT Yes Rate</th>
                <th className="px-4 py-3 font-semibold">Overtime = No (Left / Total)</th>
                <th className="px-4 py-3 font-semibold">OT No Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {analytics.dept_overtime_matrix.map((row) => (
                <tr key={row.department} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{row.department}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {row.overtime_yes_left} / {row.overtime_yes_total}
                  </td>
                  <td className="px-4 py-3 font-semibold text-rose-500">
                    {row.overtime_yes_rate !== null ? `${row.overtime_yes_rate}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {row.overtime_no_left} / {row.overtime_no_total}
                  </td>
                  <td className="px-4 py-3 font-semibold text-emerald-500">
                    {row.overtime_no_rate !== null ? `${row.overtime_no_rate}%` : '—'}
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
