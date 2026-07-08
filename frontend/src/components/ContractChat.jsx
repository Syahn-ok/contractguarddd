import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, MessageCircle, Loader2, Sparkles } from 'lucide-react';

/**
 * ContractChat
 *
 * A small embedded chat where the user can ask follow-up questions about
 * one specific contract. Sends the running transcript each time (stateless
 * backend), and the backend grounds every answer in the contract's actual text.
 *
 * Props:
 *  - contractId: string
 *  - apiBaseUrl: string
 */
export default function ContractChat({ contractId, apiBaseUrl }) {
  const [messages, setMessages] = useState([]); // { role: 'user'|'assistant', content }
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const suggestions = [
    'Can I cancel this early?',
    'What happens if I miss a payment?',
    'Is there anything unusual here?',
  ];

  const sendMessage = async (question) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const nextHistory = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${apiBaseUrl}/api/contracts/${contractId}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          history: messages, // prior turns, excluding the one just added
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `Request failed with status ${response.status}`);
      }

      const { answer } = await response.json();
      setMessages([...nextHistory, { role: 'assistant', content: answer }]);
    } catch (err) {
      console.error('[ContractChat] failed:', err);
      setError(err.message || 'Something went wrong answering that question.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-indigo-400/20 bg-slate-950/40 overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
        <MessageCircle className="h-4 w-4 text-indigo-300" />
        <span className="text-sm font-medium text-slate-200">Ask about this contract</span>
      </div>

      <div ref={scrollRef} className="max-h-72 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-2">
            <p className="text-slate-500 text-xs">Try asking:</p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="flex items-center gap-1.5 text-xs text-indigo-300 border border-indigo-400/20 rounded-full px-3 py-1.5 hover:bg-indigo-500/10 transition-colors"
                >
                  <Sparkles className="h-3 w-3" />
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-500/20 text-indigo-100 rounded-br-sm'
                    : 'bg-white/[0.04] text-slate-300 rounded-bl-sm border border-white/5'
                }`}
              >
                {msg.content}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-white/5 bg-white/[0.04] px-3.5 py-2 text-slate-500 text-sm">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Thinking&hellip;
            </div>
          </div>
        )}

        {error && <p className="text-red-400 text-xs">{error}</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex items-center gap-2 border-t border-white/5 px-3 py-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about this contract&hellip;"
          className="flex-1 bg-transparent text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="rounded-full bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-40 transition-colors p-2"
        >
          <Send className="h-3.5 w-3.5 text-indigo-300" />
        </button>
      </form>
    </div>
  );
}
