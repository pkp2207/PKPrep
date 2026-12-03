"use server";

import { revalidatePath } from "next/cache";

import { adminDb } from "@/firebase/admin";
import { generateFeedback } from "@/lib/ai/feedback";
import { getCurrentUser } from "@/lib/auth/session";
import { getInterviewById } from "@/lib/data/interviews";
import { hasCandidateAnswers } from "@/lib/feedback-scoring";
import { createDistributedRateLimiter } from "@/lib/rate-limit-store";
import type { ActionResult } from "@/lib/types";
import { createFeedbackSchema } from "@/lib/validation";

// 20 assessed attempts per user per hour (shared through Firestore).
const feedbackLimiter = createDistributedRateLimiter({
  name: "feedback-create",
  limit: 20,
  windowMs: 60 * 60 * 1000,
});

/**
 * Assesses a finished interview and stores the result as a new attempt. The
 * user comes from the session, never from the caller.
 */
export async function createFeedbackAction(input: {
  interviewId: string;
  transcript: { role: string; content: string }[];
}): Promise<ActionResult<{ feedbackId: string }>> {
  try {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "Your session expired. Please sign in again." };

    const parsed = createFeedbackSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "The interview transcript could not be read." };
    }

    const { interviewId, transcript } = parsed.data;
    if (!hasCandidateAnswers(transcript)) {
      return {
        ok: false,
        error: "No answers were recorded, so there is nothing to assess.",
      };
    }

    const interview = await getInterviewById(interviewId);
    if (!interview) return { ok: false, error: "Interview not found." };

    if (!(await feedbackLimiter.check(user.id)).ok) {
      return {
        ok: false,
        error: "You have requested a lot of feedback recently. Try again later.",
      };
    }

    const feedback = await generateFeedback(interview, transcript);

    const document = await adminDb()
      .collection("feedback")
      .add({
        ...feedback,
        interviewId,
        userId: user.id,
        transcript,
        createdAt: new Date().toISOString(),
      });

    revalidatePath("/");
    revalidatePath(`/interview/${interviewId}/feedback`);
    return { ok: true, data: { feedbackId: document.id } };
  } catch (error) {
    console.error(
      "createFeedbackAction failed:",
      error instanceof Error ? error.message : error
    );
    return { ok: false, error: "Could not generate feedback. Please try again." };
  }
}
