import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, LogOut, Plus, X, ChevronDown, GitCompare } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import ContractUploader from '../components/ContractUploader';
import AnalyticsDashboard from '../components/AnalyticsDashboard';
import ContractChat from '../components/ContractChat';
import NegotiationLetterPanel from '../components/NegotiationLetterPanel';
import ComparePage from './ComparePage';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

const RISK_BADGE = {
  Low: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
  Medium: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  High: 'text-red-400 border-red-500/30 bg-red-500/10',
};

export default function Dashboard({ user, onSignOut }) {
  const [contracts, setContracts] = useState([]);
  const [flaggedRisks, setFlaggedRisks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showUploader, setShowUploader] = useState(false);
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard' | 'compare'

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data: contractRows, error: contractsError } = await supabase
        .from('contracts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (contractsError) throw contractsError;

      const contractIds = (contractRows || []).map((c) => c.id);
      let riskRows = [];
      if (contractIds.length > 0) {
        const { data: risksData, error: risksError } = await supabase
          .from('flagged_risks')
          .select('*')
          .in('contract_id', contractIds);
        if (risksError) throw risksError;
        riskRows = risksData || [];
      }

      setContracts(contractRows || []);
      setFlaggedRisks(riskRows);
    } catch (err) {
      console.error('[Dashboard] failed to load contracts:', err);
      setLoadError(err.message || 'Failed to load your contracts.');
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAnalysisComplete = () => {
    setShowUploader(false);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-white/5 bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-indigo-500/10 border border-indigo-400/20 p-2">
              <ShieldCheck className="h-5 w-5 text-indigo-300" />
            </div>
            <span className="font-semibold tracking-tight">ContractGuard</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-sm text-slate-400">{user.email}</span>
            <button
              onClick={() => setActiveView((v) => (v === 'compare' ? 'dashboard' : 'compare'))}
              className={`inline-flex items-center gap-1.5 rounded-full border text-sm font-medium px-4 py-2 transition-colors ${
                activeView === 'compare'
                  ? 'border-indigo-400/60 bg-indigo-500/15 text-indigo-200'
                  : 'border-slate-700/60 hover:border-slate-500 text-slate-300'
              }`}
            >
              <GitCompare className="h-4 w-4" />
              <span className="hidden sm:inline">Compare</span>
            </button>
            <button
              onClick={() => {
                setActiveView('dashboard');
                setShowUploader((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 transition-colors text-white text-sm font-medium px-4 py-2"
            >
              {showUploader ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showUploader ? 'Close' : 'New Audit'}
            </button>
            <button
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/60 hover:border-slate-500 transition-colors text-slate-300 text-sm px-4 py-2"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-10">
        {activeView === 'compare' ? (
          <ComparePage contracts={contracts} apiBaseUrl={API_BASE_URL} />
        ) : (
          <>
            {showUploader && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <ContractUploader
                  userId={user.id}
                  userEmail={user.email}
                  apiBaseUrl={API_BASE_URL}
                  onAnalysisComplete={handleAnalysisComplete}
                />
              </motion.div>
            )}

            {loadError && (
              <div className="rounded-2xl border border-red-500/30 bg-red-500/5 px-5 py-4 text-red-300 text-sm">
                {loadError}
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-20 text-slate-500 text-sm">
                Loading your contracts&hellip;
              </div>
            ) : contracts.length === 0 && !showUploader ? (
              <EmptyState onGetStarted={() => setShowUploader(true)} />
            ) : (
              <>
                <AnalyticsDashboard contracts={contracts} flaggedRisks={flaggedRisks} />
                <ContractList contracts={contracts} flaggedRisks={flaggedRisks} apiBaseUrl={API_BASE_URL} />
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function EmptyState({ onGetStarted }) {
  return (
    <div className="rounded-3xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl p-14 text-center">
      <h3 className="text-xl font-semibold text-slate-100 mb-2">No contracts audited yet</h3>
      <p className="text-slate-400 mb-6">Upload your first contract to see your risk score and flagged clauses.</p>
      <button
        onClick={onGetStarted}
        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 transition-colors text-white font-medium px-5 py-2.5"
      >
        <Plus className="h-4 w-4" />
        Run your first audit
      </button>
    </div>
  );
}

const SEVERITY_STYLE = {
  Low: { text: 'text-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-500/5' },
  Medium: { text: 'text-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-500/5' },
  High: { text: 'text-red-400', border: 'border-red-500/30', bg: 'bg-red-500/5' },
};

function ContractList({ contracts, flaggedRisks, apiBaseUrl }) {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <div className="rounded-2xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-white/5">
        <h3 className="text-slate-100 font-medium">Your Contracts</h3>
        <p className="text-slate-500 text-xs mt-0.5">Click a contract to see the full written breakdown.</p>
      </div>
      <div className="divide-y divide-white/5">
        {contracts.map((contract) => {
          const isOpen = expandedId === contract.id;
          const risksForContract = flaggedRisks.filter((r) => r.contract_id === contract.id);

          return (
            <div key={contract.id}>
              <button
                onClick={() => setExpandedId(isOpen ? null : contract.id)}
                className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-white/[0.02] transition-colors"
              >
                <div>
                  <p className="text-slate-100 text-sm font-medium">{contract.contract_name}</p>
                  <p className="text-slate-500 text-xs mt-0.5">
                    {new Date(contract.created_at).toLocaleDateString()} &middot; {contract.status}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-medium rounded-full border px-3 py-1 ${
                      RISK_BADGE[contract.risk_level] || RISK_BADGE.Medium
                    }`}
                  >
                    {contract.risk_level} &middot; {contract.risk_score}/100
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-6 pt-1 space-y-5">
                      {contract.summary && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                            Plain-English Summary
                          </p>
                          <p className="text-slate-300 text-sm leading-relaxed">{contract.summary}</p>
                        </div>
                      )}

                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
                          Flagged Clauses ({risksForContract.length})
                        </p>

                        {risksForContract.length === 0 ? (
                          <p className="text-slate-500 text-sm">No risky clauses were flagged in this contract.</p>
                        ) : (
                          <div className="space-y-3">
                            {risksForContract.map((risk) => {
                              const style = SEVERITY_STYLE[risk.severity] || SEVERITY_STYLE.Medium;
                              return (
                                <div
                                  key={risk.id}
                                  className={`rounded-xl border ${style.border} ${style.bg} px-4 py-3.5`}
                                >
                                  <div className="flex items-center gap-2 mb-2">
                                    <span className={`text-xs font-bold uppercase tracking-wide ${style.text}`}>
                                      {risk.severity}
                                    </span>
                                    <span className="text-xs text-slate-500">&middot; {risk.category}</span>
                                  </div>

                                  {risk.clause_text && (
                                    <p className="text-slate-300 text-sm italic mb-2 border-l-2 border-slate-700 pl-3">
                                      &ldquo;{risk.clause_text}&rdquo;
                                    </p>
                                  )}

                                  <p className="text-slate-400 text-sm leading-relaxed">{risk.explanation}</p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                        <ContractChat contractId={contract.id} apiBaseUrl={apiBaseUrl} />
                        <NegotiationLetterPanel
                          contractId={contract.id}
                          risks={risksForContract}
                          apiBaseUrl={apiBaseUrl}
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
