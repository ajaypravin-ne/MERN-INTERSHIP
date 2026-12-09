import mongoose from "mongoose";
import CheckIn from "../model/CheckIn.js";
import WellnessActivity from "../model/WellnessActivity.js";
import WellnessEmployee from "../model/WellnessEmployee.js";
import { generateGeminiInsight } from "../services/geminiService.js";

const average = (values) => values.length
  ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
  : 0;

const serializeEmployee = (employee) => {
  const { _id, __v, ...fields } = employee;
  return { ...fields, id: _id.toString() };
};

export function createInsight(question, employees) {
  if (!employees.length) {
    return "No team telemetry is available yet. Seed the demo profiles or add team wellbeing data before asking for an analysis.";
  }

  const prompt = question.toLowerCase();
  const ranked = [...employees].sort((a, b) => b.burnoutRisk - a.burnoutRisk);
  const averageHealth = average(employees.map((person) => person.healthScore));
  const averageHours = average(employees.map((person) => person.workloadHours));

  if (/risk|burnout|highest|who is/.test(prompt)) {
    const top = ranked.slice(0, 3).map((person) =>
      `${person.name} (${person.role}) has a modeled burnout-risk signal of ${person.burnoutRisk}/100`
    );
    return `${top.join(". ")}. Treat these indicators as prompts for a private, supportive check-in, not as diagnoses or performance ratings.`;
  }

  if (/workload|hours|capacity|late|sprint/.test(prompt)) {
    const aboveBaseline = employees.filter((person) => person.workloadHours > 40);
    if (!aboveBaseline.length) {
      return `The team is averaging ${averageHours} hours per person this week, with no profile above the 40-hour reference point. Confirm capacity and leave room for recovery.`;
    }
    const names = aboveBaseline.map((person) => `${person.name} (${person.workloadHours}h)`).join(", ");
    return `The team is averaging ${averageHours} hours per person this week. ${names} are above the 40-hour reference point; consider reviewing commitments together and protecting recovery time.`;
  }

  if (/recommend|advice|support|next step|what should/.test(prompt)) {
    const highest = ranked[0];
    return `Start with a private check-in with ${highest.name}, whose current modeled risk signal is ${highest.burnoutRisk}/100. Ask how workload feels, listen without making assumptions, and agree on one practical adjustment. Team average wellbeing is ${averageHealth}/100.`;
  }

  return `Current team snapshot: ${employees.length} profiles, average wellbeing ${averageHealth}/100, and ${averageHours} average work hours per person this week. Ask about burnout risk, workload, or supportive next steps for more detail.`;
}

export async function getDashboard(_req, res) {
  const [employees, activities] = await Promise.all([
    WellnessEmployee.find().sort({ name: 1 }).lean(),
    WellnessActivity.find().sort({ occurredAt: -1 }).limit(8).lean(),
  ]);
  const elevatedRisk = employees.filter((person) => person.burnoutRisk >= 60).length;

  res.json({
    metrics: {
      teamHealth: average(employees.map((person) => person.healthScore)),
      atRisk: employees.length ? Math.round((elevatedRisk / employees.length) * 100) : 0,
      atRiskCount: elevatedRisk,
      workloadBalance: average(employees.map((person) => person.workloadBalance)),
      engagement: average(employees.map((person) => person.engagementScore)),
    },
    employees: employees.map(serializeEmployee),
    activities: activities.map((activity) => {
      const { _id, __v, ...fields } = activity;
      return { ...fields, id: _id.toString() };
    }),
  });
}

export async function getEmployee(req, res) {
  const employee = mongoose.isValidObjectId(req.params.id)
    ? await WellnessEmployee.findById(req.params.id).lean()
    : await WellnessEmployee.findOne({ slug: req.params.id }).lean();
  if (!employee) return res.status(404).json({ message: "Employee profile not found" });
  res.json({ employee: serializeEmployee(employee) });
}

export async function queryWellness(req, res) {
  const [employees] = await Promise.all([
    WellnessEmployee.find()
      .select("healthScore burnoutRisk workloadHours workloadBalance engagementScore -_id")
      .lean(),
    WellnessActivity.create({ message: "AI terminal reviewed current team telemetry." }),
  ]);
  res.json({ answer: await generateGeminiInsight(req.body.question, employees) });
}

export async function listMyCheckIns(req, res) {
  const checkIns = await CheckIn.find({ userId: req.user.id })
    .sort({ createdAt: -1 })
    .limit(10);
  res.json({ checkIns });
}

export async function createCheckIn(req, res) {
  const checkIn = await CheckIn.create({
    userId: req.user.id,
    energy: req.body.energy,
    workload: req.body.workload,
    note: req.body.note || "",
  });

  await WellnessActivity.create({
    severity: req.body.workload === "Overloaded" ? "warning" : "",
    message: `Team member submitted a pulse check-in (${req.body.workload}, energy ${req.body.energy}/5).`,
  }).catch(() => {});

  res.status(201).json({ checkIn });
}
