import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Pencil, Plus, Trash2 } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiRequest, getSession } from "@/data/api";
import { isAdmin } from "@/data/roles";
import { initials } from "@/data/useInsights";
import { btn, card, fieldClass, heading, label, statusText, statusColor } from "@/theme";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI"];
const CIRCLE = 2 * Math.PI * 50; // ring length for r=50
const EMPTY_FORM = { name: "", email: "", role: "", department: "" };

// Route: /employees or /employees/:id  (no id = first person in the list)
function Employee() {
  const { id } = useParams();
  const navigate = useNavigate();
  const adminUser = isAdmin(getSession()?.user);
  const [employees, setEmployees] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [error, setError] = useState("");
  const [formMode, setFormMode] = useState(null); // null | "create" | "edit"
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadDirectory = useCallback(async (preferredId = id) => {
    const { employees: list } = await apiRequest("/employees");
    setEmployees(list);
    const targetId = preferredId || list[0]?.id;
    if (!targetId) {
      setEmployee(null);
      return;
    }
    const { employee: person } = await apiRequest(`/employees/${targetId}`);
    setEmployee(person);
    setError("");
  }, [id]);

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

  const openCreate = () => {
    setError("");
    setForm(EMPTY_FORM);
    setFormMode("create");
  };

  const openEdit = () => {
    if (!employee) return;
    setError("");
    setForm({
      name: employee.name || "",
      email: employee.email || "",
      role: employee.role || "",
      department: employee.department || "",
    });
    setFormMode("edit");
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        ...(form.role.trim() && { role: form.role.trim() }),
        ...(form.department.trim() && { department: form.department.trim() }),
      };

      if (formMode === "create") {
        const { employee: created } = await apiRequest("/employees", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setFormMode(null);
        await loadDirectory(created.id);
        navigate(`/employees/${created.id}`);
      } else if (formMode === "edit" && employee) {
        await apiRequest(`/employees/${employee.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setFormMode(null);
        await loadDirectory(employee.id);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const removeEmployee = async () => {
    if (!employee) return;
    setError("");
    setSaving(true);
    try {
      await apiRequest(`/employees/${employee.id}`, { method: "DELETE" });
      setFormMode(null);
      await loadDirectory("");
      navigate("/employees");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const color = employee ? statusColor[employee.status] || "#00FF9C" : "#00FF9C";
  const weekly = Array.isArray(employee?.weekly) ? employee.weekly.slice(0, 5) : [];
  const suggestions = Array.isArray(employee?.suggestions) ? employee.suggestions : [];

  return (
    <DashboardLayout title="> team_profiles" subtitle="Wellbeing detail for each person." status="[ACTIVE] PROFILE_VIEW">
      {error && <p role="alert" className="mb-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{error}</p>}

      {/* person picker + admin directory controls */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Employees" className="flex flex-wrap gap-2">
          {employees.map((e) => (
            <Link key={e.id} to={`/employees/${e.id}`}
              className={`rounded border px-3 py-1.5 font-display text-xs transition-colors duration-150 ${employee?.id === e.id ? "border-primary bg-primary-soft text-primary" : "border-outline text-on-surface-muted hover:border-primary hover:text-primary"}`}>
              {e.name}
            </Link>
          ))}
        </nav>

        {adminUser && (
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded border border-primary/50 bg-primary-soft px-3 py-1.5 font-display text-xs font-semibold text-primary hover:bg-primary hover:text-on-primary"
          >
            <Plus size={14} /> add_employee
          </button>
        )}
      </div>

      {adminUser && formMode && (
        <section aria-label="Manage Employee" className={`${card} mb-6 p-6`}>
          <h2 className={`mb-4 text-base font-semibold ${heading}`}>
            {formMode === "create" ? "> add_employee" : `> edit_employee (${employee?.name})`}
          </h2>
          <form onSubmit={submitForm} className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              minLength={2}
              placeholder="Full name"
              aria-label="Employee name"
              value={form.name}
              onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
              className={fieldClass}
            />
            <input
              type="email"
              required
              placeholder="Work email"
              aria-label="Employee email"
              value={form.email}
              onChange={(event) => setForm((f) => ({ ...f, email: event.target.value }))}
              className={fieldClass}
            />
            <input
              type="text"
              placeholder="Role (e.g. Backend Engineer)"
              aria-label="Employee role"
              value={form.role}
              onChange={(event) => setForm((f) => ({ ...f, role: event.target.value }))}
              className={fieldClass}
            />
            <input
              type="text"
              placeholder="Department (e.g. Platform)"
              aria-label="Employee department"
              value={form.department}
              onChange={(event) => setForm((f) => ({ ...f, department: event.target.value }))}
              className={fieldClass}
            />
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" disabled={saving} className={`${btn.base} ${btn.primary}`}>
                {saving ? "saving..." : formMode === "create" ? "> create_employee" : "> save_changes"}
              </button>
              <button type="button" onClick={() => setFormMode(null)} className={`${btn.base} ${btn.ghost}`}>
                cancel
              </button>
            </div>
          </form>
        </section>
      )}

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
                {adminUser && employee.editable && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={openEdit}
                      className="flex items-center gap-1 rounded border border-outline px-2.5 py-1 font-display text-xs text-on-surface-muted hover:border-primary hover:text-primary"
                    >
                      <Pencil size={12} /> edit
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={removeEmployee}
                      className="flex items-center gap-1 rounded border border-status-red/40 px-2.5 py-1 font-display text-xs text-status-red hover:bg-status-red/10"
                    >
                      <Trash2 size={12} /> delete
                    </button>
                  </div>
                )}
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
