import Task from "../model/Task.js";
import User from "../model/User.js";
import { recordAudit } from "../utils/audit.js";
import { ACTIVITY_ROLES, isPrivilegedRole } from "../utils/roles.js";

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function buildUserTaskFilter(userId) {
  const filters = [{ createdBy: userId }, { assignedToUser: userId }];
  const account = await User.findById(userId).select("name email").lean();
  if (account?.name) {
    filters.push({ assignedTo: new RegExp(`^${escapeRegExp(account.name)}$`, "i") });
  }
  if (account?.email) {
    filters.push({ assignedTo: new RegExp(`^${escapeRegExp(account.email)}$`, "i") });
  }
  return { $or: filters };
}

async function resolveAssignedUserId(assignedTo) {
  if (!assignedTo) return undefined;
  const trimmed = assignedTo.trim();
  const assignee = await User.findOne({
    $or: [
      { email: trimmed.toLowerCase() },
      { name: new RegExp(`^${escapeRegExp(trimmed)}$`, "i") },
    ],
  }).select("_id").lean();
  return assignee?._id;
}

// GET /api/tasks
export async function listTasks(req, res) {
  const filter = isPrivilegedRole(req.user.role)
    ? {}
    : await buildUserTaskFilter(req.user.id);
  const tasks = await Task.find(filter).sort({ createdAt: -1 });
  res.json({ tasks });
}

// POST /api/tasks (admin/manager only)
export async function createTask(req, res) {
  const assignedToUser = await resolveAssignedUserId(req.body.assignedTo);
  const task = await Task.create({
    ...req.body,
    ...(assignedToUser && { assignedToUser }),
    createdBy: req.user.id,
  });
  await recordAudit(req, {
    action: "TASK_CREATED",
    target: task.title,
    details: `Assigned to ${task.assignedTo} (${task.priority})`,
  });
  res.status(201).json({ task });
}

// PATCH /api/tasks/:id (managers/admins can edit all fields; users can only toggle done on their own tasks)
export async function updateTask(req, res) {
  if (ACTIVITY_ROLES.MANAGE_TASKS.includes(req.user.role)) {
    const updatePayload = { ...req.body };
    if (typeof req.body.assignedTo === "string") {
      updatePayload.assignedToUser = (await resolveAssignedUserId(req.body.assignedTo)) || null;
    }
    const task = await Task.findByIdAndUpdate(req.params.id, updatePayload, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!task) return res.status(404).json({ message: "Task not found" });
    return res.json({ task });
  }

  const updateFields = Object.keys(req.body);
  if (updateFields.some((field) => field !== "done")) {
    return res.status(403).json({ message: "Only managers and admins can edit or reassign task details" });
  }

  const ownershipFilter = await buildUserTaskFilter(req.user.id);
  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, ...ownershipFilter },
    { done: req.body.done },
    { returnDocument: "after", runValidators: true }
  );

  if (!task) {
    const exists = await Task.exists({ _id: req.params.id });
    if (exists) {
      return res.status(403).json({ message: "You can only update your own assigned tasks" });
    }
    return res.status(404).json({ message: "Task not found" });
  }

  return res.json({ task });
}

// DELETE /api/tasks/:id (admin/manager only)
export async function deleteTask(req, res) {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) return res.status(404).json({ message: "Task not found" });
  await recordAudit(req, {
    action: "TASK_DELETED",
    target: task.title,
    details: `Assigned to ${task.assignedTo}`,
  });
  res.json({ message: "Task deleted" });
}
