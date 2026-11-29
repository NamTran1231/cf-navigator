import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Code2, Loader2, Sparkles, Terminal } from 'lucide-react';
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

const SAMPLE_HANDLES = [
  { handle: 'tourist', label: 'tourist (Legendary GM)' },
  { handle: 'jiangly', label: 'jiangly (Legendary GM)' },
  { handle: 'Benq', label: 'Benq (Legendary GM)' },
];

export function App() {
  const [handleInput, setHandleInput] = useState<string>(() => {
    return localStorage.getItem(SAVED_HANDLE_KEY) || '';
  });
  const [activeHandle, setActiveHandle] = useState<string | null>(null);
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

  const recommenderRef = useRef<HTMLDivElement>(null);

  const syncHandle = useCallback(
    async (rawHandle: string, forceProblemsetRefresh = false) => {
      const target = rawHandle.trim();
      if (!target) return;

      setIsLoading(true);
      setError(null);
      setHandleInput(target);

      try {
        setLoadingStage(`Fetching profile for "${target}"...`);
        const user = await fetchUserInfo(target);

        setLoadingStage('Scanning submission history & tag accuracy...');
        const submissions = await fetchUserSubmissions(target);

        let problems = problemset;
        if (problems.length === 0 || forceProblemsetRefresh) {
          setLoadingStage('Loading & caching Codeforces problemset...');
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

  // Auto-sync saved handle on initial load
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
      // Reset skip history if exhausted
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
    recommenderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    recommenderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Error Banner */}
        {error && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading State */}
        {isLoading && !analysis && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/40 py-24 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
            <p className="mt-4 font-mono text-xs text-zinc-300">
              {loadingStage || 'Syncing with Codeforces API...'}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">
              Respecting Codeforces rate limits & caching problemset locally
            </p>
          </div>
        )}

        {/* Empty Landing State */}
        {!isLoading && !analysis && (
          <div className="bg-dev-grid mx-auto max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center sm:p-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Terminal className="h-6 w-6" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-zinc-50">
              Your Adaptive Codeforces Co-Pilot
            </h1>
            <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-zinc-400">
              Enter your Codeforces handle above to analyze your solved problems, detect weak
              tags, unlock your beginner-to-specialist skill tree, and roll your optimal next
              problem.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                Sweet-Spot Recommender
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1">
                <Code2 className="h-3.5 w-3.5 text-cyan-400" />
                Spoiler-Free Tags
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1">
                Visual Skill-Tree Roadmap
              </span>
            </div>

            <div className="mt-8 border-t border-zinc-800/80 pt-5">
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                Or test instantly with a public handle
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {SAMPLE_HANDLES.map((s) => (
                  <button
                    key={s.handle}
                    type="button"
                    onClick={() => syncHandle(s.handle)}
                    className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Active Dashboard */}
        {analysis && (
          <div className="space-y-6">
            {/* Synced Handle Subheader */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                {sanitizeHttpsUrl(analysis.user.avatar) && (
                  <img
                    src={sanitizeHttpsUrl(analysis.user.avatar)!}
                    alt={analysis.user.handle}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-lg border border-zinc-800 object-cover"
                  />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="font-mono text-lg font-bold text-zinc-50">
                      {analysis.user.handle}
                    </h1>
                    <a
                      href={`https://codeforces.com/profile/${encodeURIComponent(analysis.user.handle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-zinc-500 hover:text-emerald-400"
                    >
                      codeforces.com/profile/{analysis.user.handle} ↗
                    </a>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {problemset.length.toLocaleString()} rated problems cached · synced{' '}
                    {new Date(analysis.lastSyncedAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            </div>

            {/* 1. Overview KPI Cards */}
            <OverviewStats analysis={analysis} />

            {/* 2. Smart Problem Recommender + Upsolve Queue */}
            <div ref={recommenderRef} className="scroll-mt-20">
              <ProblemRecommender
                analysis={analysis}
                filter={filter}
                onFilterChange={handleFilterChange}
                recommendation={recommendation}
                onReroll={handleReroll}
                onStartTimer={() => setTimerSignal((n) => n + 1)}
              />
            </div>

            {/* 3. Visual Skill-Tree Roadmap */}
            <RoadmapTree
              roadmap={analysis.roadmapProgress}
              activeNodeId={analysis.activeRoadmapNode.node.id}
              onPracticeNode={handlePracticeNode}
            />

            {/* 4. Rating Distribution & Weakness Radar */}
            <AnalyticsPanel
              analysis={analysis}
              onPracticeTag={handlePracticeTag}
            />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
