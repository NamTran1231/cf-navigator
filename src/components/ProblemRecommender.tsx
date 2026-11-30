import React, { useState } from 'react';
import {
  AlertCircle,
  Compass,
  Dice5,
  ExternalLink,
  Eye,
  EyeOff,
  SlidersHorizontal,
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

const RATINGS = Array.from({ length: 28 }, (_, i) => 800 + i * 100); // 800 to 3500

function verdictBadge(verdict: string): string {
  if (verdict === 'WRONG_ANSWER') return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  if (verdict === 'TIME_LIMIT_EXCEEDED') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  return 'bg-slate-700/50 text-slate-300 border-slate-600/50';
}

function shortVerdict(verdict: string): string {
  if (verdict === 'WRONG_ANSWER') return 'WA';
  if (verdict === 'TIME_LIMIT_EXCEEDED') return 'TLE';
  if (verdict === 'MEMORY_LIMIT_EXCEEDED') return 'MLE';
  if (verdict === 'RUNTIME_ERROR') return 'RE';
  return verdict.slice(0, 6);
}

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
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Main CF-style Problem Picker Box */}
      <div className="cf-panel flex flex-col justify-between lg:col-span-8">
        <div>
          <div className="cf-panel-header flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-blue-400">
              → Recommended Problem
            </span>

            <div className="inline-flex rounded-md border border-[#2a3752] bg-[#0b0f17] p-0.5 text-xs">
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
                    className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5">
            {/* Concise Mode Description */}
            <p className="mb-3 text-xs text-slate-400">
              {filter.mode === 'sweet_spot'
                ? 'Picks an unsolved problem from your level up to +200, prioritizing your weakest tags.'
                : filter.mode === 'roadmap'
                  ? 'Picks an unsolved problem tailored to your selected roadmap node’s rating and skills.'
                  : 'Picks a uniformly random unsolved problem across every rating tier in your custom range.'}
            </p>

            {/* Sweet Spot Anchor Toggle (Contest vs Hybrid) */}
            {filter.mode === 'sweet_spot' && (
              <div className="mb-4 rounded-md border border-[#222d42] bg-[#0b0f17] px-3 py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-slate-400">
                    <span>Level Anchor:</span>
                    <div className="inline-flex rounded border border-[#2a3752] bg-[#111622] p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onFilterChange({ ...filter, sweetSpotAnchor: 'contest' })
                        }
                        className={`rounded px-2 py-0.5 font-mono text-[11px] transition ${
                          filter.sweetSpotAnchor === 'contest'
                            ? 'bg-blue-600 font-semibold text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Contest ({Math.floor(analysis.effectiveRating / 100) * 100})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onFilterChange({ ...filter, sweetSpotAnchor: 'hybrid' })
                        }
                        className={`rounded px-2 py-0.5 font-mono text-[11px] transition ${
                          filter.sweetSpotAnchor === 'hybrid'
                            ? 'bg-blue-600 font-semibold text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Hybrid ({analysis.hybridRating})
                      </button>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-blue-300/90">
                    {filter.sweetSpotAnchor === 'hybrid'
                      ? analysis.hybridSummary
                      : 'Official CF rating'}
                  </span>
                </div>
                <p className="mt-2 border-t border-[#1b2436] pt-2 text-[11px] leading-relaxed text-slate-400">
                  {filter.sweetSpotAnchor === 'hybrid' ? (
                    <>
                      <strong className="text-slate-300">How Hybrid works:</strong> Steps up +100
                      (up to +400 above contest rating) when you pass volume (1.5× for Virtual/Contest
                      AC), low struggle, breadth, and recency checks. Steps back -100 for recovery if
                      struggling or rusty.
                    </>
                  ) : (
                    <>
                      <strong className="text-slate-300">How Contest works:</strong> Strictly uses
                      your official Codeforces contest rating (changes only when you participate in
                      rated contests).
                    </>
                  )}
                </p>

                {/* Live Next-Tier Checklist for Hybrid */}
                {filter.mode === 'sweet_spot' &&
                  filter.sweetSpotAnchor === 'hybrid' &&
                  analysis.hybridNextCheck && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#1b2436] pt-2.5 font-mono text-[10px]">
                      <span className="text-slate-400">
                        Next *{analysis.hybridNextCheck.targetTier}:
                      </span>
                      {(
                        [
                          {
                            ok: analysis.hybridNextCheck.solvesOk,
                            label: `Solves ${analysis.hybridNextCheck.weightedSolves}/${analysis.hybridNextCheck.requiredSolves}`,
                          },
                          {
                            ok: analysis.hybridNextCheck.tagsOk,
                            label: `Tags ${analysis.hybridNextCheck.tagsCount}/${analysis.hybridNextCheck.requiredTags}`,
                          },
                          {
                            ok: analysis.hybridNextCheck.retriesOk,
                            label: `Wrong ${analysis.hybridNextCheck.avgWrong}≤2.5`,
                          },
                          {
                            ok: analysis.hybridNextCheck.finishOk,
                            label: `Finish ${analysis.hybridNextCheck.completionRate}%≥45%`,
                          },
                          {
                            ok: analysis.hybridNextCheck.smoothOk,
                            label: `Smooth ${analysis.hybridNextCheck.smoothRate}%≥50%`,
                          },
                          {
                            ok: analysis.hybridNextCheck.recencyOk,
                            label: `Recent ${analysis.hybridNextCheck.recentSolves}/3`,
                          },
                        ] as const
                      ).map((pill) => (
                        <span
                          key={pill.label}
                          className={`rounded border px-1.5 py-0.5 ${
                            pill.ok
                              ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                              : 'border-[#2a3752] bg-[#111622] text-slate-400'
                          }`}
                        >
                          {pill.ok ? '✓ ' : ''}
                          {pill.label}
                        </span>
                      ))}
                    </div>
                  )}
              </div>
            )}

            {/* Custom Filter Strip */}
            {filter.mode === 'custom' && (
              <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-[#222d42] bg-[#0b0f17] px-3 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Difficulty:</span>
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
                    className="rounded border border-[#2a3752] bg-[#161d2d] px-2 py-1 font-mono text-slate-100 outline-none"
                  >
                    {RATINGS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <span className="text-slate-500">to</span>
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
                    className="rounded border border-[#2a3752] bg-[#161d2d] px-2 py-1 font-mono text-slate-100 outline-none"
                  >
                    {RATINGS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Tag:</span>
                  <select
                    value={filter.selectedTag}
                    onChange={(e) =>
                      onFilterChange({ ...filter, selectedTag: e.target.value })
                    }
                    className="rounded border border-[#2a3752] bg-[#161d2d] px-2 py-1 text-slate-100 outline-none"
                  >
                    <option value="">Any Tag</option>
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
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs">
                <span className="text-blue-200">
                  Target Node:{' '}
                  <strong>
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
                  className="rounded border border-[#2a3752] bg-[#0b0f17] px-2 py-1 text-xs text-slate-200 outline-none"
                >
                  {analysis.roadmapProgress.map((item) => (
                    <option key={item.node.id} value={item.node.id}>
                      {item.node.title} ({item.node.ratingMin}–{item.node.ratingMax})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Problem Card */}
            {recommendation ? (
              <div className="rounded-lg border border-[#222d42] bg-[#0b0f17] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-[#2a3752] bg-[#161d2d] px-2 py-0.5 font-mono text-xs font-bold text-blue-300">
                        {recommendation.problem.contestId}
                        {recommendation.problem.index}
                      </span>
                      {recommendation.problem.rating && problemRank && (
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-xs font-bold ${problemRank.badgeClass}`}
                        >
                          *{recommendation.problem.rating}
                        </span>
                      )}
                      {recommendation.problem.solvedCount !== undefined && (
                        <span className="font-mono text-xs text-slate-400">
                          ×{recommendation.problem.solvedCount.toLocaleString()} solved
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-xl font-bold tracking-tight text-slate-50">
                      {recommendation.problem.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setHideTags((h) => !h)}
                    className="inline-flex items-center gap-1.5 rounded border border-[#2a3752] bg-[#161d2d] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-blue-500/60 hover:text-white"
                  >
                    {hideTags ? (
                      <>
                        <Eye className="h-3.5 w-3.5 text-blue-400" />
                        Show Tags
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                        Hide Tags
                      </>
                    )}
                  </button>
                </div>

                {/* Tags */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {hideTags ? (
                    <span className="rounded border border-dashed border-[#2a3752] px-2.5 py-1 font-mono text-[11px] text-slate-500">
                      Problem tags hidden — spoiler-free mode active
                    </span>
                  ) : (
                    recommendation.problem.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded border border-[#2a3752] bg-[#161d2d] px-2 py-0.5 font-mono text-[11px] text-slate-300"
                      >
                        {tag}
                      </span>
                    ))
                  )}
                </div>

                {/* Why This Problem */}
                <div className="mt-4 border-t border-[#222d42] pt-3.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Selection Rationale
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {recommendation.reasons.map((reason, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-xs text-slate-300">
                        <span className="text-blue-400">▸</span>
                        {reason}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[#2a3752] bg-[#0b0f17] p-8 text-center">
                <p className="text-sm text-slate-300">
                  No unsolved problems matched these exact filters.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Try widening the difficulty range or switching back to Sweet Spot.
                </p>
              </div>
            )}

            {/* Action Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {recommendation && (
                  <a
                    href={recommendation.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                  >
                    Solve on Codeforces
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={onReroll}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#2a3752] bg-[#161d2d] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-blue-500/60 hover:text-white"
                >
                  <Dice5 className="h-3.5 w-3.5 text-amber-400" />
                  Reroll Next
                </button>
              </div>

              <button
                type="button"
                onClick={onStartTimer}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#222d42] bg-[#0b0f17] px-3 py-2 text-xs text-slate-300 transition hover:border-amber-500/50 hover:text-amber-300"
              >
                <Timer className="h-3.5 w-3.5 text-amber-400" />
                Start 45m Timer
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CF-style Right Sidebar: Upsolve Queue */}
      <div className="cf-panel flex flex-col lg:col-span-4">
        <div className="cf-panel-header flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-400">
            <AlertCircle className="h-3.5 w-3.5" />
            → Upsolve Queue
          </span>
          <span className="rounded bg-[#0b0f17] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            {analysis.upsolveQueue.length}
          </span>
        </div>

        <div className="border-b border-[#1d2638] px-4 py-2 text-[11px] text-slate-400">
          Attempted problems without an Accepted verdict yet—upsolving these gives the fastest improvement.
        </div>

        <div className="flex-1 divide-y divide-[#1d2638] overflow-y-auto p-3" style={{ maxHeight: 340 }}>
          {analysis.upsolveQueue.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              No unfinished attempts — clean queue!
            </div>
          ) : (
            analysis.upsolveQueue.map((item) => (
              <a
                key={item.key}
                href={getProblemUrl(item.problem)}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-2 px-1.5 py-2.5 transition hover:bg-[#161d2d]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-blue-400 group-hover:underline">
                      {item.problem.contestId}
                      {item.problem.index}
                    </span>
                    {item.problem.rating && (
                      <span className="font-mono text-[10px] text-slate-400">
                        *{item.problem.rating}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-200">
                    {item.problem.name}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span
                    className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${verdictBadge(item.lastVerdict)}`}
                  >
                    {shortVerdict(item.lastVerdict)}
                  </span>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                    {item.failedCount}×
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
