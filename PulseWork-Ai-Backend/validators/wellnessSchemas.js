import { z } from "zod";

export const wellnessQuerySchema = z.object({
  question: z.string({ error: "Ask a question about team telemetry" })
    .trim()
    .min(3, { error: "Ask a question using at least 3 characters" })
    .max(500, { error: "Question must be 500 characters or fewer" }),
});

export const terminalCommandSchema = z.object({
  command: z.string({ error: "Enter a terminal command or question" })
    .trim()
    .min(1, { error: "Enter a terminal command or question" })
    .max(500, { error: "Command must be 500 characters or fewer" }),
});

export const checkInSchema = z.object({
  energy: z.number({ error: "Choose an energy level (1-5)" }).int().min(1).max(5),
  workload: z.enum(["Balanced", "Busy", "Overloaded"], { error: "Choose a workload level" }),
  note: z.string().trim().max(240, { error: "Note must be 240 characters or fewer" }).optional().default(""),
});
