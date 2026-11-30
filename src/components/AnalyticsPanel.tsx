import React from 'react';
import { BarChart3, Crosshair, ShieldAlert } from 'lucide-react';
import { UserProfileAnalysis } from '../types';

interface AnalyticsPanelProps {
  analysis: UserProfileAnalysis;
  onPracticeTag: (tag: string) => void;
}

function cfBarColor(rating: number): string {
  if (rating < 1200) return 'bg-slate-400';      // Newbie (Gray)
  if (rating < 1400) return 'bg-emerald-500';    // Pupil (Green)
  if (rating < 1600) return 'bg-cyan-400';       // Specialist (Cyan)
  if (rating < 1900) return 'bg-blue-500';       // Expert (Blue)
  if (rating < 2100) return 'bg-purple-400';     // Candidate Master (Violet)
  if (rating < 2400) return 'bg-amber-400';      // Master (Orange)
  return 'bg-rose-500';                          // Grandmaster (Red)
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
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* CF-Colored Rating Distribution */}
      <div className="cf-panel lg:col-span-7">
        <div className="cf-panel-header flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-blue-400">
            <BarChart3 className="h-3.5 w-3.5" />
            → Solved by Problem Rating
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Sweet spot: {analysis.effectiveRating}–{analysis.effectiveRating + 200}
          </span>
        </div>

        <div className="p-5">
          <p className="mb-4 text-xs text-slate-400">
            Your accepted problems grouped by official Codeforces rank colors—amber outlines highlight your current sweet spot.
          </p>
          <div className="flex h-48 items-end gap-1 overflow-x-auto pb-1 sm:gap-1.5">
            {chartBuckets.map((rating, idx) => {
              const count = counts[idx];
              const heightPct = count > 0 ? Math.max(7, Math.round((count / maxCount) * 100)) : 2;
              const inSweetSpot =
                rating >= analysis.effectiveRating && rating <= analysis.effectiveRating + 200;

              return (
                <div
                  key={rating}
                  className="group flex h-full min-w-[20px] flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="font-mono text-[9px] text-slate-400 group-hover:text-white">
                    {count > 0 ? count : ''}
                  </span>
                  <div className="relative flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-sm transition-all duration-500 ${
                        count > 0 ? cfBarColor(rating) : 'bg-[#1b2436]'
                      } ${inSweetSpot ? 'ring-1 ring-amber-300/80' : ''}`}
                      style={{ height: `${heightPct}%` }}
                      title={`*${rating}: ${count} solved`}
                    />
                  </div>
                  <span
                    className={`font-mono text-[8px] ${
                      inSweetSpot ? 'font-bold text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {rating % 200 === 0 || chartBuckets.length <= 14 ? rating : ''}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Official CF Rank Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#1e293b] pt-3 font-mono text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-slate-400" />
              &lt;1200
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-emerald-500" />
              1200
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-cyan-400" />
              1400
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-blue-500" />
              1600
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-purple-400" />
              1900
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-amber-400" />
              2100
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-rose-500" />
              2400+
            </span>
          </div>
        </div>
      </div>

      {/* Weakness Radar */}
      <div className="cf-panel lg:col-span-5">
        <div className="cf-panel-header flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-400">
            <ShieldAlert className="h-3.5 w-3.5" />
            → Weak Tags & Focus
          </span>
          <span className="font-mono text-[10px] text-slate-500">Click to drill</span>
        </div>

        <div className="border-b border-[#1d2638] px-4 py-2 text-[11px] text-slate-400">
          Core topics where you have fewer solves, lower AC rate, or a rating gap—click Practice to drill one.
        </div>

        <div className="divide-y divide-[#1d2638] p-3">
          {analysis.weakTags.map((stat) => (
            <div
              key={stat.tag}
              className="flex items-center justify-between gap-3 px-2 py-2.5 transition hover:bg-[#161d2d]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-200">
                    {stat.tag}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                      stat.status === 'untouched'
                        ? 'border-slate-700 bg-slate-800/80 text-slate-400'
                        : stat.status === 'weak'
                          ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                          : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {stat.status}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  Elo *{stat.estimatedRating} · {stat.solved} AC ·{' '}
                  {stat.totalAttempts > 0 ? `${stat.acceptanceRate}% rate` : '0 attempts'}
                  {stat.daysSinceLastSolved !== null
                    ? ` · ${stat.daysSinceLastSolved === 0 ? 'today' : `${stat.daysSinceLastSolved}d ago`}`
                    : ' · never'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onPracticeTag(stat.tag)}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-[#2a3752] bg-[#0b0f17] px-2.5 py-1 text-[11px] font-medium text-blue-300 transition hover:border-blue-500 hover:bg-blue-600 hover:text-white"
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
