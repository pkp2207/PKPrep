"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { adminDb } from "@/firebase/admin";
import { getCurrentUser } from "@/lib/auth/session";
import { createInterview } from "@/lib/interviews/create";
import { createDistributedRateLimiter } from "@/lib/rate-limit-store";
import type {
  ActionResult,
  InterviewFormField,
  InterviewFormState,
} from "@/lib/types";
import { interviewFormSchema } from "@/lib/validation";

const FIELDS: InterviewFormField[] = [
  "role",
  "level",
  "type",
  "techstack",
  "amount",
  "jobDescription",
];

// 10 generated interviews per user per hour (shared through Firestore).
const createLimiter = createDistributedRateLimiter({
  name: "interview-create",
  limit: 10,
  windowMs: 60 * 60 * 1000,
});

export async function createInterviewAction(
  _previous: InterviewFormState,
  formData: FormData
): Promise<InterviewFormState> {
  const values: InterviewFormState["values"] = {};
  for (const field of FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") values[field] = value;
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Your session expired. Please sign in again.", values };

  const parsed = interviewFormSchema.safeParse({
    ...values,
    jobDescription: values.jobDescription?.trim() || undefined,
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error).fieldErrors;
    const fieldErrors: InterviewFormState["fieldErrors"] = {};
    for (const field of FIELDS) {
      const message = flattened[field]?.[0];
      if (message) fieldErrors[field] = message;
    }
    return { fieldErrors, values };
  }

  if (!(await createLimiter.check(user.id)).ok) {
    return {
      error: "You have created a lot of interviews recently. Try again later.",
      values,
    };
  }

  let interviewId: string;
  try {
    interviewId = await createInterview({ ...parsed.data, userId: user.id });
  } catch (error) {
    console.error(
      "createInterviewAction failed:",
      error instanceof Error ? error.message : error
    );
    return {
      error: "Could not generate the questions. Please try again in a moment.",
      values,
    };
  }

  revalidatePath("/");
  redirect(`/interview/${interviewId}`);
}

/**
 * Removes an interview from the owner's dashboard and from the community list.
 * The document is kept (archived) so other users' existing feedback on it still
 * resolves.
 */
export async function archiveInterviewAction(
  interviewId: string
): Promise<ActionResult> {
  try {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "Please sign in again." };

    if (typeof interviewId !== "string" || !interviewId || interviewId.length > 128) {
      return { ok: false, error: "Interview not found." };
    }

    const reference = adminDb().collection("interviews").doc(interviewId);
    const snapshot = await reference.get();
    if (!snapshot.exists || snapshot.data()?.userId !== user.id) {
      return { ok: false, error: "Interview not found." };
    }

    await reference.update({ archived: true, finalized: false });
    revalidatePath("/");
    return { ok: true, data: undefined };
  } catch (error) {
    console.error(
      "archiveInterviewAction failed:",
      error instanceof Error ? error.message : error
    );
    return { ok: false, error: "Could not remove the interview. Please try again." };
  }
}
