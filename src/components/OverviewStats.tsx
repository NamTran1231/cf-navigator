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
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="cf-panel p-3.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Contest Rating</span>
          <Award className="h-4 w-4 text-blue-400" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className={`font-mono text-2xl font-bold ${rank.textClass}`}>
            {analysis.isUnrated ? '800*' : analysis.user.rating}
          </span>
          <span
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold capitalize ${rank.badgeClass}`}
          >
            {analysis.user.rank || rank.label}
          </span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-slate-500">
          {analysis.isUnrated
            ? `Unrated · Elo *${analysis.practiceRating} ± ${analysis.eloUncertainty}`
            : `Max ${analysis.user.maxRating ?? analysis.user.rating} · Elo *${analysis.practiceRating} ± ${analysis.eloUncertainty}`}
        </p>
      </div>

      <div className="cf-panel p-3.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Problems Accepted</span>
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold text-slate-100">
            {analysis.totalSolved}
          </span>
          {analysis.solvedToday > 0 && (
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
              +{analysis.solvedToday} AC today
            </span>
          )}
        </div>
        <p className="mt-1 font-mono text-[11px] text-slate-500">
          {analysis.totalSubmissions.toLocaleString()} total submissions
        </p>
      </div>

      <div className="cf-panel p-3.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Active Milestone</span>
          <Map className="h-4 w-4 text-cyan-400" />
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold text-slate-100">
            {analysis.activeRoadmapNode.node.title}
          </span>
          <span className="font-mono text-xs font-semibold text-blue-400">
            {xpPercent}%
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1e293b]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-500"
            style={{ width: `${xpPercent}%` }}
          />
        </div>
        <p className="mt-1 font-mono text-[10px] text-slate-500">
          {analysis.totalXp} / {analysis.maxXp} XP · {analysis.activeRoadmapNode.node.stageName}
        </p>
      </div>

      <div className="cf-panel p-3.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Daily Streak</span>
          <Flame
            className={`h-4 w-4 ${
              analysis.currentStreak > 0 ? 'text-amber-400' : 'text-slate-600'
            }`}
          />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold text-slate-100">
            {analysis.currentStreak}
          </span>
          <span className="text-xs text-slate-400">
            {analysis.currentStreak === 1 ? 'day' : 'days'}
          </span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-slate-500">
          {analysis.upsolveQueue.length} pending upsolves
        </p>
      </div>
    </section>
  );
};
