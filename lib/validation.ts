import { z } from "zod";

import { FEEDBACK_CATEGORIES } from "@/lib/feedback-scoring";
import { MAX_TECH_ITEMS, parseTechStack } from "@/lib/tech";

export const INTERVIEW_TYPES = ["Technical", "Behavioral", "Mixed"] as const;
export const EXPERIENCE_LEVELS = [
  "Intern",
  "Junior",
  "Mid",
  "Senior",
  "Lead",
] as const;

export const MIN_QUESTIONS = 3;
export const MAX_QUESTIONS = 15;
export const MAX_JOB_DESCRIPTION_LENGTH = 4000;
export const MIN_PASSWORD_LENGTH = 8;

const techList = z
  .array(z.string().max(30, "Keep each technology under 30 characters"))
  .min(1, "Add at least one technology")
  .max(MAX_TECH_ITEMS, `Add at most ${MAX_TECH_ITEMS} technologies`);

/** Input of the "new interview" form (all values arrive as strings). */
export const interviewFormSchema = z.object({
  role: z
    .string()
    .trim()
    .min(2, "Enter the role you are preparing for")
    .max(80, "Keep the role under 80 characters"),
  level: z.enum(EXPERIENCE_LEVELS, "Pick an experience level"),
  type: z.enum(INTERVIEW_TYPES, "Pick an interview type"),
  techstack: z.string().transform(parseTechStack).pipe(techList),
  amount: z.coerce
    .number("Enter a number of questions")
    .int("Use a whole number")
    .min(MIN_QUESTIONS, `Ask for at least ${MIN_QUESTIONS} questions`)
    .max(MAX_QUESTIONS, `Ask for at most ${MAX_QUESTIONS} questions`),
  jobDescription: z
    .string()
    .trim()
    .max(
      MAX_JOB_DESCRIPTION_LENGTH,
      `Keep the job description under ${MAX_JOB_DESCRIPTION_LENGTH} characters`
    )
    .optional(),
});

export type InterviewRequest = z.infer<typeof interviewFormSchema>;

/**
 * Body sent by the Vapi voice workflow. Values are spoken by the user and
 * extracted by an LLM, so they are looser than the form: free-text level/type
 * and numbers that may arrive as strings.
 */
export const vapiGenerateSchema = z.object({
  role: z.string().trim().min(2).max(80),
  level: z.string().trim().min(1).max(40),
  type: z.string().trim().min(1).max(40),
  techstack: z
    .union([z.string(), z.array(z.string())])
    .transform((value) =>
      parseTechStack(Array.isArray(value) ? value.join(",") : value)
    )
    .pipe(techList),
  amount: z.coerce.number().int().min(1).max(MAX_QUESTIONS),
  userid: z.string().trim().min(1).max(128),
});

export const transcriptSchema = z
  .array(
    z.object({
      role: z.enum(["user", "assistant", "system"]),
      content: z.string().max(4000),
    })
  )
  .min(1)
  .max(400);

export const createFeedbackSchema = z.object({
  interviewId: z.string().trim().min(1).max(128),
  transcript: transcriptSchema,
});

/** Shape requested from the model; normalised by `normalizeFeedback`. */
export const modelFeedbackSchema = z.object({
  categoryScores: z.array(
    z.object({
      name: z.enum(FEEDBACK_CATEGORIES),
      score: z.number().describe("Score from 0 to 100"),
      comment: z.string().describe("Two or three specific sentences"),
    })
  ),
  strengths: z.array(z.string()),
  areasForImprovement: z.array(z.string()),
  finalAssessment: z.string(),
});

export const modelQuestionsSchema = z.object({
  questions: z.array(z.string()),
});

export const authFormSchema = (type: "sign-in" | "sign-up") =>
  z.object({
    name:
      type === "sign-up"
        ? z
            .string()
            .trim()
            .min(2, "Enter your name")
            .max(60, "Keep your name under 60 characters")
        : z.string().optional(),
    email: z.email("Enter a valid email address"),
    password:
      type === "sign-up"
        ? z
            .string()
            .min(
              MIN_PASSWORD_LENGTH,
              `Use at least ${MIN_PASSWORD_LENGTH} characters`
            )
            .max(128, "Use at most 128 characters")
        : z.string().min(1, "Enter your password"),
  });

export const displayNameSchema = z.string().trim().min(2).max(60);
