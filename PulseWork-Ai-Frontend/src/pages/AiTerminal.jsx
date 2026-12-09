import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import UserMenu from "@/components/UserMenu";
import { apiRequest, getSession } from "@/data/api";
import { isManagerOrAdmin, roleLabel } from "@/data/roles";
import { label, statusText } from "@/theme";

// 12-block bar like  ██████░░░░░░
const bar = (risk) => {
  const filled = Math.round((risk / 100) * 12);
  return "█".repeat(filled) + "░".repeat(12 - filled);
};

// Full-screen chat styled as a terminal. Route: /terminal
function AiTerminal() {
  const [history, setHistory] = useState([]); // { command, lines }
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);
  const session = getSession();
  const user = session?.user;
  const privileged = isManagerOrAdmin(user);
  const starters = privileged
    ? ["help", "scan", "who is at highest burnout risk this week?"]
    : ["help"];
  const prompt = `${(user?.name || "member").split(" ")[0].toLowerCase()}@pulsework:~$`;

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [history]);

  const run = async (command) => {
    if (!command.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest("/terminal", { method: "POST", body: JSON.stringify({ command }) });
      setHistory((h) => [...h, result]);
      setInput("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col text-on-surface">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline bg-surface/90 px-6 py-3">
        <div className="flex items-center gap-6">
          <Link to="/dashboard" className="font-display text-[13px] font-semibold text-on-surface-muted hover:text-primary">&lt; back_to_command_center</Link>
          <span className={`${label} hidden text-primary sm:inline`}>
            {privileged ? "[SECURE] [LIVE] PULSEWORK_AI_SHELL" : "[RESTRICTED] HELP_SHELL"}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className={`${label} text-secondary`}>
            ROLE: {roleLabel(user?.role).toUpperCase()} · 0x{(session?.token || "9F4A").slice(-4).toUpperCase()}
          </span>
          <UserMenu />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-6">
        {!privileged && (
          <p className="mb-4 rounded border border-status-yellow/40 bg-status-yellow/10 p-3 font-display text-xs text-status-yellow">
            [ROLE: USER] Only the &apos;help&apos; command is enabled for your role. Team burnout scans and AI telemetry queries require Manager or Admin access.
          </p>
        )}

        <div className="flex-1 space-y-6 font-display text-[13px]">
          {history.length === 0 && (
            <div className="space-y-3 text-on-surface-muted">
              <p>&gt; pulsework shell ready. Type <span className="text-primary">help</span>{privileged ? " or try one of these:" : " to view available commands:"}</p>
              <div className="flex flex-wrap gap-2">
                {starters.map((s) => (
                  <button key={s} type="button" onClick={() => run(s)} className="rounded border border-outline px-3 py-1.5 text-xs transition-colors hover:border-primary hover:text-primary">{s}</button>
                ))}
              </div>
            </div>
          )}

          {history.map((entry, i) => (
            <div key={i} className="space-y-2">
              <p><span className="text-primary">$</span> pulsework query &quot;{entry.command}&quot;</p>
              <div className="space-y-1 border-l border-outline pl-4">
                {entry.lines.map((line, j) => (
                  <p key={j} className="whitespace-pre-wrap text-on-surface-muted">
                    {line.risk !== undefined ? (
                      <>{line.text.padEnd(16, " ")} <span className={statusText[line.tag]}>{bar(line.risk)}</span> {line.risk}% risk</>
                    ) : (
                      <span className={line.tag ? statusText[line.tag] : "text-on-surface"}>{line.text}</span>
                    )}
                  </p>
                ))}
              </div>
            </div>
          ))}
          {error && <p role="alert" className="text-status-red">[ERROR] {error}</p>}
          <div ref={endRef} />
        </div>

        <form onSubmit={(e) => { e.preventDefault(); run(input); }} className="mt-6 flex items-center gap-3 rounded border border-outline bg-surface-subtle px-4 py-3 focus-within:border-primary">
          <span className="hidden shrink-0 font-display text-[13px] text-primary sm:inline">{prompt}</span>
          <input
            type="text" aria-label="Terminal command input" value={input} maxLength={200} autoFocus
            onChange={(e) => setInput(e.target.value)}
            placeholder={privileged ? "type a command or ask about team workload..." : "type 'help' to inspect available commands..."}
            className="min-w-0 flex-1 bg-transparent font-display text-[13px] text-on-surface outline-none placeholder:text-muted"
          />
          <button type="submit" disabled={busy} className="shrink-0 font-display text-[13px] font-semibold text-primary hover:underline disabled:opacity-60">
            {busy ? "running..." : "> execute"}
          </button>
        </form>
      </main>
    </div>
  );
}
export default AiTerminal;
