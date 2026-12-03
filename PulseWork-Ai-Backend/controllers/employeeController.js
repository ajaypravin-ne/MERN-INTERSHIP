import mongoose from "mongoose";
import Employee from "../model/employee.js";
import WellnessActivity from "../model/WellnessActivity.js";
import WellnessEmployee from "../model/WellnessEmployee.js";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const STATUS_MAP = {
  Healthy: "HEALTHY",
  Monitor: "WARNING",
  "Needs support": "CRITICAL",
  HEALTHY: "HEALTHY",
  WARNING: "WARNING",
  CRITICAL: "CRITICAL",
};

const ACTIVITY_TAG_MAP = {
  critical: "CRITICAL",
  warning: "WARNING",
};

const normalizeStatus = (status) => STATUS_MAP[status] || "WARNING";

const average = (values) => (values.length
  ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
  : 0);

const wellnessView = (employee) => {
  const record = employee.toJSON ? employee.toJSON() : employee;
  const weekly = Array.isArray(record.weeklyBalance) && record.weeklyBalance.length
    ? record.weeklyBalance
    : [75, 75, 75, 75, 75, 75, 75];
  return {
    id: record.id || record._id?.toString(),
    name: record.name,
    email: record.email,
    role: record.role,
    department: record.team || record.department || "General",
    status: normalizeStatus(record.status),
    wellbeingIndex: record.healthScore ?? 75,
    weekly,
    burnoutRisk: record.burnoutRisk ?? 40,
    engagement: record.engagementScore ?? 75,
    meetingLoad: record.meetingLoad ?? Math.max(0, Math.min(100, record.workloadBalance ? 100 - record.workloadBalance : 50)),
    suggestions: record.recommendation ? [record.recommendation] : [],
  };
};

// GET /api/employees  (fills the "Assigned employee" dropdown)
export async function listEmployees(_req, res) {
  const wellness = await WellnessEmployee.find().sort({ name: 1 }).lean();
  if (wellness.length) {
    return res.json({ employees: wellness.map(wellnessView) });
  }

  const employees = await Employee.find().sort({ name: 1 });
  res.json({ employees: employees.map((person) => wellnessView(person)) });
}

export async function getEmployee(req, res) {
  const wellness = mongoose.isValidObjectId(req.params.id)
    ? await WellnessEmployee.findById(req.params.id).lean()
    : await WellnessEmployee.findOne({ slug: req.params.id }).lean();
  if (wellness) return res.json({ employee: wellnessView(wellness) });

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Employee not found" });
  }

  const employee = await Employee.findById(req.params.id);
  if (!employee) return res.status(404).json({ message: "Employee not found" });
  res.json({ employee: wellnessView(employee) });
}

export async function getEmployeeSummary(_req, res) {
  const [employees, activities] = await Promise.all([
    WellnessEmployee.find().lean(),
    WellnessActivity.find().sort({ occurredAt: -1 }).limit(8).lean(),
  ]);

  const dailyTelemetry = DAYS.map((_, index) => {
    const scores = employees
      .map((person) => person.weeklyBalance?.[index])
      .filter((value) => typeof value === "number");
    return scores.length ? average(scores) : average(employees.map((person) => person.healthScore));
  });

  const healthAvg = average(employees.map((person) => person.healthScore));
  const burnoutAvg = average(employees.map((person) => person.burnoutRisk));
  const engagementAvg = average(employees.map((person) => person.engagementScore));
  const productivityAvg = average(employees.map((person) => person.workloadBalance));

  const teamGroups = new Map();
  for (const person of employees) {
    const team = person.team || "General";
    if (!teamGroups.has(team)) teamGroups.set(team, []);
    teamGroups.get(team).push(person);
  }

  const heatmap = Array.from(teamGroups.entries()).map(([team, members]) => ({
    team,
    days: DAYS.map((_, dayIndex) => {
      const risks = members.map((person) => {
        const balance = person.weeklyBalance?.[dayIndex];
        return typeof balance === "number" ? Math.max(0, Math.min(100, 100 - balance)) : person.burnoutRisk;
      });
      return average(risks);
    }),
  }));

  res.json({
    tracked: employees.length,
    metrics: {
      health: { value: healthAvg, trend: dailyTelemetry },
      burnout: { value: burnoutAvg, trend: dailyTelemetry.map((v) => Math.max(0, Math.min(100, 100 - v))) },
      engagement: { value: engagementAvg, trend: dailyTelemetry.map((v) => Math.max(0, Math.min(100, v + (engagementAvg - healthAvg)))) },
      productivity: { value: productivityAvg, trend: dailyTelemetry.map((v) => Math.max(0, Math.min(100, v + (productivityAvg - healthAvg)))) },
    },
    telemetry: dailyTelemetry.map((value, index) => ({
      day: DAYS[index],
      value,
    })),
    heatmap,
    log: activities.map((activity) => ({
      time: activity.occurredAt,
      text: activity.message,
      tag: ACTIVITY_TAG_MAP[activity.severity] || "OK",
    })),
  });
}

// POST /api/employees
export async function createEmployee(req, res) {
  res.status(201).json({ employee: await Employee.create(req.body) });
}

// PATCH /api/employees/:id
export async function updateEmployee(req, res) {
  const employee = await Employee.findByIdAndUpdate(req.params.id, req.body, { returnDocument: "after", runValidators: true });
  if (!employee) return res.status(404).json({ message: "Employee not found" });
  res.json({ employee });
}

// DELETE /api/employees/:id
export async function deleteEmployee(req, res) {
  const employee = await Employee.findByIdAndDelete(req.params.id);
  if (!employee) return res.status(404).json({ message: "Employee not found" });
  res.json({ message: "Employee deleted" });
}
