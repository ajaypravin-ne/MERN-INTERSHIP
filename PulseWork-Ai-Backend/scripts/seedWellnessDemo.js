import "dotenv/config";
import { connectDB, disconnectDB } from "../config/dbConfig.js";
import WellnessActivity from "../model/WellnessActivity.js";
import WellnessEmployee from "../model/WellnessEmployee.js";
import Employee from "../model/employee.js";

const employees = [
  {
    name: "David Kim", slug: "david-kim", role: "Staff Backend Engineer", team: "Platform",
    healthScore: 68, burnoutRisk: 82, workloadHours: 48, workloadBalance: 76, engagementScore: 74,
    weeklyBalance: [77, 74, 72, 68, 64, 65, 68], status: "Needs support",
    recommendation: "Check in privately about the recent late-night release pattern and agree on a recovery day or a lighter on-call rotation.",
  },
  {
    name: "Marcus Vance", slug: "marcus-vance", role: "Engineering Manager", team: "Platform",
    healthScore: 86, burnoutRisk: 48, workloadHours: 41, workloadBalance: 92, engagementScore: 87,
    weeklyBalance: [82, 83, 85, 84, 86, 87, 86], status: "Monitor",
    recommendation: "Review meeting load and protect a couple of uninterrupted focus blocks this week.",
  },
  {
    name: "Elena Rostova", slug: "elena-rostova", role: "Senior Product Designer", team: "Experience",
    healthScore: 84, burnoutRisk: 16, workloadHours: 38, workloadBalance: 96, engagementScore: 92,
    weeklyBalance: [77, 80, 82, 82, 84, 83, 84], status: "Healthy",
    recommendation: "Keep the current pace and ask whether upcoming milestones feel achievable.",
  },
  {
    name: "Priya Nair", slug: "priya-nair", role: "Data Scientist", team: "Insights",
    healthScore: 98, burnoutRisk: 24, workloadHours: 36, workloadBalance: 98, engagementScore: 94,
    weeklyBalance: [90, 92, 94, 95, 96, 97, 98], status: "Healthy",
    recommendation: "Maintain the healthy balance and check that priorities stay clear during the next sprint.",
  },
];

const activities = [
  { key: "seed-activity-1", severity: "critical", message: "David Kim's workload crossed the team support threshold." },
  { key: "seed-activity-2", severity: "warning", message: "Marcus Vance has a sustained meeting-heavy week." },
  { key: "seed-activity-3", severity: "", message: "Elena Rostova's wellbeing score is holding steady." },
  { key: "seed-activity-4", severity: "", message: "Weekly team telemetry summary is ready." },
];

try {
  await connectDB();
  const now = Date.now();
  for (const [index, employee] of employees.entries()) {
    await WellnessEmployee.updateOne(
      { slug: employee.slug },
      { $setOnInsert: { ...employee, lastActive: new Date(now - index * 18 * 60 * 1000) } },
      { upsert: true }
    );
    await Employee.updateOne(
      { email: `${employee.slug}@pulsework.ai` },
      {
        $setOnInsert: {
          name: employee.name,
          email: `${employee.slug}@pulsework.ai`,
          role: employee.role,
          department: employee.team,
        },
      },
      { upsert: true }
    );
  }
  for (const [index, activity] of activities.entries()) {
    await WellnessActivity.updateOne(
      { key: activity.key },
      { $setOnInsert: { ...activity, occurredAt: new Date(now - index * 45 * 60 * 1000) } },
      { upsert: true }
    );
  }
  console.log("Wellness demo profiles and activity are ready.");
} catch (error) {
  console.error("Could not seed wellness demo data:", error.message);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
