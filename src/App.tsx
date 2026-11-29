import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { OverviewStats } from './components/OverviewStats';
import { ProblemRecommender } from './components/ProblemRecommender';
import { RoadmapTree } from './components/RoadmapTree';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import {
  fetchProblemset,
  fetchUserInfo,
  fetchUserSubmissions,
  sanitizeHttpsUrl,
} from './lib/cfApi';
import { analyzeProfile, pickRecommendedProblem } from './lib/analyzer';
import {
  CFProblem,
  RecommendationFilter,
  RecommendationResult,
  UserProfileAnalysis,
} from './types';

const SAVED_HANDLE_KEY = 'cf_nav_last_handle';

const SAMPLE_HANDLES = ['tourist', 'jiangly', 'Benq'];

type ActiveTab = 'practice' | 'roadmap' | 'analytics';

export function App() {
  const [handleInput, setHandleInput] = useState<string>(() => {
    return localStorage.getItem(SAVED_HANDLE_KEY) || '';
  });
  const [activeHandle, setActiveHandle] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('practice');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [problemset, setProblemset] = useState<CFProblem[]>([]);
  const [analysis, setAnalysis] = useState<UserProfileAnalysis | null>(null);

  const [filter, setFilter] = useState<RecommendationFilter>({
    mode: 'sweet_spot',
    minRating: 800,
    maxRating: 1000,
    selectedTag: '',
  });
  const [skippedKeys, setSkippedKeys] = useState<Set<string>>(new Set());
  const [recommendation, setRecommendation] = useState<RecommendationResult | null>(null);
  const [timerSignal, setTimerSignal] = useState(0);

  const syncHandle = useCallback(
    async (rawHandle: string, forceProblemsetRefresh = false) => {
      const target = rawHandle.trim();
      if (!target) return;

      setIsLoading(true);
      setError(null);
      setHandleInput(target);

      try {
        setLoadingStage(`Fetching ${target}...`);
        const user = await fetchUserInfo(target);

        setLoadingStage('Analyzing submissions...');
        const submissions = await fetchUserSubmissions(target);

        let problems = problemset;
        if (problems.length === 0 || forceProblemsetRefresh) {
          setLoadingStage('Loading problemset...');
          problems = await fetchProblemset(forceProblemsetRefresh);
          setProblemset(problems);
        }

        const result = analyzeProfile(user, submissions);
        setAnalysis(result);
        setActiveHandle(user.handle);
        localStorage.setItem(SAVED_HANDLE_KEY, user.handle);

        const base = Math.floor(result.effectiveRating / 100) * 100;
        const initialFilter: RecommendationFilter = {
          mode: 'sweet_spot',
          minRating: Math.max(800, base),
          maxRating: Math.min(3500, base + 200),
          selectedTag: '',
          roadmapNodeId: result.activeRoadmapNode.node.id,
        };
        const freshSkipped = new Set<string>();
        setFilter(initialFilter);
        setSkippedKeys(freshSkipped);
        setRecommendation(
          pickRecommendedProblem(result, problems, initialFilter, freshSkipped)
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to sync Codeforces profile.');
      } finally {
        setIsLoading(false);
        setLoadingStage('');
      }
    },
    [problemset]
  );

  useEffect(() => {
    const saved = localStorage.getItem(SAVED_HANDLE_KEY);
    if (saved) {
      syncHandle(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterChange = (nextFilter: RecommendationFilter) => {
    setFilter(nextFilter);
    if (analysis && problemset.length > 0) {
      const resetSkipped = new Set<string>();
      setSkippedKeys(resetSkipped);
      setRecommendation(
        pickRecommendedProblem(analysis, problemset, nextFilter, resetSkipped)
      );
    }
  };

  const handleReroll = () => {
    if (!analysis || problemset.length === 0) return;
    const nextSkipped = new Set(skippedKeys);
    if (recommendation) {
      nextSkipped.add(recommendation.key);
    }
    let picked = pickRecommendedProblem(analysis, problemset, filter, nextSkipped);
    if (!picked) {
      nextSkipped.clear();
      picked = pickRecommendedProblem(analysis, problemset, filter, nextSkipped);
    }
    setSkippedKeys(nextSkipped);
    setRecommendation(picked);
  };

  const handlePracticeNode = (nodeId: string) => {
    const nextFilter: RecommendationFilter = {
      ...filter,
      mode: 'roadmap',
      roadmapNodeId: nodeId,
    };
    handleFilterChange(nextFilter);
    setActiveTab('practice');
  };

  const handlePracticeTag = (tag: string) => {
    const base = analysis ? Math.floor(analysis.effectiveRating / 100) * 100 : 800;
    const nextFilter: RecommendationFilter = {
      mode: 'custom',
      minRating: Math.max(800, base),
      maxRating: Math.min(3500, base + 200),
      selectedTag: tag,
      roadmapNodeId: filter.roadmapNodeId,
    };
    handleFilterChange(nextFilter);
    setActiveTab('practice');
  };

  const avatarUrl = analysis ? sanitizeHttpsUrl(analysis.user.avatar) : null;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <TopBar
        handleInput={handleInput}
        onHandleInputChange={setHandleInput}
        onSync={(h) => syncHandle(h)}
        onRefresh={() => activeHandle && syncHandle(activeHandle, false)}
        isLoading={isLoading}
        activeHandle={activeHandle}
        timerSignal={timerSignal}
      />

      <main className="mx-auto max-w-5xl px-5 py-8">
        {error && (
          <div className="mb-6 rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        {isLoading && !analysis && (
          <div className="flex flex-col items-center justify-center py-28 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
            <p className="mt-3 font-mono text-xs text-zinc-400">
              {loadingStage || 'Syncing...'}
            </p>
          </div>
        )}

        {!isLoading && !analysis && (
          <div className="mx-auto max-w-lg py-24 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
              Adaptive Codeforces practice.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-zinc-500">
              Enter your handle above to analyze weak tags, track your roadmap, and pick your
              optimal next problem.
            </p>

            <div className="mt-8 flex items-center justify-center gap-2">
              <span className="text-xs text-zinc-600">Try:</span>
              {SAMPLE_HANDLES.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => syncHandle(h)}
                  className="rounded-md border border-white/[0.08] px-2.5 py-1 font-mono text-xs text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-100"
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
        )}

        {analysis && (
          <div className="space-y-6">
            {/* Clean Profile Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {avatarUrl && (
                  <img
                    src={avatarUrl}
                    alt={analysis.user.handle}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full border border-white/[0.08] object-cover"
                  />
                )}
                <div className="flex items-baseline gap-2.5">
                  <h1 className="font-mono text-base font-semibold text-zinc-100">
                    {analysis.user.handle}
                  </h1>
                  <a
                    href={`https://codeforces.com/profile/${encodeURIComponent(analysis.user.handle)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[11px] text-zinc-500 transition hover:text-zinc-300"
                  >
                    profile
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Minimal Tab Navigation */}
              <nav className="flex items-center gap-1 border-b border-white/[0.06] sm:border-b-0">
                {(
                  [
                    { id: 'practice', label: 'Next Problem' },
                    { id: 'roadmap', label: 'Roadmap' },
                    { id: 'analytics', label: 'Analytics' },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-md px-3 py-1.5 text-xs transition ${
                        active
                          ? 'bg-white/[0.08] font-medium text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Compact Single-Row Stats Strip */}
            <OverviewStats analysis={analysis} />

            {/* Active View */}
            {activeTab === 'practice' && (
              <ProblemRecommender
                analysis={analysis}
                filter={filter}
                onFilterChange={handleFilterChange}
                recommendation={recommendation}
                onReroll={handleReroll}
                onStartTimer={() => setTimerSignal((n) => n + 1)}
              />
            )}

            {activeTab === 'roadmap' && (
              <RoadmapTree
                roadmap={analysis.roadmapProgress}
                activeNodeId={analysis.activeRoadmapNode.node.id}
                onPracticeNode={handlePracticeNode}
              />
            )}

            {activeTab === 'analytics' && (
              <AnalyticsPanel
                analysis={analysis}
                onPracticeTag={handlePracticeTag}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
