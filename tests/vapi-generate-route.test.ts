import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createInterview = vi.fn();
const userExists = vi.fn();
const rateLimitCheck = vi.fn();

vi.mock("@/lib/rate-limit-store", () => ({
  createDistributedRateLimiter: () => ({ check: rateLimitCheck }),
}));
vi.mock("@/lib/interviews/create", () => ({ createInterview }));
vi.mock("@/firebase/admin", () => ({
  adminDb: () => ({
    collection: () => ({
      doc: (id: string) => ({ get: async () => ({ exists: userExists(id) }) }),
    }),
  }),
}));

const SECRET = "test-secret-value";
const validBody = {
  role: "Frontend Developer",
  level: "junior",
  type: "mixed",
  techstack: "React,TypeScript",
  amount: 5,
  userid: "user-1",
};

const post = async (body: unknown, headers: Record<string, string> = {}) => {
  const { POST } = await import("@/app/api/vapi/generate/route");
  return POST(
    new Request("http://localhost/api/vapi/generate", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
};

describe("POST /api/vapi/generate", () => {
  beforeEach(() => {
    vi.resetModules();
    createInterview.mockReset().mockResolvedValue("interview-1");
    userExists.mockReset().mockReturnValue(true);
    rateLimitCheck.mockReset().mockResolvedValue({ ok: true, retryAfterMs: 0 });
    vi.stubEnv("VAPI_WEBHOOK_SECRET", SECRET);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("stays disabled when no secret is configured", async () => {
    vi.stubEnv("VAPI_WEBHOOK_SECRET", "");

    const response = await post(validBody, { "x-vapi-secret": "" });

    expect(response.status).toBe(503);
    expect(createInterview).not.toHaveBeenCalled();
  });

  it("rejects requests without the secret", async () => {
    const response = await post(validBody);

    expect(response.status).toBe(401);
    expect(createInterview).not.toHaveBeenCalled();
  });

  it("rejects a wrong secret", async () => {
    const response = await post(validBody, { "x-vapi-secret": "wrong-secret-value" });

    expect(response.status).toBe(401);
    expect(createInterview).not.toHaveBeenCalled();
  });

  it("accepts the secret as a bearer token", async () => {
    const response = await post(validBody, { authorization: `Bearer ${SECRET}` });

    expect(response.status).toBe(200);
  });

  it("creates the interview for a valid request", async () => {
    const response = await post(validBody, { "x-vapi-secret": SECRET });

    expect(response.status).toBe(200);
    expect(createInterview).toHaveBeenCalledWith({
      role: "Frontend Developer",
      level: "junior",
      type: "mixed",
      techstack: ["React", "TypeScript"],
      amount: 5,
      userId: "user-1",
    });
  });

  it("rejects malformed JSON and invalid details", async () => {
    const headers = { "x-vapi-secret": SECRET };

    expect((await post("{not json", headers)).status).toBe(400);
    expect((await post({ ...validBody, amount: 999 }, headers)).status).toBe(400);
    expect((await post({ ...validBody, userid: undefined }, headers)).status).toBe(400);
    expect(createInterview).not.toHaveBeenCalled();
  });

  it("rejects an unknown user", async () => {
    userExists.mockReturnValue(false);

    const response = await post(validBody, { "x-vapi-secret": SECRET });

    expect(response.status).toBe(400);
    expect(createInterview).not.toHaveBeenCalled();
  });

  it("answers 429 when the user is over the limit and creates nothing", async () => {
    rateLimitCheck.mockResolvedValue({ ok: false, retryAfterMs: 5000 });

    const response = await post(validBody, { "x-vapi-secret": SECRET });

    expect(response.status).toBe(429);
    expect(rateLimitCheck).toHaveBeenCalledWith("user-1");
    expect(createInterview).not.toHaveBeenCalled();
  });

  it("only rate limits after the secret and user checks pass", async () => {
    await post(validBody);
    userExists.mockReturnValue(false);
    await post(validBody, { "x-vapi-secret": SECRET });

    expect(rateLimitCheck).not.toHaveBeenCalled();
  });

  it("returns a generic error when generation fails", async () => {
    createInterview.mockRejectedValue(new Error("model exploded: secret detail"));

    const response = await post(validBody, { "x-vapi-secret": SECRET });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("secret detail");
  });
});
