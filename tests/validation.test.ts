import { describe, expect, it } from "vitest";

import { cleanQuestion } from "@/lib/ai/questions";
import {
  authFormSchema,
  createFeedbackSchema,
  interviewFormSchema,
  vapiGenerateSchema,
} from "@/lib/validation";

const validForm = {
  role: " Frontend Developer ",
  level: "Junior",
  type: "Mixed",
  techstack: "React, TypeScript, react",
  amount: "5",
};

describe("interviewFormSchema", () => {
  it("parses form strings into typed values", () => {
    const result = interviewFormSchema.parse(validForm);

    expect(result).toEqual({
      role: "Frontend Developer",
      level: "Junior",
      type: "Mixed",
      techstack: ["React", "TypeScript"],
      amount: 5,
    });
  });

  it.each([
    ["role", { role: "x" }],
    ["level", { level: "Wizard" }],
    ["type", { type: "Casual" }],
    ["techstack", { techstack: " , " }],
    ["amount", { amount: "2" }],
    ["amount", { amount: "16" }],
    ["amount", { amount: "4.5" }],
    ["amount", { amount: "many" }],
    ["jobDescription", { jobDescription: "x".repeat(4001) }],
  ])("rejects an invalid %s", (field, override) => {
    const result = interviewFormSchema.safeParse({ ...validForm, ...override });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path[0]).toBe(field);
    }
  });

  it("rejects more than ten technologies", () => {
    const techstack = Array.from({ length: 11 }, (_, index) => `tech${index}`).join(",");
    expect(interviewFormSchema.safeParse({ ...validForm, techstack }).success).toBe(false);
  });
});

describe("vapiGenerateSchema", () => {
  it("accepts loosely formatted values from the voice workflow", () => {
    const result = vapiGenerateSchema.parse({
      role: "Backend Engineer",
      level: "mid level",
      type: "technical",
      techstack: "Node.js,Postgres",
      amount: "7",
      userid: "uid-1",
    });

    expect(result.amount).toBe(7);
    expect(result.techstack).toEqual(["Node.js", "Postgres"]);
  });

  it("accepts a tech stack array", () => {
    const result = vapiGenerateSchema.parse({
      role: "Backend Engineer",
      level: "mid",
      type: "technical",
      techstack: ["Go", "Kafka"],
      amount: 3,
      userid: "uid-1",
    });

    expect(result.techstack).toEqual(["Go", "Kafka"]);
  });

  it("rejects a missing user id and oversized amounts", () => {
    const base = { role: "Dev", level: "mid", type: "mixed", techstack: "Go" };

    expect(vapiGenerateSchema.safeParse({ ...base, amount: 5 }).success).toBe(false);
    expect(
      vapiGenerateSchema.safeParse({ ...base, amount: 500, userid: "u" }).success
    ).toBe(false);
  });
});

describe("createFeedbackSchema", () => {
  it("accepts a normal transcript", () => {
    const result = createFeedbackSchema.safeParse({
      interviewId: "abc",
      transcript: [{ role: "user", content: "Hello" }],
    });
    expect(result.success).toBe(true);
  });

  it("rejects unknown roles, empty transcripts and oversized messages", () => {
    const base = { interviewId: "abc" };

    expect(
      createFeedbackSchema.safeParse({
        ...base,
        transcript: [{ role: "admin", content: "x" }],
      }).success
    ).toBe(false);
    expect(createFeedbackSchema.safeParse({ ...base, transcript: [] }).success).toBe(false);
    expect(
      createFeedbackSchema.safeParse({
        ...base,
        transcript: [{ role: "user", content: "x".repeat(4001) }],
      }).success
    ).toBe(false);
  });
});

describe("authFormSchema", () => {
  it("requires a name and an 8+ character password to sign up", () => {
    const schema = authFormSchema("sign-up");

    expect(
      schema.safeParse({ name: "Pat", email: "pat@example.com", password: "longenough" })
        .success
    ).toBe(true);
    expect(
      schema.safeParse({ name: "Pat", email: "pat@example.com", password: "short" }).success
    ).toBe(false);
    expect(
      schema.safeParse({ name: "", email: "pat@example.com", password: "longenough" })
        .success
    ).toBe(false);
  });

  it("lets existing users sign in with any non-empty password", () => {
    const schema = authFormSchema("sign-in");

    expect(schema.safeParse({ email: "pat@example.com", password: "abc" }).success).toBe(true);
    expect(schema.safeParse({ email: "not-an-email", password: "abc" }).success).toBe(false);
  });
});

describe("cleanQuestion", () => {
  it("strips list markers and characters a voice assistant would read out", () => {
    expect(cleanQuestion("1. What is **React**?")).toBe("What is React ?");
    expect(cleanQuestion("- Explain `async/await`")).toBe("Explain async await");
    expect(cleanQuestion("   ")).toBe("");
  });
});
