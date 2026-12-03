import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { apiRequest } from "@/data/api";
import { initials } from "@/data/useInsights";
import { card, heading, label, statusText, statusColor } from "@/theme";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI"];
const CIRCLE = 2 * Math.PI * 50; // ring length for r=50

// Route: /employees or /employees/:id  (no id = first person in the list)
function Employee() {
  const { id } = useParams();
  const [employees, setEmployees] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/employees")
      .then(async ({ employees: list }) => {
        if (!active) return;
        setEmployees(list);
        const targetId = id || list[0]?.id;
        if (!targetId) return setEmployee(null);
        const { employee: person } = await apiRequest(`/employees/${targetId}`);
        if (active) { setEmployee(person); setError(""); }
      })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [id]);

  const color = employee ? statusColor[employee.status] || "#00FF9C" : "#00FF9C";
  const weekly = Array.isArray(employee?.weekly) ? employee.weekly.slice(0, 5) : [];
  const suggestions = Array.isArray(employee?.suggestions) ? employee.suggestions : [];

  return (
    <DashboardLayout title="> team_profiles" subtitle="Wellbeing detail for each person." status="[ACTIVE] PROFILE_VIEW">
      {error && <p role="alert" className="mb-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{error}</p>}

      {/* person picker */}
      <nav aria-label="Employees" className="mb-6 flex flex-wrap gap-2">
        {employees.map((e) => (
          <Link key={e.id} to={`/employees/${e.id}`}
            className={`rounded border px-3 py-1.5 font-display text-xs transition-colors duration-150 ${employee?.id === e.id ? "border-primary bg-primary-soft text-primary" : "border-outline text-on-surface-muted hover:border-primary hover:text-primary"}`}>
            {e.name}
          </Link>
        ))}
      </nav>

      {!employee && !error ? (
        <p className="py-16 text-center font-display text-sm text-on-surface-muted">&gt; no employee selected</p>
      ) : employee && (
        <>
          {/* HEADER */}
          <section aria-label="Employee Profile" className={`${card} flex flex-wrap items-center justify-between gap-6 p-6`}>
            <div className="flex items-center gap-5">
              <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 font-display text-2xl font-bold" style={{ borderColor: color, color }}>{initials(employee.name)}</span>
              <div>
                <span className={`${label} ${statusText[employee.status]}`}>[{employee.status}] ID: {employee.id.slice(-4)}</span>
                <h2 className={`text-2xl font-bold tracking-tight ${heading}`}>{employee.name}</h2>
                <p className="text-sm text-on-surface-muted">{employee.role} · {employee.department}</p>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="relative h-28 w-28">
                <svg viewBox="0 0 120 120" role="img" aria-label={`Wellbeing score ${employee.wellbeingIndex} out of 100`} className="-rotate-90">
                  <circle cx="60" cy="60" r="50" fill="none" stroke="#1F2937" strokeWidth="8" />
                  <circle cx="60" cy="60" r="50" fill="none" stroke="#00FF9C" strokeWidth="8" strokeLinecap="square"
                    strokeDasharray={CIRCLE} strokeDashoffset={CIRCLE * (1 - employee.wellbeingIndex / 100)} />
                </svg>
                <span className={`absolute inset-0 flex items-center justify-center text-3xl font-bold ${heading}`}>{employee.wellbeingIndex}</span>
              </div>
              <span className={`${label} text-on-surface-muted`}>WELLBEING_INDEX</span>
            </div>
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* WEEKLY BARS */}
            <section aria-label="Weekly Wellbeing" className={`${card} p-6`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className={`text-base font-semibold ${heading}`}>&gt; weekly_balance</h2>
                <span className={`${label} text-secondary`}>MON-FRI</span>
              </div>
              <svg viewBox="0 0 360 180" role="img" aria-label="Weekly wellbeing bar chart" className="w-full">
                <line x1="20" y1="145" x2="340" y2="145" stroke="#1F2937" />
                {weekly.map((v, i) => {
                  const h = (v / 100) * 110;
                  return (
                    <g key={DAYS[i]}>
                      <rect x={38 + i * 64} y={145 - h} width="32" height={h} rx="2" fill="#00FF9C"><title>{`${DAYS[i]}: ${v}`}</title></rect>
                      <text x={42 + i * 64} y="168" fill="#9CA3AF" fontFamily="JetBrains Mono, monospace" fontSize="11">{DAYS[i]}</text>
                    </g>
                  );
                })}
              </svg>
            </section>

            {/* ACTIONS */}
            <section aria-label="Suggested Actions" className={`${card} p-6`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className={`text-base font-semibold ${heading}`}>&gt; suggested_actions</h2>
                <span className={`${label} text-primary`}>[AUTO]</span>
              </div>
              {suggestions.length === 0 ? (
                <p className="text-sm text-on-surface-muted">No actions suggested.</p>
              ) : (
                <ul className="space-y-3 text-sm">
                  {suggestions.map((s, i) => (
                    <li key={i} className="rounded border border-outline bg-surface p-3"><span className="font-display font-semibold text-primary">[{i + 1}]</span> {s}</li>
                  ))}
                </ul>
              )}
              <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-outline pt-4 font-display text-xs">
                {[["burnout", employee.burnoutRisk], ["engagement", employee.engagement], ["meetings", employee.meetingLoad]].map(([k, v]) => (
                  <div key={k}><dt className="text-on-surface-muted">{k}</dt><dd className="text-lg font-bold">{v}%</dd></div>
                ))}
              </dl>
            </section>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
export default Employee;
