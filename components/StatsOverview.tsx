import { TrendingDown, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";

import { Meter } from "@/components/Meter";
import { Sparkline } from "@/components/Sparkline";
import type { ProgressStats } from "@/lib/stats";
import { scoreLabel } from "@/lib/utils";

function StatTile({
  label,
  value,
  unit,
  children,
}: {
  label: string;
  value: string;
  unit?: string;
  children?: ReactNode;
}) {
  return (
    <div className="surface flex flex-col gap-2 p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-3xl font-semibold">
        {value}
        {unit && (
          <span className="text-base font-normal text-muted-foreground">{unit}</span>
        )}
      </p>
      {children && (
        <div className="mt-auto flex items-center gap-2 text-sm text-muted-foreground">
          {children}
        </div>
      )}
    </div>
  );
}

export function StatsOverview({ stats }: { stats: ProgressStats }) {
  if (stats.attempts === 0 || stats.averageScore === null) return null;

  const { trend } = stats;

  return (
    <section aria-labelledby="progress-heading" className="flex flex-col gap-4">
      <h2 id="progress-heading">Your progress</h2>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Average score" value={String(stats.averageScore)} unit="/100">
          {scoreLabel(stats.averageScore)}
        </StatTile>

        <StatTile label="Latest score" value={String(stats.latestScore)} unit="/100">
          {trend === null ? (
            "First attempt"
          ) : (
            <>
              {trend >= 0 ? (
                <TrendingUp className="size-4 text-success" aria-hidden />
              ) : (
                <TrendingDown className="size-4 text-destructive" aria-hidden />
              )}
              <span>
                {trend >= 0 ? "+" : "−"}
                {Math.abs(trend)} vs your earlier average
              </span>
            </>
          )}
        </StatTile>

        <StatTile label="Best score" value={String(stats.bestScore)} unit="/100" />

        <StatTile label="Attempts" value={String(stats.attempts)}>
          {stats.recentScores.length >= 2 ? (
            <Sparkline scores={stats.recentScores.map((item) => item.score)} />
          ) : (
            `${stats.interviewsCompleted} interview${stats.interviewsCompleted === 1 ? "" : "s"}`
          )}
        </StatTile>
      </div>

      {stats.categoryAverages.length > 0 && (
        <div className="surface p-5">
          <h3>Average by skill</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Across all {stats.attempts} attempt{stats.attempts === 1 ? "" : "s"}. Your
            lowest bar is the best place to focus next.
          </p>
          <ul className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-2">
            {stats.categoryAverages.map((category) => (
              <li key={category.name} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span>{category.name}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {category.average}/100
                  </span>
                </div>
                <Meter value={category.average} label={`${category.name} average`} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
