import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { adminAuth, adminDb } from "@/firebase/admin";
import type { User } from "@/lib/types";

export const SESSION_COOKIE = "session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7;

/**
 * Current user from the session cookie, or null. Wrapped in React `cache` so
 * layouts, pages and components in one request share a single verification.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE)?.value;
  if (!sessionCookie) return null;

  try {
    // `true` also rejects sessions revoked at sign-out.
    const claims = await adminAuth().verifySessionCookie(sessionCookie, true);
    const snapshot = await adminDb().collection("users").doc(claims.uid).get();
    if (!snapshot.exists) return null;

    const data = snapshot.data() ?? {};
    return {
      id: snapshot.id,
      name: typeof data.name === "string" ? data.name : "",
      email: typeof data.email === "string" ? data.email : claims.email ?? "",
    };
  } catch {
    // Expired, revoked or malformed cookie.
    return null;
  }
});

/** For pages: returns the user or redirects to sign-in. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}
