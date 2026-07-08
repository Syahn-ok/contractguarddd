import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShieldCheck, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';

/**
 * AuthModal
 *
 * Smooth Supabase Auth modal with Sign In / Sign Up toggle. Calls
 * onAuthenticated(user) once a session exists, and onClose() to dismiss.
 */
export default function AuthModal({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState('sign_in'); // "sign_in" | "sign_up"
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);

    try {
      if (mode === 'sign_up') {
        const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
        if (signUpError) throw signUpError;

        // Ensure a matching profiles row exists (id + email), per our schema.
        if (data.user) {
          await supabase.from('profiles').upsert({ id: data.user.id, email: data.user.email });
        }

        if (data.session) {
          onAuthenticated(data.user);
        } else {
          setInfoMessage('Check your inbox to confirm your email, then sign in.');
          setMode('sign_in');
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        onAuthenticated(data.user);
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.97 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md rounded-3xl border border-indigo-400/20 bg-slate-900/90 backdrop-blur-2xl p-8 shadow-2xl overflow-hidden"
        >
          <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-20 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />

          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-6">
              <div className="rounded-xl bg-indigo-500/10 border border-indigo-400/20 p-2">
                <ShieldCheck className="h-5 w-5 text-indigo-300" />
              </div>
              <span className="text-slate-100 font-semibold">ContractGuard</span>
            </div>

            <h2 className="text-2xl font-bold text-slate-50 mb-1">
              {mode === 'sign_in' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-slate-400 text-sm mb-6">
              {mode === 'sign_in'
                ? 'Sign in to keep auditing your contracts.'
                : 'Start catching hidden fees and traps in seconds.'}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl bg-slate-950/60 border border-slate-700/60 focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 px-4 py-2.5 text-slate-100 placeholder:text-slate-600 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-slate-950/60 border border-slate-700/60 focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 px-4 py-2.5 text-slate-100 placeholder:text-slate-600 text-sm"
                />
              </div>

              {error && <p className="text-red-400 text-sm">{error}</p>}
              {infoMessage && <p className="text-emerald-400 text-sm">{infoMessage}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 transition-colors text-white font-semibold text-sm py-2.5 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'sign_in' ? 'Sign In' : 'Sign Up'}
              </button>
            </form>

            <p className="text-slate-500 text-sm text-center mt-6">
              {mode === 'sign_in' ? (
                <>
                  Don&apos;t have an account?{' '}
                  <button
                    onClick={() => {
                      setMode('sign_up');
                      setError('');
                      setInfoMessage('');
                    }}
                    className="text-indigo-300 hover:text-indigo-200 font-medium"
                  >
                    Sign up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    onClick={() => {
                      setMode('sign_in');
                      setError('');
                      setInfoMessage('');
                    }}
                    className="text-indigo-300 hover:text-indigo-200 font-medium"
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
