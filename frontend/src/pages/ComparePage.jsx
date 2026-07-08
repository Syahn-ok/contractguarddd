import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GitCompare, Loader2, ShieldAlert, Sparkles } from 'lucide-react';

const RISK_BADGE = {
  Low: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
  Medium: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  High: 'text-red-400 border-red-500/30 bg-red-500/10',
};

/**
 * ComparePage
 *
 * Lets the user pick two already-audited contracts and see them side by
 * side, plus an AI-written plain-English comparison of which is safer.
 *
 * Props:
 *  - contracts: array of the user's contracts (from Dashboard state)
 *  - apiBaseUrl: string
 */
export default function ComparePage({ contracts, apiBaseUrl }) {
  const [idA, setIdA] = useState('');
  const [idB, setIdB] = useState('');
  const [result, setResult] = useState(null); // { contractA, contractB, comparison }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runComparison = async () => {
    if (!idA || !idB || idA === idB) {
      setError('Pick two different contracts to compare.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch(`${apiBaseUrl}/api/contracts/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contract_id_a: idA, contract_id_b: idB }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `Request failed with status ${response.status}`);
      }

      setResult(await response.json());
    } catch (err) {
      console.error('[ComparePage] failed:', err);
      setError(err.message || 'Something went wrong comparing these contracts.');
    } finally {
      setLoading(false);
    }
  };

  if (contracts.length < 2) {
    return (
      <div className="rounded-3xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl p-14 text-center">
        <GitCompare className="h-8 w-8 text-slate-600 mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-slate-100 mb-2">Need at least two contracts</h3>
        <p className="text-slate-400">Audit one more contract to unlock side-by-side comparison.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl p-6">
        <h3 className="text-slate-100 font-medium mb-4">Compare two contracts</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ContractSelect label="Contract A" value={idA} onChange={setIdA} contracts={contracts} />
          <ContractSelect label="Contract B" value={idB} onChange={setIdB} contracts={contracts} />
        </div>

        {error && <p className="text-red-400 text-sm mt-4">{error}</p>}

        <button
          onClick={runComparison}
          disabled={loading}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 transition-colors text-white font-medium px-5 py-2.5 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitCompare className="h-4 w-4" />}
          {loading ? 'Comparing…' : 'Compare'}
        </button>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <div className="rounded-2xl border border-indigo-400/30 bg-gradient-to-br from-indigo-500/10 to-emerald-500/10 backdrop-blur-xl p-6">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-4 w-4 text-indigo-300" />
                <span className="text-sm font-medium text-slate-200">AI Verdict</span>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed">{result.comparison}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <ContractSummaryCard contract={result.contractA} />
              <ContractSummaryCard contract={result.contractB} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ContractSelect({ label, value, onChange, contracts }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-400 mb-1.5">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl bg-slate-950/60 border border-slate-700/60 focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 px-4 py-2.5 text-slate-100 text-sm"
      >
        <option value="">Select a contract&hellip;</option>
        {contracts.map((c) => (
          <option key={c.id} value={c.id}>
            {c.contract_name} ({c.risk_level}, {c.risk_score}/100)
          </option>
        ))}
      </select>
    </div>
  );
}

function ContractSummaryCard({ contract }) {
  return (
    <div className="rounded-2xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl p-6">
      <div className="flex items-start justify-between gap-3 mb-3">
        <h4 className="text-slate-100 font-medium">{contract.contract_name}</h4>
        <span
          className={`shrink-0 text-xs font-medium rounded-full border px-3 py-1 ${
            RISK_BADGE[contract.risk_level] || RISK_BADGE.Medium
          }`}
        >
          {contract.risk_level} &middot; {contract.risk_score}/100
        </span>
      </div>
      <p className="text-slate-400 text-sm leading-relaxed mb-4">{contract.summary}</p>

      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2">
        <ShieldAlert className="h-3.5 w-3.5" />
        {contract.flagged_risks.length} flagged {contract.flagged_risks.length === 1 ? 'clause' : 'clauses'}
      </div>
      <div className="space-y-1.5">
        {contract.flagged_risks.map((r) => (
          <div key={r.id} className="text-xs text-slate-500">
            <span
              className={`font-semibold ${
                r.severity === 'High' ? 'text-red-400' : r.severity === 'Medium' ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              {r.severity}
            </span>{' '}
            &middot; {r.category}
          </div>
        ))}
      </div>
    </div>
  );
}
