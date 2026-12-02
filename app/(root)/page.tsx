import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import InterviewCard from "@/components/InterviewCard";
import { StatsOverview } from "@/components/StatsOverview";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { getFeedbackByUser } from "@/lib/data/feedback";
import { getCommunityInterviews, getInterviewsByUser } from "@/lib/data/interviews";
import { computeProgressStats, latestFeedbackByInterview } from "@/lib/stats";

export default async function DashboardPage() {
  const user = await requireUser();

  const [myInterviews, communityInterviews, feedback] = await Promise.all([
    getInterviewsByUser(user.id),
    getCommunityInterviews(user.id),
    getFeedbackByUser(user.id),
  ]);

  // One feedback query for the whole page instead of one per card.
  const latestFeedback = latestFeedbackByInterview(feedback);
  const stats = computeProgressStats(feedback);
  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <>
      <section className="surface flex items-center justify-between gap-8 overflow-hidden p-6 sm:p-10">
        <div className="flex max-w-xl flex-col gap-4">
          <p className="eyebrow">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </p>
          <h1>Get interview-ready with AI practice and honest feedback</h1>
          <p className="text-muted-foreground">
            Generate questions for the role you want, answer them out loud with a
            voice interviewer, and see exactly where to improve.
          </p>
          <div>
            <Button asChild size="lg">
              <Link href="/interview">
                <Plus aria-hidden />
                New interview
              </Link>
            </Button>
          </div>
        </div>
        <Image
          src="/robot2.png"
          alt=""
          width={240}
          height={240}
          priority
          className="hidden shrink-0 md:block"
        />
      </section>

      <StatsOverview stats={stats} />

      <section aria-labelledby="mine-heading" className="flex flex-col gap-4">
        <h2 id="mine-heading">Your interviews</h2>
        {myInterviews.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myInterviews.map((interview) => (
              <InterviewCard
                key={interview.id}
                interview={interview}
                feedback={latestFeedback.get(interview.id)}
                canRemove
              />
            ))}
          </div>
        ) : (
          <div className="surface flex flex-col items-start gap-3 border-dashed p-8">
            <p className="font-medium">You have not created an interview yet.</p>
            <p className="text-sm text-muted-foreground">
              It takes about a minute: pick a role, level and tech stack.
            </p>
            <Button asChild variant="outline">
              <Link href="/interview">Create your first interview</Link>
            </Button>
          </div>
        )}
      </section>

      {communityInterviews.length > 0 && (
        <section aria-labelledby="community-heading" className="flex flex-col gap-4">
          <div>
            <h2 id="community-heading">Practise more</h2>
            <p className="text-sm text-muted-foreground">
              Interviews created by other PKPrep users.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {communityInterviews.map((interview) => (
              <InterviewCard
                key={interview.id}
                interview={interview}
                feedback={latestFeedback.get(interview.id)}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
