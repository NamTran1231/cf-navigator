import React from 'react';
import { UserProfileAnalysis } from '../types';

interface AnalyticsPanelProps {
  analysis: UserProfileAnalysis;
  onPracticeTag: (tag: string) => void;
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  analysis,
  onPracticeTag,
}) => {
  const solvedRatings = Object.keys(analysis.ratingDistribution).map(Number);
  const highestRating = solvedRatings.length > 0 ? Math.max(...solvedRatings) : 2000;
  const chartMax = Math.min(3500, Math.max(2000, Math.ceil(highestRating / 100) * 100));
  const chartBuckets = Array.from(
    { length: Math.floor((chartMax - 800) / 100) + 1 },
    (_, i) => 800 + i * 100
  );

  const counts = chartBuckets.map((r) => analysis.ratingDistribution[r] || 0);
  const maxCount = Math.max(1, ...counts);

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Rating Distribution */}
      <div className="rounded-lg border border-white/[0.06] bg-zinc-950/60 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Solved by Rating
          </h2>
          <span className="font-mono text-[11px] text-zinc-500">
            Sweet spot {analysis.effectiveRating}–{analysis.effectiveRating + 200}
          </span>
        </div>

        <div className="mt-6 flex h-44 items-end gap-1 overflow-x-auto pb-1 sm:gap-1.5">
          {chartBuckets.map((rating, idx) => {
            const count = counts[idx];
            const heightPct = count > 0 ? Math.max(6, Math.round((count / maxCount) * 100)) : 2;
            const inSweetSpot =
              rating >= analysis.effectiveRating && rating <= analysis.effectiveRating + 200;

            return (
              <div
                key={rating}
                className="group flex h-full min-w-[20px] flex-1 flex-col items-center justify-end gap-1.5"
              >
                <span className="font-mono text-[9px] text-zinc-500 group-hover:text-zinc-200">
                  {count > 0 ? count : ''}
                </span>
                <div className="relative flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t-sm transition-all duration-500 ${
                      count > 0
                        ? inSweetSpot
                          ? 'bg-zinc-100'
                          : 'bg-zinc-600 group-hover:bg-zinc-400'
                        : 'bg-zinc-900'
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${rating}: ${count} solved`}
                  />
                </div>
                <span
                  className={`font-mono text-[8px] ${
                    inSweetSpot ? 'text-zinc-200' : 'text-zinc-600'
                  }`}
                >
                  {rating % 200 === 0 || chartBuckets.length <= 14 ? rating : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weakness Radar */}
      <div className="rounded-lg border border-white/[0.06] bg-zinc-950/60 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Weak Tags
          </h2>
          <span className="text-[11px] text-zinc-600">Select to practice</span>
        </div>

        <div className="mt-4 divide-y divide-white/[0.05]">
          {analysis.weakTags.map((stat) => (
            <div
              key={stat.tag}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-zinc-200">
                    {stat.tag}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-600">
                    {stat.status}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                  {stat.solved} solved ·{' '}
                  {stat.totalAttempts > 0 ? `${stat.acceptanceRate}% AC` : '0 attempts'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onPracticeTag(stat.tag)}
                className="shrink-0 rounded border border-white/[0.08] px-2.5 py-1 text-[11px] text-zinc-300 transition hover:border-zinc-600 hover:text-white"
              >
                Practice
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
