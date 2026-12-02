import "server-only";

import { adminDb } from "@/firebase/admin";
import { generateQuestions, type QuestionRequest } from "@/lib/ai/questions";
import { randomCover } from "@/lib/tech";

/** Generates questions and stores the interview. Returns the new document id. */
export async function createInterview(
  request: QuestionRequest & { userId: string }
): Promise<string> {
  const { userId, jobDescription, ...details } = request;
  const questions = await generateQuestions(request);

  const document = await adminDb()
    .collection("interviews")
    .add({
      ...details,
      ...(jobDescription ? { jobDescription } : {}),
      questions,
      userId,
      finalized: true,
      coverImage: randomCover(),
      createdAt: new Date().toISOString(),
    });

  return document.id;
}
