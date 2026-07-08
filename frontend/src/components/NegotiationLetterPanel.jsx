import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Loader2, Copy, Check, Mail } from 'lucide-react';

/**
 * NegotiationLetterPanel
 *
 * Generates a ready-to-send negotiation email challenging the flagged risks
 * on a contract, using Groq via the backend.
 *
 * Props:
 *  - contractId: string
 *  - risks: array of flagged_risks rows for this contract
 *  - apiBaseUrl: string
 */
export default function NegotiationLetterPanel({ contractId, risks, apiBaseUrl }) {
  const [letter, setLetter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const generateLetter = async () => {
    setLoading(true);
    setError('');
    setCopied(false);
    try {
      const response = await fetch(`${apiBaseUrl}/api/contracts/${contractId}/negotiation-letter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}), // defaults to all flagged risks on this contract
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `Request failed with status ${response.status}`);
      }

      const { letter: draftedLetter } = await response.json();
      setLetter(draftedLetter);
    } catch (err) {
      console.error('[NegotiationLetterPanel] failed:', err);
      setError(err.message || 'Something went wrong generating the letter.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(letter);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (risks.length === 0) return null;

  return (
    <div className="rounded-xl border border-emerald-400/20 bg-slate-950/40 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-emerald-300" />
          <span className="text-sm font-medium text-slate-200">Negotiation Letter</span>
        </div>
        {!letter && (
          <button
            onClick={generateLetter}
            disabled={loading}
            className="inline-flex items-center gap-1.5 text-xs font-medium rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 px-3 py-1.5 transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
            {loading ? 'Drafting…' : 'Generate letter'}
          </button>
        )}
      </div>

      {error && <p className="px-4 py-3 text-red-400 text-xs">{error}</p>}

      <AnimatePresence>
        {letter && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-4">
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-300 leading-relaxed bg-white/[0.02] border border-white/5 rounded-lg p-4 max-h-80 overflow-y-auto">
                {letter}
              </pre>
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 text-xs font-medium rounded-full border border-slate-700 hover:border-slate-500 text-slate-300 px-3 py-1.5 transition-colors"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy to clipboard'}
                </button>
                <button
                  onClick={generateLetter}
                  disabled={loading}
                  className="text-xs text-slate-500 hover:text-slate-300 underline underline-offset-4"
                >
                  Regenerate
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
