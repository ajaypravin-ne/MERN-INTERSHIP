import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardList, CalendarDays } from "lucide-react";
import Logo from "@/components/Logo";
import { apiRequest, getSession } from "@/data/api";
import FormField from "@/components/FormField";
import IconInput from "@/components/IconInput";
import { btn, card, fieldClass, heading } from "@/theme";

// Colour of each priority when selected
const priorityStyle = {
  Low: "peer-checked:border-primary peer-checked:bg-primary/15",
  Medium: "peer-checked:border-status-yellow peer-checked:bg-status-yellow/15",
  High: "peer-checked:border-status-red peer-checked:bg-status-red/15",
};

const schema = z.object({
  title: z.string().min(3, { error: "Title must be at least 3 characters" }),
  description: z.string().min(10, { error: "Describe the task in at least 10 characters" }),
  assignedTo: z.string().min(1, { error: "Choose an employee" }),
  priority: z.enum(["Low", "Medium", "High"], { error: "Choose a priority" }),
  dueDate: z
    .string()
    .min(1, { error: "Pick a due date" })
    .refine((v) => new Date(v + "T00:00:00") >= new Date(new Date().setHours(0, 0, 0, 0)), {
      error: "Due date can't be in the past",
    }),
});

function TaskForm() {
  const navigate = useNavigate();
  const [apiError, setApiError] = useState("");
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState([]);
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { assignedTo: "", priority: "Medium" },
  });

  useEffect(() => {
    let active = true;
    apiRequest("/employees").then(({ employees: list }) => { if (active) setEmployees(list); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const onSubmit = async (data) => {
    setApiError("");
    setSaving(true);
    try {
      await apiRequest("/tasks", { method: "POST", body: JSON.stringify(data) });
      navigate("/dashboard");
    } catch (error) {
      setApiError(error.message);
    } finally {
      setSaving(false);
    }
  };
  const userName = getSession()?.user?.name || "Your teammate";

  return (
    <div className="min-h-screen text-on-surface">
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-outline bg-surface/90 px-6 py-4">
        <Logo />
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/40 bg-primary-soft font-display text-sm font-bold text-primary">{userName[0].toUpperCase()}</span>
      </header>

      <main className="relative mx-auto max-w-2xl px-6 py-10">
                <p className="relative mb-4 font-display text-xs text-on-surface-muted"><Link to="/dashboard" className="hover:text-primary">dashboard</Link> / <span className="text-primary">new_task</span></p>

        <motion.section
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className={`${card} relative p-8`}
        >
          <h1 className={`text-2xl font-bold ${heading}`}>&gt; create_task</h1>
          <p className="mb-6 mt-1 text-sm text-on-surface-muted">Fill in the details and assign it to a teammate.</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-1">

            <FormField label="Task title" htmlFor="title" error={errors.title?.message}>
              <IconInput id="title" icon={ClipboardList} placeholder="e.g. Design the dashboard"
                error={!!errors.title} {...register("title")} />
            </FormField>

            <FormField label="Description" htmlFor="description" error={errors.description?.message}>
              <textarea id="description" rows={3} placeholder="What needs to be done?"
                className={fieldClass} {...register("description")} />
            </FormField>

            <FormField label="Assigned employee" htmlFor="assignedTo" error={errors.assignedTo?.message}>
              <select id="assignedTo" className={fieldClass} {...register("assignedTo")}>
                <option value="">Choose an employee</option>
                {employees.map((e) => <option key={e.id} value={e.name}>{e.name} — {e.role}</option>)}
              </select>
            </FormField>

            <div className="grid gap-x-4 sm:grid-cols-2">
              {/* Priority: 3 radio buttons styled as a segmented selector */}
              <FormField label="Priority" error={errors.priority?.message}>
                <div className="flex gap-2">
                  {Object.keys(priorityStyle).map((p) => (
                    <label key={p} className="flex-1 cursor-pointer">
                      <input type="radio" value={p} className="peer sr-only" {...register("priority")} />
                      <span className={`block rounded border border-outline bg-surface py-3 text-center font-display text-xs text-on-surface-muted transition-colors peer-checked:text-on-surface peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 ${priorityStyle[p]}`}>
                        {p}
                      </span>
                    </label>
                  ))}
                </div>
              </FormField>

              <FormField label="Due date" htmlFor="dueDate" error={errors.dueDate?.message}>
                <div className="relative">
                  <CalendarDays size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted" />
                  <input id="dueDate" type="date" className={fieldClass} {...register("dueDate")} />
                </div>
              </FormField>
            </div>

            <div className="space-y-2 pt-2">
              {apiError && <p role="alert" className="rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{apiError}</p>}
              <button type="submit" disabled={saving} className={`${btn.base} ${btn.primary} w-full `}>
                {saving ? "creating..." : "> create_task"}
              </button>
              <Link to="/dashboard" className={`${btn.base} ${btn.ghost} w-full`}>cancel</Link>
            </div>
          </form>
        </motion.section>
      </main>
    </div>
  );
}
export default TaskForm;
