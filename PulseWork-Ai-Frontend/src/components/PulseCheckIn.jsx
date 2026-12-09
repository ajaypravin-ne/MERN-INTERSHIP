import { useEffect, useState } from "react";
import { apiRequest } from "@/data/api";
import { btn, card, fieldClass, heading, label } from "@/theme";

const WORKLOADS = ["Balanced", "Busy", "Overloaded"];
const WORKLOAD_STYLE = {
  Balanced: "text-primary border-primary/40 bg-primary-soft",
  Busy: "text-status-yellow border-status-yellow/40 bg-status-yellow/10",
  Overloaded: "text-status-red border-status-red/40 bg-status-red/10",
};

function PulseCheckIn() {
  const [checkIns, setCheckIns] = useState([]);
  const [energy, setEnergy] = useState(4);
  const [workload, setWorkload] = useState("Balanced");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/wellness/checkins/me")
      .then(({ checkIns: results }) => {
        if (active) setCheckIns(results);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => { active = false; };
  }, []);

  const submitCheckIn = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSavedMsg("");
    try {
      const { checkIn } = await apiRequest("/wellness/checkins", {
        method: "POST",
        body: JSON.stringify({ energy, workload, note }),
      });
      setCheckIns((current) => [checkIn, ...current].slice(0, 10));
      setNote("");
      setSavedMsg("Pulse check-in recorded.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Personal Wellbeing Check-In" className={`${card} mt-6 p-6`}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className={`text-lg font-semibold ${heading}`}>&gt; daily_pulse_checkin</h2>
          <p className="text-sm text-on-surface-muted">Log how your energy and workload feel today.</p>
        </div>
        <span className={`${label} text-primary`}>[SELF_LOG]</span>
      </div>

      <form onSubmit={submitCheckIn} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className={`${label} mb-2 block text-on-surface-muted`}>Energy level (1–5)</span>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setEnergy(level)}
                  className={`flex-1 rounded border py-2 font-display text-xs transition-colors ${
                    energy === level
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-outline bg-surface text-on-surface-muted hover:border-primary/60"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className={`${label} mb-2 block text-on-surface-muted`}>Workload feel</span>
            <div className="flex gap-2">
              {WORKLOADS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setWorkload(item)}
                  className={`flex-1 rounded border px-2 py-2 font-display text-xs transition-colors ${
                    workload === item
                      ? WORKLOAD_STYLE[item]
                      : "border-outline bg-surface text-on-surface-muted hover:border-primary/60"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            maxLength={240}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional personal note (e.g. heavy sprint review today)..."
            aria-label="Check-in note"
            className={`${fieldClass} min-w-0 flex-1`}
          />
          <button type="submit" disabled={busy} className={`${btn.base} ${btn.primary}`}>
            {busy ? "saving..." : "> submit_checkin"}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="mt-3 text-sm text-status-red">{error}</p>}
      {savedMsg && <p className="mt-3 text-sm text-primary">{savedMsg}</p>}

      {checkIns.length > 0 && (
        <ul className="mt-5 divide-y divide-outline border-t border-outline pt-2">
          {checkIns.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <div className="min-w-0">
                <span className={`mr-2 inline-block rounded border px-2 py-0.5 font-display text-xs ${WORKLOAD_STYLE[entry.workload] || ""}`}>
                  {entry.workload}
                </span>
                <span className="font-display text-xs text-secondary">Energy {entry.energy}/5</span>
                {entry.note && <p className="mt-1 truncate text-xs text-on-surface-muted">{entry.note}</p>}
              </div>
              <span className="font-display text-xs text-on-surface-muted">
                {new Date(entry.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default PulseCheckIn;
