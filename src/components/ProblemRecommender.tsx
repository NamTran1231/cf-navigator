import React, { useState } from 'react';
import {
  ArrowUpRight,
  Dice5,
  Eye,
  EyeOff,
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

const RATINGS = Array.from({ length: 28 }, (_, i) => 800 + i * 100); // 800 to 3500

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
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Main Recommender */}
      <div className="flex flex-col justify-between rounded-lg border border-white/[0.06] bg-zinc-950/60 p-6 lg:col-span-2">
        <div>
          {/* Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Next Problem
            </h2>

            <div className="inline-flex rounded-md border border-white/[0.06] bg-zinc-900/60 p-0.5 text-xs">
              {(
                [
                  { id: 'sweet_spot', label: 'Sweet Spot' },
                  { id: 'roadmap', label: 'Roadmap' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((tab) => {
                const active = filter.mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className={`rounded px-2.5 py-1 text-xs transition ${
                      active
                        ? 'bg-zinc-800 font-medium text-zinc-100'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Controls */}
          {filter.mode === 'custom' && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-b border-white/[0.06] pb-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-zinc-500">Rating</span>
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
                  className="rounded border border-white/[0.08] bg-zinc-900 px-2 py-1 font-mono text-zinc-200 outline-none"
                >
                  {RATINGS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <span className="text-zinc-600">–</span>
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
                  className="rounded border border-white/[0.08] bg-zinc-900 px-2 py-1 font-mono text-zinc-200 outline-none"
                >
                  {RATINGS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-zinc-500">Tag</span>
                <select
                  value={filter.selectedTag}
                  onChange={(e) =>
                    onFilterChange({ ...filter, selectedTag: e.target.value })
                  }
                  className="rounded border border-white/[0.08] bg-zinc-900 px-2 py-1 text-zinc-200 outline-none"
                >
                  <option value="">Any</option>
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
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-4 text-xs">
              <span className="text-zinc-500">Stage</span>
              <select
                value={filter.roadmapNodeId || analysis.activeRoadmapNode.node.id}
                onChange={(e) =>
                  onFilterChange({ ...filter, roadmapNodeId: e.target.value })
                }
                className="rounded border border-white/[0.08] bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 outline-none"
              >
                {analysis.roadmapProgress.map((item) => (
                  <option key={item.node.id} value={item.node.id}>
                    {item.node.title} ({item.node.ratingMin}–{item.node.ratingMax})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Problem Display */}
          {recommendation ? (
            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 font-mono text-xs">
                  <span className="text-zinc-400">
                    {recommendation.problem.contestId}
                    {recommendation.problem.index}
                  </span>
                  <span className="text-zinc-700">·</span>
                  {recommendation.problem.rating && problemRank && (
                    <span className={`font-medium ${problemRank.textClass}`}>
                      {recommendation.problem.rating}
                    </span>
                  )}
                  {recommendation.problem.solvedCount !== undefined && (
                    <>
                      <span className="text-zinc-700">·</span>
                      <span className="text-zinc-500">
                        {recommendation.problem.solvedCount.toLocaleString()} solves
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setHideTags((h) => !h)}
                  className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 transition hover:text-zinc-200"
                >
                  {hideTags ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Show tags
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide tags
                    </>
                  )}
                </button>
              </div>

              <h3 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">
                {recommendation.problem.name}
              </h3>

              {/* Tags */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {hideTags ? (
                  <span className="text-xs text-zinc-600">
                    Tags hidden (spoiler-free)
                  </span>
                ) : (
                  recommendation.problem.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-white/[0.06] bg-zinc-900/70 px-2 py-0.5 font-mono text-[11px] text-zinc-400"
                    >
                      {tag}
                    </span>
                  ))
                )}
              </div>

              {/* Reasons */}
              <ul className="mt-5 space-y-1 border-t border-white/[0.06] pt-4">
                {recommendation.reasons.map((reason, idx) => (
                  <li key={idx} className="text-xs text-zinc-400">
                    — {reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="mt-8 py-10 text-center">
              <p className="text-sm text-zinc-400">
                No unsolved problems matched these filters.
              </p>
              <p className="mt-1 text-xs text-zinc-600">
                Widen the rating range or switch back to Sweet Spot.
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {recommendation && (
              <a
                href={recommendation.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white"
              >
                Open Problem
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={onReroll}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] px-3 py-2 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
            >
              <Dice5 className="h-3.5 w-3.5" />
              Reroll
            </button>
          </div>

          <button
            type="button"
            onClick={onStartTimer}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-500 transition hover:text-zinc-200"
          >
            <Timer className="h-3.5 w-3.5" />
            45m timer
          </button>
        </div>
      </div>

      {/* Minimal Upsolve Queue */}
      <div className="flex flex-col rounded-lg border border-white/[0.06] bg-zinc-950/60 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Upsolve Queue
          </h2>
          <span className="font-mono text-xs text-zinc-600">
            {analysis.upsolveQueue.length}
          </span>
        </div>

        <div className="mt-4 flex-1 divide-y divide-white/[0.05] overflow-y-auto" style={{ maxHeight: 320 }}>
          {analysis.upsolveQueue.length === 0 ? (
            <p className="py-12 text-center text-xs text-zinc-600">
              No pending upsolves.
            </p>
          ) : (
            analysis.upsolveQueue.map((item) => (
              <a
                key={item.key}
                href={getProblemUrl(item.problem)}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-2 py-2.5 transition"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs text-zinc-200 group-hover:text-white">
                    {item.problem.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                    {item.problem.contestId}
                    {item.problem.index}
                    {item.problem.rating ? ` · ${item.problem.rating}` : ''}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-zinc-500 group-hover:text-zinc-300">
                  {item.failedCount}×
                </span>
              </a>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
