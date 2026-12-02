export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Interview {
  id: string;
  role: string;
  level: string;
  type: string;
  techstack: string[];
  questions: string[];
  userId: string;
  finalized: boolean;
  createdAt: string;
  coverImage?: string;
  jobDescription?: string;
  archived?: boolean;
}

export interface CategoryScore {
  name: string;
  score: number;
  comment: string;
}

export interface TranscriptMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface Feedback {
  id: string;
  interviewId: string;
  userId: string;
  totalScore: number;
  categoryScores: CategoryScore[];
  strengths: string[];
  areasForImprovement: string[];
  finalAssessment: string;
  createdAt: string;
  transcript?: TranscriptMessage[];
}

/** Every server action returns this shape and never throws to the client. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface InterviewFormState {
  error?: string;
  fieldErrors?: Partial<Record<InterviewFormField, string>>;
  values?: Partial<Record<InterviewFormField, string>>;
}

export type InterviewFormField =
  | "role"
  | "level"
  | "type"
  | "techstack"
  | "amount"
  | "jobDescription";

export type FormType = "sign-in" | "sign-up";
