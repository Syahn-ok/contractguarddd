import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, FileImage, ScanLine, CheckCircle2, XCircle, ShieldAlert } from 'lucide-react';

/**
 * ContractUploader
 *
 * A drag-and-drop dropzone that morphs into an animated "AI Scanning
 * Document..." state while the backend runs Groq Vision + risk analysis,
 * then resolves into a success or error state.
 *
 * Props:
 *  - userId: string   -> current authenticated user's id (profiles.id)
 *  - userEmail: string -> current authenticated user's email
 *  - apiBaseUrl: string -> e.g. "http://localhost:4000"
 *  - onAnalysisComplete: (result: { contract, flagged_risks }) => void
 */
export default function ContractUploader({
  userId,
  userEmail,
  apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000',
  onAnalysisComplete,
}) {
  // phases: "idle" | "dragging" | "scanning" | "success" | "error"
  const [phase, setPhase] = useState('idle');
  const [fileName, setFileName] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [resultSummary, setResultSummary] = useState(null);
  const inputRef = useRef(null);

  const resetToIdle = useCallback(() => {
    setPhase('idle');
    setFileName('');
    setPreviewUrl(null);
    setErrorMessage('');
    setResultSummary(null);
  }, []);

  const handleFile = useCallback(
    async (file) => {
      if (!file) return;

      const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        setErrorMessage('Please upload a PNG, JPG, or WEBP image of your contract.');
        setPhase('error');
        return;
      }

      setFileName(file.name);
      setPreviewUrl(URL.createObjectURL(file));
      setPhase('scanning');

      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('user_id', userId);
        formData.append('email', userEmail);

        const response = await fetch(`${apiBaseUrl}/api/contracts/analyze`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || `Analysis failed with status ${response.status}`);
        }

        const result = await response.json();
        setResultSummary({
          contractName: result.contract?.contract_name,
          riskScore: result.contract?.risk_score,
          riskLevel: result.contract?.risk_level,
          riskCount: result.flagged_risks?.length || 0,
        });
        setPhase('success');
        onAnalysisComplete?.(result);
      } catch (err) {
        console.error('[ContractUploader] analysis failed:', err);
        setErrorMessage(err.message || 'Something went wrong while analyzing your contract.');
        setPhase('error');
      }
    },
    [apiBaseUrl, userId, userEmail, onAnalysisComplete]
  );

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      setPhase((p) => (p === 'dragging' ? 'idle' : p));
      const file = e.dataTransfer.files?.[0];
      handleFile(file);
    },
    [handleFile]
  );

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setPhase((p) => (p === 'idle' ? 'dragging' : p));
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setPhase((p) => (p === 'dragging' ? 'idle' : p));
  }, []);

  const riskColor = {
    Low: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10',
    Medium: 'text-amber-400 border-amber-500/40 bg-amber-500/10',
    High: 'text-red-400 border-red-500/40 bg-red-500/10',
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      <motion.div
        layout
        onDrop={phase === 'idle' || phase === 'dragging' ? handleDrop : undefined}
        onDragOver={phase === 'idle' || phase === 'dragging' ? handleDragOver : undefined}
        onDragLeave={phase === 'idle' || phase === 'dragging' ? handleDragLeave : undefined}
        onClick={() => (phase === 'idle' ? inputRef.current?.click() : undefined)}
        transition={{ layout: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
        className={[
          'relative overflow-hidden rounded-3xl border backdrop-blur-xl p-10 min-h-[280px]',
          'flex flex-col items-center justify-center text-center cursor-pointer select-none',
          'transition-colors duration-300',
          phase === 'dragging'
            ? 'border-emerald-400/70 bg-emerald-500/5'
            : phase === 'error'
              ? 'border-red-500/40 bg-red-500/5'
              : 'border-indigo-400/20 bg-white/[0.03] hover:border-indigo-400/40 hover:bg-white/[0.05]',
        ].join(' ')}
        style={{
          boxShadow:
            phase === 'dragging'
              ? '0 0 60px -10px rgba(16, 185, 129, 0.35)'
              : '0 0 60px -20px rgba(99, 102, 241, 0.25)',
        }}
      >
        {/* Ambient glow orbs */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

        <AnimatePresence mode="wait">
          {phase === 'idle' && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col items-center gap-4"
            >
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                className="rounded-2xl bg-indigo-500/10 p-4 border border-indigo-400/20"
              >
                <UploadCloud className="h-8 w-8 text-indigo-300" strokeWidth={1.6} />
              </motion.div>
              <div>
                <p className="text-slate-100 font-medium text-lg">Drop your contract here</p>
                <p className="text-slate-400 text-sm mt-1">
                  or click to browse &mdash; PNG, JPG, WEBP supported
                </p>
              </div>
            </motion.div>
          )}

          {phase === 'dragging' && (
            <motion.div
              key="dragging"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1.02 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 flex flex-col items-center gap-4"
            >
              <div className="rounded-2xl bg-emerald-500/15 p-4 border border-emerald-400/40">
                <FileImage className="h-8 w-8 text-emerald-300" strokeWidth={1.6} />
              </div>
              <p className="text-emerald-300 font-medium text-lg">Release to start the audit</p>
            </motion.div>
          )}

          {phase === 'scanning' && (
            <motion.div
              key="scanning"
              layoutId="uploader-core"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative z-10 flex flex-col items-center gap-5 w-full"
            >
              <div className="relative">
                <motion.div
                  className="absolute inset-0 rounded-2xl bg-indigo-500/30 blur-xl"
                  animate={{ opacity: [0.4, 0.9, 0.4], scale: [1, 1.15, 1] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                />
                <div className="relative rounded-2xl bg-slate-900/80 p-4 border border-indigo-400/40">
                  <motion.div
                    animate={{ y: [0, 40, 0] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <ScanLine className="h-8 w-8 text-emerald-300" strokeWidth={1.6} />
                  </motion.div>
                </div>
              </div>

              <div className="text-center">
                <p className="text-slate-100 font-medium text-lg">AI Scanning Document&hellip;</p>
                <p className="text-slate-400 text-sm mt-1 truncate max-w-xs">{fileName}</p>
              </div>

              {/* Pulsing progress bar */}
              <div className="w-full max-w-xs h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-emerald-400 to-indigo-400"
                  style={{ backgroundSize: '200% 100%' }}
                  animate={{ backgroundPosition: ['0% 0%', '200% 0%'], width: ['20%', '85%', '55%'] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>

              {previewUrl && (
                <motion.img
                  src={previewUrl}
                  alt="Contract preview"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.15 }}
                  className="absolute inset-0 w-full h-full object-cover rounded-3xl -z-10 blur-sm"
                />
              )}
            </motion.div>
          )}

          {phase === 'success' && resultSummary && (
            <motion.div
              key="success"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex flex-col items-center gap-4 w-full"
            >
              <div className="rounded-2xl bg-emerald-500/15 p-4 border border-emerald-400/40">
                <CheckCircle2 className="h-8 w-8 text-emerald-300" strokeWidth={1.6} />
              </div>
              <div className="text-center">
                <p className="text-slate-100 font-semibold text-lg">Audit complete</p>
                <p className="text-slate-400 text-sm mt-1">{resultSummary.contractName}</p>
              </div>

              <div
                className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium ${
                  riskColor[resultSummary.riskLevel] || riskColor.Medium
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                {resultSummary.riskLevel} Risk &middot; {resultSummary.riskScore}/100 &middot;{' '}
                {resultSummary.riskCount} flagged {resultSummary.riskCount === 1 ? 'clause' : 'clauses'}
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  resetToIdle();
                }}
                className="mt-2 text-sm text-indigo-300 hover:text-indigo-200 underline underline-offset-4"
              >
                Audit another contract
              </button>
            </motion.div>
          )}

          {phase === 'error' && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="relative z-10 flex flex-col items-center gap-4"
            >
              <div className="rounded-2xl bg-red-500/15 p-4 border border-red-400/40">
                <XCircle className="h-8 w-8 text-red-300" strokeWidth={1.6} />
              </div>
              <div className="text-center max-w-xs">
                <p className="text-slate-100 font-medium text-lg">Audit failed</p>
                <p className="text-slate-400 text-sm mt-1">{errorMessage}</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  resetToIdle();
                }}
                className="text-sm text-indigo-300 hover:text-indigo-200 underline underline-offset-4"
              >
                Try again
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
