import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { FileCheck2, AlertTriangle } from 'lucide-react';

const CATEGORY_COLORS = {
  'Hidden Fees': '#6366f1', // indigo-500
  'Auto-Renewal': '#10b981', // emerald-500
  'Liability Trap': '#f59e0b', // amber-500
  'Termination Penalty': '#ef4444', // red-500
};

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.12, delayChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

/**
 * AnalyticsDashboard
 *
 * @param {Array} contracts - array of contract rows from Supabase, shape:
 *   { id, contract_name, status, risk_score, risk_level, created_at }
 * @param {Array} flaggedRisks - array of flagged_risks rows across all contracts, shape:
 *   { id, contract_id, category, severity }
 */
export default function AnalyticsDashboard({ contracts = [], flaggedRisks = [] }) {
  const totalAudited = contracts.length;

  const activeHighRiskAlerts = useMemo(
    () => flaggedRisks.filter((r) => r.severity === 'High').length,
    [flaggedRisks]
  );

  const categoryBreakdown = useMemo(() => {
    const counts = {};
    for (const risk of flaggedRisks) {
      counts[risk.category] = (counts[risk.category] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [flaggedRisks]);

  const riskTrend = useMemo(() => {
    // Group contracts by month, taking the average risk_score per month.
    const buckets = {};
    for (const contract of contracts) {
      const date = new Date(contract.created_at);
      const label = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      if (!buckets[label]) buckets[label] = { label, total: 0, count: 0, timestamp: date.getTime() };
      buckets[label].total += contract.risk_score || 0;
      buckets[label].count += 1;
    }
    return Object.values(buckets)
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((b) => ({ month: b.label, avgRiskScore: Math.round(b.total / b.count) }));
  }, [contracts]);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="w-full max-w-6xl mx-auto space-y-6"
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <motion.div
          variants={itemVariants}
          className="relative overflow-hidden rounded-2xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl p-6"
        >
          <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-sm">Total Contracts Audited</p>
              <p className="text-3xl font-bold text-slate-100 mt-2">{totalAudited}</p>
            </div>
            <div className="rounded-xl bg-indigo-500/10 border border-indigo-400/20 p-3">
              <FileCheck2 className="h-6 w-6 text-indigo-300" strokeWidth={1.6} />
            </div>
          </div>
        </motion.div>

        <motion.div
          variants={itemVariants}
          className="relative overflow-hidden rounded-2xl border border-red-400/20 bg-white/[0.03] backdrop-blur-xl p-6"
        >
          <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-red-500/15 blur-3xl" />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-sm">Active High-Risk Alerts</p>
              <p className="text-3xl font-bold text-slate-100 mt-2">{activeHighRiskAlerts}</p>
            </div>
            <div className="rounded-xl bg-red-500/10 border border-red-400/20 p-3">
              <AlertTriangle className="h-6 w-6 text-red-300" strokeWidth={1.6} />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Pie chart: risk category breakdown */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-2 rounded-2xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl p-6"
        >
          <h3 className="text-slate-100 font-medium mb-1">Risk Category Breakdown</h3>
          <p className="text-slate-400 text-xs mb-4">Across all uploaded documents</p>

          {categoryBreakdown.length === 0 ? (
            <EmptyChartState label="No flagged risks yet" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  animationDuration={900}
                  animationEasing="ease-out"
                >
                  {categoryBreakdown.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CATEGORY_COLORS[entry.name] || '#818cf8'}
                      stroke="rgba(2,6,23,0.6)"
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
                <Tooltip content={<GlassTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => <span style={{ color: '#cbd5e1', fontSize: 12 }}>{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </motion.div>

        {/* Bar chart: risk trend over time */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-3 rounded-2xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl p-6"
        >
          <h3 className="text-slate-100 font-medium mb-1">Contract Risk Trends</h3>
          <p className="text-slate-400 text-xs mb-4">Average risk score by month</p>

          {riskTrend.length === 0 ? (
            <EmptyChartState label="No historical data yet" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={riskTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="riskBarGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.6} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  domain={[0, 100]}
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  width={32}
                />
                <Tooltip content={<GlassTooltip />} cursor={{ fill: 'rgba(99,102,241,0.06)' }} />
                <Bar
                  dataKey="avgRiskScore"
                  fill="url(#riskBarGradient)"
                  radius={[8, 8, 0, 0]}
                  animationDuration={900}
                  animationEasing="ease-out"
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}

function EmptyChartState({ label }) {
  return (
    <div className="h-[260px] flex items-center justify-center">
      <p className="text-slate-500 text-sm">{label}</p>
    </div>
  );
}

function GlassTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-indigo-400/30 bg-slate-900/90 backdrop-blur-xl px-3 py-2 shadow-xl">
      {label && <p className="text-slate-300 text-xs mb-1">{label}</p>}
      {payload.map((entry, i) => (
        <p key={i} className="text-slate-100 text-sm font-medium" style={{ color: entry.color || entry.fill }}>
          {entry.name}: {entry.value}
        </p>
      ))}
    </div>
  );
}
