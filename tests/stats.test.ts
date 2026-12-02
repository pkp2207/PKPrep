import { describe, expect, it } from "vitest";

import { computeProgressStats, latestFeedbackByInterview } from "@/lib/stats";
import type { Feedback } from "@/lib/types";

const feedback = (
  id: string,
  interviewId: string,
  totalScore: number,
  day: number,
  technical = totalScore
): Feedback => ({
  id,
  interviewId,
  userId: "user",
  totalScore,
  categoryScores: [
    { name: "Technical Knowledge", score: technical, comment: "" },
    { name: "Communication Skills", score: totalScore, comment: "" },
  ],
  strengths: [],
  areasForImprovement: [],
  finalAssessment: "",
  createdAt: `2026-01-${String(day).padStart(2, "0")}T10:00:00.000Z`,
});

describe("computeProgressStats", () => {
  it("returns empty stats when there is no feedback", () => {
    expect(computeProgressStats([])).toMatchObject({
      attempts: 0,
      averageScore: null,
      latestScore: null,
      trend: null,
      recentScores: [],
    });
  });

  it("has no trend after a single attempt", () => {
    const stats = computeProgressStats([feedback("a", "i1", 64, 1)]);

    expect(stats).toMatchObject({
      attempts: 1,
      interviewsCompleted: 1,
      averageScore: 64,
      bestScore: 64,
      latestScore: 64,
      trend: null,
    });
  });

  it("summarises attempts regardless of input order", () => {
    const stats = computeProgressStats([
      feedback("b", "i1", 70, 2, 50),
      feedback("c", "i2", 90, 3, 80),
      feedback("a", "i1", 50, 1, 20),
    ]);

    expect(stats.attempts).toBe(3);
    expect(stats.interviewsCompleted).toBe(2);
    expect(stats.averageScore).toBe(70);
    expect(stats.bestScore).toBe(90);
    expect(stats.latestScore).toBe(90);
    // 90 minus the average of the earlier two (60).
    expect(stats.trend).toBe(30);
    expect(stats.recentScores.map((item) => item.score)).toEqual([50, 70, 90]);
    expect(stats.categoryAverages).toContainEqual({
      name: "Technical Knowledge",
      average: 50,
    });
  });

  it("reports a negative trend when the latest attempt is worse", () => {
    const stats = computeProgressStats([
      feedback("a", "i1", 80, 1),
      feedback("b", "i1", 60, 2),
    ]);

    expect(stats.trend).toBe(-20);
  });

  it("keeps only the most recent scores for the sparkline", () => {
    const many = Array.from({ length: 20 }, (_, index) =>
      feedback(`f${index}`, "i1", index, index + 1)
    );
    const stats = computeProgressStats(many);

    expect(stats.recentScores).toHaveLength(12);
    expect(stats.recentScores.at(-1)?.score).toBe(19);
    expect(stats.recentScores[0].score).toBe(8);
  });
});

describe("latestFeedbackByInterview", () => {
  it("keeps the newest attempt per interview", () => {
    const latest = latestFeedbackByInterview([
      feedback("old", "i1", 40, 1),
      feedback("new", "i1", 75, 5),
      feedback("other", "i2", 60, 2),
    ]);

    expect(latest.get("i1")?.id).toBe("new");
    expect(latest.get("i2")?.id).toBe("other");
    expect(latest.size).toBe(2);
  });
});
