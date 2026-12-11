import { z } from "zod";

export const askQuestionSchema = z.object({
  question: z
    .string({ error: "Enter a question about your uploaded documents" })
    .trim()
    .min(3, { error: "Ask a question using at least 3 characters" })
    .max(500, { error: "Question must be 500 characters or fewer" }),
  documentId: z.string().trim().min(1, { error: "Select a valid document" }).optional(),
});
