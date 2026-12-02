import dayjs from "dayjs";
import { CalendarDays, Check, CircleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Meter } from "@/components/Meter";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { getFeedbackForInterview } from "@/lib/data/feedback";
import { getInterviewById } from "@/lib/data/interviews";
import { cn, scoreLabel } from "@/lib/utils";

export const metadata: Metadata = { title: "Feedback" };

export default async function FeedbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ attempt?: string | string[] }>;
}) {
  const [{ id }, { attempt }] = await Promise.all([params, searchParams]);
  const user = await requireUser();

  const interview = await getInterviewById(id);
  if (!interview) notFound();

  // Newest first. Only the signed-in user's attempts are ever loaded.
  const attempts = await getFeedbackForInterview(id, user.id);

  if (attempts.length === 0) {
    return (
      <div className="surface mx-auto flex max-w-lg flex-col items-center gap-4 p-10 text-center">
        <h1 className="text-2xl">No feedback yet</h1>
        <p className="text-muted-foreground">
          Take the <span className="capitalize">{interview.role}</span> interview to
          get a score and specific feedback.
        </p>
        <Button asChild>
          <Link href={`/interview/${id}`}>Start interview</Link>
        </Button>
      </div>
    );
  }

  const feedback = attempts.find((item) => item.id === attempt) ?? attempts[0];
  const attemptNumber = attempts.length - attempts.indexOf(feedback);
  const transcript = feedback.transcript ?? [];

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="eyebrow">
          Feedback · attempt {attemptNumber} of {attempts.length}
        </p>
        <h1 className="capitalize">{interview.role} interview</h1>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden />
          {dayjs(feedback.createdAt).format("MMM D, YYYY · h:mm A")}
        </p>
      </header>

      <section className="surface grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8">
        <div className="flex flex-col gap-3 sm:w-56">
          <p className="text-sm text-muted-foreground">Overall score</p>
          <p className="text-6xl font-semibold">
            {feedback.totalScore}
            <span className="text-xl font-normal text-muted-foreground">/100</span>
          </p>
          <Meter value={feedback.totalScore} label="Overall score" />
          <p className="text-sm font-medium">{scoreLabel(feedback.totalScore)}</p>
        </div>
        <p className="leading-relaxed text-muted-foreground">{feedback.finalAssessment}</p>
      </section>

      <section aria-labelledby="breakdown-heading" className="flex flex-col gap-4">
        <h2 id="breakdown-heading">Breakdown</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {feedback.categoryScores?.map((category) => (
            <li key={category.name} className="surface flex flex-col gap-3 p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3>{category.name}</h3>
                <span className="tabular-nums text-sm text-muted-foreground">
                  {category.score}/100
                </span>
              </div>
              <Meter value={category.score} label={`${category.name} score`} />
              <p className="text-sm text-muted-foreground">{category.comment}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="surface p-5">
          <h2 className="text-base">Strengths</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {feedback.strengths?.map((strength, index) => (
              <li key={index} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>{strength}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="surface p-5">
          <h2 className="text-base">Areas for improvement</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {feedback.areasForImprovement?.map((area, index) => (
              <li key={index} className="flex gap-2">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                <span>{area}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {attempts.length > 1 && (
        <section aria-labelledby="attempts-heading" className="surface p-5">
          <h2 id="attempts-heading" className="text-base">
            All attempts
          </h2>
          <ol className="mt-3 divide-y text-sm">
            {attempts.map((item, index) => {
              const selected = item.id === feedback.id;
              return (
                <li key={item.id}>
                  <Link
                    href={`/interview/${id}/feedback?attempt=${item.id}`}
                    aria-current={selected ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between gap-4 rounded-md px-2 py-3 hover:bg-accent",
                      selected && "font-semibold"
                    )}
                  >
                    <span>
                      Attempt {attempts.length - index}
                      <span className="font-normal text-muted-foreground">
                        {" · "}
                        {dayjs(item.createdAt).format("MMM D, YYYY · h:mm A")}
                      </span>
                    </span>
                    <span className="tabular-nums">{item.totalScore}/100</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {transcript.length > 0 && (
        <details className="surface p-5">
          <summary className="cursor-pointer font-semibold">
            Transcript ({transcript.length} messages)
          </summary>
          <div className="mt-4 flex flex-col gap-3 text-sm">
            {transcript.map((message, index) => (
              <p key={index}>
                <span className="font-semibold">
                  {message.role === "user" ? "You" : "Interviewer"}:
                </span>{" "}
                <span className="text-muted-foreground">{message.content}</span>
              </p>
            ))}
          </div>
        </details>
      )}

      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link href="/">Back to dashboard</Link>
        </Button>
        <Button asChild>
          <Link href={`/interview/${id}`}>Retake interview</Link>
        </Button>
      </div>
    </div>
  );
}
