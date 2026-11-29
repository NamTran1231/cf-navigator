import React from 'react';
import { Award, CheckCircle2, Flame, Map } from 'lucide-react';
import { UserProfileAnalysis } from '../types';
import { getRankStyle } from '../lib/cfApi';

interface OverviewStatsProps {
  analysis: UserProfileAnalysis;
}

export const OverviewStats: React.FC<OverviewStatsProps> = ({ analysis }) => {
  const rank = getRankStyle(analysis.user.rating);
  const xpPercent =
    analysis.maxXp > 0 ? Math.round((analysis.totalXp / analysis.maxXp) * 100) : 0;

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {/* Rating & Rank */}
      <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Current Rating</span>
          <Award className="h-4 w-4 text-zinc-500" />
        </div>
        <div className="mt-2 flex items-baseline gap-2.5">
          <span className={`font-mono text-2xl font-bold ${rank.textClass}`}>
            {analysis.isUnrated ? '800*' : analysis.user.rating}
          </span>
          <span
            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${rank.badgeClass}`}
          >
            {analysis.user.rank || rank.label}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] text-zinc-500">
          {analysis.isUnrated
            ? 'Unrated baseline · targeting 800–1000'
            : `Peak: ${analysis.user.maxRating ?? analysis.user.rating} · Sweet spot ${analysis.effectiveRating}–${analysis.effectiveRating + 200}`}
        </p>
      </div>

      {/* Total Solved */}
      <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Problems Solved</span>
          <CheckCircle2 className="h-4 w-4 text-emerald-500/80" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold text-zinc-100">
            {analysis.totalSolved}
          </span>
          {analysis.solvedToday > 0 && (
            <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300">
              +{analysis.solvedToday} today
            </span>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-zinc-500">
          From {analysis.totalSubmissions.toLocaleString()} synced submissions
        </p>
      </div>

      {/* Active Roadmap Stage */}
      <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Roadmap Progress</span>
          <Map className="h-4 w-4 text-cyan-400/80" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold text-zinc-100">
            {analysis.activeRoadmapNode.node.title}
          </span>
          <span className="font-mono text-xs text-cyan-400">{xpPercent}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-500"
            style={{ width: `${xpPercent}%` }}
          />
        </div>
        <p className="mt-1.5 font-mono text-[11px] text-zinc-500">
          {analysis.totalXp} / {analysis.maxXp} XP · {analysis.activeRoadmapNode.node.stageName}
        </p>
      </div>

      {/* Streak & Upsolve */}
      <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Daily Streak</span>
          <Flame
            className={`h-4 w-4 ${
              analysis.currentStreak > 0 ? 'text-amber-400' : 'text-zinc-600'
            }`}
          />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold text-zinc-100">
            {analysis.currentStreak}
          </span>
          <span className="text-xs text-zinc-400">
            {analysis.currentStreak === 1 ? 'day' : 'days'}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] text-zinc-500">
          {analysis.upsolveQueue.length > 0
            ? `${analysis.upsolveQueue.length} attempted problems ready to upsolve`
            : 'No pending upsolves — clean slate!'}
        </p>
      </div>
    </section>
  );
};
