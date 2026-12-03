import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
const getInterviewById = vi.fn();
const generateFeedback = vi.fn();
const add = vi.fn();
const rateLimitCheck = vi.fn();

vi.mock("@/lib/rate-limit-store", () => ({
  createDistributedRateLimiter: () => ({ check: rateLimitCheck }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));
vi.mock("@/lib/data/interviews", () => ({ getInterviewById }));
vi.mock("@/lib/ai/feedback", () => ({ generateFeedback }));
vi.mock("@/firebase/admin", () => ({
  adminDb: () => ({ collection: () => ({ add }) }),
}));

const transcript = [
  { role: "assistant", content: "What is React?" },
  { role: "user", content: "A library for building user interfaces." },
];

const run = async (input: unknown) => {
  const { createFeedbackAction } = await import("@/lib/actions/feedback.action");
  return createFeedbackAction(input as Parameters<typeof createFeedbackAction>[0]);
};

describe("createFeedbackAction", () => {
  beforeEach(() => {
    vi.resetModules();
    getCurrentUser.mockReset().mockResolvedValue({ id: "session-user", name: "Pat", email: "" });
    getInterviewById.mockReset().mockResolvedValue({
      id: "interview-1",
      role: "Dev",
      level: "Junior",
      type: "Mixed",
      techstack: ["React"],
    });
    generateFeedback.mockReset().mockResolvedValue({
      totalScore: 70,
      categoryScores: [],
      strengths: [],
      areasForImprovement: [],
      finalAssessment: "Fine.",
    });
    add.mockReset().mockResolvedValue({ id: "feedback-1" });
    rateLimitCheck.mockReset().mockResolvedValue({ ok: true, retryAfterMs: 0 });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("refuses when nobody is signed in", async () => {
    getCurrentUser.mockResolvedValue(null);

    const result = await run({ interviewId: "interview-1", transcript });

    expect(result.ok).toBe(false);
    expect(generateFeedback).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });

  it("stores feedback under the session user, ignoring a user id from the caller", async () => {
    const result = await run({
      interviewId: "interview-1",
      transcript,
      userId: "someone-else",
    });

    expect(result).toEqual({ ok: true, data: { feedbackId: "feedback-1" } });
    expect(add).toHaveBeenCalledTimes(1);
    expect(add.mock.calls[0][0]).toMatchObject({
      userId: "session-user",
      interviewId: "interview-1",
      totalScore: 70,
      transcript,
    });
  });

  it("does not spend model quota when the candidate said nothing", async () => {
    const result = await run({
      interviewId: "interview-1",
      transcript: [{ role: "assistant", content: "Hello?" }],
    });

    expect(result.ok).toBe(false);
    expect(generateFeedback).not.toHaveBeenCalled();
  });

  it("rejects malformed input", async () => {
    expect((await run({ interviewId: "", transcript })).ok).toBe(false);
    expect((await run({ interviewId: "interview-1", transcript: "nope" })).ok).toBe(false);
    expect(generateFeedback).not.toHaveBeenCalled();
  });

  it("fails cleanly for an unknown interview", async () => {
    getInterviewById.mockResolvedValue(null);

    const result = await run({ interviewId: "missing", transcript });

    expect(result).toEqual({ ok: false, error: "Interview not found." });
    expect(add).not.toHaveBeenCalled();
  });

  it("rate limits by the session user id and skips the model call when blocked", async () => {
    rateLimitCheck.mockResolvedValue({ ok: false, retryAfterMs: 1000 });

    const result = await run({
      interviewId: "interview-1",
      transcript,
      userId: "someone-else",
    });

    expect(rateLimitCheck).toHaveBeenCalledWith("session-user");
    expect(result).toEqual({
      ok: false,
      error: "You have requested a lot of feedback recently. Try again later.",
    });
    expect(generateFeedback).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });

  it("does not spend a rate limit slot on invalid requests", async () => {
    await run({ interviewId: "", transcript });
    await run({ interviewId: "interview-1", transcript: [{ role: "assistant", content: "Hi" }] });

    expect(rateLimitCheck).not.toHaveBeenCalled();
  });

  it("returns a generic message when the model call fails", async () => {
    generateFeedback.mockRejectedValue(new Error("quota exceeded for key abc"));

    const result = await run({ interviewId: "interview-1", transcript });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).not.toContain("abc");
  });
});
