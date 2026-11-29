import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  GitBranch,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { RoadmapNodeProgress } from '../types';

interface RoadmapTreeProps {
  roadmap: RoadmapNodeProgress[];
  activeNodeId: string;
  onPracticeNode: (nodeId: string) => void;
}

function stageAccent(stageNum: number): string {
  if (stageNum === 1) return 'text-slate-300 border-slate-600/50 bg-slate-800/50';
  if (stageNum === 2) return 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10';
  if (stageNum === 3) return 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10';
  if (stageNum === 4) return 'text-cyan-200 border-cyan-400/40 bg-cyan-500/15';
  if (stageNum === 5) return 'text-blue-300 border-blue-500/40 bg-blue-500/15';
  return 'text-purple-300 border-purple-500/40 bg-purple-500/15';
}

export const RoadmapTree: React.FC<RoadmapTreeProps> = ({
  roadmap,
  activeNodeId,
  onPracticeNode,
}) => {
  const [selectedId, setSelectedId] = useState<string>(activeNodeId);

  const selected =
    roadmap.find((item) => item.node.id === selectedId) ||
    roadmap.find((item) => item.node.id === activeNodeId) ||
    roadmap[0];

  const stageNums = Array.from(new Set(roadmap.map((r) => r.node.stage))).sort((a, b) => a - b);
  const stages = stageNums.map((stageNum) => {
    const items = roadmap.filter((r) => r.node.stage === stageNum);
    return {
      stageNum,
      stageName: items[0]?.node.stageName || `Stage ${stageNum}`,
      items,
    };
  });

  return (
    <section className="cf-panel">
      <div className="cf-panel-header flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-blue-400">
          <GitBranch className="h-3.5 w-3.5" />
          → Codeforces Skill-Tree Roadmap (800 → 2200+)
        </span>
        <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Mastered (50)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-blue-400" />
            Active
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-slate-600" />
            Locked
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12">
        {/* Stages Grid */}
        <div className="space-y-5 lg:col-span-7">
          {stages.map((stage) => (
            <div key={stage.stageNum}>
              <div className="mb-2.5 flex items-center gap-2">
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${stageAccent(stage.stageNum)}`}
                >
                  {stage.stageName}
                </span>
                <div className="h-px flex-1 bg-[#1e293b]" />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {stage.items.map((item) => {
                  const isSelected = selected?.node.id === item.node.id;
                  const isCompleted = item.status === 'completed';
                  const isActive = item.status === 'active';
                  const isLocked = item.status === 'locked';

                  return (
                    <button
                      key={item.node.id}
                      type="button"
                      onClick={() => setSelectedId(item.node.id)}
                      className={`flex flex-col justify-between rounded-lg border p-3.5 text-left transition ${
                        isSelected
                          ? 'border-blue-500 bg-[#161f33] ring-1 ring-blue-500/30'
                          : isCompleted
                            ? 'border-emerald-500/40 bg-emerald-950/15 hover:border-emerald-400/70'
                            : isActive
                              ? 'border-blue-500/40 bg-blue-950/15 hover:border-blue-400/70'
                              : isLocked
                                ? 'border-[#1d2638] bg-[#0b0f17]/70 opacity-65 hover:opacity-100'
                                : 'border-[#222d42] bg-[#0e1420] hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold text-slate-400">
                            *{item.node.ratingMin}–{item.node.ratingMax}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] text-slate-500">
                              +{item.node.xpReward} XP
                            </span>
                            {isCompleted ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : isActive ? (
                              <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                            ) : isLocked ? (
                              <Lock className="h-3 w-3 text-slate-600" />
                            ) : (
                              <Unlock className="h-3 w-3 text-slate-400" />
                            )}
                          </div>
                        </div>

                        <h3 className="mt-1.5 text-xs font-semibold text-slate-100">
                          {item.node.title}
                        </h3>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">
                          {item.node.subtitle}
                        </p>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className={isCompleted ? 'text-emerald-400' : 'text-slate-300'}>
                            {item.solvedCount} / {item.targetSolves} AC
                          </span>
                          <span className="text-slate-500">{item.percent}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#1b2436]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isCompleted
                                ? 'bg-emerald-400'
                                : isActive
                                  ? 'bg-blue-500'
                                  : 'bg-slate-500'
                            }`}
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Study & Practice Sidebar */}
        {selected && (
          <div className="lg:col-span-5">
            <div className="sticky top-20 rounded-lg border border-[#222d42] bg-[#0b0f17] p-5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${stageAccent(selected.node.stage)}`}
                >
                  {selected.node.stageName}
                </span>
                <span className="font-mono text-xs font-semibold text-slate-400">
                  *{selected.node.ratingMin}–{selected.node.ratingMax}
                </span>
              </div>

              <h3 className="mt-3 text-lg font-bold text-slate-50">
                {selected.node.title}
              </h3>
              <p className="mt-1 text-xs text-slate-400">{selected.node.subtitle}</p>

              <div className="mt-4 rounded-md border border-[#222d42] bg-[#111622] p-3">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-slate-400">Node Mastery</span>
                  <span className="font-semibold text-blue-400">
                    {selected.solvedCount} / {selected.targetSolves} ({selected.percent}%)
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1e293b]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-500"
                    style={{ width: `${selected.percent}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selected.node.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-[#2a3752] bg-[#161d2d] px-2 py-0.5 font-mono text-[10px] text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <BookOpen className="h-3.5 w-3.5 text-blue-400" />
                  Key Concepts to Learn
                </div>
                <ul className="mt-2 space-y-1.5">
                  {selected.node.concepts.map((concept, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-slate-300"
                    >
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />
                      <span>{concept}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Curated Guides
                </p>
                <div className="mt-2 space-y-2">
                  {selected.node.resources.map((res, idx) => (
                    <a
                      key={idx}
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-md border border-[#222d42] bg-[#111622] px-3 py-2 text-xs text-slate-200 transition hover:border-blue-500/60 hover:text-blue-300"
                    >
                      <div>
                        <p className="font-medium">{res.title}</p>
                        <p className="font-mono text-[10px] text-slate-500">{res.source}</p>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    </a>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onPracticeNode(selected.node.id)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                <Crosshair className="h-4 w-4" />
                Pick Next Problem for "{selected.node.title}"
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
