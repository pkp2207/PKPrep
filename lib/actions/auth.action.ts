"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { adminAuth, adminDb } from "@/firebase/admin";
import { SESSION_COOKIE, SESSION_DURATION_SECONDS } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/types";
import { displayNameSchema } from "@/lib/validation";

/** A session is only issued for a sign-in that happened this recently. */
const MAX_SIGN_IN_AGE_SECONDS = 5 * 60;

const GENERIC_SIGN_IN_ERROR = "Could not sign you in. Please try again.";

/**
 * Exchanges a Firebase ID token for an httpOnly session cookie. Identity comes
 * from the verified token only; nothing the browser claims about uid or email
 * is trusted. `name` is used once, when the profile document is first created.
 */
export async function signIn(params: {
  idToken: string;
  name?: string;
}): Promise<ActionResult> {
  try {
    if (typeof params?.idToken !== "string" || !params.idToken) {
      return { ok: false, error: GENERIC_SIGN_IN_ERROR };
    }

    const auth = adminAuth();
    const claims = await auth.verifyIdToken(params.idToken, true);

    const signInAge = Date.now() / 1000 - claims.auth_time;
    if (signInAge > MAX_SIGN_IN_AGE_SECONDS) {
      return { ok: false, error: "Your sign-in expired. Please sign in again." };
    }

    // Create the profile if it is missing. This also repairs accounts whose
    // profile write failed after the Firebase account was created.
    const profileRef = adminDb().collection("users").doc(claims.uid);
    const profile = await profileRef.get();
    if (!profile.exists) {
      const parsedName = displayNameSchema.safeParse(params.name);
      const fallbackName =
        (typeof claims.name === "string" && claims.name) ||
        claims.email?.split("@")[0] ||
        "Candidate";

      await profileRef.set({
        name: parsedName.success ? parsedName.data : fallbackName,
        email: claims.email ?? "",
        createdAt: new Date().toISOString(),
      });
    }

    const sessionCookie = await auth.createSessionCookie(params.idToken, {
      expiresIn: SESSION_DURATION_SECONDS * 1000,
    });

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, sessionCookie, {
      maxAge: SESSION_DURATION_SECONDS,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      sameSite: "lax",
    });

    return { ok: true, data: undefined };
  } catch (error) {
    console.error("signIn failed:", error instanceof Error ? error.message : error);
    return { ok: false, error: GENERIC_SIGN_IN_ERROR };
  }
}

/**
 * Clears the cookie and revokes the user's refresh tokens, so a copied session
 * cookie stops working. This signs the user out on every device.
 */
export async function signOut(): Promise<void> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE)?.value;
  cookieStore.delete(SESSION_COOKIE);

  if (sessionCookie) {
    try {
      const auth = adminAuth();
      const claims = await auth.verifySessionCookie(sessionCookie);
      await auth.revokeRefreshTokens(claims.uid);
    } catch {
      // Already invalid; nothing to revoke.
    }
  }

  redirect("/sign-in");
}
