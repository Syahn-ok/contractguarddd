import { motion } from 'framer-motion';
import { ShieldCheck, ScanSearch, FileWarning, MailCheck, ArrowRight } from 'lucide-react';

const steps = [
  {
    icon: ScanSearch,
    title: 'Snap or upload',
    description: 'Drop in a photo or screenshot of any contract — a lease, a gym membership, a freelance agreement.',
  },
  {
    icon: FileWarning,
    title: 'AI flags the traps',
    description: 'We scan every clause for hidden fees, auto-renewals, liability traps, and termination penalties.',
  },
  {
    icon: MailCheck,
    title: 'Get your verdict',
    description: 'A plain-English summary and risk score land in your inbox and dashboard in seconds.',
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.15 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

export default function LandingPage({ onGetStarted }) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Nav */}
      <nav className="relative z-10 max-w-6xl mx-auto flex items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-indigo-500/10 border border-indigo-400/20 p-2">
            <ShieldCheck className="h-5 w-5 text-indigo-300" />
          </div>
          <span className="font-semibold tracking-tight">ContractGuard</span>
        </div>
        <button
          onClick={onGetStarted}
          className="rounded-full border border-indigo-400/30 hover:border-indigo-400/60 bg-white/[0.03] hover:bg-white/[0.06] transition-colors text-sm font-medium px-4 py-2"
        >
          Sign in
        </button>
      </nav>

      {/* Hero */}
      <section className="relative">
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[500px] w-[900px] rounded-full bg-indigo-500/10 blur-[120px]" />
        <div className="pointer-events-none absolute top-40 right-0 h-[300px] w-[300px] rounded-full bg-emerald-500/10 blur-[100px]" />

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="relative z-10 max-w-4xl mx-auto text-center px-6 pt-16 pb-24"
        >
          <motion.div
            variants={itemVariants}
            className="inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-white/[0.03] px-4 py-1.5 text-xs font-medium text-indigo-300 mb-8"
          >
            <ScanSearch className="h-3.5 w-3.5" />
            AI-powered contract auditing
          </motion.div>

          <motion.h1
            variants={itemVariants}
            className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.05] mb-6"
          >
            Stop Signing Away{' '}
            <span className="bg-gradient-to-r from-indigo-400 to-emerald-400 bg-clip-text text-transparent">
              Your Rights
            </span>
          </motion.h1>

          <motion.p variants={itemVariants} className="text-slate-400 text-lg max-w-2xl mx-auto mb-10">
            Upload any contract and get a plain-English risk report in seconds — hidden fees, sneaky
            auto-renewals, and liability traps, flagged before you sign.
          </motion.p>

          <motion.div variants={itemVariants}>
            <button
              onClick={onGetStarted}
              className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 transition-colors text-white font-semibold px-7 py-3.5 shadow-[0_0_40px_-10px_rgba(99,102,241,0.6)]"
            >
              Get Started
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </motion.div>
        </motion.div>
      </section>

      {/* How it works */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 pb-28">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-80px' }}
        >
          <motion.h2 variants={itemVariants} className="text-2xl font-bold text-center mb-2">
            How it works
          </motion.h2>
          <motion.p variants={itemVariants} className="text-slate-400 text-center mb-14">
            Three steps between you and a contract you actually understand.
          </motion.p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((step, i) => (
              <motion.div
                key={step.title}
                variants={itemVariants}
                whileHover={{ y: -6 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                className="rounded-2xl border border-indigo-400/20 bg-white/[0.03] backdrop-blur-xl p-6"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="rounded-xl bg-indigo-500/10 border border-indigo-400/20 p-2.5">
                    <step.icon className="h-5 w-5 text-indigo-300" strokeWidth={1.7} />
                  </div>
                  <span className="text-xs font-semibold text-slate-500">Step {i + 1}</span>
                </div>
                <h3 className="text-slate-100 font-semibold mb-2">{step.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Footer CTA */}
      <section className="relative z-10 max-w-3xl mx-auto px-6 pb-24 text-center">
        <div className="rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/10 to-emerald-500/10 backdrop-blur-xl p-10">
          <h3 className="text-2xl font-bold mb-3">Ready to read the fine print?</h3>
          <p className="text-slate-400 mb-6">Your first audit takes less time than reading this sentence twice.</p>
          <button
            onClick={onGetStarted}
            className="inline-flex items-center gap-2 rounded-full bg-slate-100 hover:bg-white transition-colors text-slate-950 font-semibold px-6 py-3"
          >
            Get Started Free
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
