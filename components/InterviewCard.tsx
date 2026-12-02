import dayjs from "dayjs";
import { CalendarDays, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { RemoveInterviewButton } from "@/components/RemoveInterviewButton";
import { TechIcons } from "@/components/TechIcons";
import { Button } from "@/components/ui/button";
import { coverForId } from "@/lib/tech";
import type { Feedback, Interview } from "@/lib/types";

export default function InterviewCard({
  interview,
  feedback,
  canRemove = false,
}: {
  interview: Interview;
  /** The signed-in user's latest attempt, if any. */
  feedback?: Feedback;
  canRemove?: boolean;
}) {
  const { id, role, level, type, techstack, questions, createdAt } = interview;
  const typeLabel = /mix/i.test(type) ? "Mixed" : type;
  const date = dayjs(feedback?.createdAt ?? createdAt).format("MMM D, YYYY");

  return (
    <article className="surface flex flex-col gap-5 p-5">
      <div className="flex items-start justify-between gap-3">
        <Image
          src={interview.coverImage ?? coverForId(id)}
          alt=""
          width={48}
          height={48}
          className="size-12 rounded-full object-cover"
        />
        <div className="flex items-center gap-1">
          <span className="badge capitalize">{typeLabel}</span>
          {canRemove && <RemoveInterviewButton interviewId={id} role={role} />}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-lg capitalize">{role} interview</h3>
        <p className="text-sm text-muted-foreground">
          <span className="capitalize">{level}</span> · {questions?.length ?? 0} questions
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-4" aria-hidden />
            {feedback ? "Taken" : "Created"} {date}
          </span>
          <span className="flex items-center gap-1.5">
            <Star className="size-4" aria-hidden />
            {feedback ? `${feedback.totalScore}/100` : "Not taken yet"}
          </span>
        </div>
      </div>

      <p className="line-clamp-3 text-sm text-muted-foreground">
        {feedback?.finalAssessment ??
          "Take this interview to get a score and specific feedback on your answers."}
      </p>

      <div className="mt-auto flex items-center justify-between gap-3">
        <TechIcons techStack={techstack ?? []} />
        <div className="flex gap-2">
          {feedback && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/interview/${id}`}>Retake</Link>
            </Button>
          )}
          <Button asChild size="sm">
            <Link href={feedback ? `/interview/${id}/feedback` : `/interview/${id}`}>
              {feedback ? "View feedback" : "Start"}
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
