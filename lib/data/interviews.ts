import "server-only";

import { adminDb } from "@/firebase/admin";
import type { Interview } from "@/lib/types";

type Snapshot = FirebaseFirestore.DocumentSnapshot;

const toInterview = (snapshot: Snapshot): Interview =>
  ({ ...snapshot.data(), id: snapshot.id }) as Interview;

export async function getInterviewById(id: string): Promise<Interview | null> {
  const snapshot = await adminDb().collection("interviews").doc(id).get();
  return snapshot.exists ? toInterview(snapshot) : null;
}

/** The signed-in user's interviews, newest first, without removed ones. */
export async function getInterviewsByUser(userId: string): Promise<Interview[]> {
  const snapshot = await adminDb()
    .collection("interviews")
    .where("userId", "==", userId)
    .orderBy("createdAt", "desc")
    .get();

  return snapshot.docs.map(toInterview).filter((interview) => !interview.archived);
}

/** Interviews created by other users that anyone can practise. */
export async function getCommunityInterviews(
  userId: string,
  limit = 12
): Promise<Interview[]> {
  try {
    const snapshot = await adminDb()
      .collection("interviews")
      .orderBy("createdAt", "desc")
      .where("finalized", "==", true)
      .where("userId", "!=", userId)
      .limit(limit)
      .get();

    return snapshot.docs.map(toInterview);
  } catch (error) {
    // Usually a missing composite index; the dashboard still works without it.
    console.error(
      "getCommunityInterviews failed:",
      error instanceof Error ? error.message : error
    );
    return [];
  }
}
