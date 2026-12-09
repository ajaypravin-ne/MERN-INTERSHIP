import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardList, CalendarDays, Trash2 } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiRequest, getSession } from "@/data/api";
import { isManagerOrAdmin } from "@/data/roles";
import { formatDate, useTasks } from "@/data/useTasks";
import FormField from "@/components/FormField";
import IconInput from "@/components/IconInput";
import { btn, card, fieldClass, heading, label } from "@/theme";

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
  const user = getSession()?.user;
  const canManageTasks = isManagerOrAdmin(user);
  const [apiError, setApiError] = useState("");
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [filter, setFilter] = useState("all"); // "all" | "pending" | "completed"
  const { tasks, loading, error: tasksError, toggleTask, deleteTask, refreshTasks } = useTasks();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { assignedTo: "", priority: "Medium" },
  });

  useEffect(() => {
    if (!canManageTasks) return undefined;
    let active = true;
    apiRequest("/employees").then(({ employees: list }) => { if (active) setEmployees(list); }).catch(() => {});
    return () => { active = false; };
  }, [canManageTasks]);

  const onSubmit = async (data) => {
    setApiError("");
    setSaving(true);
    try {
      await apiRequest("/tasks", { method: "POST", body: JSON.stringify(data) });
      reset({ title: "", description: "", assignedTo: "", priority: "Medium", dueDate: "" });
      await refreshTasks();
    } catch (error) {
      setApiError(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title={canManageTasks ? "> task_operations" : "> my_tasks"}
      subtitle={canManageTasks ? "Assign tasks to teammates and track completion." : "View and complete tasks assigned to you."}
    >
      <div className="space-y-6">
        {canManageTasks ? (
          <motion.section
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className={`${card} p-8`}
          >
            <h2 className={`text-2xl font-bold ${heading}`}>&gt; create_task</h2>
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
                <button type="submit" disabled={saving} className={`${btn.base} ${btn.primary} w-full`}>
                  {saving ? "creating..." : "> create_task"}
                </button>
                <Link to="/dashboard" className={`${btn.base} ${btn.ghost} w-full`}>back to dashboard</Link>
              </div>
            </form>
          </motion.section>
        ) : (
          <div className={`${card} p-5`}>
            <span className={`${label} text-secondary`}>[ROLE_ACCESS: USER]</span>
            <p className="mt-1 text-sm text-on-surface-muted">
              You can view and mark your own assigned tasks as complete. Creating, assigning, or deleting tasks is restricted to Managers and Admins.
            </p>
          </div>
        )}

        <section aria-label="Task List" className={`${card} p-6`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className={`text-lg font-semibold ${heading}`}>{canManageTasks ? "> team_tasks" : "> assigned_tasks"}</h2>
            <div className="flex items-center gap-2">
              {["all", "pending", "completed"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded border px-2.5 py-1 font-display text-xs capitalize transition-colors ${
                    filter === tab
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-outline text-on-surface-muted hover:border-primary/60"
                  }`}
                >
                  {tab}
                </button>
              ))}
              <span className={`${label} ml-1 text-primary`}>{tasks.length}_TASKS</span>
            </div>
          </div>
          {tasksError && <p role="alert" className="mb-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{tasksError}</p>}
          {loading ? (
            <p className="py-8 text-center font-display text-sm text-on-surface-muted">&gt; loading tasks...</p>
          ) : (() => {
            const visibleTasks = tasks.filter((task) => {
              if (filter === "pending") return !task.done;
              if (filter === "completed") return !!task.done;
              return true;
            });
            return visibleTasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-on-surface-muted">No tasks found for this filter.</p>
            ) : (
              <ul className="divide-y divide-outline">
                {visibleTasks.map((task) => (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={!!task.done}
                      onChange={() => toggleTask(task.id)}
                      className="mt-1 h-4 w-4 accent-primary"
                    />
                    <div className="min-w-0">
                      <p className={`font-medium ${task.done ? "line-through text-on-surface-muted" : ""}`}>{task.title}</p>
                      <p className="text-sm text-on-surface-muted">{task.description}</p>
                      <p className="mt-1 font-display text-xs text-secondary">
                        Assigned: {task.assignedTo} · Priority: {task.priority} · Due: {formatDate(task.dueDate)}
                      </p>
                    </div>
                  </label>
                  {canManageTasks && (
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      aria-label={`Delete ${task.title}`}
                      className="rounded border border-status-red/40 px-2.5 py-1.5 font-display text-xs text-status-red transition-colors hover:bg-status-red/10"
                    >
                      <Trash2 size={14} className="inline mr-1" /> delete
                    </button>
                  )}
                </li>
                ))}
              </ul>
            );
          })()}
        </section>
      </div>
    </DashboardLayout>
  );
}
export default TaskForm;
