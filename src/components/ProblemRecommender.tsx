import React, { useState } from 'react';
import {
  AlertCircle,
  Compass,
  Dice5,
  ExternalLink,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import { CORE_TAGS } from '../data/roadmap';
import {
  PickerMode,
  RecommendationFilter,
  RecommendationResult,
  UserProfileAnalysis,
} from '../types';
import { getProblemUrl, getRankStyle } from '../lib/cfApi';

interface ProblemRecommenderProps {
  analysis: UserProfileAnalysis;
  filter: RecommendationFilter;
  onFilterChange: (next: RecommendationFilter) => void;
  recommendation: RecommendationResult | null;
  onReroll: () => void;
  onStartTimer: () => void;
}

const RATINGS = [800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2200];

export const ProblemRecommender: React.FC<ProblemRecommenderProps> = ({
  analysis,
  filter,
  onFilterChange,
  recommendation,
  onReroll,
  onStartTimer,
}) => {
  const [hideTags, setHideTags] = useState(true);

  const setMode = (mode: PickerMode) => {
    onFilterChange({ ...filter, mode });
  };

  const problemRank = recommendation?.problem.rating
    ? getRankStyle(recommendation.problem.rating)
    : null;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Main Recommender Card */}
      <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 lg:col-span-2">
        <div>
          {/* Header & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Smart Next-Problem Picker
              </h2>
            </div>

            <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
              {(
                [
                  { id: 'sweet_spot', label: 'Sweet Spot', icon: Target },
                  { id: 'roadmap', label: 'Roadmap', icon: Compass },
                  { id: 'custom', label: 'Custom', icon: SlidersHorizontal },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = filter.mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                      active
                        ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom / Roadmap Controls */}
          {filter.mode === 'custom' && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3 text-xs">
              <div className="flex items-center gap-2">
                <label className="text-zinc-400">Rating:</label>
                <select
                  value={filter.minRating}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onFilterChange({
                      ...filter,
                      minRating: val,
                      maxRating: Math.max(val, filter.maxRating),
                    });
                  }}
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100 outline-none"
                >
                  {RATINGS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <span className="text-zinc-500">to</span>
                <select
                  value={filter.maxRating}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onFilterChange({
                      ...filter,
                      maxRating: val,
                      minRating: Math.min(val, filter.minRating),
                    });
                  }}
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100 outline-none"
                >
                  {RATINGS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-zinc-400">Tag:</label>
                <select
                  value={filter.selectedTag}
                  onChange={(e) =>
                    onFilterChange({ ...filter, selectedTag: e.target.value })
                  }
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100 outline-none"
                >
                  <option value="">Any Tag (Auto)</option>
                  {CORE_TAGS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {filter.mode === 'roadmap' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-2 text-xs">
              <span className="text-cyan-200">
                Targeting stage:{' '}
                <strong className="font-semibold">
                  {(
                    analysis.roadmapProgress.find((n) => n.node.id === filter.roadmapNodeId) ||
                    analysis.activeRoadmapNode
                  ).node.title}
                </strong>
              </span>
              <select
                value={filter.roadmapNodeId || analysis.activeRoadmapNode.node.id}
                onChange={(e) =>
                  onFilterChange({ ...filter, roadmapNodeId: e.target.value })
                }
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 outline-none"
              >
                {analysis.roadmapProgress.map((item) => (
                  <option key={item.node.id} value={item.node.id}>
                    {item.node.title} ({item.node.ratingMin}–{item.node.ratingMax})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Recommended Problem Box */}
          {recommendation ? (
            <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/80 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-300">
                      {recommendation.problem.contestId}
                      {recommendation.problem.index}
                    </span>
                    {recommendation.problem.rating && problemRank && (
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold ${problemRank.badgeClass}`}
                      >
                        ★ {recommendation.problem.rating}
                      </span>
                    )}
                    {recommendation.problem.solvedCount !== undefined && (
                      <span className="font-mono text-[11px] text-zinc-500">
                        {recommendation.problem.solvedCount.toLocaleString()} solves
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-lg font-semibold tracking-tight text-zinc-50">
                    {recommendation.problem.name}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setHideTags((h) => !h)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
                >
                  {hideTags ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-zinc-400" />
                      Reveal Tags
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                      Hide Tags
                    </>
                  )}
                </button>
              </div>

              {/* Tags (Spoiler-Free by default) */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {hideTags ? (
                  <span className="rounded-md border border-dashed border-zinc-800 bg-zinc-900/50 px-2.5 py-1 text-[11px] text-zinc-500">
                    Tags hidden (spoiler-free mode) — try thinking for 20 min before peeking
                  </span>
                ) : (
                  recommendation.problem.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300"
                    >
                      #{tag}
                    </span>
                  ))
                )}
              </div>

              {/* Why This Problem */}
              <div className="mt-4 space-y-1.5 border-t border-zinc-800/80 pt-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  Why this problem
                </p>
                <ul className="space-y-1">
                  {recommendation.reasons.map((reason, idx) => (
                    <li
                      key={idx}
                      className="flex items-center gap-2 text-xs text-zinc-300"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-8 text-center">
              <p className="text-sm text-zinc-400">
                No unsolved problems matched these exact filters.
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Try widening the rating range or switching back to Sweet Spot mode.
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {recommendation && (
              <a
                href={recommendation.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                Open on Codeforces
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={onReroll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            >
              <Dice5 className="h-3.5 w-3.5 text-cyan-400" />
              Reroll Next
            </button>
          </div>

          <button
            type="button"
            onClick={onStartTimer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
          >
            <Timer className="h-3.5 w-3.5 text-amber-400" />
            Start 45m Focus
          </button>
        </div>
      </div>

      {/* Upsolve Queue Card */}
      <div className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-zinc-100">Upsolve Queue</h2>
          </div>
          <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-zinc-400">
            {analysis.upsolveQueue.length}
          </span>
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          Attempted problems you haven’t AC’d yet—highest ROI for rating growth.
        </p>

        <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1" style={{ maxHeight: 310 }}>
          {analysis.upsolveQueue.length === 0 ? (
            <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-zinc-800 text-center text-xs text-zinc-500">
              No unfinished attempts found.
            </div>
          ) : (
            analysis.upsolveQueue.map((item) => (
              <a
                key={item.key}
                href={getProblemUrl(item.problem)}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2.5 transition hover:border-amber-500/40 hover:bg-zinc-900"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] text-zinc-400">
                      {item.problem.contestId}
                      {item.problem.index}
                    </span>
                    {item.problem.rating && (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                        {item.problem.rating}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-zinc-200 group-hover:text-amber-300">
                    {item.problem.name}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="inline-block rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                    {item.lastVerdict.replace(/_/g, ' ').slice(0, 12)}
                  </span>
                  <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                    {item.failedCount} {item.failedCount === 1 ? 'try' : 'tries'}
                  </p>
                </div>
              </a>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
