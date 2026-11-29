import React from 'react';
import { BarChart3, Crosshair, ShieldAlert } from 'lucide-react';
import { UserProfileAnalysis } from '../types';

interface AnalyticsPanelProps {
  analysis: UserProfileAnalysis;
  onPracticeTag: (tag: string) => void;
}

function barColor(rating: number): string {
  if (rating < 1200) return 'bg-zinc-400';
  if (rating < 1400) return 'bg-emerald-400';
  if (rating < 1600) return 'bg-cyan-400';
  if (rating < 1900) return 'bg-blue-400';
  if (rating < 2100) return 'bg-violet-400';
  if (rating < 2400) return 'bg-amber-400';
  return 'bg-rose-400';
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
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Rating Distribution */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Solved by Problem Rating
            </h2>
          </div>
          <span className="font-mono text-[11px] text-zinc-500">
            Sweet spot: {analysis.effectiveRating}–{analysis.effectiveRating + 200}
          </span>
        </div>

        <div className="mt-5 flex h-44 items-end gap-1 overflow-x-auto pb-1 sm:gap-1.5">
          {chartBuckets.map((rating, idx) => {
            const count = counts[idx];
            const heightPct = count > 0 ? Math.max(8, Math.round((count / maxCount) * 100)) : 2;
            const inSweetSpot =
              rating >= analysis.effectiveRating && rating <= analysis.effectiveRating + 200;

            return (
              <div
                key={rating}
                className="group flex h-full min-w-[20px] flex-1 flex-col items-center justify-end gap-1.5"
              >
                <span className="font-mono text-[9px] text-zinc-400 opacity-80 group-hover:text-zinc-100">
                  {count > 0 ? count : ''}
                </span>
                <div className="relative flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t transition-all duration-500 ${
                      count > 0 ? barColor(rating) : 'bg-zinc-800/70'
                    } ${inSweetSpot ? 'ring-1 ring-amber-400/70' : ''}`}
                    style={{ height: `${heightPct}%` }}
                    title={`${rating}: ${count} solved`}
                  />
                </div>
                <span
                  className={`font-mono text-[8px] ${
                    inSweetSpot ? 'font-semibold text-amber-300' : 'text-zinc-500'
                  }`}
                >
                  {rating % 200 === 0 || chartBuckets.length <= 14 ? rating : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weakness & Tag Mastery */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Weakness Radar & Tag Focus
            </h2>
          </div>
          <span className="text-[11px] text-zinc-500">Click any tag to drill it</span>
        </div>

        <div className="mt-4 space-y-2.5">
          {analysis.weakTags.map((stat) => (
            <div
              key={stat.tag}
              className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium text-zinc-200">
                    #{stat.tag}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      stat.status === 'untouched'
                        ? 'bg-zinc-800 text-zinc-400'
                        : stat.status === 'weak'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {stat.status}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-3 font-mono text-[11px] text-zinc-500">
                  <span>{stat.solved} solved</span>
                  <span>·</span>
                  <span>
                    {stat.totalAttempts > 0 ? `${stat.acceptanceRate}% AC` : '0 attempts'}
                  </span>
                  {stat.avgSolvedRating > 0 && (
                    <>
                      <span>·</span>
                      <span>avg ★{stat.avgSolvedRating}</span>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onPracticeTag(stat.tag)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
              >
                <Crosshair className="h-3 w-3" />
                Practice
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
