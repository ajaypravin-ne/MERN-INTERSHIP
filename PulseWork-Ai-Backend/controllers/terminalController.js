import WellnessActivity from "../model/WellnessActivity.js";
import WellnessEmployee from "../model/WellnessEmployee.js";
import { generateGeminiInsight } from "../services/geminiService.js";
import { ACTIVITY_ROLES } from "../utils/roles.js";

const riskTag = (risk) => (risk >= 60 ? "CRITICAL" : risk >= 40 ? "WARNING" : "HEALTHY");

/**
 * Formats a structured terminal response for `AiTerminal.jsx`.
 */
export function buildHelpResponse(command, role) {
  if (!ACTIVITY_ROLES.RUN_AI_TERMINAL.includes(role)) {
    return {
      command,
      lines: [
        { text: "Available commands:", tag: "ACTIVE" },
        { text: "  help    Show available PulseWork shell commands" },
        { text: "  scan, status, and AI team queries require Manager or Admin access.", tag: "WARNING" },
      ],
    };
  }

  return {
    command,
    lines: [
      { text: "Available commands:", tag: "ACTIVE" },
      { text: "  help    Show available PulseWork shell commands" },
      { text: "  scan    Scan team burnout risk across tracked profiles" },
      { text: "  status  Alias for scan" },
      { text: "  <question>  Ask about burnout risk, workload hours, or next steps", tag: "OK" },
    ],
  };
}

/**
 * POST /api/terminal
 */
export async function runTerminalCommand(req, res) {
  const command = req.body.command;
  const normalized = command.toLowerCase();

  if (normalized === "help" || normalized === "?") {
    return res.json(buildHelpResponse(command, req.user.role));
  }

  if (!ACTIVITY_ROLES.RUN_AI_TERMINAL.includes(req.user.role)) {
    return res.status(403).json({
      message: "Only managers and admins can run AI scans or team telemetry queries",
    });
  }

  if (normalized === "scan" || normalized === "status") {
    const [employees] = await Promise.all([
      WellnessEmployee.find().sort({ burnoutRisk: -1 }).lean(),
      WellnessActivity.create({ message: "AI terminal ran a team burnout risk scan." }),
    ]);

    if (!employees.length) {
      return res.json({
        command,
        lines: [{ text: "No team telemetry is available yet. Run `npm run db:seed` in the backend first.", tag: "WARNING" }],
      });
    }

    return res.json({
      command,
      lines: [
        { text: `Scanning ${employees.length} tracked team profiles...`, tag: "ACTIVE" },
        ...employees.map((person) => ({
          text: person.name,
          risk: person.burnoutRisk,
          tag: riskTag(person.burnoutRisk),
        })),
      ],
    });
  }

  const [employees] = await Promise.all([
    WellnessEmployee.find()
      .select("healthScore burnoutRisk workloadHours workloadBalance engagementScore -_id")
      .lean(),
    WellnessActivity.create({ message: "AI terminal reviewed current team telemetry." }),
  ]);

  return res.json({
    command,
    lines: [{ text: await generateGeminiInsight(command, employees), tag: "OK" }],
  });
}
