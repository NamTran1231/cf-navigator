import React, { useState } from 'react';
import { ArrowUpRight, Check, Lock } from 'lucide-react';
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
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Minimal Stage List */}
      <div className="space-y-6 lg:col-span-7">
        {stages.map((stage) => (
          <div key={stage.stageNum}>
            <p className="mb-2.5 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              {stage.stageName}
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                        ? 'border-zinc-400 bg-zinc-900/90'
                        : isLocked
                          ? 'border-white/[0.04] bg-zinc-950/40 opacity-55 hover:opacity-90'
                          : 'border-white/[0.06] bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-zinc-500">
                          {item.node.ratingMin}–{item.node.ratingMax}
                        </span>
                        {isCompleted ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : isActive ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-zinc-100" />
                        ) : isLocked ? (
                          <Lock className="h-3 w-3 text-zinc-600" />
                        ) : null}
                      </div>
                      <h3 className="mt-1.5 text-xs font-medium text-zinc-100">
                        {item.node.title}
                      </h3>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
                        <span>
                          {item.solvedCount}/{item.targetSolves}
                        </span>
                        <span>{item.percent}%</span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-zinc-900">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isCompleted ? 'bg-emerald-400' : 'bg-zinc-300'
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

      {/* Sticky Study Drawer */}
      {selected && (
        <div className="lg:col-span-5">
          <div className="sticky top-20 flex flex-col justify-between rounded-lg border border-white/[0.06] bg-zinc-950/60 p-5">
            <div>
              <div className="flex items-center justify-between font-mono text-[11px] text-zinc-500">
                <span>{selected.node.stageName}</span>
                <span>
                  {selected.node.ratingMin}–{selected.node.ratingMax}
                </span>
              </div>

              <h3 className="mt-2.5 text-lg font-semibold tracking-tight text-zinc-100">
                {selected.node.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                {selected.node.subtitle}
              </p>

              {/* Progress */}
              <div className="mt-4 border-y border-white/[0.06] py-3.5">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-zinc-400">Progress</span>
                  <span className="text-zinc-200">
                    {selected.solvedCount} / {selected.targetSolves} ({selected.percent}%)
                  </span>
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-900">
                  <div
                    className="h-full rounded-full bg-zinc-200 transition-all duration-500"
                    style={{ width: `${selected.percent}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selected.node.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Concepts */}
              <div className="mt-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  What to Learn
                </p>
                <ul className="mt-2.5 space-y-2">
                  {selected.node.concepts.map((concept, idx) => (
                    <li key={idx} className="text-xs leading-relaxed text-zinc-300">
                      — {concept}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Guides */}
              <div className="mt-5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  Guides
                </p>
                <div className="mt-2 divide-y divide-white/[0.05]">
                  {selected.node.resources.map((res, idx) => (
                    <a
                      key={idx}
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between py-2 text-xs text-zinc-300 transition hover:text-white"
                    >
                      <span className="truncate pr-2">{res.title}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-600 group-hover:text-zinc-300" />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onPracticeNode(selected.node.id)}
              className="mt-5 w-full rounded-md bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white"
            >
              Practice {selected.node.title}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
