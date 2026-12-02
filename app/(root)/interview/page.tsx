import type { Metadata } from "next";

import Agent from "@/components/Agent";
import InterviewForm from "@/components/InterviewForm";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New interview" };

export default async function NewInterviewPage() {
  const user = await requireUser();

  // Voice setup needs the browser token, a Vapi workflow or assistant to call,
  // and the shared secret that lets that workflow reach /api/vapi/generate.
  const voiceSetupAvailable = Boolean(
    process.env.NEXT_PUBLIC_VAPI_WEB_TOKEN &&
      process.env.VAPI_WEBHOOK_SECRET &&
      (process.env.NEXT_PUBLIC_VAPI_WORKFLOW_ID ||
        process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID)
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1>New interview</h1>
        <p className="text-muted-foreground">
          Describe the job you are preparing for. PKPrep writes the questions, then
          a voice interviewer asks them.
        </p>
      </header>

      <section className="surface p-6 sm:p-8">
        <InterviewForm />
      </section>

      {voiceSetupAvailable && (
        <section aria-labelledby="voice-setup-heading" className="flex flex-col gap-4">
          <div>
            <h2 id="voice-setup-heading">Or set it up by voice</h2>
            <p className="text-sm text-muted-foreground">
              Tell the assistant the role, level and tech stack and it creates the
              interview for you.
            </p>
          </div>
          <Agent mode="setup" userName={user.name} userId={user.id} />
        </section>
      )}
    </div>
  );
}
