import "server-only";

import { google } from "@ai-sdk/google";

/**
 * `gemini-flash-latest` is Google's moving alias for the current Flash model,
 * so the app does not break when a dated model id is retired. Pin a specific
 * model with GEMINI_MODEL if you need reproducible behaviour.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";

export const AI_TIMEOUT_MS = 45_000;

export function getModel() {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set");
  }
  return google(process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
}
