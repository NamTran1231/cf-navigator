import React from 'react';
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
    <section className="grid grid-cols-2 divide-y divide-white/[0.06] rounded-lg border border-white/[0.06] bg-zinc-950/60 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
      <div className="px-4 py-3.5">
        <p className="text-[11px] text-zinc-500">Rating</p>
        <div className="mt-1 flex items-baseline gap-2">
          <span className={`font-mono text-lg font-semibold ${rank.textClass}`}>
            {analysis.isUnrated ? '800*' : analysis.user.rating}
          </span>
          <span className="text-[11px] capitalize text-zinc-500">
            {analysis.user.rank || rank.label}
          </span>
        </div>
      </div>

      <div className="px-4 py-3.5">
        <p className="text-[11px] text-zinc-500">Solved</p>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-lg font-semibold text-zinc-100">
            {analysis.totalSolved}
          </span>
          {analysis.solvedToday > 0 && (
            <span className="font-mono text-[11px] text-emerald-400">
              +{analysis.solvedToday} today
            </span>
          )}
        </div>
      </div>

      <div className="px-4 py-3.5">
        <p className="text-[11px] text-zinc-500">Roadmap</p>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-lg font-semibold text-zinc-100">
            {xpPercent}%
          </span>
          <span className="truncate text-[11px] text-zinc-500">
            {analysis.activeRoadmapNode.node.title}
          </span>
        </div>
      </div>

      <div className="px-4 py-3.5">
        <p className="text-[11px] text-zinc-500">Streak</p>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-lg font-semibold text-zinc-100">
            {analysis.currentStreak}d
          </span>
          <span className="text-[11px] text-zinc-500">
            {analysis.upsolveQueue.length} upsolves
          </span>
        </div>
      </div>
    </section>
  );
};
