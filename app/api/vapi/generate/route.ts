import { timingSafeEqual } from "node:crypto";

import { adminDb } from "@/firebase/admin";
import { createInterview } from "@/lib/interviews/create";
import { createDistributedRateLimiter } from "@/lib/rate-limit-store";
import { vapiGenerateSchema } from "@/lib/validation";

/**
 * Called by the Vapi voice workflow once it has collected the interview
 * details. It writes to the database and spends model quota, so it only
 * accepts requests carrying the shared secret, and stays disabled until
 * VAPI_WEBHOOK_SECRET is configured.
 *
 * In the Vapi workflow's API request node, send the secret as either
 * `X-Vapi-Secret: <secret>` or `Authorization: Bearer <secret>`.
 */

// 10 interviews per user per hour (shared through Firestore).
const limiter = createDistributedRateLimiter({
  name: "vapi-generate",
  limit: 10,
  windowMs: 60 * 60 * 1000,
});

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function providedSecret(request: Request): string {
  const header = request.headers.get("x-vapi-secret");
  if (header) return header;

  const authorization = request.headers.get("authorization") ?? "";
  return authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
}

const json = (body: { success: boolean; message: string }, status: number) =>
  Response.json(body, { status });

export async function POST(request: Request) {
  const expected = process.env.VAPI_WEBHOOK_SECRET;
  if (!expected) {
    return json({ success: false, message: "Voice setup is not configured." }, 503);
  }

  if (!secretsMatch(providedSecret(request), expected)) {
    return json({ success: false, message: "Unauthorized." }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, message: "Invalid JSON body." }, 400);
  }

  const parsed = vapiGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return json({ success: false, message: "Invalid interview details." }, 400);
  }

  const { userid: userId, ...details } = parsed.data;

  try {
    const user = await adminDb().collection("users").doc(userId).get();
    if (!user.exists) {
      return json({ success: false, message: "Unknown user." }, 400);
    }

    if (!(await limiter.check(userId)).ok) {
      return json({ success: false, message: "Too many requests." }, 429);
    }

    await createInterview({ ...details, userId });
    return json({ success: true, message: "Interview created." }, 200);
  } catch (error) {
    console.error(
      "POST /api/vapi/generate failed:",
      error instanceof Error ? error.message : error
    );
    return json({ success: false, message: "Could not create the interview." }, 500);
  }
}
