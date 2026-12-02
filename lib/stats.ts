import type { Feedback } from "@/lib/types";

export interface CategoryAverage {
  name: string;
  average: number;
}

export interface ProgressStats {
  attempts: number;
  interviewsCompleted: number;
  averageScore: number | null;
  bestScore: number | null;
  latestScore: number | null;
  /** Latest score minus the average of all earlier attempts. */
  trend: number | null;
  categoryAverages: CategoryAverage[];
  /** Oldest to newest, capped to the most recent attempts. */
  recentScores: { score: number; createdAt: string }[];
}

const RECENT_LIMIT = 12;

const average = (values: number[]) =>
  Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

export function sortNewestFirst<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Most recent feedback per interview, keyed by interview id. */
export function latestFeedbackByInterview(
  feedback: Feedback[]
): Map<string, Feedback> {
  const latest = new Map<string, Feedback>();
  for (const item of sortNewestFirst(feedback)) {
    if (!latest.has(item.interviewId)) latest.set(item.interviewId, item);
  }
  return latest;
}

export function computeProgressStats(feedback: Feedback[]): ProgressStats {
  if (feedback.length === 0) {
    return {
      attempts: 0,
      interviewsCompleted: 0,
      averageScore: null,
      bestScore: null,
      latestScore: null,
      trend: null,
      categoryAverages: [],
      recentScores: [],
    };
  }

  const newestFirst = sortNewestFirst(feedback);
  const scores = newestFirst.map((item) => item.totalScore);
  const [latestScore, ...earlier] = scores;

  const categoryTotals = new Map<string, number[]>();
  for (const item of newestFirst) {
    for (const category of item.categoryScores ?? []) {
      const list = categoryTotals.get(category.name) ?? [];
      list.push(category.score);
      categoryTotals.set(category.name, list);
    }
  }

  return {
    attempts: feedback.length,
    interviewsCompleted: new Set(feedback.map((item) => item.interviewId)).size,
    averageScore: average(scores),
    bestScore: Math.max(...scores),
    latestScore,
    trend: earlier.length > 0 ? latestScore - average(earlier) : null,
    categoryAverages: [...categoryTotals.entries()].map(([name, values]) => ({
      name,
      average: average(values),
    })),
    recentScores: newestFirst
      .slice(0, RECENT_LIMIT)
      .reverse()
      .map((item) => ({ score: item.totalScore, createdAt: item.createdAt })),
  };
}
