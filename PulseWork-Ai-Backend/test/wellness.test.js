import { test } from "node:test";
import assert from "node:assert/strict";
import { createInsight } from "../controllers/wellnessController.js";

const employees = [
  { name: "David Kim", role: "Engineer", healthScore: 68, burnoutRisk: 82, workloadHours: 48 },
  { name: "Elena Rostova", role: "Designer", healthScore: 84, burnoutRisk: 16, workloadHours: 38 },
];

test("wellness insight reports highest risk without diagnosing", () => {
  const answer = createInsight("Who is at highest burnout risk?", employees);
  assert.match(answer, /David Kim/);
  assert.match(answer, /82\/100/);
  assert.match(answer, /not as diagnoses/);
});

test("workload insight identifies profiles above the reference point", () => {
  const answer = createInsight("How is the team workload?", employees);
  assert.match(answer, /David Kim \(48h\)/);
  assert.match(answer, /recovery time/);
});

test("insight explains when no profiles are available", () => {
  assert.match(createInsight("Summarize", []), /No team telemetry is available yet/);
});
