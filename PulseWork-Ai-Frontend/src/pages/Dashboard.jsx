import { Link } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import FileUploads from "@/components/FileUploads";
import DocumentQA from "@/components/DocumentQA";
import PulseCheckIn from "@/components/PulseCheckIn";
import StatCard from "@/components/StatCard";
import { getSession } from "@/data/api";
import { isManagerOrAdmin } from "@/data/roles";
import { useInsights, initials, clock } from "@/data/useInsights";
import { useTasks, formatDate } from "@/data/useTasks";
import { btn, card, heading, label, statusText, statusColor } from "@/theme";

// Heatmap cell colour from a 0-100 risk value
const cell = (risk) => (risk >= 60 ? "bg-status-red/70" : risk >= 40 ? "bg-status-yellow/60" : risk >= 25 ? "bg-primary/40" : "bg-primary/15");

const riskTag = (v) => (v >= 70 ? "CRITICAL" : v >= 40 ? "WARNING" : "HEALTHY");

function EmployeeWorkspace({ userName }) {
  const { tasks, loading, error, toggleTask } = useTasks();
  const completed = tasks.filter((task) => task.done).length;
  const pending = tasks.length - completed;

  return (
    <DashboardLayout
      title={`> welcome, ${userName}`}
      subtitle="Your personal task workspace and uploaded files."
      status="[USER] PERSONAL_WORKSPACE"
    >
      {error && <p role="alert" className="mb-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{error}</p>}

      <section className={`${card} mb-6 flex flex-wrap items-center justify-between gap-4 p-6`}>
        <div>
          <span className={`${label} text-secondary`}>[ROLE_ACCESS: USER]</span>
          <h2 className={`mt-1 text-lg font-semibold ${heading}`}>&gt; my_assigned_tasks</h2>
          <p className="mt-1 text-sm text-on-surface-muted">
            {pending} pending · {completed} completed. Team wellness telemetry and task assignment are restricted to Managers and Admins.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/tasks" className={`${btn.base} ${btn.primary}`}>&gt; open_tasks</Link>
          <Link to="/terminal" className={`${btn.base} ${btn.ghost}`}>&gt; terminal_help</Link>
        </div>
      </section>

      <DocumentQA />

      <section aria-label="My Tasks" className={`${card} p-6`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className={`text-base font-semibold ${heading}`}>&gt; task_queue</h2>
          <span className={`${label} text-primary`}>{tasks.length}_TOTAL</span>
        </div>
        {loading ? (
          <p className="py-8 text-center font-display text-sm text-on-surface-muted">&gt; loading tasks...</p>
        ) : tasks.length === 0 ? (
          <p className="py-8 text-center text-sm text-on-surface-muted">No tasks are currently assigned to you.</p>
        ) : (
          <ul className="divide-y divide-outline">
            {tasks.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={!!task.done}
                    onChange={() => toggleTask(task.id)}
                    className="mt-1 h-4 w-4 accent-primary"
                  />
                  <div className="min-w-0">
                    <p className={`font-medium ${task.done ? "line-through text-on-surface-muted" : ""}`}>{task.title}</p>
                    <p className="truncate text-xs text-on-surface-muted">{task.description}</p>
                  </div>
                </label>
                <div className="flex items-center gap-3 font-display text-xs">
                  <span className="text-secondary">{task.priority}</span>
                  <span className="text-on-surface-muted">{formatDate(task.dueDate)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PulseCheckIn />
      <FileUploads />
    </DashboardLayout>
  );
}

function Dashboard() {
  const user = getSession()?.user;
  const userName = user?.name || "operator";
  const privileged = isManagerOrAdmin(user);
  const { employees, summary, loading, error } = useInsights(privileged);

  if (!privileged) {
    return <EmployeeWorkspace userName={userName} />;
  }

  const m = summary?.metrics;

  // chart geometry: 7 points across a 600x180 canvas, values 0-100 mapped to y 20..140
  const points = (summary?.telemetry || []).map((t, i) => ({
    ...t,
    x: 56 + i * 85,
    y: 140 - ((Math.max(55, Math.min(100, t.value)) - 55) / 45) * 120,
  }));

  return (
    <DashboardLayout title={`> welcome, ${userName}`} subtitle="Team wellbeing telemetry, live from your workspace.">
      {error && <p role="alert" className="mb-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{error}</p>}
      <DocumentQA />
      {loading ? (
        <p className="py-16 text-center font-display text-sm text-on-surface-muted">&gt; loading telemetry...</p>
      ) : !summary || summary.tracked === 0 ? (
        <div className={`${card} p-8 text-center`}>
          <p className={`${label} text-status-yellow`}>[WARNING] NO_EMPLOYEES_TRACKED</p>
          <p className="mt-2 text-sm text-on-surface-muted">Add employees through the API, or run <code className="text-primary">npm run db:seed</code> in the backend.</p>
        </div>
      ) : (
        <>
          {/* STAT TILES */}
          <section aria-label="System Metrics" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Health Score" tag="ACTIVE" value={m.health.value} trend={m.health.trend} delay={0} />
            <StatCard label="Burnout Risk" tag={riskTag(m.burnout.value)} value={m.burnout.value} trend={m.burnout.trend} color="#38BDF8" delay={0.05} />
            <StatCard label="Engagement" tag="LIVE" value={m.engagement.value} trend={m.engagement.trend} delay={0.1} />
            <StatCard label="Productivity" tag="SECURE" value={m.productivity.value} trend={m.productivity.trend} delay={0.15} />
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-5">
            {/* LINE CHART */}
            <section aria-label="Telemetry Line Chart" className={`${card} p-6 xl:col-span-3`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className={`text-base font-semibold ${heading}`}>&gt; health_telemetry_stream</h2>
                <span className={`${label} text-primary`}>[LIVE]</span>
              </div>
              <svg viewBox="0 0 600 180" role="img" aria-label="Line chart of weekly team wellbeing" className="w-full">
                {[20, 60, 100].map((y) => <line key={y} x1="40" y1={y} x2="580" y2={y} stroke="#161E29" />)}
                <line x1="40" y1="140" x2="580" y2="140" stroke="#1F2937" />
                {[["100", 24], ["85", 64], ["70", 104], ["55", 144]].map(([t, y]) => (
                  <text key={t} x="6" y={y} fill="#9CA3AF" fontFamily="JetBrains Mono, monospace" fontSize="11">{t}</text>
                ))}
                <polyline fill="none" stroke="#00FF9C" strokeWidth="2.5" points={points.map((p) => `${p.x},${p.y}`).join(" ")} />
                {points.map((p) => (
                  <g key={p.day}>
                    <circle cx={p.x} cy={p.y} r="3.5" fill="#00FF9C"><title>{`${p.day}: ${p.value}`}</title></circle>
                    <text x={p.x - 8} y="166" fill="#9CA3AF" fontFamily="JetBrains Mono, monospace" fontSize="11">{p.day}</text>
                  </g>
                ))}
              </svg>
            </section>

            {/* HEATMAP */}
            <section aria-label="Risk Heatmap Grid" className={`${card} p-6 xl:col-span-2`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className={`text-base font-semibold ${heading}`}>&gt; risk_heatmap_matrix</h2>
                <span className={`${label} text-secondary`}>7D_WINDOW</span>
              </div>
              <div className="space-y-2">
                {summary.heatmap.map((row) => (
                  <div key={row.team} className="flex items-center gap-2">
                    <span className={`${label} w-14 shrink-0 truncate text-on-surface-muted`}>{row.team}</span>
                    <div className="grid flex-1 grid-cols-7 gap-1.5">
                      {row.days.map((risk, i) => (
                        <div key={i} title={`${summary.telemetry[i]?.day || `D${i + 1}`}: ${risk}% risk`} className={`h-8 rounded-sm ${cell(risk)}`} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-5">
            {/* PERSONNEL */}
            <section aria-label="Team Telemetry" className={`${card} p-6 xl:col-span-3`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className={`text-base font-semibold ${heading}`}>&gt; active_personnel</h2>
                <span className={`${label} text-secondary`}>{summary.tracked}_TRACKED</span>
              </div>
              <div className="divide-y divide-outline">
                {employees.map((e) => (
                  <Link key={e.id} to={`/employees/${e.id}`} className="flex items-center justify-between gap-4 py-3 transition-colors duration-150 hover:bg-surface">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline font-display text-xs font-bold" style={{ color: statusColor[e.status] }}>{initials(e.name)}</span>
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-display text-sm font-semibold">{e.name}</span>
                        <span className="truncate text-xs text-on-surface-muted">{e.role}</span>
                      </div>
                    </div>
                    <span className={`${label} ${statusText[e.status]}`}>[{e.status}]</span>
                  </Link>
                ))}
              </div>
            </section>

            {/* LOG */}
            <section aria-label="Live Activity Log" className={`${card} p-6 xl:col-span-2`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className={`text-base font-semibold ${heading}`}>&gt; live_activity_log</h2>
                <span className={`${label} text-primary`}>[STREAM]</span>
              </div>
              <div className="space-y-2 font-display text-xs">
                {summary.log.map((l, i) => (
                  <p key={i} className="text-on-surface-muted">
                    <span className="text-secondary">[{clock(l.time)}]</span> {l.text} <span className={statusText[l.tag]}>[{l.tag}]</span>
                  </p>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
      <PulseCheckIn />
      <FileUploads />
    </DashboardLayout>
  );
}
export default Dashboard;
