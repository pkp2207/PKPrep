import "server-only";

import { adminDb } from "@/firebase/admin";
import { sortNewestFirst } from "@/lib/stats";
import type { Feedback } from "@/lib/types";

type Snapshot = FirebaseFirestore.DocumentSnapshot;

const toFeedback = (snapshot: Snapshot): Feedback =>
  ({ ...snapshot.data(), id: snapshot.id }) as Feedback;

// Both queries filter by equality only and sort in memory, so they need no
// composite Firestore index.

/** Every attempt the user made at one interview, newest first. */
export async function getFeedbackForInterview(
  interviewId: string,
  userId: string
): Promise<Feedback[]> {
  const snapshot = await adminDb()
    .collection("feedback")
    .where("interviewId", "==", interviewId)
    .where("userId", "==", userId)
    .get();

  return sortNewestFirst(snapshot.docs.map(toFeedback));
}

/** All of the user's feedback, newest first. One query for the dashboard. */
export async function getFeedbackByUser(userId: string): Promise<Feedback[]> {
  const snapshot = await adminDb()
    .collection("feedback")
    .where("userId", "==", userId)
    .get();

  return sortNewestFirst(snapshot.docs.map(toFeedback));
}
