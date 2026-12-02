import { describe, expect, it } from "vitest";

import {
  clampScore,
  FEEDBACK_CATEGORIES,
  formatTranscript,
  hasCandidateAnswers,
  normalizeFeedback,
} from "@/lib/feedback-scoring";

const raw = (scores: Record<string, number>) => ({
  categoryScores: Object.entries(scores).map(([name, score]) => ({
    name,
    score,
    comment: ` ${name} comment `,
  })),
  strengths: [" Clear ", ""],
  areasForImprovement: ["  ", "Depth"],
  finalAssessment: "  Good.  ",
});

describe("clampScore", () => {
  it("rounds and clamps to 0-100", () => {
    expect(clampScore(72.6)).toBe(73);
    expect(clampScore(-5)).toBe(0);
    expect(clampScore(140)).toBe(100);
    expect(clampScore(Number.NaN)).toBe(0);
  });
});

describe("normalizeFeedback", () => {
  it("computes the total as the mean of the five categories", () => {
    const result = normalizeFeedback(
      raw({
        "Communication Skills": 80,
        "Technical Knowledge": 60,
        "Problem Solving": 70,
        "Cultural Fit": 90,
        "Confidence and Clarity": 50,
      })
    );

    expect(result.totalScore).toBe(70);
    expect(result.categoryScores.map((category) => category.name)).toEqual([
      ...FEEDBACK_CATEGORIES,
    ]);
  });

  it("fills missing categories with zero and ignores unknown ones", () => {
    const result = normalizeFeedback(
      raw({ "Technical Knowledge": 100, "Made Up Category": 100 })
    );

    expect(result.categoryScores).toHaveLength(5);
    expect(result.categoryScores[0]).toMatchObject({
      name: "Communication Skills",
      score: 0,
      comment: "Not assessed in this interview.",
    });
    expect(result.totalScore).toBe(20);
  });

  it("clamps out-of-range scores before averaging", () => {
    const result = normalizeFeedback(
      raw({
        "Communication Skills": 500,
        "Technical Knowledge": -50,
        "Problem Solving": 100,
        "Cultural Fit": 100,
        "Confidence and Clarity": 100,
      })
    );

    expect(result.categoryScores[0].score).toBe(100);
    expect(result.categoryScores[1].score).toBe(0);
    expect(result.totalScore).toBe(80);
  });

  it("uses the first entry when the model repeats a category", () => {
    const result = normalizeFeedback({
      ...raw({}),
      categoryScores: [
        { name: "Problem Solving", score: 40, comment: "first" },
        { name: "Problem Solving", score: 90, comment: "second" },
      ],
    });

    expect(result.categoryScores[2]).toMatchObject({ score: 40, comment: "first" });
  });

  it("trims text and drops empty list items", () => {
    const result = normalizeFeedback(raw({}));

    expect(result.strengths).toEqual(["Clear"]);
    expect(result.areasForImprovement).toEqual(["Depth"]);
    expect(result.finalAssessment).toBe("Good.");
  });
});

describe("transcript helpers", () => {
  it("labels speakers", () => {
    expect(
      formatTranscript([
        { role: "assistant", content: "Tell me about React." },
        { role: "user", content: "It is a UI library." },
      ])
    ).toBe("Interviewer: Tell me about React.\nCandidate: It is a UI library.");
  });

  it("detects whether the candidate answered", () => {
    expect(hasCandidateAnswers([{ role: "assistant", content: "Hello" }])).toBe(false);
    expect(hasCandidateAnswers([{ role: "user", content: "   " }])).toBe(false);
    expect(hasCandidateAnswers([{ role: "user", content: "Hi" }])).toBe(true);
  });
});
