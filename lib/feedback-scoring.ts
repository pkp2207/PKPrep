import type { CategoryScore, TranscriptMessage } from "@/lib/types";

export const FEEDBACK_CATEGORIES = [
  "Communication Skills",
  "Technical Knowledge",
  "Problem Solving",
  "Cultural Fit",
  "Confidence and Clarity",
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export interface RawFeedback {
  categoryScores: { name: string; score: number; comment: string }[];
  strengths: string[];
  areasForImprovement: string[];
  finalAssessment: string;
}

export interface NormalizedFeedback {
  totalScore: number;
  categoryScores: CategoryScore[];
  strengths: string[];
  areasForImprovement: string[];
  finalAssessment: string;
}

export function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, Math.round(score)));
}

/**
 * Turns model output into the stored shape: exactly one entry per category in a
 * fixed order, scores clamped to 0-100, and the total computed here instead of
 * trusting the model's arithmetic.
 */
export function normalizeFeedback(raw: RawFeedback): NormalizedFeedback {
  const categoryScores = FEEDBACK_CATEGORIES.map((name) => {
    const match = raw.categoryScores.find((category) => category.name === name);
    return {
      name,
      score: match ? clampScore(match.score) : 0,
      comment: match?.comment.trim() || "Not assessed in this interview.",
    };
  });

  const totalScore = clampScore(
    categoryScores.reduce((sum, category) => sum + category.score, 0) /
      categoryScores.length
  );

  const clean = (items: string[]) =>
    items.map((item) => item.trim()).filter(Boolean);

  return {
    totalScore,
    categoryScores,
    strengths: clean(raw.strengths),
    areasForImprovement: clean(raw.areasForImprovement),
    finalAssessment: raw.finalAssessment.trim(),
  };
}

export function formatTranscript(transcript: TranscriptMessage[]): string {
  return transcript
    .map((message) => {
      const speaker = message.role === "user" ? "Candidate" : "Interviewer";
      return `${speaker}: ${message.content}`;
    })
    .join("\n");
}

/** True when the candidate said anything worth assessing. */
export function hasCandidateAnswers(transcript: TranscriptMessage[]): boolean {
  return transcript.some(
    (message) => message.role === "user" && message.content.trim().length > 0
  );
}
