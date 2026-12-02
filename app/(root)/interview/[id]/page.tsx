import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import Agent from "@/components/Agent";
import { TechIcons } from "@/components/TechIcons";
import { requireUser } from "@/lib/auth/session";
import { getFeedbackForInterview } from "@/lib/data/feedback";
import { getInterviewById } from "@/lib/data/interviews";
import { coverForId } from "@/lib/tech";

export const metadata: Metadata = { title: "Interview" };

export default async function InterviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();

  const interview = await getInterviewById(id);
  if (!interview) notFound();

  const attempts = await getFeedbackForInterview(id, user.id);
  const typeLabel = /mix/i.test(interview.type) ? "Mixed" : interview.type;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Image
            src={interview.coverImage ?? coverForId(id)}
            alt=""
            width={48}
            height={48}
            className="size-12 rounded-full object-cover"
          />
          <div>
            <h1 className="text-2xl capitalize">{interview.role} interview</h1>
            <p className="text-sm text-muted-foreground">
              <span className="capitalize">{interview.level}</span> ·{" "}
              {interview.questions.length} questions
              {attempts.length > 0 && (
                <>
                  {" · "}
                  <Link
                    href={`/interview/${id}/feedback`}
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {attempts.length} previous attempt{attempts.length === 1 ? "" : "s"}
                  </Link>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <TechIcons techStack={interview.techstack ?? []} />
          <span className="badge capitalize">{typeLabel}</span>
        </div>
      </header>

      <Agent
        mode="interview"
        userName={user.name}
        userId={user.id}
        interviewId={id}
        questions={interview.questions}
      />

      <section className="surface p-5 text-sm">
        <h2 className="text-base">Before you start</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted-foreground">
          <li>Use a quiet room and allow microphone access when your browser asks.</li>
          <li>Answer out loud as you would in a real interview. Take a moment to think.</li>
          <li>
            End the interview when you are done. Your answers are transcribed and
            assessed, and the transcript is saved with your feedback.
          </li>
        </ul>
        <details className="mt-4">
          <summary className="cursor-pointer font-medium">
            Preview the {interview.questions.length} questions
          </summary>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-muted-foreground">
            {interview.questions.map((question, index) => (
              <li key={index}>{question}</li>
            ))}
          </ol>
        </details>
      </section>
    </div>
  );
}
