import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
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

  // Group nodes dynamically by stage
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
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Interactive Skill-Tree Roadmap
          </h2>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            Active Focus
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-zinc-600" />
            Locked
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Visual Skill-Tree Canvas */}
        <div className="bg-dev-grid rounded-xl border border-zinc-800/90 bg-[#09090b]/80 p-4 xl:col-span-7">
          <div className="space-y-5">
            {stages.map((stage, sIdx) => (
              <div key={stage.stageNum} className="relative">
                <div className="mb-2.5 flex items-center gap-2">
                  <span className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    {stage.stageName}
                  </span>
                  <div className="h-px flex-1 bg-zinc-800/80" />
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
                        className={`group relative flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                          isSelected
                            ? 'border-cyan-400/80 bg-zinc-900/95 ring-1 ring-cyan-400/30'
                            : isCompleted
                              ? 'border-emerald-500/40 bg-emerald-950/15 hover:border-emerald-400/70'
                              : isActive
                                ? 'border-cyan-500/40 bg-cyan-950/15 hover:border-cyan-400/70'
                                : isLocked
                                  ? 'border-zinc-800/70 bg-zinc-950/50 opacity-70 hover:opacity-100'
                                  : 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] text-zinc-400">
                              {item.node.ratingMin}–{item.node.ratingMax}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] text-zinc-500">
                                +{item.node.xpReward} XP
                              </span>
                              {isCompleted ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                              ) : isActive ? (
                                <Sparkles className="h-4 w-4 text-cyan-400" />
                              ) : isLocked ? (
                                <Lock className="h-3.5 w-3.5 text-zinc-600" />
                              ) : (
                                <Unlock className="h-3.5 w-3.5 text-zinc-400" />
                              )}
                            </div>
                          </div>

                          <h3 className="mt-1.5 text-xs font-semibold text-zinc-100 group-hover:text-white">
                            {item.node.title}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-400">
                            {item.node.subtitle}
                          </p>
                        </div>

                        <div className="mt-3">
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span
                              className={
                                isCompleted
                                  ? 'text-emerald-400'
                                  : isActive
                                    ? 'text-cyan-300'
                                    : 'text-zinc-400'
                              }
                            >
                              {item.solvedCount} / {item.targetSolves} solved
                            </span>
                            <span className="text-zinc-500">{item.percent}%</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isCompleted
                                  ? 'bg-emerald-400'
                                  : isActive
                                    ? 'bg-cyan-400'
                                    : 'bg-zinc-500'
                              }`}
                              style={{ width: `${item.percent}%` }}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Stage Flow Connector */}
                {sIdx < stages.length - 1 && (
                  <div className="mt-3 flex justify-center">
                    <div className="flex flex-col items-center">
                      <div className="h-3 w-px bg-zinc-700" />
                      <ChevronRight className="h-3.5 w-3.5 rotate-90 text-zinc-600" />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* "What to Learn" Side Drawer */}
        {selected && (
          <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950/90 p-5 xl:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-cyan-300">
                  {selected.node.stageName}
                </span>
                <span className="font-mono text-xs text-zinc-400">
                  Rating {selected.node.ratingMin}–{selected.node.ratingMax}
                </span>
              </div>

              <h3 className="mt-3 text-lg font-semibold text-zinc-50">
                {selected.node.title}
              </h3>
              <p className="mt-1 text-xs text-zinc-400">{selected.node.subtitle}</p>

              {/* Progress Box */}
              <div className="mt-4 rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Milestone Progress</span>
                  <span className="font-mono font-semibold text-emerald-400">
                    {selected.solvedCount} / {selected.targetSolves} ({selected.percent}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-500"
                    style={{ width: `${selected.percent}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selected.node.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] text-zinc-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Core Concepts */}
              <div className="mt-5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                  <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                  What to Learn in This Node
                </div>
                <ul className="mt-2.5 space-y-2">
                  {selected.node.concepts.map((concept, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-zinc-300"
                    >
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span>{concept}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Curated Resources */}
              <div className="mt-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Curated Free Guides
                </p>
                <div className="mt-2 space-y-2">
                  {selected.node.resources.map((res, idx) => (
                    <a
                      key={idx}
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-200 transition hover:border-cyan-500/40 hover:text-cyan-300"
                    >
                      <div>
                        <p className="font-medium">{res.title}</p>
                        <p className="text-[10px] text-zinc-500">{res.source}</p>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onPracticeNode(selected.node.id)}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-cyan-400"
            >
              <Crosshair className="h-4 w-4" />
              Pick Next Problem for "{selected.node.title}"
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
