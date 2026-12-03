import { motion } from "framer-motion";
import Logo from "@/components/Logo";
import { card, heading, label } from "@/theme";

const lines = [
  "$ pulsework --scan --org=core",
  "> analyzing team_health... done",
  "burnout_risk: 12% [LOW]",
];

// Split screen used by Login and Register
function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen text-on-surface lg:grid-cols-2">

      {/* LEFT: brand panel (hidden on phones) */}
      <aside className="hidden flex-col justify-between border-r border-outline bg-surface/90 p-12 lg:flex">
        <Logo />
        <div className="max-w-md">
          <span className={`${label} text-secondary`}>[SECURE] TELEMETRY_V2.4</span>
          <h1 className={`mt-4 text-[40px] font-bold leading-tight tracking-tight ${heading}`}>
            Decode your team&apos;s pulse.<span className="cursor-blink ml-2 inline-block h-9 w-3 bg-primary align-middle" aria-hidden="true" />
          </h1>
          <div className={`${card} mt-8 p-4 font-display text-[13px]`}>
            <div className="mb-2 flex justify-between border-b border-outline pb-1">
              <span className={`${label} text-on-surface-muted`}>pulsework_cli — bash</span>
              <span className={`${label} text-primary`}>[LIVE]</span>
            </div>
            {lines.map((l) => <p key={l} className="text-on-surface-muted">{l}</p>)}
          </div>
        </div>
        <p className={`${label} text-muted`}>[ACTIVE] ZERO-TRUST SESSIONS</p>
      </aside>

      {/* RIGHT: form card */}
      <main className="flex flex-col items-center justify-center p-6">
        <div className="mb-6 lg:hidden"><Logo /></div>
        <motion.section
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          className={`${card} w-full max-w-md p-8`}
        >
          <h2 className={`text-2xl font-bold ${heading}`}>&gt; {title}</h2>
          <p className="mb-6 mt-1 text-sm text-on-surface-muted">{subtitle}</p>
          {children}
          {footer && <div className="mt-6 border-t border-outline pt-5 text-center text-sm text-on-surface-muted">{footer}</div>}
        </motion.section>
      </main>
    </div>
  );
}
export default AuthLayout;
