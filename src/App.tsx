import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, BarChart3, ExternalLink, GitBranch, LayoutGrid, Loader2, Target } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { OverviewStats } from './components/OverviewStats';
import { ProblemRecommender } from './components/ProblemRecommender';
import { RoadmapTree } from './components/RoadmapTree';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import {
  fetchProblemset,
  fetchUserInfo,
  fetchUserSubmissions,
  getRankStyle,
  sanitizeHttpsUrl,
} from './lib/cfApi';
import { analyzeProfile, pickRecommendedProblem } from './lib/analyzer';
import {
  clearProblemStart,
  loadProblemStartTimes,
  ProblemStartMap,
  recordProblemStart,
} from './lib/solveTimerStore';
import {
  CFProblem,
  RecommendationFilter,
  RecommendationResult,
  UserProfileAnalysis,
} from './types';

const SAVED_HANDLE_KEY = 'cf_nav_last_handle';

const SAMPLE_HANDLES = [
  { handle: 'tourist', tag: 'LGM' },
  { handle: 'jiangly', tag: 'LGM' },
  { handle: 'Benq', tag: 'LGM' },
];

type ActiveTab = 'all' | 'practice' | 'roadmap' | 'analytics';

export function App() {
  const [handleInput, setHandleInput] = useState<string>(() => {
    return localStorage.getItem(SAVED_HANDLE_KEY) || '';
  });
  const [activeHandle, setActiveHandle] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('all');
  const recommenderRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [problemset, setProblemset] = useState<CFProblem[]>([]);
  const [analysis, setAnalysis] = useState<UserProfileAnalysis | null>(null);

  const [filter, setFilter] = useState<RecommendationFilter>({
    mode: 'sweet_spot',
    sweetSpotAnchor: 'contest',
    minRating: 800,
    maxRating: 1000,
    selectedTag: '',
  });
  const [skippedKeys, setSkippedKeys] = useState<Set<string>>(new Set());
  const [recommendation, setRecommendation] = useState<RecommendationResult | null>(null);
  const [timerSignal, setTimerSignal] = useState(0);
  const [startTimes, setStartTimes] = useState<ProblemStartMap>(() => loadProblemStartTimes());

  const syncHandle = useCallback(
    async (rawHandle: string, forceProblemsetRefresh = false, preserveFilter = false) => {
      const target = rawHandle.trim();
      if (!target) return;

      setIsLoading(true);
      setError(null);
      setHandleInput(target);

      try {
        setLoadingStage(`Fetching Codeforces profile "${target}"...`);
        const user = await fetchUserInfo(target);

        setLoadingStage('Scanning submissions & verdicts...');
        const submissions = await fetchUserSubmissions(target);

        let problems = problemset;
        if (problems.length === 0 || forceProblemsetRefresh) {
          setLoadingStage('Loading & caching Codeforces problemset...');
          problems = await fetchProblemset(forceProblemsetRefresh);
          setProblemset(problems);
        }

        const result = analyzeProfile(user, submissions, loadProblemStartTimes());
        setAnalysis(result);
        setActiveHandle(user.handle);
        localStorage.setItem(SAVED_HANDLE_KEY, user.handle);

        const base = Math.floor(result.effectiveRating / 100) * 100;
        const nextFilter: RecommendationFilter = preserveFilter
          ? filter
          : {
              mode: 'sweet_spot',
              sweetSpotAnchor: result.isUnrated ? 'hybrid' : 'contest',
              minRating: Math.max(800, base),
              maxRating: Math.min(3500, base + 200),
              selectedTag: '',
              roadmapNodeId: result.activeRoadmapNode.node.id,
            };
        const freshSkipped = new Set<string>();
        setFilter(nextFilter);
        setSkippedKeys(freshSkipped);
        setRecommendation(
          pickRecommendedProblem(result, problems, nextFilter, freshSkipped)
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to sync Codeforces profile.');
      } finally {
        setIsLoading(false);
        setLoadingStage('');
      }
    },
    [problemset, filter]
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
    if (activeTab !== 'all') setActiveTab('practice');
    setTimeout(() => {
      recommenderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handlePracticeTag = (tag: string) => {
    const base = analysis ? Math.floor(analysis.effectiveRating / 100) * 100 : 800;
    const nextFilter: RecommendationFilter = {
      mode: 'custom',
      sweetSpotAnchor: filter.sweetSpotAnchor,
      minRating: Math.max(800, base),
      maxRating: Math.min(3500, base + 200),
      selectedTag: tag,
      roadmapNodeId: filter.roadmapNodeId,
    };
    handleFilterChange(nextFilter);
    if (activeTab !== 'all') setActiveTab('practice');
    setTimeout(() => {
      recommenderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleOpenProblem = (problemKey: string) => {
    setStartTimes(recordProblemStart(problemKey));
    setTimerSignal((n) => n + 1);
  };

  const handleResetProblemStart = (problemKey: string) => {
    setStartTimes(clearProblemStart(problemKey));
  };

  const avatarUrl = analysis ? sanitizeHttpsUrl(analysis.user.avatar) : null;
  const userRank = analysis ? getRankStyle(analysis.user.rating) : null;

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100">
      <TopBar
        handleInput={handleInput}
        onHandleInputChange={setHandleInput}
        onSync={(h) =>
          syncHandle(h, false, activeHandle !== null && h.toLowerCase() === activeHandle.toLowerCase())
        }
        onRefresh={() => activeHandle && syncHandle(activeHandle, false, true)}
        isLoading={isLoading}
        activeHandle={activeHandle}
        timerSignal={timerSignal}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {isLoading && !analysis && (
          <div className="cf-panel flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-blue-400" />
            <p className="mt-3 font-mono text-xs text-slate-300">
              {loadingStage || 'Syncing with Codeforces API...'}
            </p>
          </div>
        )}

        {!isLoading && !analysis && (
          <div className="cf-panel mx-auto max-w-xl p-8 text-center sm:p-10">
            <img
              src="/tourist.png"
              alt="CF Navigator logo"
              className="mx-auto h-14 w-14 rounded-xl border border-[#2a3752] object-cover"
            />
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-50">
              Codeforces Adaptive Trainer
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Enter your Codeforces handle above to analyze solved ratings, target weak tags,
              and follow a 6-stage roadmap from 800 to Candidate Master.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <span className="font-mono text-xs text-slate-500">Quick test:</span>
              {SAMPLE_HANDLES.map((s) => (
                <button
                  key={s.handle}
                  type="button"
                  onClick={() => syncHandle(s.handle)}
                  className="rounded-md border border-[#2a3752] bg-[#161d2d] px-3 py-1.5 font-mono text-xs text-rose-400 transition hover:border-blue-500 hover:text-white"
                >
                  {s.handle}
                </button>
              ))}
            </div>
          </div>
        )}

        {analysis && userRank && (
          <div className="space-y-5">
            {/* Codeforces Profile Bar + Section Tabs */}
            <div className="cf-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3">
                {avatarUrl && (
                  <img
                    src={avatarUrl}
                    alt={analysis.user.handle}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-md border border-[#2a3752] object-cover"
                  />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className={`font-mono text-base font-bold ${userRank.textClass}`}>
                      {analysis.user.handle}
                    </h1>
                    <a
                      href={`https://codeforces.com/profile/${encodeURIComponent(analysis.user.handle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400 transition hover:text-blue-400"
                    >
                      CF Profile
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="font-mono text-[11px] text-slate-500">
                    {problemset.length.toLocaleString()} problems cached · synced{' '}
                    {new Date(analysis.lastSyncedAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>

              {/* CF Navigation Tabs */}
              <nav className="inline-flex flex-wrap rounded-md border border-[#2a3752] bg-[#0b0f17] p-0.5 text-xs">
                {(
                  [
                    { id: 'all', label: 'All', icon: LayoutGrid },
                    { id: 'practice', label: 'Picker', icon: Target },
                    { id: 'roadmap', label: 'Roadmap', icon: GitBranch },
                    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* KPI Summary Row */}
            <OverviewStats analysis={analysis} />

            {/* Active Tab View */}
            {(activeTab === 'all' || activeTab === 'practice') && (
              <div ref={recommenderRef} className="scroll-mt-20">
                <ProblemRecommender
                  analysis={analysis}
                  filter={filter}
                  onFilterChange={handleFilterChange}
                  recommendation={recommendation}
                  onReroll={handleReroll}
                  onStartTimer={() => setTimerSignal((n) => n + 1)}
                  problemStartTimes={startTimes}
                  onOpenProblem={handleOpenProblem}
                  onResetProblemStart={handleResetProblemStart}
                />
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'roadmap') && (
              <RoadmapTree
                roadmap={analysis.roadmapProgress}
                activeNodeId={analysis.activeRoadmapNode.node.id}
                problemset={problemset}
                solvedKeys={analysis.solvedKeys}
                onPracticeNode={handlePracticeNode}
                onOpenProblem={handleOpenProblem}
              />
            )}

            {(activeTab === 'all' || activeTab === 'analytics') && (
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
